"""Read-only local review. Checks the shipped evidence, never performs network calls."""
import csv
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import shutil

ROOT=Path(__file__).resolve().parent

def require(value,why):
    if not value:
        raise ValueError(why)

def call(args,rc=0):
    proc=subprocess.run([sys.executable,"-B",*args],cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.PIPE,
                        encoding="utf8",errors="replace",timeout=30)
    require(proc.returncode==rc," ".join(map(str,args))+" 返回 "+str(proc.returncode)+"  "+proc.stderr[-240:])
    return proc.stdout

def read(path):
    return json.loads(path.read_text(encoding="utf8"))

def verify():
    files=(ROOT/"SHA256SUMS").read_text(encoding="utf8").splitlines()
    require(files,"摘要为空")
    for line in files:
        digest,name=line.split("  ",1)
        file=(ROOT/name).resolve()
        require(ROOT in file.parents and file.is_file() and hashlib.sha256(file.read_bytes()).hexdigest()==digest,
                "交付原件不一致，检查 "+name)
    print("原件摘要匹配",len(files),"份")
    runs=set()
    for name,failed in [("round-01",[]),("negative-01",["T04"]),("round-02",[])]:
        directory=ROOT/"lab"/name
        for filename,digest in read(directory/"run.json")["source"].items():
            require(hashlib.sha256((directory.parent/filename).read_bytes()).hexdigest()==digest,"实验源码与本轮不匹配")
        actual=json.loads(call(["lab/check.py",directory],int(bool(failed))))
        require(len(actual)==14 and [k for k in actual if not actual[k]["pass"]]==failed,name+" 判定不一致")
        batch=read(directory/"manifest.json")["轮次标识"]
        require(batch not in runs,"轮次复用")
        runs.add(batch)
        with (directory/"results.csv").open(encoding="utf-8-sig",newline="") as f:
            rows=list(csv.DictReader(f))
        for row in rows:
            k=row["用例编号"]
            require(row["实际结果"]==actual[k]["observed"] and row["结论"]==("失败" if k in failed else "通过"),
                    name+" 结果记录与原始事件不一致")
        with tempfile.TemporaryDirectory() as t:
            copy=Path(t)/"records"
            shutil.copytree(directory,copy)
            call(["run_plan.py","report",copy],int(bool(failed)))
        print(name,"符合预期，失败项",failed or "无")
    mixed=json.loads(call(["load/run.py","load/evidence","--verify"]))
    for mode in ("isolated","shared"):
        m=mixed[mode]
        print(mode,m["result"],"压力窗关键读",m["phases"]["pressure"]["critical"]["status"])
    network=json.loads(call(["network/probe.py","network/evidence","--verify"]))
    print("网络代理",network["result"],"基线",network["baseline_ok"],"超时",len(network["read_timeout_ms"]),"恢复",network["recovery_ok"])
    for case in ("stream", "fallback", "recovery"):
        result=json.loads(call([case+"/run.py",case+"/evidence","--verify"]))
        require(result["result"]=="PASS",case+" 复算不通过")
        print(case,"原始请求与判定一致")
    call(["recovery/self_test.py","recovery/evidence"])
    call(["quota/check.py","quota/good.csv"])
    mismatch=call(["quota/check.py","quota/bad.csv"],1)
    for label in ("误放","误拒","拒绝后仍调用下游"):
        require(label in mismatch,"未检出"+label)
    print("连续令牌桶的三项偏差、两种过早回流均已识别。")
    print("仅复核本地记录。现场业务仍需另行验收。")

if __name__=="__main__":
    try:
        verify()
    except (OSError,KeyError,ValueError,subprocess.SubprocessError) as e:
        print("复核未通过，请查证据和运行环境。",e,file=sys.stderr)
        sys.exit(2)
