"""Replay a plan with repeated case IDs under different configurations from the shipped ZIP."""
import csv
import json
import sys
from hashlib import sha256
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory
from zipfile import ZipFile


repository = Path(__file__).resolve().parents[1]
package = Path(sys.argv[1]) if len(sys.argv) > 1 else repository / "dist-github-pages/technical-plans.zip"
checks = 0


def invoke(expected, *args):
    global checks
    result = run([sys.executable, "-I", "run_plan.py", *args], cwd=root, text=True,
                 capture_output=True, timeout=10)
    assert result.returncode == expected, (expected, args, result.returncode, result.stdout, result.stderr)
    assert "Traceback" not in result.stderr, result.stderr
    checks += 1
    return result.stdout + result.stderr


def read_csv(path):
    assert path.read_bytes().startswith(b"\xef\xbb\xbf")
    with path.open(encoding="utf-8-sig", newline="") as handle:
        return list(csv.reader(handle))


def write_csv(path, header, rows):
    with path.open("w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.writer(handle)
        writer.writerow(header)
        writer.writerows(rows)


def report(rows, expected):
    write_csv(run1 / "results.csv", columns, rows)
    text = invoke(expected, "report", run1.name)
    assert text == (run1 / "report.md").read_text(encoding="utf-8")
    assert sha256((run1 / "results.csv").read_bytes()).hexdigest() in text
    return text


with ZipFile(package) as bundle, TemporaryDirectory() as tmp:
    root = Path(tmp)
    for name, source in [("run_plan.py", "scripts/run_plan.py"), ("case-plan.csv", "docs/case-plan.csv")]:
        data = bundle.read(name)
        assert data == (repository / source).read_bytes(), f"Packaged {name} differs from source"
        (root / name).write_bytes(data)
    plan = root / "case-plan.csv"
    run1 = root / "round-01"
    header, = read_csv(plan)
    assert len(header) == len(set(header)) == 15
    base = ["build-a", "req-1", "risk-1", "custom-1", "case-1", "a", "env", "input", "动作一，\n动作二",
            "预期结果", "禁止结果", "观察位置", "完成时限", "恢复初始状态", "负责人甲"]
    alternate = base.copy()
    alternate[5] = "b"
    third = base.copy()
    third[4] = "case-2"
    valid = [base, alternate, third]
    wrong_version = alternate.copy()
    wrong_version[0] = "build-b"
    for labels, rows in [
        (header, []), (header, [base, base]), (header, [base, wrong_version]),
        (header[:-1], [base[:-1]]), (header, [base[:-1]]), (header, [base + ["extra"]]),
        (header, [base[:-1] + [" "]]), (header, [base[:-1] + [" \u200b\ufeff\u2060"]]),
        (header, [base[:-1] + ["待填写"]]), (header, [base[:-1] + ["-"]]),
    ]:
        write_csv(plan, labels, rows)
        invoke(2, "prepare", plan.name, run1.name)
        assert not run1.exists()
    write_csv(plan, header, valid)
    message = invoke(0, "prepare", plan.name, run1.name)
    frozen = run1 / "baseline.csv"
    assert frozen.read_bytes() == plan.read_bytes()
    digest = sha256(plan.read_bytes()).hexdigest()
    assert digest in message
    metadata = json.loads((run1 / "manifest.json").read_text(encoding="utf-8"))
    assert metadata["基线SHA256"] == digest
    columns, *blank = read_csv(run1 / "results.csv")
    assert len(columns) == len(set(columns)) == 12
    assert [(row[1], row[2]) for row in blank] == [(row[4], row[5]) for row in valid]
    assert all(row[0] == metadata["轮次标识"] and row[3:] == [""] * 9 for row in blank)
    assert "不可计算" in report(blank, 2)
    passed = [row[:3] + ["build-a", row[2], "env", "job", "执行人", "实测值", "raw.log", "通过", ""]
              for row in blank]
    text = report(passed[::-1], 0)
    assert "全部通过" in text and "100.00%（3/3）" in text and "发布评审" in text
    original = {p: p.read_bytes() for p in run1.iterdir()}
    invoke(2, "prepare", plan.name, run1.name)
    assert all(path.read_bytes() == content for path, content in original.items())
    for field in [3, 4, 5, 6, 7, 8, 9, 10]:
        row = passed[0].copy()
        row[field] = ""
        text = report([row, *passed[1:]], 2)
        assert "66.67%（2/3）" in text and "100.00%（2/2）" in text
    for value in ["-", "—", "未提供", "待补", "无", "\u200b", " \ufeff\u200d\ufe0f ", "\u200b-\u2060"]:
        row = passed[0].copy()
        row[9] = value
        text = report([row, *passed[1:]], 2)
        assert "缺少证据位置" in text and "66.67%（2/3）" in text
    for field, value in [(6, "待补"), (7, "待补"), (8, "待补"), (8, "未填写"),
                         (6, "-"), (7, "——"), (6, "\u200b待 补"), (7, "无")]:
        row = passed[0].copy()
        row[field] = value
        text = report([row, *passed[1:]], 2)
        assert "缺少" + columns[field] in text and "66.67%（2/3）" in text and "待核 1" in text
    for actual, location in [(0, "0"), (False, "无/待补/原始记录 01"), (True, "日志#12"), ("无", "proof")]:
        row = passed[0].copy()
        row[8:10] = [actual, location]
        assert "全部通过" in report([row, *passed[1:]], 0)
    for field in [0, 1, 2, 3, 4, 5, 10]:
        row = passed[0].copy()
        row[field] = "unknown"
        assert "66.67%（2/3）" in report([row, *passed[1:]], 2)
    assert "重复" in report([*passed, passed[0]], 2)
    assert "缺行" in report(passed[:-1], 2)
    extra = passed[0].copy()
    extra[1] = "case-extra"
    assert "未列入" in report([*passed, extra], 2)
    assert "字段数量" in report([passed[0][:-1], *passed[1:]], 2)
    blocked, pending = blank[0].copy(), blank[1].copy()
    blocked[10], blocked[8] = "阻塞", "依赖未就绪"
    pending[10], pending[8] = "待核", "`<img src=x>` [a](https://example.invalid)"
    text = report([blocked, pending, blank[2]], 2)
    assert all(s in text for s in ["阻塞 1", "待核 1", "未执行 1", "依赖未就绪", "risk-1", "负责人甲", "不可计算"])
    assert "<img" not in text and "`<" not in text
    failure = passed[0].copy()
    failure[10:] = ["失败", "defect-1"]
    text = report([failure, passed[1]], 1)
    assert all(s in text for s in ["defect-1", "缺行", "失败 1", "66.67%（2/3）", "50.00%（1/2）"])
    for value in ["-", "待补", "未填写", "无"]:
        row = failure.copy()
        row[11] = value
        text = report([row, *passed[1:]], 1)
        assert all(s in text for s in ["缺少缺陷号", "失败信号", "失败 0", "待核 1", "66.67%（2/3）"])
    text = report([*passed, failure], 1)
    assert "失败信号" in text and "重复" in text and "66.67%（2/3）" in text
    incomplete = failure.copy()
    incomplete[9], incomplete[11] = "", ""
    text = report([incomplete, passed[1]], 1)
    assert all(s in text for s in ["失败信号", "缺陷号", "证据位置", "33.33%（1/3）", "100.00%（1/1）"])
    incomplete[9] = "待补"
    assert "失败信号" in report([incomplete, *passed[1:]], 1)
    for field in [0, 3, 4, 5]:
        stale = failure.copy()
        stale[field] = "stale"
        assert "不符" in report([stale, *passed[1:]], 2)
    # Even a new round with the same baseline must reject imported old records.
    run2 = root / "round-02"
    invoke(0, "prepare", plan.name, run2.name)
    write_csv(run2 / "results.csv", columns, passed)
    assert "轮次标识不符" in invoke(2, "report", run2.name)
    report(passed, 0)
    frozen.write_bytes(frozen.read_bytes() + b"\n")
    assert "基线摘要不符" in invoke(2, "report", run1.name)
    assert "全部通过" not in (run1 / "report.md").read_text(encoding="utf-8")
    frozen.write_bytes(plan.read_bytes())
    report(passed, 0)
    (run1 / "results.csv").write_bytes(b"\xff")
    invoke(2, "report", run1.name)
    assert "全部通过" not in (run1 / "report.md").read_text(encoding="utf-8")
    report(passed, 0)
    frozen.unlink()
    (run1 / "manifest.json").unlink()
    assert "无法核对" in invoke(2, "report", run1.name)
    assert "全部通过" not in (run1 / "report.md").read_text(encoding="utf-8")
    personal = "# 用例执行核对报告\n\n保留的人工记录"
    (run1 / "report.md").write_text(personal, encoding="utf-8")
    invoke(2, "report", run1.name)
    assert (run1 / "report.md").read_text(encoding="utf-8") == personal
    print(f"Verified {checks} plan commands from the ZIP with Python {sys.version.split()[0]}.")
