"""Freeze one reviewed test plan and reconcile its result records. Python 3.9+."""
import csv
import io
import json
import sys
from collections import Counter, defaultdict
from datetime import datetime, timezone
from hashlib import sha256
from html import escape
from pathlib import Path
from tempfile import NamedTemporaryFile
from unicodedata import category
from uuid import uuid4


PLAN = ["版本", "需求编号", "风险编号", "方法编号", "用例编号", "配置", "环境", "前置条件与输入",
        "操作步骤", "独立预期", "禁止结果", "观察位置", "完成时限", "清理方法", "负责人"]
RESULT = ["轮次标识", "用例编号", "配置", "实测版本", "实测配置", "实测环境", "运行号",
          "执行人", "实际结果", "证据位置", "结论", "缺陷号"]
STATES = ["通过", "失败", "阻塞", "未执行", "待核"]
TITLE = "# 用例执行核对报告\n\n<!-- run_plan.py -->\n"
PENDING = {"待补", "待补充", "未提供", "未填写", "待填写", "待填", "未填", "待录入"}
IDENTIFIERS = {*PLAN[:7], "负责人", *RESULT[:8], "证据位置", "缺陷号"}


def cell(column, raw):
    value = (raw or "").strip()
    # Ignore standalone formatting marks and invisible separators without rewriting actual paths.
    visible = "".join(c for c in value if category(c)[0] not in "CMZ")
    if not visible or visible in PENDING:
        return ""
    # A literal "无" can be an observed result, but cannot locate a run, owner or defect.
    if column in IDENTIFIERS and (visible.casefold() in {"无", "暂无", "n/a"}
                                  or all(category(c) == "Pd" for c in visible)):
        return ""
    return value


def rows(data, columns, name):
    reader = csv.DictReader(io.StringIO(data.decode("utf-8-sig"), newline=""), strict=True)
    if reader.fieldnames != columns:
        raise ValueError(f"{name} 列名或顺序与模板不符")
    for row in reader:
        complete = None not in row and None not in row.values()
        yield reader.line_num, {c: cell(c, row[c]) for c in columns}, complete


def plan_cases(data):
    cases = {}
    versions = set()
    for line, row, complete in rows(data, PLAN, "用例计划"):
        if not complete:
            raise ValueError(f"计划第 {line} 行字段数量不符")
        missing = [c for c in PLAN if not row[c]]
        if missing:
            raise ValueError(f"计划第 {line} 行缺少{'、'.join(missing)}")
        key = row["用例编号"], row["配置"]
        if key in cases:
            raise ValueError(f"计划第 {line} 行的用例编号与配置重复")
        cases[key] = row
        versions.add(row["版本"])
    if not cases:
        raise ValueError("用例计划为空。请先填写已评审的必测项")
    if len(versions) != 1:
        raise ValueError("计划混有多个候选版本，请分轮执行")
    return cases


def prepare(source, folder):
    data = source.read_bytes()
    cases = plan_cases(data)
    batch = uuid4().hex
    manifest = {"轮次标识": batch, "基线SHA256": sha256(data).hexdigest()}
    if folder.exists() or folder.is_symlink():
        raise ValueError("目标已存在。请为本轮选择新目录，保留原有结果")
    folder.mkdir()
    (folder / "baseline.csv").write_bytes(data)
    with (folder / "results.csv").open("x", encoding="utf-8-sig", newline="") as handle:
        writer = csv.writer(handle)
        writer.writerow(RESULT)
        for key in cases:
            writer.writerow([batch, *key] + [""] * (len(RESULT) - 3))
    (folder / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"已冻结 {len(cases)} 项。轮次标识 {batch}\n基线 SHA-256 {manifest['基线SHA256']}")
    print(f"请核对 {folder / 'baseline.csv'}，按实际执行填写 results.csv，保留前三列。")


def rate(numerator, denominator):
    if not denominator:
        return "不可计算（0/0）"
    return f"{numerator / denominator:.2%}（{numerator}/{denominator}）"


def code(value):
    # Keep imported identifiers, links and diagnostic messages inert in Markdown readers.
    return "`" + escape(" ".join(value.split()).replace("`", "｀"), quote=False) + "`"


def reconcile(cases, batch, data):
    issues, signals = [], set()
    grouped = defaultdict(list)
    try:
        for line, row, complete in rows(data, RESULT, "results.csv"):
            key = row["用例编号"], row["配置"]
            if key not in cases:
                issues.append(f"第 {line} 行未列入基线，核对用例编号和配置")
                continue
            plan = cases[key]
            state = row["结论"] or "未执行"
            problems = []
            if not complete:
                problems.append("字段数量不符")
            if row["轮次标识"] != batch:
                problems.append("轮次标识不符")
            mismatch = [c for c in ("版本", "配置", "环境") if row["实测" + c] and row["实测" + c] != plan[c]]
            if mismatch:
                problems.append("实测" + "、".join(mismatch) + "不符")
            # A current failure remains visible even when another record is missing or duplicated.
            if state == "失败" and row["轮次标识"] == batch and not mismatch:
                signals.add(key)
            if state not in STATES:
                problems.append("结论无效")
            if state in ("通过", "失败"):
                required = RESULT[3:10] + (["缺陷号"] if state == "失败" else [])
                missing = [c for c in required if not row[c]]
                if missing:
                    problems.append("缺少" + "、".join(missing))
            if problems:
                state = "待核"
            if state in ("阻塞", "待核"):
                reason = row["实际结果"]
                problems.append("原因或实测 " + code(reason) if reason else "请在实际结果列说明原因")
            if row["缺陷号"]:
                problems.append("缺陷号 " + code(row["缺陷号"]))
            grouped[key].append((line, state, problems))
    except csv.Error as error:
        issues.append("results.csv 格式错误，修复后重新核对 " + code(str(error)))

    counts = Counter()
    for key, plan in cases.items():
        entries = grouped[key]
        notes = []
        if not entries:
            state = "未执行"
            notes.append("结果缺行")
        elif len(entries) > 1:
            state = "待核"
            notes.append("重复记录，检查第 " + "、".join(str(n) for n, _, _ in entries) + " 行")
        else:
            _, state, _ = entries[0]
        counts[state] += 1
        if state != "通过":
            if key in signals and state != "失败":
                notes.append("保留失败信号，未计入有效结果")
            notes.extend(p for _, _, problems in entries for p in problems)
            detail = "，".join([state, *notes])
            issues.append(f"{code(key[0])} / {code(key[1])}　{detail}。"
                          f"风险 {code(plan['风险编号'])}，负责人 {code(plan['负责人'])}")
    total = len(cases)
    done = counts["通过"] + counts["失败"]
    status = 1 if signals else 2 if issues else 0
    headline = ["记录齐全且全部通过，仍需发布评审", "有失败记录，请复核缺陷与复测范围", "记录不完整或无效，请补测或核对"][status]
    summary = "　".join(f"{state} {counts[state]}" for state in STATES)
    return status, [
        f"**{headline}**", "", f"必测 {total}　{summary}", "",
        f"- 必测执行率 {rate(done, total)}", f"- 执行通过率 {rate(counts['通过'], done)}",
        f"- 本轮记录失败的用例与配置组合 {len(signals)} 项（含缺证或重复，按组合去重）", "",
        "两项比例只计入轮次、版本、配置、环境一致且记录齐全的通过或失败。空白结论或漏行按未执行计。", "",
        "## 需要跟进", "", *["- " + message for message in issues or ["本轮未发现记录缺口。"]],
    ]


def report(folder):
    target = folder / "report.md"
    if target.is_symlink() or (target.exists() and not target.read_text(encoding="utf-8").startswith(TITLE)):
        raise ValueError("report.md 已被其他文件占用，请先保留原件并移开")
    if not any((folder / name).is_file() for name in ("baseline.csv", "manifest.json", "report.md")):
        raise ValueError("请指定 prepare 创建的轮次目录")
    lines = [TITLE, "核对时间 " + datetime.now(timezone.utc).isoformat(timespec="seconds"), ""]
    try:
        manifest = json.loads((folder / "manifest.json").read_text(encoding="utf-8"))
        if not isinstance(manifest, dict) or not isinstance(manifest.get("轮次标识"), str) or not manifest["轮次标识"]:
            raise ValueError("轮次标识无效")
        batch = manifest["轮次标识"]
        baseline = (folder / "baseline.csv").read_bytes()
        digest = sha256(baseline).hexdigest()
        if manifest.get("基线SHA256") != digest:
            raise ValueError("基线摘要不符。请核对审核时留存的原件，变更计划须另建轮次")
        cases = plan_cases(baseline)
        lines += ["版本 " + code(next(iter(cases.values()))["版本"]) + "　轮次 " + code(batch), "",
                  "基线 SHA-256 " + code(digest), ""]
        data = (folder / "results.csv").read_bytes()
        lines += ["结果 SHA-256 " + code(sha256(data).hexdigest()), ""]
        status, result = reconcile(cases, batch, data)
        lines += result
    except (OSError, ValueError, csv.Error) as error:
        status = 2
        lines += ["**无法核对，请暂停使用此前报告。**", "", code(str(error))]
    lines += ["", "本报告只核对所列用例的提交记录。请另查原始证据、剩余风险、上线批准与恢复条件。", ""]
    content = "\n".join(lines)
    with NamedTemporaryFile("w", dir=folder, encoding="utf-8", delete=False) as tmp:
        tmp.write(content)
    Path(tmp.name).replace(target)
    print(content, end="")
    return status


if __name__ == "__main__":
    try:
        if len(sys.argv) == 4 and sys.argv[1] == "prepare":
            prepare(Path(sys.argv[2]), Path(sys.argv[3]))
        elif len(sys.argv) == 3 and sys.argv[1] == "report":
            sys.exit(report(Path(sys.argv[2])))
        else:
            raise ValueError("用法  python3 run_plan.py prepare case-plan.csv round-01\n"
                             "      python3 run_plan.py report round-01")
    except (OSError, ValueError, csv.Error) as exc:
        print(exc, file=sys.stderr)
        sys.exit(2)
