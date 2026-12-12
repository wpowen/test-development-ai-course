"""Offline checks over captured events and a separately queried commit ledger. No service imports."""
import csv
import hashlib
import json
import sqlite3
import sys
from collections import Counter,defaultdict
from pathlib import Path

def verify(path):
    rows = [json.loads(line) for line in (path/"events.jsonl").read_text(encoding="utf8").splitlines()]
    assert rows[-1]["event"] == "complete", "观测提前结束"
    events = defaultdict(list)
    for r in rows:
        events[(r["id"],r["event"])].append(r)
    def seen(uid,key):
        return events[uid,key]
    def one(uid,key="client"):
        assert len(seen(uid,key))==1,(uid,key,"证据条数不为 1")
        return seen(uid,key)[0]
    def many(k,event):
        return [r for r in rows if r["id"].startswith(k+"-") and r["event"]==event]
    def codes(k):
        return [r["status"] for r in many(k,"client")]
    def pairs(k,name):
        return Counter((r["id"],r["n"]) for r in many(k,name))
    db=sqlite3.connect((path/"ledger.sqlite").resolve().as_uri()+"?mode=ro",uri=True)
    ledger=db.execute("select op,request,committed_ms from journal order by committed_ms").fetchall()
    db.close()
    checks={}
    def test(k,ok,msg):
        sent=many(k,"send")
        ids=Counter(r["id"] for r in sent)
        assert ids and ids==Counter(r["id"] for r in many(k,"client"))==Counter(r["id"] for r in many(k,"ingress")), k+" 入口链路不完整"
        assert all(n==1 for n in ids.values()),"重复请求标识"
        assert pairs(k,"attempt")==pairs(k,"start")==pairs(k,"finish"),k+" 尝试或资源记录缺失"
        checks[k]={"pass":bool(ok),"observed":msg,"clients":len(sent),"downstream":len(many(k,"start"))}
    times=sorted(r["elapsed_ms"] for r in many("B01","client"))
    test("B01",codes("B01")==[200]*30 and len(many("B01","start"))==30 and times[28]<=80,
         "正常读 %d/30 成功，P50 %.2f ms，P95 %.2f ms，最大 %.2f ms"%(codes("B01").count(200),times[14],times[28],times[-1]))
    u="T01-a"
    d=one(u,"decision")
    duration=one(u)["elapsed_ms"]
    release=one(u,"finish")["ms"]-one(u,"start")["deadline_ms"]
    test("T01",codes("T01")==[504] and 100<=duration<=215 and not d["retry"] and d["left_ms"]<150+d["wait_ms"]
         and len(seen(u,"cancel"))==1 and 0<=release<=50 and len(seen(u,"start"))==1,
         "HTTP %d，%.2f ms，1 次调用，子期限后 %.2f ms 结束"%(one(u)["status"],duration,release))
    for k,want,up in [("T02",200,[503,200]),("T03",503,[503,503])]:
        u=k+"-a"
        a=one(u,"decision")
        delta=seen(u,"attempt")[1]["ms"]-a["ms"]
        status=[e["status"] for e in seen(u,"emit")]
        test(k,codes(k)==[want] and status==up and len(seen(u,"start"))==2 and one(u)["elapsed_ms"]<=320
             and 20<=a["wait_ms"]<=40 and delta>=a["wait_ms"]-.1 and a["left_ms"]>=150+a["wait_ms"],
             "下游 %s，等待 %.2f ms，入口 %d，耗时 %.2f ms"%(status,delta,one(u)["status"],one(u)["elapsed_ms"]))
    attempts=Counter(r["id"] for r in many("T05","start"))
    test("T05",codes("T05")==[503]*10 and sorted(attempts.values())==[1]*7+[2]*3 and all(r["elapsed_ms"]<=320 for r in many("T05","client")),
         "10 个原始读，%d 次下游尝试，放大 %.2f 倍"%(sum(attempts.values()),sum(attempts.values())/10))
    th=one("L02-a")
    test("L02",th["status"]==429 and th["retry_after"]=="1" and len(many("L02","start"))==1
         and not one("L02-a","decision")["retry"] and th["elapsed_ms"]<=320,
         "HTTP %d，Retry-After %s 秒，%d 次下游尝试"%(th["status"],th["retry_after"],len(many("L02","start"))))
    q=codes("L01")
    test("L01",q==[200]*4+[429,200,200] and one("L01-4")["retry_after"]=="1" and not seen("L01-4","attempt") and len(many("L01","start"))==6
         and one("L01-b","ingress")["tenant"]=="B" and one("L01-reset","send")["ms"]>=one("L01-4")["ms"]+1000,
         "A 前五次 %s，同窗 B 返回 %d，等待后 A 返回 %d"%(q[:5],q[5],q[6]))
    fresh=[r["body"] for r in many("D01","client")]
    test("D01",fresh==[dict(result="degraded",source="cache",age_s=x,tenant="A",value="A-17") for x in [29,30]]
         and codes("D01")==[200,200] and [r["status"] for r in many("D01","emit")]==[503,503],
         "缓存 29 / 30 秒，均标记为 "+str([r.get("result") for r in fresh]))
    for k,expected,state,hits in [("D02",503,"stale",1),("D03",403,"denied",0),("D04",503,"unavailable",1)]:
        c=many(k,"client")[0]
        test(k,c["status"]==expected and c["body"]=={"result":state} and len(many(k,"start"))==hits,
             "HTTP %s，%s，下游 %s 次"%(c["status"],c["body"]["result"],len(many(k,"start"))))
    changes=many("R01","transition")
    seq=[r["to"] for r in changes]
    test("R01",seq==["open","half_open","open","half_open","closed"] and len(many("R01","start"))==6 and
         all(changes[j+1]["ms"]-changes[j]["ms"]>=200 for j in (0,2)) and
         all(one("R01-"+u)["body"]=={"result":"protected"} and not seen("R01-"+u,"start") for u in ("shed","shed2","extra")) and
         one("R01-probe","start")["ms"]<one("R01-extra")["ms"]<one("R01-probe","finish")["ms"]
         and one("R01-probe")["status"]==one("R01-normal")["status"]==200 and codes("R01").count(503)==7,
         " → ".join(seq)+"，%d 次本地拒绝"%len(many("R01","shed")))
    windows=many("R02","window")
    queued=[r["body"]["queued"] for r in many("R02","client") if r["status"]==202]
    posted=[op for op,rid,_ in ledger if rid.startswith("R02-")]
    last=12
    valid=True
    for i,w in enumerate(windows):
        u="R02-cycle-%02d"%i
        actual=one(u)["body"]["drained"]
        valid &= len(actual)==w["done"]<=w["limit"] and w["pending"]==last+w["admitted"]-len(actual)
        valid &= actual==[op for op,rid,_ in ledger if rid==u]
        last=w["pending"]
    elapsed=windows[-1]["ms"]-one("R02-worker","withdraw")["ms"]
    levels=[w["limit"] for w in windows]
    backlog=[w["pending"] for w in windows]
    test("R02",valid and one("R02-off")["status"]==503 and one("R02-off")["body"]["pending"]==12 and
         levels==[1,1,2]+[4]*(len(windows)-3) and backlog[0]==13 and windows[0]["action"]=="hold" and
         backlog[-3:]==[0,0,0] and all(w["done"]>=1 and w["admitted"]==1 for w in windows[-3:]) and
         len(queued)==len(set(queued)) and posted==queued and elapsed<=4000,
         "队列 12 → "+" → ".join(map(str,backlog))+"，%d 项逐笔入账，撤障后 %.0f ms 达到连续三窗稳定"%(len(posted),elapsed))
    entry=one("T04-submit")
    records=[x for x in ledger if x[1]=="T04-submit"]
    writes=many("T04","start")
    test("T04",entry["status"]==504 and entry["body"]=={"result":"unknown"} and entry["elapsed_ms"]<=320 and
         [v[0] for v in records]==["op-1"] and len(writes)==1 and records[0][2]<entry["ms"]<one("T04-submit","emit")["ms"] and
         all(one("T04-"+u)["body"]=={"count":1} for u in ("query","final")) and one("T04-final","send")["ms"]>one("T04-submit","finish")["ms"],
         "入口 %d，原键查询 %d 条，按请求查账 %d 条，实际写入键 %s"%(entry["status"],one("T04-query")["body"]["count"],len(records),[x[0] for x in records]))
    planned=[r["用例编号"] for r in csv.DictReader((path/"baseline.csv").open(encoding="utf-8-sig"))]
    assert sorted(planned)==sorted(checks),"计划与实跑不符"
    return checks

if __name__=="__main__":
    folder=Path(sys.argv[1])
    try:
        if not __debug__:
            raise ValueError("请勿用 -O 运行校验器")
        for line in (folder/"sha256.txt").read_text().splitlines():
            digest,name=line.split("  ")
            if hashlib.sha256((folder/name).read_bytes()).hexdigest()!=digest:
                raise ValueError("证据变更 "+name)
        result=verify(folder)
        if result!=json.loads((folder/"checks.json").read_text(encoding="utf8")):
            raise ValueError("复算与报告不符")
        print(json.dumps(result,ensure_ascii=False,indent=2))
        sys.exit(int(any(not r["pass"] for r in result.values())))
    except (AssertionError,OSError,ValueError,IndexError,KeyError,sqlite3.Error) as e:
        print("证据不足或不一致",e,file=sys.stderr)
        sys.exit(2)
