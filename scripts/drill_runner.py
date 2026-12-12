"""Reproduce a local experiment and audit its saved observations. Python 3.9+, stdlib."""
import csv
import hashlib
import io
from datetime import date
import json
import re
import runpy
import sys
from pathlib import Path

HOME = Path(__file__).resolve().parent
ERRORS = (csv.Error, OSError, ValueError, KeyError, IndexError, TypeError, AttributeError, ArithmeticError, AssertionError)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def encode(value):
    return (json.dumps(value, ensure_ascii=False, allow_nan=False, sort_keys=True, indent=2) + "\n").encode()


def unique(items):
    result = {}
    for k, v in items:
        if k in result:
            raise ValueError("重复字段 " + k)
        result[k] = v
    return result


def invalid(number):
    raise ValueError("无效数字 " + number)


def decode(data):
    return json.loads(data.decode("utf-8-sig"), object_pairs_hook=unique, parse_constant=invalid)


def load(path):
    program = runpy.run_path(str(path))
    program["version"] = digest(path.read_bytes())
    return program


def capture(program, role):
    fault = role if role in program["FAULTS"] else None
    data = decode(encode(program["simulate"](fault)))
    item = {"version": program["version"], "sample": role, "data": data, "sha256": digest(encode(data))}
    if role == "missing":
        # Simulate losing part of a sealed file in transit. Never alter the original.
        del item["data"][sorted(data)[-1]]
    return item


def diagnose(program, item, role=None):
    if not isinstance(item, dict) or item.get("version") != program["version"]:
        return {"code": 2, "issues": [], "gaps": ["记录不属于这版实验程序"]}
    gaps, issues = [], []
    if not isinstance(item.get("sample"), str) or item["sample"] not in roles(program):
        gaps.append("未知的轮次名称")
    if role is not None and item.get("sample") != role:
        gaps.append("文件与轮次名称不一致")
    if set(item) != {"version", "sample", "data", "sha256"}:
        gaps.append("记录字段和约定不一致")
    data = item.get("data")
    if not isinstance(data, dict) or not data:
        gaps.append("缺少观测数据")
    else:
        intact = digest(encode(data)) == item.get("sha256")
        if not intact:
            gaps.append("观测与封存摘要不符，需回查原件")
        try:
            result = program["assess"](data)
            if not isinstance(result, list) or any(not isinstance(s, str) or not s.strip() for s in result):
                raise ValueError("复核器没有返回有效诊断")
            if intact:
                issues = result
            else:
                gaps.extend("待复核线索 " + message for message in result)
        except ERRORS as error:
            gaps.append("缺证或输入不可用 " + str(error))
    return {"code": 1 if issues else 2 if gaps else 0, "issues": issues, "gaps": gaps}


def roles(program):
    return {"normal": 0, **{key: 1 for key in program["FAULTS"]}, "missing": 2, "recovery": 0}


def reproduce(program):
    samples = {}
    for name in roles(program):
        samples[name] = encode(capture(program, name))
    return samples


def judge(program, samples):
    expected = roles(program)
    output = {}
    for name, goal in expected.items():
        try:
            result = diagnose(program, decode(samples[name]), name)
        except ERRORS as error:
            result = {"code": 2, "issues": [], "gaps": ["无法读取 " + str(error)]}
        output[name] = dict(result, expected=goal)
    return output


def markdown(program, results):
    lines = ["# " + program["TITLE"], "",
             "下表记录受控实验的复算结果。1 表示判据发现偏差，2 表示记录不足。故意删证时应得 2，撤除故障后应恢复为 0。", "",
             "| 原始文件 | 本轮条件 | 预期退出码 | 实际退出码 | 观察 |", "|---|---|---:|---:|---|"]
    labels = {"normal": "未改变条件", "recovery": "移除故障，重建初始状态", "missing": "删去一项已封存的观测"}
    labels.update({name: value[0] for name, value in program["FAULTS"].items()})
    for name in roles(program):
        row = results[name]
        details = "；".join(row["issues"] + row["gaps"]) or "这组观测满足实验约束"
        values = (f"[{name}]({name}.json)", labels[name], row["expected"], row["code"], details)
        lines.append("| " + " | ".join(str(v).replace("|", "｜").replace("\n", " ") for v in values) + " |")
    lines += ["", "实验程序 SHA-256 为 " + program["version"] + "。", "",
              "恢复轮从初始状态重新执行，单靠这一轮无法证明在途请求、旧缓存或实际外部写入已经清理。项目复验按现场用例另取证。", ""]
    return "\n".join(lines).encode()


def study(program):
    title, method, columns, interpretation = program["STUDY"]
    rows = program["measure"]()
    if not (2 <= len(columns) <= 6 and len(columns) == len(set(columns)) and
            all(isinstance(t, str) and t.strip() for t in [title, method, interpretation, *columns]) and
            len(rows) >= 3 and all(len(row) == len(columns) and
            all(isinstance(v, (int, str, float)) for v in row) for row in rows)):
        raise ValueError("对照表的说明、列名或观测值不完整")
    return {"title": title, "method": method, "columns": columns, "rows": rows, "interpretation": interpretation}


def artifacts(program):
    samples = reproduce(program)
    results = judge(program, samples)
    files = {name + ".json": content for name, content in samples.items()}
    files["study.json"] = encode(study(program))
    files["report.json"] = encode(results)
    files["report.md"] = markdown(program, results)
    return files, results


def write_trial(program, folder):
    folder.mkdir(exist_ok=False)
    files, results = artifacts(program)
    for name, data in files.items():
        (folder / name).write_bytes(data)
    manifest = {name: digest(data) for name, data in files.items()}
    (folder / "manifest.json").write_bytes(encode(manifest))
    return show(program, results, [])


def show(program, results, errors):
    mismatch = False
    for name, expected in roles(program).items():
        row = results[name]
        print(name, "预期", expected, "复算", row["code"], *row["issues"], *row["gaps"])
        # Missing an entire file cannot count as an intentional incomplete specimen.
        if expected != row["code"] or (name != "missing" and row["gaps"]):
            mismatch = True
    for text in errors:
        print("待核", text)
    if errors:
        return 2
    if mismatch:
        return 1
    print("对照、故障、删证和复原符合实验预期。现场验收须另取项目证据。")
    return 0


def validate(program, folder, sealed=False):
    errors = []
    samples = {}
    for name in roles(program):
        path = folder / (name + ".json")
        if path.is_file():
            samples[name] = path.read_bytes()
        else:
            errors.append("缺少 " + path.name)
    results = judge(program, samples)
    required = {key + ".json" for key in roles(program)} | {"report.json", "report.md", "study.json"}
    if sealed:
        manifest = decode((HOME / "manifest.json").read_bytes())
        if set(manifest) != {p.relative_to(HOME).as_posix() for p in HOME.rglob("*") if p.is_file()
                             and p.relative_to(HOME).parts[0] in {"evidence", "field", "assets"}
                             and "__pycache__" not in p.parts} | {"experiment.py", "lab.py", "README.md", "run_plan.py",
                                                                 "focus.py", "plan.html", "plan.md"}:
            errors.append("包内文件与清单不一致，请在新目录复核原件")
        checks = {key[9:]: value for key, value in manifest.items() if key.startswith("evidence/")}
        for name, h in manifest.items():
            if not re.fullmatch(r"[A-Za-z0-9_./-]+", name) or ".." in name or name.startswith("/"):
                errors.append("无效的清单路径")
                continue
            path = HOME / name
            if not path.is_file() or digest(path.read_bytes()) != h:
                errors.append("原件缺失或已变化 " + name)
    else:
        checks = decode((folder / "manifest.json").read_bytes())
        if not isinstance(checks, dict) or set(checks) != required:
            errors.append("实验记录清单不完整")
        else:
            for name in sorted(required):
                if not (folder / name).is_file() or checks[name] != digest((folder / name).read_bytes()):
                    errors.append("文件缺失或已变化 " + name)
    if set(checks) != required or {p.name for p in folder.glob("*.json")} - (set() if sealed else {"manifest.json"}) != required - {"report.md"}:
        errors.append("实验目录存在漏项或未列明的记录")
    if (folder / "study.json").read_bytes() != encode(study(program)):
        errors.append("重新执行对照实验与存档不一致")
    if (folder / "report.json").read_bytes() != encode(results):
        errors.append("独立复算与原报告不一致")
    if (folder / "report.md").read_bytes() != markdown(program, results):
        errors.append("报告文字与复算结果不一致")
    return show(program, results, errors)


def new_plan(work):
    work.mkdir(exist_ok=False)
    for name in ("plan.csv", "scope.csv"):
        (work / name).write_bytes((HOME / "field" / name).read_bytes())
    print("已创建工作副本", work, "。逐行复核 scope.csv，在 plan.csv 保留适用项并按配置拆行。")


def review_scope(plan, scope, runner, home=HOME):
    def rows(data):
        return list(csv.reader(io.StringIO(data.decode("utf-8-sig"), newline=""), strict=True))
    header, *original = rows((home / "field/scope.csv").read_bytes())
    columns, *items = rows(scope)
    if columns != header:
        raise ValueError("范围表列名或顺序与原件不一致")
    expected = {r[0]: r[1] for r in original}
    seen, chosen = set(), set()
    for row in items:
        if len(row) != len(header):
            raise ValueError("范围表有缺列或多列")
        key, title, applies, reason, owner, when = row
        if key in seen or expected.get(key) != title:
            raise ValueError("范围表中编号重复、场景变动或不属于本篇 " + key)
        if applies not in ("是", "否") or not runner["cell"]("范围",reason) or not runner["cell"]("负责人",owner):
            raise ValueError("请填写是否适用、理由和复核人 " + key)
        if date.fromisoformat(when).isoformat() != when:
            raise ValueError("请填写复核日期 YYYY-MM-DD")
        seen.add(key)
        if applies == "是":
            chosen.add(key)
    if seen != set(expected):
        raise ValueError("范围表未覆盖全部场景 " + str(sorted(set(expected) - seen)))
    cases = runner["plan_cases"](plan)
    planned = {key for key, config in cases}
    if planned != chosen:
        raise ValueError(f"应测遗漏 {sorted(chosen-planned)}，未选却列入 {sorted(planned-chosen)}")
    if any(row["方法编号"] != key.rsplit("-C", 1)[0] for (key, _), row in cases.items()):
        raise ValueError("用例与方法编号不一致")
    return len(chosen), len(seen - chosen), len(cases)


def project(mode, work, folder):
    runner = runpy.run_path(str(HOME / "run_plan.py"))
    scope = (work / "scope.csv").read_bytes()
    manifest = folder / "manifest.json"
    if mode == "prepare":
        path = work / "plan.csv"
        baseline = path.read_bytes()
        used, omitted, total = review_scope(baseline, scope, runner)
        print("范围核对通过。选用", used, "项，排除", omitted, "项，按配置共", total, "行。")
        runner["prepare"](path, folder)
        if baseline != (folder / "baseline.csv").read_bytes():
            raise ValueError("冻结期间计划有变化，请另建轮次")
        (folder / "scope.csv").write_bytes(scope)
        manifest.write_bytes(encode({**decode(manifest.read_bytes()), "范围SHA256": digest(scope)}))
        print("范围 SHA-256", digest(scope))
        return 0
    if digest(scope) != decode(manifest.read_bytes()).get("范围SHA256"):
        raise ValueError("范围摘要变化，请停止沿用旧报告并核对复核原件")
    review_scope((folder / "baseline.csv").read_bytes(), scope, runner)
    return runner["report"](folder)


def main(args):
    program = load(HOME / "experiment.py")
    if args == ["verify"]:
        return validate(program, HOME / "evidence", sealed=True)
    if len(args) == 3 and args[0] == "prepare":
        return project("prepare", Path(args[1]), Path(args[2]))
    if len(args) == 2:
        mode, path = args[0], Path(args[1])
        if mode == "init":
            new_plan(path)
            return 0
        if mode == "report":
            return project("report", path, path)
        if mode == "run":
            return write_trial(program, path)
        if mode == "verify":
            return validate(program, path)
        if mode == "check":
            result = diagnose(program, decode(path.read_bytes()))
            print(encode(result).decode().strip())
            return result["code"]
    print("用法 python3 lab.py verify | run 新目录 | verify 轮次目录 | check 单条记录.json")
    print("现场 python3 lab.py init 工作目录 | prepare 工作目录 轮次目录 | report 轮次目录")
    return 2


if __name__ == "__main__":
    try:
        sys.exit(main(sys.argv[1:]))
    except ERRORS as exc:
        print("无法复核", exc)
        sys.exit(2)
