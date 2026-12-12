"""Package only the current plans, test methods and reusable project documents."""
import csv
import json
import posixpath
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

from check_matrix import COLUMNS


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
for name in ("TECHNICAL-PLAN.md", "project-template.md", "test-matrix.csv", "check_matrix.py", "case-plan.csv", "run_plan.py"):
    files[name] = (plans / name).read_bytes()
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
        links.append("- [" + page["title"] + "](" + topic + ")")
    links.append("")

files["README.md"] = "\n".join([
    "# 软件与 AI 系统通用测试方案", "",
    "1. 阅读[测试总方案](TECHNICAL-PLAN.md)，在[项目计划与报告模板](project-template.md)登记变更、风险、准入条件和负责人。",
    "2. 从[方法索引](test-matrix.csv)选取适用的方法。填写[必测用例清单](case-plan.csv)，同一用例在不同配置下分行登记。每轮限一个候选版本。",
    "3. 清单评审通过后，用 Python 3.9 或更高版本在解压目录运行下列命令。轮次目录必须是新目录。", "",
    "~~~sh", "python3 run_plan.py prepare case-plan.csv round-01", "~~~", "",
    "4. 保存轮次标识与清单摘要。检查实际构建和环境，逐项执行测试，在 `round-01/results.csv` 填写实测结果和原始证据位置，随后核对记录。", "",
    "~~~sh", "python3 run_plan.py report round-01", "~~~", "",
    "5. 打开 `round-01/report.md` 查看缺口和失败项。修复后另建轮次复测。发布前由复核人核实证据、完整范围和剩余风险，记录灰度授权与恢复结果。", "",
    "[记录核对工具](run_plan.py)不运行被测系统，也不批准发布。[方法表检查工具](check_matrix.py)供单独检查方法索引使用。", "",
    "[工具选型](docs/SELECTION-REVIEW.md) · [方案审阅规范](docs/REVISION-STANDARD.md)", "", *links,
]).encode()
# Standalone Markdown points at Pages. In the bundle each file resolves its own local SVGs.
remote = "https://wpowen.github.io/test-development-ai-course/technical-plans/figures/"
for name, data in list(files.items()):
    if name.endswith(".md"):
        local = posixpath.relpath("technical-plans/figures", posixpath.dirname(name) or ".")
        files[name] = data.replace(remote.encode(), (local + "/").encode())
for module in index["modules"]:
    mid = module["id"]
    files["TECHNICAL-PLAN.md"] = files["TECHNICAL-PLAN.md"].replace(
        ("https://wpowen.github.io/test-development-ai-course/#" + mid).encode(),
        ("technical-plans/" + mid + ".md").encode(),
    )
for figure in (plans / "figures").glob("*.svg"):
    files[figure.relative_to(site).as_posix()] = figure.read_bytes()

with ZipFile(site / "technical-plans.zip", "w") as bundle:
    for name, data in sorted(files.items()):
        bundle.writestr(ZipInfo(name), data, compress_type=ZIP_DEFLATED)
print(f"Packaged {len(index['modules'])} plans, {len(index['pages'])} methods, {len(files)} files")
