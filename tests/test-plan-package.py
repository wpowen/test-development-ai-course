"""Exercise the exact user download, including a matrix edited outside the repository."""
import csv
import re
import posixpath
import xml.etree.ElementTree as ET
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from subprocess import run
from zipfile import ZipFile

site = Path("dist-github-pages")
package = Path(sys.argv[1]) if len(sys.argv) > 1 else site / "technical-plans.zip"
with ZipFile(package) as bundle, TemporaryDirectory() as tmp:
    directory = Path(tmp)
    names = bundle.namelist()
    assert len(names) == len(set(names)) and bundle.testzip() is None
    assert sorted(n for n in names if n.endswith(".py")) == ["check_matrix.py", "run_plan.py"]
    assert sum(n.startswith("technical-plans/topics/") for n in names) == 103
    assert sum(n.startswith("technical-plans/TD-M") for n in names) == 13
    figures = {n for n in names if n.endswith(".svg")}
    assert len(figures) == 147
    linked = set()
    for name in names:
        assert not Path(name).is_absolute() and ".." not in Path(name).parts
        data = bundle.read(name)
        if name in figures:
            root = ET.fromstring(data)
            assert root.tag == "{http://www.w3.org/2000/svg}svg" and root.get("aria-label")
            assert not root.findall(".//{*}script")
        if not name.startswith("docs/") and name != "README.md":
            public = site / name if name.startswith("technical-plans/") else site / "technical-plans" / name
            online = public.read_bytes()
            if name.endswith(".md"):
                prefix = posixpath.relpath("technical-plans/figures", posixpath.dirname(name) or ".")
                online = online.replace(b"https://wpowen.github.io/test-development-ai-course/technical-plans/figures/",
                                        (prefix + "/").encode())
            if name == "TECHNICAL-PLAN.md":
                online = re.sub(rb"https://wpowen\.github\.io/test-development-ai-course/#(TD-M\d{2})",
                                rb"technical-plans/\1.md", online)
                assert len(set(re.findall(rb"\]\(technical-plans/(TD-M\d{2})\.md\)", data))) == 13
            assert data == online, name
        text = data.decode("utf-8-sig")
        assert not re.search(r"客服|退款|订单|满减|售后|R-17|K17|本例|折扣|算例与结论|学习目标|课后作业|课程目标|refund-review", text), name
        if name.endswith(".md"):
            for href in re.findall(r"\]\(([^)\n]+)\)", text):
                if not href.startswith(("https://", "#")):
                    target = posixpath.normpath(posixpath.join(posixpath.dirname(name), href))
                    assert target in names, (name, href)
                    if href.endswith(".svg"):
                        linked.add(target)
    assert linked == figures, linked ^ figures
    bundle.extractall(directory)

    matrix = directory / "test-matrix.csv"
    with matrix.open(encoding="utf-8-sig", newline="") as file:
        header, *rows = list(csv.reader(file))
    assert len(rows) == len({r[1] for r in rows}) == 103
    assert len(header) == 15
    for row in rows:
        assert all(row[:5]) and row[5:] == [""] * 10
        md = (directory / "technical-plans" / "topics" / (row[1] + ".md")).read_text(encoding="utf8")
        assert all(field in md for field in row[2:5])

    def verify(records, expected):
        with (directory / "execution.csv").open("w", encoding="utf-8-sig", newline="") as file:
            csv.writer(file).writerows([header, *records])
        process = run([sys.executable, "-I", "check_matrix.py", matrix.name, "execution.csv"],
                      cwd=directory, capture_output=True, text=True, timeout=8)
        assert process.returncode == expected and not process.stderr, (expected, process.stderr, process.stdout[:200])
        return process.stdout

    verify(rows, 2)
    for row in rows:
        row[5:8] = ["否", "经范围评审排除", "责任人"]
    verify(rows, 2)
    rows[0][5:] = ["是", "变更涉及的功能", "负责人", "版本", "环境", "用例号", "实测值", "记录地址", "通过", ""]
    verify(rows, 0)
    verify(rows[:-1], 2)
    verify(rows + [rows[-1]], 2)
    rows[-1][6] = ""
    verify(rows, 2)
    rows[-1][6] = "已确认"
    rows[0][12] = ""
    verify(rows, 2)
    rows[0][13] = "失败"
    result = verify(rows[:-1], 1)
    assert "缺行" in result and "证据位置" in result and "失败  " + rows[0][1] in result
    print(f"Verified {len(names)} files, {len(rows)} methods, local links and 8 independent matrix checks.")
