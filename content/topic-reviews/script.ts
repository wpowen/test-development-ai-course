import type { TopicReview } from "./types.ts";

export const cases = [
  ["good", "对照", "PASS"],
  ["bad", "反例", "BLOCK"],
  ["missing", "待核", "UNKNOWN"],
] as const;

export function commands(id: string) {
  return [
    "python3 " + id + ".py",
    "python3 " + id + ".py --sample bad > case.json",
    "python3 " + id + ".py case.json",
  ].join("\n");
}

export function topicScript(id: string, { title, check }: TopicReview) {
  const inputs = Object.fromEntries(cases.map(([name]) => [name, check[name]]));
  const samples = JSON.stringify(inputs, null, 2).replaceAll("\u0027", "\\u0027");
  return `# -*- coding: utf-8 -*-
"""${id} · ${title}
${check.scope}
无参数自检，--sample good|bad|missing 导出输入，传入 JSON 文件核对一份记录。
"""
import json
import sys
from pathlib import Path

${check.python.trim()}


SAMPLES = json.loads(r'''${samples}''')
CODES = {"PASS": 0, "BLOCK": 1, "UNKNOWN": 2}


def decide(data):
    if not isinstance(data, dict) or not data:
        return "UNKNOWN", "需要一份非空的 JSON 对象"
    try:
        return evaluate(data)
    except (KeyError, AttributeError, TypeError, ValueError, IndexError, ArithmeticError):
        return "UNKNOWN", "请核对必需字段、类型、取值及样本量"


def unique_keys(pairs):
    row = dict(pairs)
    if len(row) != len(pairs):
        raise ValueError("重复字段")
    return row


def number(value):
    import math
    n = float(value)
    if not math.isfinite(n):
        raise ValueError("无效数值")
    return n


def main(args):
    if not args:
        for key, expected in (("good", "PASS"), ("bad", "BLOCK"), ("missing", "UNKNOWN")):
            result, reason = decide(SAMPLES[key])
            print(key, result, reason)
            if result != expected or not reason:
                return 1
        return 0
    if len(args) == 2 and args[0] == "--sample" and args[1] in SAMPLES:
        print(json.dumps(SAMPLES[args[1]], ensure_ascii=False, indent=2))
        return 0
    if len(args) != 1:
        print("UNKNOWN 需要一个 JSON 文件，或 --sample good|bad|missing")
        return 2
    try:
        data = json.loads(Path(args[0]).read_text(encoding="utf-8"),
                          object_pairs_hook=unique_keys, parse_float=number, parse_constant=number)
    except (OSError, ValueError, RecursionError):
        print("UNKNOWN 文件不可读、JSON 格式有误或存在重复字段")
        return 2
    result, reason = decide(data)
    print(result, reason)
    return CODES[result]


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
`;
}
