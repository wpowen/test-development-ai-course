# Appended to each method's check(r), good and change by export-static.ts.
import json
import math
import sys
from collections import Counter
from copy import deepcopy
from pathlib import Path


def unique_object(pairs):
    obj = dict(pairs)
    if len(obj) != len(pairs):
        raise ValueError("JSON 字段重复")
    return obj


def text(value):
    return isinstance(value, str) and bool(value.strip()) and value == value.strip()


def validate(value, sample, path):
    if type(sample) in (int, float):
        if type(value) not in (int, float) or not math.isfinite(value):
            raise ValueError(path + " 需要有限数值")
    elif type(sample) is not type(value):
        raise ValueError(path + " 类型与样本不符")
    elif isinstance(sample, dict):
        for key, expected in sample.items():
            if key not in value:
                raise ValueError(path + " 缺字段 " + key)
            validate(value[key], expected, path + "." + key)
        extra = value.keys() - sample.keys()
        if extra:
            raise ValueError(path + " 未定义字段 " + ", ".join(sorted(extra)))
    elif isinstance(sample, list) and sample:
        # Some methods use positional tuples. Check the position where possible.
        for i, item in enumerate(value):
            validate(item, sample[i] if i < len(sample) else sample[0], f"{path}[{i}]")
    elif isinstance(sample, str) and sample.strip() and not value.strip():
        raise ValueError(path + " 为空")


def evaluate(data):
    validate(data, good, "data")
    errors = check(deepcopy(data))
    if not isinstance(errors, list) or not all(isinstance(s, str) and s.strip() for s in errors):
        raise ValueError("判据未返回有效诊断")
    return errors


def self_test():
    for name, data, expected in [
        ("对照", good, 0), ("反例", {**good, **change}, 1),
        ("缺证", {k: v for k, v in list(good.items())[1:]}, 2), ("复测", deepcopy(good), 0)
    ]:
        try:
            details = evaluate(data)
            code = int(bool(details))
        except ValueError as exc:
            code, details = 2, [str(exc)]
        print(name, code, *details)
        if code != expected:
            raise ValueError(name + " 与预期不符")
    print("自检完成。使用的是合成记录。")
    return 0


def reconcile(plan, lines):
    if not isinstance(plan, dict) or not text(plan.get("version")):
        raise ValueError("清单缺版本")
    ids = plan.get("ids")
    if (not isinstance(ids, list) or not ids or not all(map(text, ids))
            or len(set(ids)) != len(ids)):
        raise ValueError("ids 须列出非空且唯一的字符串编号")
    required, seen = set(ids), Counter()
    problems, failures = [], []
    for i, line in enumerate(lines, 1):
        where = f"第 {i} 行"
        try:
            row = json.loads(line, object_pairs_hook=unique_object)
            if not isinstance(row, dict) or not text(row.get("id")):
                raise ValueError("记录缺少 id")
            key = row["id"]
            where += " " + key
            if key not in required:
                raise ValueError("清单外记录")
            seen[key] += 1
            if row.get("version") != plan["version"]:
                raise ValueError("实测版本与清单不符")
            if not text(row.get("evidence")):
                problems.append(where + " 缺少证据位置")
            if "data" not in row:
                raise ValueError("缺少 data")
            for reason in evaluate(row["data"]):
                failures.append(where + " " + reason)
        except (ValueError, KeyError, TypeError, ArithmeticError, IndexError, AttributeError, StopIteration) as exc:
            problems.append(f"{where} 无法核对 {type(exc).__name__} {exc}")
    for key in ids:
        if seen[key] != 1:
            problems.append(f"{key} 应有 1 条记录，收到 {seen[key]} 条")
    for msg in failures:
        print("偏差", msg)
    for msg in problems:
        print("待核", msg)
    print(f"计划 {len(ids)} 项，偏差 {len(failures)} 处，待核 {len(problems)} 处")
    return 1 if failures else 2 if problems else 0


def main(args):
    if not args:
        return self_test()
    if args == ["--format"]:
        print(json.dumps({"version": "SAMPLE", "ids": ["A"]}, ensure_ascii=False))
        print(json.dumps({"id": "A", "version": "SAMPLE", "evidence": "sample/only", "data": good}, ensure_ascii=False))
        return 0
    if len(args) != 3 or args[0] != "--check":
        raise ValueError("不带参数执行自检，--format 查看格式，--check expected.json observed.jsonl 核对记录")
    plan = json.loads(Path(args[1]).read_text(encoding="utf-8-sig"), object_pairs_hook=unique_object)
    with Path(args[2]).open(encoding="utf-8-sig") as stream:
        return reconcile(plan, stream)


if __name__ == "__main__":
    try:
        sys.exit(main(sys.argv[1:]))
    except (OSError, ValueError, OverflowError) as error:
        print("待核", error)
        sys.exit(2)
