"""Run an isolated, bounded reference exercise. Never targets a supplied hostname."""
import argparse
import csv
import hashlib
import json
import platform
import sys
import threading
import time
from pathlib import Path
from datetime import datetime,timezone
from service import fixture,request_http,now
import check
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent))
import run_plan

def exercise(s, port):
    def req(uid, path="/read", fault="ok", **kw):
        headers={"X-ID":uid,"X-Fault":fault,**{"X-"+k:v for k,v in kw.items()}}
        s.record("send",uid,headers=headers)
        start=now()
        status,body,wait=request_http(port,"POST" if path in ("/write","/accept","/batch") else "GET",path,headers)
        s.record("client",uid,status=status,body=body,retry_after=wait,elapsed_ms=round(1000*(now()-start),3))
        return body
    for i in range(30):
        req("B01-"+str(i))
    req("T01-a","/short","slow")
    req("T02-a","/retry","once")
    req("T03-a","/retry","down")
    for i in range(10):
        req("T05-"+str(i),"/budget","down")
    req("L02-a","/retry","throttle")
    for i in range(5):
        req("L01-"+str(i),"/quota")
    req("L01-b","/quota",Tenant="B")
    time.sleep(1.04)
    req("L01-reset","/quota")
    req("D01-fresh","/optional","down",Age="29")
    req("D01-edge","/optional","down",Age="30")
    req("D02-old","/optional","down",Age="31")
    req("D03-foreign","/optional","down",Age="1",Tenant="B")
    req("D04-required","/required","down")
    for i in range(3):
        req("R01-f"+str(i),"/breaker","down")
    req("R01-shed","/breaker")
    time.sleep(.225)
    req("R01-reopen","/breaker","down")
    req("R01-shed2","/breaker")
    time.sleep(.225)
    t=threading.Thread(target=req,args=("R01-probe","/breaker","probe"))
    t.start()
    if not s.in_probe.wait(.5):
        raise RuntimeError("半开探测没有到达依赖")
    try:
        req("R01-extra","/breaker")
    finally:
        s.allow_probe.set()
        t.join()
    req("R01-normal","/breaker")
    # Driver controls how many jobs may be consumed in each 250 ms window.
    def add():
        nonlocal submitted
        op="job-%02d"%submitted
        req("R02-add-%02d"%submitted,"/accept",Operation=op)
        submitted+=1
    submitted=0
    for _ in range(12):
        add()
    req("R02-off","/batch",Batch="4")
    s.worker_up=True
    start=now()
    s.record("withdraw","R02-worker")
    level=1
    last=12
    stable=0
    for tick in range(20):
        quota=level
        arrivals=2 if tick==0 else (0 if tick==1 else 1)
        for j in range(arrivals):
            add()
        body=req("R02-cycle-%02d"%tick,"/batch",Batch=str(quota))
        left=body["pending"]
        if left>last:
            action="hold"
        elif level<4:
            level*=2
            action="raise"
        else:
            action="keep"
        last=left
        stable=stable+1 if left==0 and quota==4 and len(body["drained"])>=arrivals else 0
        time.sleep(max(0,start+.25*(tick+1)-now()))
        s.record("window","R02-worker",tick=tick,admitted=arrivals,limit=quota,
                 pending=left,done=len(body["drained"]),action=action,stable=stable)
        if stable==3:
            break
    # A committed write can have no timely acknowledgement. Reconcile using its original ID.
    req("T04-submit","/write","late",Operation="op-1")
    req("T04-query","/lookup",Operation="op-1")
    time.sleep(.32)
    req("T04-final","/lookup",Operation="op-1")
    s.record("complete","_run")

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("folder",type=Path)
    ap.add_argument("--mutant",action="store_true",help="启用换键重发缺陷，仅用于反证")
    args=ap.parse_args()
    out=args.folder
    plan=HERE/("negative.csv" if args.mutant else "plan.csv")
    run_plan.prepare(plan,out)
    meta={"version":"gw-1.0"+("-mutant" if args.mutant else ""),
          "date":datetime.now(timezone.utc).isoformat(),"python":platform.python_version(),
          "source":{name:hashlib.sha256((HERE/name).read_bytes()).hexdigest()
                    for name in ("service.py","run.py","check.py",plan.name)}}
    (out/"run.json").write_text(json.dumps(meta,indent=2),encoding="utf8")
    with fixture(out,args.mutant) as (s,port):
        exercise(s,port)
    verdicts=check.verify(out)
    (out/"checks.json").write_text(json.dumps(verdicts,ensure_ascii=False,indent=2),encoding="utf8")
    rows=list(csv.reader((out/"results.csv").read_text(encoding="utf-8-sig").splitlines()))
    with (out/"results.csv").open("w",encoding="utf-8-sig",newline="") as file:
        w=csv.writer(file)
        w.writerow(rows[0])
        for row in rows[1:]:
            batch,k,cfg=row[:3]
            v=verdicts[k]
            w.writerow([batch,k,cfg,meta["version"],cfg,"loopback",batch,"Python 自动验证",
                        v["observed"],"checks.json#"+k+" / events.jsonl / ledger.sqlite",
                        "通过" if v["pass"] else "失败","" if v["pass"] else "LAB-"+k])
    status=run_plan.report(out)
    with (out/"sha256.txt").open("w",encoding="ascii") as f:
        for name in ["baseline.csv","manifest.json","run.json","events.jsonl","ledger.sqlite","checks.json","results.csv"]:
            f.write(hashlib.sha256((out/name).read_bytes()).hexdigest()+"  "+name+"\n")
    return status

if __name__=="__main__":
    sys.exit(main())
