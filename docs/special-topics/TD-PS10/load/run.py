"""Local-only HTTP mixed workload. See README for the acceptance policy."""
import argparse
from collections import Counter
from contextlib import contextmanager
from datetime import datetime, timezone
from hashlib import sha256
from http.client import HTTPConnection
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import math
import os
from pathlib import Path
import shutil
import subprocess
import sys
import threading
import time

HERE = Path(__file__).resolve().parent
RATES = {'baseline': 4, 'pressure': 40, 'recovery': 4}
LANES = ['critical', 'low']
CAP = {'critical': 1, 'low': 2}
SERVICE = {'critical': .030, 'low': .120}


def save(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2)+'\n', encoding='utf8')


class LocalServer(ThreadingHTTPServer):
    request_queue_size = 64
    daemon_threads = False


@contextmanager
def serve(handler):
    with LocalServer(('127.0.0.1', 0), handler) as server:
        thread = threading.Thread(target=server.serve_forever, kwargs={'poll_interval': .05})
        thread.start()
        try:
            yield server.server_port
        finally:
            server.shutdown()
            thread.join()


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def reply(self, status, rid):
        body = rid.encode()
        self.send_response(status)
        if status == 429:
            self.send_header('Retry-After', '1')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def collect(folder, k6, mode):
    folder.mkdir()
    lock = threading.Lock()
    slots = Counter({lane: 0 for lane in LANES})
    events = []
    def record(rid, event):
        events.append(dict(id=rid, event=event, ts_ms=time.time_ns()//1000000, active=dict(slots)))

    class Dependency(Handler):
        def do_GET(self):
            rid = self.path[1:]
            with lock:
                record(rid, 'downstream')
            time.sleep(SERVICE[rid.split('_')[1]])
            self.reply(200, rid)

    class Gateway(Handler):
        def do_GET(self):
            rid = self.path[1:]
            lane = rid.split('_')[1]
            with lock:
                full = slots[lane] >= CAP[lane] if mode=='isolated' else sum(slots.values()) >= 3
                if not full:
                    slots[lane] += 1
                record(rid, 'reject' if full else 'admit')
            if full:
                self.reply(429, rid)
                return
            conn = HTTPConnection('127.0.0.1', downstream, timeout=.8)
            try:
                conn.request('GET', '/'+rid)
                r = conn.getresponse()
                body = r.read().decode()
                status = r.status
            except OSError:
                status, body = 503, 'error'
            finally:
                conn.close()
                with lock:
                    slots[lane] -= 1
                    record(rid, 'release')
            self.reply(status, body)

    (folder/'config.json').write_text('{}\n')
    with serve(Dependency) as downstream, serve(Gateway) as port:
        args = [str(k6), 'run', '--no-usage-report', '--address=', '--quiet', '--log-format','raw',
                '--config','config.json','--console-output','client.log','--env','PORT='+str(port),
                str(HERE/'mix.js')]
        supplied = {k: v for k,v in os.environ.items() if k in ('PATH','HOME','TMPDIR','SystemRoot')}
        result = subprocess.run(args,cwd=folder,timeout=35,env=supplied,capture_output=True,text=True)
    (folder/'k6.log').write_text(result.stdout+result.stderr, encoding='utf8')
    (folder/'server.jsonl').write_text(''.join(json.dumps(e)+'\n' for e in events), encoding='utf8')
    save(folder/'run.json',dict(mode=mode,exit=result.returncode,final_active=dict(slots),
                                 completed_utc=datetime.now(timezone.utc).isoformat(timespec='seconds')))


def lines(path):
    return [json.loads(s) for s in path.read_text(encoding='utf8').splitlines() if s.strip()]


def p95(rows):
    ok = sorted(r["ms"] for r in rows if r['echo'])
    return ok[math.ceil(.95*len(ok))-1] if ok else None


def verify(folder):
    raw = lines(folder/'client.log')
    events = lines(folder/'server.jsonl')
    run = json.loads((folder/'run.json').read_text())
    k6 = json.loads((folder/'k6.json').read_text())
    counters = {k:int(k6[k]['values']['count']) for k in ('iterations','http_reqs','dropped_iterations')}
    errors, violations, phases = [], [], {}
    def require(condition, reason, integrity=False):
        if not condition:
            (errors if integrity else violations).append(reason)
    require(run['mode']==folder.name, '运行目录与策略不符',True)
    require(all(r['id']==f"{r['phase']}_{r['lane']}_{r['seq']}" for r in raw),
            '请求编号无法与场景对应',True)
    keys = Counter(r['id'] for r in raw)
    expected = 5*sum(10+rate for rate in RATES.values())
    require(len(raw)==len(keys)==expected, '样本数或请求编号不符', True)
    require(counters==dict(iterations=expected,http_reqs=expected,dropped_iterations=0),
            '计划负载未完整发出或执行',True)
    reject = Counter(e['id'] for e in events if e['event']=='reject')
    admit = Counter(e['id'] for e in events if e['event']=='admit')
    deps = Counter(e['id'] for e in events if e['event']=='downstream')
    release = Counter(e['id'] for e in events if e['event']=='release')
    require(admit+reject==keys and admit==release, '网关接入与客户端记录不一致或未释放',True)
    require(not (set(reject)&set(deps)), '拒绝后仍进入依赖')
    require(admit==deps, '已接纳请求未逐一匹配下游')
    require(all((r['echo'] and r['id'] in admit) or (r['status']==429 and r['id'] in reject and
                r['retry_after']=='1') for r in raw), '错误响应、回显或重试提示异常')
    require(all(v==0 for v in run['final_active'].values()), '结束后仍有占用')
    peak = {lane:max(e['active'][lane] for e in events) for lane in LANES}
    max_total = max(sum(e['active'].values()) for e in events)
    require(max_total<=3,'并发超过总槽位')
    if run['mode']=='isolated':
        require(all(peak[lane]<=CAP[lane] for lane in LANES),'超出各自池限制')
    for event in events:
        if event['event']!='reject':
            continue
        lane = event['id'].split('_')[1]
        busy = event['active']
        full = busy[lane]==CAP[lane] if run['mode']=='isolated' else sum(busy.values())==3
        require(full,'槽位未满却返回了限流')
    for phase,low_rate in RATES.items():
        phases[phase] = {}
        for lane in LANES:
            rows=[r for r in raw if r['phase']==phase and r['lane']==lane]
            total = 5*(10 if lane=='critical' else low_rate)
            successes = sum(r['echo'] for r in rows)
            limited = sum(r['status']==429 for r in rows)
            label = phase+'/'+lane
            require({r['seq'] for r in rows}==set(range(total)),label+' 计划与实发不符',True)
            require(all(abs(r['offset']-r['seq']*5000/total)<=100 for r in rows),
                    label+' 到达偏差超过 100 ms',True)
            phases[phase][lane] = dict(planned=total, sent=len(rows),completed=sum(bool(r['status']) for r in rows),
                dropped=total-len(rows),status=dict(Counter(str(r['status']) for r in rows)),p95_ok_ms=p95(rows))
            if lane=='critical':
                require(successes==total,label+' 关键读被拒或回显错误')
                require(successes>0 and p95(rows)<=100,label+' 关键读 P95 超过 100 ms 或无成功样本')
            elif phase=='pressure':
                require(0<limited<total and limited+successes==total,'压力期应有低优请求受限且保有成功服务')
            elif phase=='baseline':
                require(successes==total,'基线低优请求未全部成功')
            else:
                stable=[r for r in rows if r['seq']>=low_rate]
                require(len(stable)==4*low_rate and all(r['echo'] for r in stable),'恢复稳定期低优未全部成功')
    t0=min(r['started']-r['offset'] for r in raw if r['phase']=='recovery')
    end=max(e['ts_ms'] for e in events if e['event']=='release' and e['id'].startswith('pressure_'))
    require(end-t0<=1000,'撤压 1 秒后仍有压力期请求占用')
    require(run['exit'] in (0,99),'k6 运行异常',True)
    if run['exit']==99:
        violations.append('k6 原生阈值未通过')
    return dict(mode=run['mode'], result='INVALID' if errors else 'FAIL' if violations else 'PASS',
                errors=errors,violations=violations,k6_exit=run['exit'],counters=counters,phases=phases,
                accepted=sum(admit.values()),rejected=sum(reject.values()),downstream=sum(deps.values()),
                rejected_reaching_downstream=len(set(reject)&set(deps)),peak=peak,peak_total=max_total,
                last_pressure_release_ms_from_recovery_start=end-t0, final_active=run['final_active'])


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=Path)
    parser.add_argument('--k6',default='k6')
    parser.add_argument('--verify', action='store_true')
    options=parser.parse_args()
    folder=options.folder.resolve()
    hashes = {f:sha256((HERE/f).read_bytes()).hexdigest() for f in ('run.py','mix.js')}
    if options.verify:
        if json.loads((folder/'build.json').read_text())['source_sha256'] != hashes:
            sys.exit('源文件与执行轮次不同，无法复核')
    else:
        k6=shutil.which(options.k6)
        if not k6:
            parser.error('找不到 k6，请用 --k6 指定 k6 v1.4.2 可执行文件')
        k6=Path(k6).resolve()
        version=subprocess.check_output([str(k6),'version'],text=True).strip()
        if not version.startswith('k6 v1.4.2 '):
            parser.error('本实验锁定 k6 v1.4.2，实测版本为 '+version)
        folder.mkdir(parents=True,exist_ok=False)
        save(folder/'build.json',dict(k6=version,python=sys.version.split()[0],
             source_sha256=hashes))
        for mode in ('isolated','shared'):
            collect(folder/mode,k6,mode)
    result={mode:verify(folder/mode) for mode in ('isolated','shared')}
    print(json.dumps(result,ensure_ascii=False,indent=2))
    if options.verify:
        if result!=json.loads((folder/'summary.json').read_text()):
            sys.exit('结果与原始摘要不一致')
    else:
        save(folder/'summary.json',result)
    if result['isolated']['result']!='PASS' or result['shared']['result']!='FAIL' or not any(
            '关键读被拒' in x for x in result['shared']['violations']):
        sys.exit('隔离组未通过、证据无效，或共享组未重现关键读受损，不可宣称结果成立')


if __name__=='__main__':
    main()
