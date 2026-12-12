"""Package only the current plans, test methods and reusable project documents."""
import csv
import json
import posixpath
import re
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

from check_matrix import COLUMNS
from publish_drills import publish


site = Path("dist-github-pages")
plans = site / "technical-plans"
index = json.loads((site / "course-index.json").read_text(encoding="utf8"))
for source in ("docs/project-template.md", "scripts/check_matrix.py", "docs/case-plan.csv", "scripts/run_plan.py"):
    (plans / Path(source).name).write_bytes(Path(source).read_bytes())
if (plans / "TECHNICAL-PLAN.md").read_bytes() != Path("docs/TECHNICAL-PLAN.md").read_bytes():
    raise ValueError("同步 docs/TECHNICAL-PLAN.md 与总方案正文后再发布")

with (plans / "test-matrix.csv").open(encoding="utf-8-sig", newline="") as file:
    records = csv.DictReader(file)
    assert records.fieldnames == COLUMNS
    assert [(r["专项"], r["测试项"], r["测试方法"]) for r in records] == [
        (p["moduleId"], p["id"], p["title"]) for p in index["pages"]
    ]

files = {}
for name in ("TECHNICAL-PLAN.md", "project-template.md", "test-matrix.csv", "review-sources.csv", "check_matrix.py", "case-plan.csv", "run_plan.py"):
    files[name] = (plans / name).read_bytes()
# Distribute the reviewed HTML and the original lab with its PDF and raw records.
archive = Path("docs/special-topics/TD-PS10-v2.zip")
with ZipFile(archive) as lab:
    files["TD-PS10.html"] = lab.read("TD-PS10/方案.html")
files["TD-PS10.zip"] = archive.read_bytes()
for name in ("TD-PS10.html", "TD-PS10.zip"):
    (plans / name).write_bytes(files[name])
files.update(publish(site, index))
for name in ("SELECTION-REVIEW.md", "REVISION-STANDARD.md"):
    files["docs/" + name] = Path("docs", name).read_bytes()
links = []
for module in index["modules"]:
    mid = module["id"]
    name = "technical-plans/" + mid + ".md"
    files[name] = (site / name).read_bytes()
    title = files[name].decode().splitlines()[0].removeprefix("# ")
    links.extend(["## [" + title + "](" + name + ")", ""])
    for page in index["pages"]:
        if page["moduleId"] != mid:
            continue
        topic = "technical-plans/topics/" + page["id"] + ".md"
        files[topic] = (site / topic).read_bytes()
        check = "checks/" + page["id"] + ".py"
        files[check] = (plans / check).read_bytes()
        ident = page["id"]
        links.append(f'- [{page["title"]}]({topic}) · [完整方案]({ident}.html) · [执行包]({ident}.zip) · [复算脚本]({check})')
    links.append("")

files["README.md"] = "\n".join([
    "# 软件与 AI 系统通用测试方案", "",
    "## 从一个风险开始", "",
    "按下方目录打开完整方案，或在[现场用例总表](drill-catalog.csv)按条件、操作和预期筛选。同名 ZIP 是这一篇的独立执行包。选定一个专题，解压到新目录，先读其中的 README.md。", "",
    "除 TD-PS10 外，进入含有 lab.py 的目录，用 Python 3.9 或更高版本复查原件，再独立跑一轮。", "",
    "~~~sh", "python3 -B lab.py verify", "python3 -B lab.py run trial-01", "python3 -B lab.py verify trial-01", "~~~", "",
    "在 trial-01/report.md 看每项偏差，另看 trial-01/study.json 里的条件对照。实验使用合成输入。执行 `python3 -B lab.py init work-01` 建立工作副本，在其中填写 scope.csv 和 plan.csv。现场轮次按专题说明单独建立。实验的技术依据可查[专题资料表](drill-sources.csv)。", "",
    "## 先验证一条判据", "",
    "从下方目录选一篇方法。每篇都附一支独立脚本，使用 Python 3.9 或更高版本，只读本地文件。以签认后再次改动为例，在解压目录运行下列命令。", "",
    "~~~sh", "python3 checks/TD-F01.py", "python3 checks/TD-F01.py --format", "~~~", "",
    "依次应看到对照 0、反例 1、缺证 2、复测 0。第二条打印两行合成数据供核对格式。项目执行时由复核人提供版本及应查编号，采集人另交实测数据和原始证据位置。按方法正文的命令复算并保存输出。", "",
    "要观察真实的本地请求，打开[故障恢复完整方案](TD-PS10.html)，解压[原始证据与执行包](TD-PS10.zip)，从其中的 README 开始。", "",
    "## 建立项目轮次", "",
    "1. 阅读[测试总方案](TECHNICAL-PLAN.md)，在[项目计划与报告模板](project-template.md)登记变更、风险、准入条件和负责人。",
    "2. 从[方法索引](test-matrix.csv)选取适用的方法。填写[必测用例清单](case-plan.csv)，同一用例在不同配置下分行登记。每轮限一个候选版本。",
    "3. 清单评审通过后，用 Python 3.9 或更高版本在解压目录运行下列命令。轮次目录必须是新目录。", "",
    "~~~sh", "python3 run_plan.py prepare case-plan.csv round-01", "~~~", "",
    "4. 保存轮次标识与清单摘要。检查实际构建和环境，逐项执行测试，在 `round-01/results.csv` 填写实测结果和原始证据位置，随后核对记录。", "",
    "~~~sh", "python3 run_plan.py report round-01", "~~~", "",
    "5. 打开 `round-01/report.md` 查看缺口和失败项。修复后另建轮次复测。发布前由复核人核实证据、完整范围和剩余风险，记录灰度授权与恢复结果。", "",
    "[记录核对工具](run_plan.py)不运行被测系统，也不批准发布。[方法表检查工具](check_matrix.py)供单独检查方法索引使用。", "",
    "[复算与依据索引](review-sources.csv)按方法列出采集字段、脚本、参考资料和适用限制。", "",
    "[工具选型](docs/SELECTION-REVIEW.md) · [方案审阅规范](docs/REVISION-STANDARD.md)", "", *links,
]).encode()
# Standalone Markdown points at Pages. In the bundle each file resolves its own local SVGs.
remote = "https://wpowen.github.io/test-development-ai-course/technical-plans/figures/"
assets = ["checks/"] + [n for n in files if n.startswith("TD-") and n.endswith((".html", ".zip"))]
for name, data in list(files.items()):
    if name.endswith(".md"):
        local = posixpath.relpath("technical-plans/figures", posixpath.dirname(name) or ".")
        data = data.replace(remote.encode(), (local + "/").encode())
        base = "https://wpowen.github.io/test-development-ai-course/technical-plans/"
        for asset in assets:
            path = posixpath.relpath(asset, posixpath.dirname(name) or ".")
            if asset.endswith("/"):
                path += "/"
            data = data.replace((base + asset).encode(), path.encode())
        def destination(match):
            ident = match[1].decode()
            section = "technical-plans/" + ("" if ident.startswith("TD-M") else "topics/")
            return posixpath.relpath(section + ident + ".md", posixpath.dirname(name) or ".").encode()
        files[name] = re.sub(rb"https://wpowen\.github\.io/test-development-ai-course/#(TD-[A-Z]+-?\d{2,3})",
                             destination, data)
for figure in (plans / "figures").glob("*.svg"):
    files[figure.relative_to(site).as_posix()] = figure.read_bytes()

with ZipFile(site / "technical-plans.zip", "w") as bundle:
    for name, data in sorted(files.items()):
        bundle.writestr(ZipInfo(name), data, compress_type=ZIP_DEFLATED)
print(f"Packaged {len(index['modules'])} plans, {len(index['pages'])} methods, {len(files)} files")
