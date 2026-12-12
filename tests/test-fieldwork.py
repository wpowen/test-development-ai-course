"""Replay the exact commands, downloaded scripts and external records in a fresh directory."""
import contextlib
from copy import deepcopy
from html import unescape
import io
import json
from pathlib import Path
import re
import runpy
from subprocess import run
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile


site = Path("dist-github-pages")
index = json.loads((site / "course-index.json").read_text(encoding="utf8"))
web = {page["id"]: page["topicHtml"] for group in index["modules"]
       for page in json.loads((site / "plan-pages" / (group["id"] + ".json")).read_text(encoding="utf8"))["pages"]}


def execute(root, *args, source=None, expect=0):
    cmd = [sys.executable, "-I", *args]
    result = run(cmd, cwd=root, input=source, text=True, capture_output=True, timeout=20)
    assert result.returncode == expect and not result.stderr, (cmd, result.stdout, result.stderr)
    return result.stdout


def verify(root, topic, module_id):
    article = (root / "technical-plans/topics" / (topic + ".md")).read_text(encoding="utf8")
    chapter = (root / "technical-plans" / (module_id + ".md")).read_text(encoding="utf8")
    file = f"checks/{topic}.py"
    script = (root / file).read_text(encoding="utf8")
    html = web[topic]
    assert f'href="technical-plans/{file}"' in html and f"(../../{file})" in article
    assert f"(../{file})" in chapter and 'data-plan-copy=' in html
    command, = re.findall(r"~~~sh\n(python3 - <<'PY'\n.*?\nPY)\n~~~", article, re.S)
    visible = [unescape(s) for s in re.findall(r"<pre[^>]*><code>(.*?)</code></pre>", html, re.S)]
    assert command in visible and command in chapter
    body = command.split("\n", 1)[1].rsplit("\n", 1)[0]
    assert body.split('print("对照"')[0] in script
    assert (root / file).read_bytes() == (site / "technical-plans" / file).read_bytes()
    result = execute(root, "-", source=body)
    assert result.startswith("对照 []\n反例 [") and not result.endswith("反例 []\n"), result
    demo = execute(root, file)
    for expected in ("对照 0", "反例 1", "缺证 2", "复测 0"):
        assert expected in demo, demo

    obj = runpy.run_path(str(root / file))
    good = obj["good"]
    bad = {**good, **obj["change"]}
    assert good and obj["change"] and obj["change"].keys() <= good.keys()
    observed = {"id": "a", "version": "candidate", "evidence": "a.log", "data": good}
    broken = {**observed, "data": bad}
    plan = {"version": "candidate", "ids": ["a"]}
    def audit(code, rows, *messages, spec=plan):
        lines = [json.dumps(row, ensure_ascii=False) if not isinstance(row, str) else row for row in rows]
        with contextlib.redirect_stdout(io.StringIO()) as out:
            status = obj["reconcile"](spec, lines)
        assert status == code and all(s in out.getvalue() for s in messages), (topic, status, out.getvalue())

    audit(0, [observed])
    audit(1, [broken], "偏差")
    audit(2, [], "收到 0 条")
    audit(2, [{**observed, "version": "previous"}], "版本")
    audit(2, [observed, observed], "收到 2 条")
    audit(1, [broken, observed], "偏差", "收到 2 条")
    audit(2, [observed, {**observed, "id": "another"}], "清单外")
    audit(1, [{**broken, "evidence": ""}], "偏差", "证据位置")
    audit(1, [broken, "{"], "偏差", "无法核对", "收到 0 条", spec={**plan, "ids": ["a", "b"]})
    audit(2, ['{"id":"a","id":"a"}'], "JSON 字段重复")
    audit(2, [{**observed, "data": {**good, "unexpected_field": 1}}], "未定义字段")
    for key in good:
        partial = deepcopy(good)
        del partial[key]
        audit(2, [{**observed, "data": partial}], "缺字段")
        audit(2, [{**observed, "data": {**good, key: None}}], "无法核对")
    audit(0, [observed])

    plan_line, example = execute(root, file, "--format").splitlines()
    assert json.loads(example)["data"] == good
    (root / "expected.json").write_text(plan_line, encoding="utf8")
    (root / "observed.jsonl").write_text(example, encoding="utf8")
    command = f"python3 {file} --check expected.json observed.jsonl"
    assert command in article and any(command in s for s in visible)
    execute(root, *command.split()[1:])
    return script.split("def check(r):\n", 1)[1].split("\ngood = ", 1)[0]


with TemporaryDirectory() as folder, ZipFile(sys.argv[1] if len(sys.argv) > 1 else site / "technical-plans.zip") as package:
    root = Path(folder)
    package.extractall(root)
    assert len(web) == len(index["pages"]) == 103
    bodies = set()
    for item in index["pages"]:
        try:
            bodies.add(verify(root, item["id"], item["moduleId"]))
        except Exception:
            print("Check failed", item["id"], file=sys.stderr)
            raise
    assert len(bodies) == 103, "判据函数重复"
    with ZipFile(root / "TD-PS10.zip") as special:
        assert special.testzip() is None
        assert len(special.namelist()) == 99
        assert special.read("TD-PS10/方案.pdf").startswith(b"%PDF")
        special.extractall(root)
    execute(root / "TD-PS10", "verify.py")
    execute(root / "TD-PS10", "field/self_test.py")
    print(f"Verified {len(bodies)} distinct checks against published HTML, two Markdown views and standalone scripts.")
    print("Passed control, fault, recovery, missing, wrong version, duplicate, extra and combined-error checks. TD-PS10 verified.")
