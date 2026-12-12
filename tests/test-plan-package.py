"""Exercise the exact user download, including a matrix edited outside the repository."""
import csv
import re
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
    assert sorted(n for n in names if n.endswith(".py")) == ["check_matrix.py"]
    assert sum(n.startswith("technical-plans/topics/") for n in names) == 103
    assert sum(n.startswith("technical-plans/TD-M") for n in names) == 13
    for name in names:
        assert not Path(name).is_absolute() and ".." not in Path(name).parts
        data = bundle.read(name)
        if name.startswith("technical-plans/"):
            assert data == (site / name).read_bytes(), name
        elif not name.startswith("docs/") and name != "README.md":
            assert data == (site / "technical-plans" / name).read_bytes(), name
        text = data.decode("utf-8-sig")
        assert not re.search(r"客服|退款|订单|满减|售后|R-17|K17|本例|折扣|算例与结论|学习目标|课后作业|课程目标|refund-review", text), name
        if name.endswith(".md"):
            for href in re.findall(r"\]\(([^)\n]+)\)", text):
                if not href.startswith(("https://", "#")):
                    assert (Path(name).parent / href).as_posix() in names, (name, href)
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
