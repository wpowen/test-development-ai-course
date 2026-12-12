"""Check the coverage and completeness of a project test matrix against its baseline."""
import csv
from pathlib import Path
import sys


COLUMNS = ["专项", "测试项", "测试方法", "适用范围", "参考判据", "是否适用", "纳入或排除依据",
           "负责人", "版本", "环境", "用例与判据", "实际结果", "证据位置", "结论", "缺陷与复测"]


def read_rows(path):
    with Path(path).open(encoding="utf-8-sig", newline="") as handle:
        rows = csv.DictReader(handle, strict=True)
        if rows.fieldnames != COLUMNS:
            raise ValueError(f"{path} 的列名或顺序与模板不一致")
        for row in rows:
            if None in row or None in row.values():
                raise ValueError(f"{path} 第 {rows.line_num} 行字段数量不符")
            yield {k: v.strip() for k, v in row.items()}


def check(baseline, execution):
    original = {}
    for row in read_rows(baseline):
        key = row["测试项"]
        if not key or key in original:
            raise ValueError("基准清单的测试项标识缺失或重复")
        original[key] = row
    if not original:
        raise ValueError("基准清单为空")

    seen, failures, pending = set(), set(), []
    applicable = 0
    for row in read_rows(execution):
        key = row["测试项"]
        if key not in original:
            pending.append(f"未登记的测试项 {key or '（空）'}")
            continue
        if key in seen:
            pending.append(f"{key} 存在重复记录")
        seen.add(key)
        if any(row[col] != original[key][col] for col in COLUMNS[:5]):
            pending.append(f"{key} 的方法或参考判据与基准不一致")
        if row["结论"] == "失败":
            failures.add(key)
        required = ["纳入或排除依据", "负责人"]
        if row["是否适用"] == "是":
            applicable += 1
            required.extend(COLUMNS[8:13])
            if row["结论"] not in {"通过", "失败"}:
                pending.append(f"{key} 缺少有效结论")
            if row["结论"] == "失败":
                required.append("缺陷与复测")
        elif row["是否适用"] == "否":
            if row["结论"] not in {"", "不适用"}:
                pending.append(f"{key} 排除项仍有执行结论")
        else:
            required = []
            pending.append(f"{key} 需要明确选填是或否")
        missing = [col for col in required if not row[col]]
        if missing:
            pending.append(f"{key} 缺少{'、'.join(missing)}")
    for key in sorted(set(original) - seen):
        pending.append(f"{key} 缺行")
    if not applicable:
        pending.append("缺少适用的测试项")
    for key in sorted(failures):
        print(f"失败  {key}")
    for message in pending:
        print(f"待核  {message}")
    print(f"基准 {len(original)} 项，已记录 {len(seen)} 项，失败 {len(failures)} 项，待核问题 {len(pending)} 处。")
    return 1 if failures else 2 if pending else 0


if __name__ == "__main__":
    if len(sys.argv) != 3:
        print("用法  python3 check_matrix.py test-matrix.csv execution.csv", file=sys.stderr)
        sys.exit(2)
    try:
        sys.exit(check(sys.argv[1], sys.argv[2]))
    except (OSError, ValueError, csv.Error) as error:
        print(f"无法核对  {error}", file=sys.stderr)
        sys.exit(2)
