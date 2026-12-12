"""Replay each delivered package in a clean directory, including its negative controls."""
import copy
import csv
import io
import json
import re
import sys
from concurrent.futures import ThreadPoolExecutor
from html import escape
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory
from zipfile import ZipFile

sys.path.insert(0, "scripts")
import drill_runner as lab
from run_plan import PLAN, plan_cases
import run_plan


def table(data):
    return list(csv.reader(io.StringIO(data.decode("utf-8-sig"), newline=""), strict=True))


def command(folder, *args, code=0):
    call = [sys.executable, "-I", "-B", *args]
    actual = run(call, cwd=folder, text=True, capture_output=True, timeout=20)
    assert actual.returncode == code and not actual.stderr, (folder.name, args, actual.stdout[:900], actual.stderr[:500])
    return actual.stdout


def removals(data):
    if isinstance(data, dict):
        items = data.items()
    elif isinstance(data, list):
        items = enumerate(data)
    else:
        return
    for key, value in items:
        yield (key,)
        for path in removals(value):
            yield (key, *path)


def incomplete(program, normal, topic):
    count = 0
    for path in removals(normal):
        part = draft = copy.deepcopy(normal)
        for key in path[:-1]:
            part = part[key]
        del part[path[-1]]
        try:
            issues = program["assess"](draft)
        except lab.ERRORS:
            pass
        else:
            assert issues, (topic, "删掉记录后仍判通过", path)
        count += 1
    return count


def verify(topic):
    with TemporaryDirectory() as tmp, ZipFile(package) as outer:
        source = Path("docs/drills", topic + ".py")
        folder = Path(tmp) / topic
        page = outer.read(topic + ".html").decode()
        md = outer.read("technical-plans/topics/" + topic + ".md").decode()
        assert f"../../{topic}.html" in md and f"../../{topic}.zip" in md, topic
        assert f'href="{topic}.zip"' in page and 'id="study"' in page, topic
        for ext in [".html", ".zip"]:
            assert "technical-plans/" + topic + ext in web[topic], topic
        with ZipFile(io.BytesIO(outer.read(topic + ".zip"))) as z:
            files = z.namelist()
            assert len(set(files)) == len(files) and z.testzip() is None, topic
            assert all(n.startswith(topic + "/") and ".." not in Path(n).parts for n in files)
            z.extractall(tmp)
        assert (folder / "experiment.py").read_bytes() == source.read_bytes()
        assert (folder / "run_plan.py").read_bytes() == Path("scripts/run_plan.py").read_bytes()
        assert (folder / "lab.py").read_bytes() == Path("scripts/drill_runner.py").read_bytes()
        assert (folder / "focus.py").read_bytes() == outer.read("checks/" + topic + ".py")
        assert (folder / "assets/method.svg").read_bytes() == outer.read("technical-plans/figures/" + topic + ".svg")
        offline = (folder / "plan.html").read_text(encoding="utf8")
        text = (folder / "plan.md").read_text(encoding="utf8")
        snippet, = re.findall(r"~~~sh\n(python3 - <<'PY'\n.*?\nPY)\n~~~", md, re.S)
        assert escape(snippet) in page and escape(snippet) in offline and snippet in text
        f = lab.load(source)
        assert ("<iframe " in page) == source.with_suffix(".html").is_file()
        if source.with_suffix(".html").is_file():
            assert (folder / "assets/workbench.html").read_bytes() == source.with_suffix(".html").read_bytes()
        for title in [f["TITLE"], f["STUDY"][0], *(g[0] for g in f["GUIDE"]), *(c[0] for c in f["CASES"])]:
            assert escape(title) in page and escape(title) in offline and title in text, (topic, title)
        for label, url, use in f["SOURCES"]:
            assert [topic, f["TITLE"], label, url, use] in references, (topic, label)
            assert escape(url) in offline and url in text and escape(url) in page
        cases = table((folder / "field/cases.csv").read_bytes())[1:]
        assert cases == [r[3:-2] for r in catalog if r[1] == topic] and len(cases) == len(f["CASES"]), topic
        scope = table((folder / "field/scope.csv").read_bytes())[1:]
        assert scope == [r[:2] + [""] * 4 for r in cases]
        columns, *plan = table((folder / "field/plan.csv").read_bytes())
        assert columns == PLAN and len(plan) == len(cases)
        for row, case in zip(plan, cases):
            key, name, initial, action, observation, expected, recovery = case
            assert row == ["", "", "", topic, key, "", "", initial, action, expected, "", observation, "", recovery, ""]
        filled = io.StringIO()
        csv.writer(filled).writerows([PLAN, *[[v or "QA" for v in row] for row in plan]])
        assert len(plan_cases(filled.getvalue().encode())) == len(cases)
        accepted = io.StringIO()
        csv.writer(accepted).writerows([table((folder / "field/scope.csv").read_bytes())[0],
                                       *[row[:2]+["是", "QA", "QA", "2026-01-01"] for row in scope]])
        assert lab.review_scope(filled.getvalue().encode(), accepted.getvalue().encode(),
                                vars(run_plan), folder) == (len(cases), 0, len(cases))
        command(folder, "lab.py", "verify")
        command(folder, "lab.py", "run", "trial-01")
        command(folder, "lab.py", "verify", "trial-01")
        trial = folder / "trial-01"
        expected, results = lab.artifacts(f)
        for name, content in expected.items():
            assert (trial/name).read_bytes() == (folder/"evidence"/name).read_bytes() == content, (topic, name)
        for role, code in lab.roles(f).items():
            assert results[role]["code"] == code and (code == 2 or not results[role]["gaps"]), (topic, role)
            sample = lab.decode(expected[role + ".json"])
            sample["sample"] = "normal"
            assert lab.diagnose(f, sample)["code"] == code, (topic, role, "根据名称判断")
        baseline = lab.decode(expected["normal.json"])
        count = incomplete(f, baseline["data"], topic)
        assert lab.diagnose(f, dict(baseline, version="wrong"))["code"] == 2
        assert lab.diagnose(f, dict(baseline, sha256="wrong"))["code"] == 2
        if topic == "TD-PS04":
            for role, code in lab.roles(f).items():
                command(folder, "lab.py", "check", "trial-01/" + role + ".json", code=code)
            command(folder, "lab.py", "run", "trial-01", code=2)
            (trial / "missing.json").unlink()
            command(folder, "lab.py", "verify", "trial-01", code=2)
            (trial / "missing.json").write_bytes(expected["missing.json"])
            (trial / "study.json").write_bytes(b"{}")
            command(folder, "lab.py", "verify", "trial-01", code=2)
            (folder / "evidence/normal.json").write_bytes(b"{}")
            command(folder, "lab.py", "verify", code=2)
            command(folder, "lab.py", "init", "work-01")
            command(folder, "lab.py", "init", "work-01", code=2)
            prepare = ["lab.py", "prepare", "work-01", "project-01"]
            command(folder, *prepare, code=2)
            work = folder / "work-01"
            (work / "scope.csv").write_text(accepted.getvalue(), encoding="utf8")
            (work / "plan.csv").write_text(filled.getvalue().splitlines(keepends=True)[0] +
                                           filled.getvalue().splitlines(keepends=True)[1], encoding="utf8")
            command(folder, *prepare, code=2)
            (work / "plan.csv").write_text(filled.getvalue(), encoding="utf8")
            command(folder, *prepare)
            command(folder, "lab.py", "report", "project-01", code=2)
            project = folder / "project-01"
            with (project / "results.csv").open(encoding="utf-8-sig", newline="") as file:
                cols, *rows = csv.reader(file)
            with (project / "results.csv").open("w", encoding="utf8", newline="") as file:
                csv.writer(file).writerows([cols, *[r[:3]+["QA"]*7+["通过",""] for r in rows]])
            command(folder, "lab.py", "report", "project-01")
            (project / "scope.csv").write_bytes(b"")
            command(folder, "lab.py", "report", "project-01", code=2)
        return len(f["FAULTS"]), len(json.loads(expected["study.json"])["rows"]), count


site = Path("dist-github-pages")
package = Path(sys.argv[1]) if len(sys.argv) > 1 else site / "technical-plans.zip"
index = json.loads((site / "course-index.json").read_bytes())
web = {page["id"]: page["topicHtml"] for group in index["modules"]
       for page in json.loads((site / "plan-pages" / (group["id"] + ".json")).read_bytes())["pages"]}
with ZipFile(package) as archive:
    topics = set(web) - {"TD-PS10"}
    assert len(topics) == 102 and len(set(web)) == 103
    for ext in [".html", ".zip"]:
        assert {p for p in archive.namelist() if p.endswith(ext)} == {t + ext for t in web}
    catalog = table(archive.read("drill-catalog.csv"))[1:]
    references = table(archive.read("drill-sources.csv"))[1:]
    assert len(catalog) == len({(r[1],r[3]) for r in catalog})
    assert {r[1] for r in catalog} == set(web) and all(len(r) == 12 and all(r) for r in catalog)
    assert {r[0] for r in references} == topics
    assert len([r for r in catalog if r[1] == "TD-PS10"]) == 24
with ThreadPoolExecutor(max_workers=4) as pool:
    totals = list(pool.map(verify, sorted(topics)))
faults, rows, deletions = map(sum, zip(*totals))
print(f"Replayed {len(totals)} packages with {faults} fault injections, {rows} study rows, {deletions} deletions, "
      f"{len(references)} references. Catalog including TD-PS10: {len(catalog)} field cases.")
