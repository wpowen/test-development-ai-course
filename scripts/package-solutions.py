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
for source in ("docs/project-template.md", "scripts/check_matrix.py"):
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
for name in ("TECHNICAL-PLAN.md", "project-template.md", "test-matrix.csv", "check_matrix.py"):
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
    "1. 阅读[测试总方案](TECHNICAL-PLAN.md)，圈定本次版本的风险和必测范围。",
    "2. 复制[项目计划与报告模板](project-template.md)和[执行矩阵](test-matrix.csv)，登记适用范围、排除理由和负责人。",
    "3. 按专项选择测试方法，拆分实际用例，冻结判据并记录执行结果。可用 [check_matrix.py](check_matrix.py) 检查工作表，命令见模板末尾。",
    "4. 依据执行明细与剩余风险作出发布决定，保存批准范围、观察条件与恢复记录。", "",
    "[工具选型](docs/SELECTION-REVIEW.md) · [方案审阅规范](docs/REVISION-STANDARD.md)", "", *links,
]).encode()
# Standalone Markdown points at Pages. In the bundle each file resolves its own local SVGs.
remote = "https://wpowen.github.io/test-development-ai-course/technical-plans/figures/"
for name, data in list(files.items()):
    if name.endswith(".md"):
        local = posixpath.relpath("technical-plans/figures", posixpath.dirname(name) or ".")
        files[name] = data.replace(remote.encode(), (local + "/").encode())
for figure in (plans / "figures").glob("*.svg"):
    files[figure.relative_to(site).as_posix()] = figure.read_bytes()

with ZipFile(site / "technical-plans.zip", "w") as bundle:
    for name, data in sorted(files.items()):
        bundle.writestr(ZipInfo(name), data, compress_type=ZIP_DEFLATED)
print(f"Packaged {len(index['modules'])} plans, {len(index['pages'])} methods, {len(files)} files")
