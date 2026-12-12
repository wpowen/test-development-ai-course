"""Build standalone, offline-replayable technical plans. Only reads local sources."""
import csv
import io
import json
import re
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

import drill_reader as reader
import drill_runner as lab
from run_plan import PLAN

ROOT = Path("docs/drills")
BASE = reader.BASE + "technical-plans/"


def csv_bytes(rows):
    stream = io.StringIO(newline="")
    writer = csv.writer(stream, quoting=csv.QUOTE_ALL)
    for row in rows:
        writer.writerow(["'" + text if text.lstrip().startswith(("=", "+", "-", "@")) else text for text in row])
    return stream.getvalue().encode("utf-8-sig")


def bundle(topic, inputs):
    data = io.BytesIO()
    with ZipFile(data, "w") as output:
        for name, value in sorted(inputs.items()):
            output.writestr(ZipInfo(topic + "/" + name), value, compress_type=ZIP_DEFLATED)
    return data.getvalue()


def readme(topic, method, f):
    first = next(iter(f["FAULTS"]))
    return f"""# {topic}　{method["title"]}

[完整方案](plan.html) · [Markdown](plan.md) · [用例清单](field/cases.csv) · [实跑报告](evidence/report.md) · [对照数据](evidence/study.json)

## {f["TITLE"]}

{reader.RUN_NOTE} 请勿修改原件或向原始记录目录添加文件。实验以合成输入执行，不调用外部服务或真实设备。

~~~sh
{reader.START}
~~~

{reader.RESULT_NOTE}

~~~sh
python3 -B lab.py check trial-01/{first}.json
~~~

最后一条应返回 1。对照 evidence/report.md 复查命中位置。experiment.py 保存被测过程与独立判断，可另取副本修改。每轮实验目录有单独摘要，核查前保留原件。摘要用于发现改动，无法证明来源或替代签认。

## 使用真实项目记录

1. 阅读 plan.html 中的现场用例，执行 `{reader.INIT}`。{reader.PLAN_NOTE}
2. 在本目录运行 `{reader.PROJECT}`。
3. {reader.REPORT_NOTE} 运行 `{reader.REPORT}`。0 表示所列记录齐全且通过，1 表示发现失败，2 表示有未决项或输入不完整。查 project-01/report.md。
4. 本篇还带一项独立的现场检查。先执行 `{reader.FOCUS}`。{reader.FORMAT_NOTE} 执行 `{reader.COMPARE}`。该项检查的适用范围见 plan.md 中的“{method["focus"]["title"]}”。

项目资料只留在授权目录。遇到影响超出隔离范围、权限扩大或主观测点中断时，停止改变条件，通知责任人，并保留最后一个可证明的状态。
""".encode()


def validate(topic, f):
    for name, widths in [("GUIDE", (2,3)), ("SOURCES",(3,)), ("ROUTE",(2,)), ("CASES",(6,))]:
        rows = f[name]
        if not rows or any(len(r) not in widths or not all(isinstance(v,str) and v.strip() for v in r) for r in rows):
            raise ValueError(f"{topic} {name} 字段缺失")
    if len(f["FAULTS"]) < 2 or not all(re.fullmatch("[a-z][a-z0-9_]*", k) and
            k not in {"normal","missing","recovery","study","report","manifest"} and len(v)==2 for k,v in f["FAULTS"].items()):
        raise ValueError(topic + " 故障定义不完整")
    if any(not s[1].startswith("https://") for s in f["SOURCES"]):
        raise ValueError(topic + " 资料链接无效")


def documents(site, topic, m):
    plans = site / "technical-plans"
    path = ROOT / (topic + ".py")
    f = lab.load(path)
    validate(topic, f)
    workbench = path.with_suffix(".html")
    if workbench.exists():
        f["workbench"] = workbench.read_text(encoding="utf8")
    raw, results = lab.artifacts(f)
    if any(r["expected"] != r["code"] or (k != "missing" and r["gaps"]) for k,r in results.items()):
        raise ValueError(f"{topic} 实跑与预期不符 {results}")
    wide = (plans / "figures" / (topic + ".svg")).read_text(encoding="utf8")
    html = reader.render(topic, m, f, wide, raw, results)
    offline = reader.render(topic, m, f, wide, raw, results, online=False)
    cases, scope, draft = [], [], []
    for i, row in enumerate(f["CASES"], 1):
        title, condition, step, observation, expected, clean = row
        code = f"{topic}-C{i:02}"
        cases.append([code, *row])
        scope.append([code, title, "", "", "", ""])
        draft.append(["", "", "", topic, code, "", "", condition, step, expected, "", observation, "", clean, ""])
    resources = {
        "plan.html": offline,
        "plan.md": reader.markdown(topic, m, f, results, json.loads(raw["study.json"])),
        "README.md": readme(topic, m, f),
        "experiment.py": path.read_bytes(),
        "lab.py": Path("scripts/drill_runner.py").read_bytes(),
        "focus.py": (plans / "checks" / (topic + ".py")).read_bytes(),
        "run_plan.py": Path("scripts/run_plan.py").read_bytes(),
        "assets/method.svg": wide.encode(),
        "field/plan.csv": csv_bytes([PLAN, *draft]),
        "field/scope.csv": csv_bytes([["编号","场景","是否适用","范围及取舍理由","复核人","复核日期"], *scope]),
        "field/cases.csv": csv_bytes([["编号", *reader.FIELDS], *cases]),
        "field/references.csv": csv_bytes([["资料","链接","采纳依据"], *reader.sources(m, f)]),
        **{"evidence/" + key: value for key,value in raw.items()},
    }
    if "workbench" in f:
        resources["assets/workbench.html"] = f["workbench"].encode()
    resources["manifest.json"] = lab.encode({k:lab.digest(value) for k,value in resources.items()})
    return html, bundle(topic, resources), cases, f


def publish(site, index):
    data = site / "drill-input.json"
    methods = json.loads(data.read_bytes())
    expected = {p["id"] for p in index["pages"]} - {"TD-PS10"}
    actual = {path.stem for path in ROOT.glob("TD-*.py")}
    if actual != expected:
        raise ValueError("实验与专题不一致 " + str(sorted(expected ^ actual)))
    catalog = [["专项","方法编号","测试方法","编号", *reader.FIELDS, "完整方案","执行包"]]
    sources = [["方法编号","实验","资料","链接","采纳依据"]]
    published = {}
    faults = 0
    for page in index["pages"]:
        topic = page["id"]
        if topic == "TD-PS10":
            with ZipFile("docs/special-topics/TD-PS10-v2.zip") as z:
                items = list(csv.reader(io.StringIO(z.read("TD-PS10/field/cases.csv").decode("utf-8-sig"))))[1:]
                cases = [[key, name, condition, step, location, yes + "。禁止出现" + no, again]
                         for key, _, name, condition, step, yes, no, location, again in items]
        else:
            html, archive, cases, f = documents(site, topic, methods[topic])
            published[topic + ".html"] = html
            published[topic + ".zip"] = archive
            faults += len(f["FAULTS"])
            sources.extend([[topic,f["TITLE"],*row] for row in f["SOURCES"]])
        catalog.extend([[page["moduleId"],topic,page["title"],*row,BASE+topic+".html",BASE+topic+".zip"] for row in cases])
    published["drill-catalog.csv"] = csv_bytes(catalog)
    published["drill-sources.csv"] = csv_bytes(sources)
    for name, value in published.items():
        (site/"technical-plans"/name).write_bytes(value)
    data.unlink()
    print(f"Published {len(expected)} new experiments, {faults} injected faults, {len(catalog)-1} field cases including TD-PS10.")
    return published
