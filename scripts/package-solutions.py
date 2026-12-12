"""Bundle the review documents, runnable checks and their relative references."""
import json
import re
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

from portable_materials import reader_copy

site = Path("dist-github-pages")
index = json.loads((site / "course-index.json").read_text(encoding="utf8"))
files = {}
for name in ("docs/TECHNICAL-PLAN.md", "docs/SELECTION-REVIEW.md"):
    files[name] = Path(name).read_bytes()

links = []
for module in index["modules"]:
    mid = module["id"]
    name = "technical-plans/" + mid + ".md"
    text = (site / name).read_text(encoding="utf8")
    files[name] = text.encode()
    links.append("- [" + text.splitlines()[0][2:] + "](" + name + ")")
    script, = re.findall(r"文件名 `([a-z_]+\.py)`", text)
    files["technical-plans/" + script] = (site / "technical-plans" / script).read_bytes()
    for path in re.findall(r"\]\(\.\./((?:materials|examples)/[^)]+)\)", text):
        if path not in files:
            files[path] = reader_copy(path, (site / path).read_bytes())

for member in ("plan.json", "observed.json", "gate.py"):
    name = "examples/refund-review/" + member
    files["public/" + name] = files[name]

files["README.md"] = ("\n".join([
    "# 测试开发 × AI 质量工程技术方案", "",
    "从[退款助手项目总方案](docs/TECHNICAL-PLAN.md)开始，或按问题打开专项设计。",
    "每份方案旁的 Python 3 脚本只使用标准库和合成数据。附录中的 ZIP 放在 materials 目录。",
    "请把整个压缩包解压到新目录，以便打开相对链接。", "", *links, "",
])).encode()
with ZipFile(site / "technical-plans.zip", "w") as bundle:
    for name, data in sorted(files.items()):
        bundle.writestr(ZipInfo(name), data, compress_type=ZIP_DEFLATED)
print(f"Solution bundle: {len(links)} designs, {len(files)} files")
