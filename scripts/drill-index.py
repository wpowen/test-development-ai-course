"""Freeze a compact index for both the interactive and the static method pages."""
import json
import sys
from pathlib import Path
from drill_runner import load


def entries():
    data = {}
    for p in sorted(Path("docs/drills").glob("TD-*.py")):
        m = load(p)
        data[p.stem] = {"title": m["TITLE"], "cases": len(m["CASES"]),
                        "faults": [v[0] for v in m["FAULTS"].values()]}
    return data


if __name__ == "__main__":
    index = Path("content/drill-index.json")
    text = json.dumps(entries(), ensure_ascii=False, indent=2) + "\n"
    if sys.argv[1:] == ["--write"]:
        index.write_text(text, encoding="utf8")
    elif index.read_text(encoding="utf8") != text:
        sys.exit("实验索引与专题不同步，请运行 python3 -B scripts/drill-index.py --write")
