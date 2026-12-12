"""按独立的令牌桶规则复核限流日志。只读本地文件。"""
import argparse
import csv
import json
import sys
from pathlib import Path

FIELDS = ["seq", "ms", "tenant", "cost", "decision", "downstream"]


def number(s):
    if not (s.isascii() and s.isdecimal()):
        raise ValueError("需要非负整数，实际为 " + repr(s))
    return int(s)


def check(trace, rule):
    config = json.loads(rule.read_text(encoding="utf-8-sig"))
    keys = {"capacity", "tokens_per_second", "expected_requests"}
    if (not isinstance(config, dict) or set(config) != keys or
            any(type(n) is not int or n <= 0 for n in config.values())):
        raise ValueError("rule.json 须包含容量、每秒补充量、计划请求数三个正整数")
    capacity = config["capacity"] * 1000
    rate = config["tokens_per_second"]
    expected = config["expected_requests"]
    buckets = {}
    seen = previous = errors = 0
    with trace.open(encoding="utf-8-sig", newline="") as stream:
        rows = csv.reader(stream, strict=True)
        if next(rows, None) != FIELDS:
            raise ValueError("列名或顺序应为 " + ",".join(FIELDS))
        for seen, row in enumerate(rows, 1):
            if len(row) != len(FIELDS):
                raise ValueError(f"第 {seen} 笔列数不符")
            seq, ms, tenant, cost, decision, downstream = row
            now, weight = number(ms), number(cost)
            if number(seq) != seen or now < previous or seen > expected:
                raise ValueError(f"第 {seen} 笔序号、时序或计划数量有误")
            if not tenant.strip() or tenant != tenant.strip() or weight == 0:
                raise ValueError(f"第 {seen} 笔租户或权重有误")
            previous = now
            last, balance = buckets.get(tenant, (0, capacity))
            # 以千分之一枚计数。只按规则预期扣减，避免实测错误污染下一笔。
            available = min(capacity, balance + rate * (now - last))
            allow = available >= weight * 1000
            buckets[tenant] = (now, available - weight * 1000 if allow else available)
            key = f"第 {seen} 笔 {tenant} {now} ms"
            if decision not in ("allow", "deny"):
                raise ValueError(f"{key} 缺少有效的准入决定")
            if (decision == "allow") != allow:
                print(key, "误拒" if allow else "误放", f"可用 {available}/1000 枚，需 {weight} 枚")
                errors += 1
            if number(downstream) and decision == "deny":
                print(key, "拒绝后仍调用下游", downstream, "次")
                errors += 1
    if seen != expected:
        raise ValueError(f"计划 {expected} 笔，实收 {seen} 笔")
    print(f"{seen} 笔，{len(buckets)} 个租户，{errors} 项偏差")
    return int(errors > 0)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("trace", type=Path)
    parser.add_argument("--rule", type=Path, default=Path(__file__).with_name("rule.json"))
    args = parser.parse_args()
    try:
        sys.exit(check(args.trace, args.rule))
    except (OSError, ValueError, csv.Error) as exc:
        print("无法完成复核，保留已发现的偏差。", exc, file=sys.stderr)
        sys.exit(2)
