"""Loopback-only reference gateway and dependency. This file contains no test verdicts."""
import http.client
import json
import math
import random
import sqlite3
import threading
import time
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

now = time.monotonic

def send(h, code, data, extra=None):
    payload = json.dumps(data, ensure_ascii=False).encode()
    h.send_response(code)
    for k, v in (extra or {}).items():
        h.send_header(k, str(v))
    h.send_header("Content-Type", "application/json; charset=utf-8")
    h.send_header("Content-Length", str(len(payload)))
    h.end_headers()
    try:
        h.wfile.write(payload)
    except (BrokenPipeError, ConnectionResetError):
        pass

class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

def request_http(port, method, path, headers, timeout=2):
    c = http.client.HTTPConnection("127.0.0.1", port, timeout=timeout)
    try:
        c.request(method, path, headers=headers)
        r = c.getresponse()
        return r.status, json.loads(r.read()), r.getheader("Retry-After")
    finally:
        c.close()

class Dependency(Handler):
    def do_GET(self):
        s = self.server.state
        uid = self.headers["X-ID"]
        n = int(self.headers["X-Try"])
        fault = self.headers["X-Fault"]
        op = self.headers["X-Operation"]
        ttl = float(self.headers["X-Finish-By"])
        s.record("start", uid, n=n, path=self.path, fault=fault, op=op,
                 deadline_ms=round((ttl-s.origin)*1000, 3))
        code, data, extra = 200, {"result": "full"}, {}
        try:
            if self.path == "/commit":
                with s.db:
                    s.db.execute("insert into journal values (?, ?, ?)", (op,uid,s.ms()))
                s.record("commit", uid, op=op)
                if fault == "late":
                    time.sleep(.260)
            elif fault == "slow":
                until = now()+.340
                while now() < until:
                    if now() >= ttl:
                        s.record("cancel", uid, n=n)
                        return
                    time.sleep(.003)
            elif fault == "throttle":
                code, data, extra = 429, {"result":"limited"}, {"Retry-After":"1"}
            elif fault == "down" or (fault == "once" and n == 1):
                code, data = 503, {"result":"unavailable"}
            elif fault == "probe":
                s.in_probe.set()
                if not s.allow_probe.wait(.4):
                    code, data = 503, {"result":"probe_delayed"}
            else:
                time.sleep(.008)
            s.record("emit", uid, n=n, status=code)
            send(self, code, data, extra)
        finally:
            s.record("finish", uid, n=n)
    do_POST = do_GET

class State:
    def __init__(self, path, mutant):
        self.mutant = mutant
        self.origin = now()
        self.lock = threading.RLock()
        self.events = (path / "events.jsonl").open("x", encoding="utf8")
        self.db = sqlite3.connect(str(path / "ledger.sqlite"),check_same_thread=False)
        self.db.execute("create table journal (op text primary key, request text, committed_ms real)")
        self.limits = {}
        self.spares = 3
        self.failures = 0
        self.opened = None
        self.probing = False
        self.in_probe, self.allow_probe = threading.Event(), threading.Event()
        self.rand = random.Random(75)
        self.queue = []
        self.worker_up = False
    def ms(self):
        return round((now()-self.origin)*1000, 3)
    def record(self, event, uid, **fields):
        with self.lock:
            row = dict(ms=self.ms(), event=event, id=uid, **fields)
            self.events.write(json.dumps(row,ensure_ascii=False)+"\n")
            self.events.flush()
    def admit(self, tenant):
        with self.lock:
            start,left = self.limits.get(tenant,(now(),4))
            if now()-start >= 1:
                start,left = now(),4
            if left:
                self.limits[tenant]=(start,left-1)
                return 0
            return max(1,math.ceil(start+1-now()))
    def enter(self, uid):
        with self.lock:
            if self.opened is None:
                return True
            if self.probing or now()-self.opened < .20:
                self.record("shed", uid)
                return False
            self.probing = True
            self.record("transition", uid, to="half_open")
            return True
    def leave(self, uid, code):
        with self.lock:
            self.failures = 0 if code == 200 else self.failures+1
            if self.probing or self.failures >= 3:
                self.opened = None if code==200 else now()
                self.probing = False
                self.record("transition", uid, to="closed" if code==200 else "open")

class Gateway(Handler):
    def do_GET(self):
        s = self.server.state
        uid, fault = self.headers["X-ID"], self.headers.get("X-Fault","ok")
        tenant = self.headers.get("X-Tenant","A")
        key = self.headers.get("X-Operation",uid)
        end = now() + (.215 if self.path=="/short" else .320)
        s.record("ingress",uid, path=self.path, tenant=tenant, op=key, fault=fault)
        if self.path=="/lookup":
            hits=s.db.execute("select count(*) from journal where op=?",(key,)).fetchone()[0]
            return send(self,200,{"count":hits})
        if self.path=="/accept":
            s.queue.append(key)
            return send(self,202,{"queued":key})
        if self.path=="/batch":
            limit=int(self.headers["X-Batch"])
            done=[]
            if not s.worker_up:
                return send(self,503,{"pending":len(s.queue)})
            for op in s.queue[:limit]:
                status,_,_=self.attempt(s,uid,"ok",op,len(done)+1,"/commit",.12)
                if status!=200:
                    break
                done.append(op)
                s.queue.pop(0)
            return send(self,200,{"drained":done,"pending":len(s.queue)})
        if self.path=="/quota":
            retry=s.admit(tenant)
            if retry:
                return send(self,429,{"result":"limited"},{"Retry-After":retry})
        if self.path=="/optional" and tenant!="A":
            return send(self,403,{"result":"denied"})
        if self.path=="/breaker" and not s.enter(uid):
            return send(self,503,{"result":"protected"})
        is_write=self.path=="/write"
        target="/commit" if is_write else "/read"
        def call(n,op):
            try:
                timeout=min(.120, end-now()-.030)
                if timeout<=0:
                    return 504,{"result":"expired"},None
                return self.attempt(s,uid,fault,op,n,target,timeout)
            except (OSError,http.client.HTTPException):
                s.record("timeout",uid,n=n)
                return 504,{"result":"unknown" if is_write else "timeout"},None
        code,body,hint=call(1,key)
        if is_write and code==504 and s.mutant:
            call(2,key+"-changed")  # Deliberate negative control, only in the isolated variant.
        if self.path in ("/short","/retry","/budget") and code in (503,504,429):
            wait=max(s.rand.uniform(.020,.040),float(hint or 0))
            left=end-now()
            granted=left>=wait+.120+.030
            with s.lock:
                if self.path=="/budget" and granted:
                    granted=s.spares>0
                    if granted:
                        s.spares-=1
            s.record("decision",uid,wait_ms=round(1000*wait,3),left_ms=round(left*1000,3),retry=granted)
            if granted:
                time.sleep(wait)
                code,body,hint=call(2,key)
        if self.path=="/optional" and code==503:
            age=int(self.headers["X-Age"])
            if age<=30:
                return send(self,200,{"result":"degraded","source":"cache","age_s":age,"tenant":tenant,"value":"A-17"})
            return send(self,503,{"result":"stale"})
        if self.path=="/breaker":
            s.leave(uid,code)
        send(self,code,body,{"Retry-After":hint} if hint else None)
    do_POST=do_GET
    def attempt(self,s,uid,fault,op,n,path,timeout):
        s.record("attempt",uid,n=n,op=op)
        headers={"X-Fault":fault,"X-Try":str(n),"X-ID":uid,"X-Operation":op,
                 "X-Finish-By":str(now()+timeout)}
        return request_http(s.up,"POST" if path=="/commit" else "GET",path,headers,timeout)

@contextmanager
def fixture(path, mutant):
    s=State(path,mutant)
    servers=[]
    try:
        for handler in [Dependency,Gateway]:
            server=ThreadingHTTPServer(("127.0.0.1",0),handler)
            server.daemon_threads=False
            server.state=s
            worker=threading.Thread(target=server.serve_forever,kwargs={"poll_interval":.04},daemon=True)
            worker.start()
            servers.append(server)
            if handler is Dependency:
                s.up=server.server_port
        yield s,servers[-1].server_port
    finally:
        s.allow_probe.set()
        for server in reversed(servers):
            server.shutdown()
            server.server_close()
        s.db.close()
        s.events.close()
