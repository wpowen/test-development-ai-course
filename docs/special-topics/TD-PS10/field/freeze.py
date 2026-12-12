"""Select applicable cases, expand each approved configuration, then freeze an execution round."""
import csv
import hashlib
import io
import json
import sys
from pathlib import Path
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
import run_plan

def freeze(file,out):
    data=file.read_bytes()
    p=json.loads(data)
    fields=("候选版本","需求标识","环境","目标与对照","测试负责人","撤障人及替补","独立判据来源与确认人","允许时段和自动撤障时间",
            "必要结果和禁止影响","分段期限与资源释放宽限","重试层级及次数总额","优先级与限额算法","允许降级和授权边界",
            "正常与峰值到达率","样本量与重复轮次","分组时延与成功率","停止条件与撤障命令","恢复目标与起止时刻",
            "稳定窗宽与连续窗数","资源与积压上限","最终对账时点","清理与回退","签核记录")
    def known(v):
        return isinstance(v,str) and v.strip() and v.strip().lower() not in ("-","未填","待定","tbd","待填写","...","待补","无")
    bad=[k for k in fields if not known(p.get(k))]
    if bad:
        raise ValueError("缺少现场约定  "+"、".join(bad))
    cfg=p["配置清单"]
    if not isinstance(cfg,list) or not cfg or not all(known(x) for x in cfg) or len(set(cfg))!=len(cfg):
        raise ValueError("配置清单须含互不重复的配置名称及摘要")
    matrix=(here/"cases.csv").read_bytes()
    cases=list(csv.DictReader(io.StringIO(matrix.decode("utf-8-sig"))))
    if not cases or len(set(r["编号"] for r in cases))!=len(cases):
        raise ValueError("用例表为空或编号重复")
    omitted=[]
    buf=io.StringIO(newline="")
    w=csv.writer(buf)
    w.writerow(run_plan.PLAN)
    sha=hashlib.sha256(data).hexdigest()
    for r in cases:
        area=r["适用能力"]
        if area!="基础":
            why=p["能力取舍"].get(area,"")
            if why!="纳入":
                if not why.startswith("不适用，") or not known(why[4:]):
                    raise ValueError(area+" 须填纳入或不适用及理由")
                omitted.append([r["编号"],area,why])
                continue
        k=r["编号"]
        for label in cfg:
            w.writerow([p["候选版本"],p["需求标识"],"风险-"+k,"TD-PS10",k,label,p["环境"],
                r["前置"]+"。按现场约定 "+sha[:12]+" 执行",r["操作"],r["独立预期"],r["禁止结果"],
                r["观察位置"],p["允许时段和自动撤障时间"]+"，各项期限见现场约定",p["清理与回退"],p["测试负责人"]])
    baseline=buf.getvalue().encode("utf-8-sig")
    run_plan.plan_cases(baseline)
    if out.exists():
        raise ValueError("请使用未占用的轮次目录")
    out.mkdir()
    (out/"approved.json").write_bytes(data)
    (out/"cases.csv").write_bytes(matrix)
    with (out/"excluded.csv").open("x",encoding="utf-8-sig",newline="") as f:
        c=csv.writer(f);c.writerow(["编号","能力","理由"]);c.writerows(omitted)
    (out/"inputs.sha256").write_text(sha+"  approved.json\n"+hashlib.sha256(matrix).hexdigest()+"  cases.csv\n",encoding="ascii")
    (out/"plan.csv").write_bytes(baseline)
    run_plan.prepare(out/"plan.csv",out/"records")
if __name__=="__main__":
    try:
        if len(sys.argv)!=3:
            raise ValueError("用法  python3 -B field/freeze.py 现场约定.json 新轮次目录")
        freeze(Path(sys.argv[1]),Path(sys.argv[2]))
    except (KeyError,OSError,ValueError,TypeError,AttributeError,csv.Error) as e:
        print(e,file=sys.stderr)
        sys.exit(2)
