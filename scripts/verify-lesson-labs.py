"""Replay the exported lesson commands using fresh copies of the learner downloads."""
import hashlib
import json
import os
from pathlib import Path
import shlex
import subprocess
import sys
import tempfile
import zipfile

SITE = Path("dist-github-pages").resolve()
PHASES = ("baseline", "fault", "repair")


def require(ok, detail):
    if not ok:
        raise ValueError(detail)


def local(root, name):
    path = (root / name).resolve()
    require(root in path.parents, f"Unexpected path {name}")
    return path


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def detected(data, signal):
    if signal in data.get("failed_oracle_ids", []) or signal in data.get("failed_checks", []):
        return True
    if signal in (data.get("finding_id"), data.get("decision"), data.get("mutation_id")):
        return True
    if signal in ("invalid_oracle_refs", "minimal_counterexample"):
        return bool(data.get(signal))
    checks = data.get("oracle_results", data.get("checks", []))
    if isinstance(checks, dict):
        return checks.get(signal) is False
    return any(c.get("field", c.get("oracle_id")) == signal and
               (c.get("status") == "FAIL" or c.get("passed", c.get("pass")) is False) for c in checks)


def check_reports(cwd, files, page):
    phases = []
    hashes = {}
    for name in files:
        path = local(cwd, name)
        hashes[name] = sha(path)
        if name.endswith(".jsonl"):
            rows = [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines()]
            require(rows and all(r.get("task_id") for r in rows), f"{name}: invalid traces")
            continue
        data = read(path)
        require(data.get("page_id", data.get("topic_id", page["id"])) == page["id"], name)
        if "cycle" in name:
            seq = data.get("observed_exit_codes", data.get("actual_exit_codes"))
            if seq is None:
                seq = [entry["actual_exit_code"] for entry in data["phases"]]
            if isinstance(seq, dict):
                seq = [seq[key] for key in PHASES]
            require(seq == [0, 1, 0], f"{name}: wrong internal exit codes {seq}")
            continue
        phase = next(key for key in PHASES if key in name)
        require(data.get("phase", data.get("mode")) == phase, f"{name}: wrong phase")
        phases.append(phase)
        status = data.get("status", data.get("verdict"))
        if phase == "fault":
            expected = {"TD-F01": "FAIL_EXPECTED", "TD-T05": "BLOCKED", "TD-T08": "UNKNOWN"}.get(page["id"], "FAIL")
            require(data.get("gate_pass") is False or status == expected, f"{name}: {status}")
            require(detected(data, page["faultSignal"]), f"{name}: missing fault {page['faultSignal']}")
        else:
            require(data.get("gate_pass") is True or str(status).startswith("PASS"), f"{name}: {status}")
    return phases, hashes


def replay(page, spec, archives):
    archive = local(SITE, spec["archiveHref"])
    root = spec["archiveRoot"]
    require(archive == SITE / "materials" / (root + ".zip") and "/" not in root, "Unexpected archive")
    if spec["archiveHref"] not in archives:
        archives[spec["archiveHref"]] = sha(archive)
    with tempfile.TemporaryDirectory(prefix="td-lesson-") as directory:
        temp = Path(directory).resolve()
        with zipfile.ZipFile(archive) as bundle:
            dest = temp if all(n.startswith(root + "/") for n in bundle.namelist()) else temp / root
            for member in bundle.namelist():
                local(dest, member)
            bundle.extractall(dest)
        cwd = local(temp, spec["workingDirectory"])
        manifest = read(local(cwd, spec["manifestPath"]))
        steps = {s["step_id"]: s for s in manifest["steps"]}
        step = steps[spec["stepId"]]
        for src, dst in (("command", "command"), ("expected_exit_code", "expectedExitCode"),
                         ("expected_artifacts", "expectedArtifacts")):
            require(step[src] == spec[dst], f"Page differs from ZIP manifest in {src}")
        files = list(step["expected_artifacts"])
        if spec["stepId"] == "cycle":
            for name in manifest.get("failure_cycle", {}).values():
                files += [path for path in steps[name]["expected_artifacts"] if path not in files]
        for name in files:
            local(cwd, name).unlink(missing_ok=True)
        lines = spec["command"].splitlines()
        expected = manifest["expected_sequence"] if len(lines) > 1 else [step["expected_exit_code"]]
        require(len(lines) == len(expected) and (len(lines) == 1 or expected == [0, 1, 0]), expected)
        codes = []
        for line, code in zip(lines, expected):
            args = shlex.split(line)
            require(args[0] == "python3" and args[1].endswith(".py") and not args[1].startswith("-")
                    and local(cwd, args[1]).is_file(), line)
            proc = subprocess.run([sys.executable, *args[1:]], cwd=cwd, text=True,
                                  capture_output=True, timeout=20, env={"HOME": str(temp),
                                  "PATH": os.environ["PATH"], "PYTHONDONTWRITEBYTECODE": "1"})
            codes.append(proc.returncode)
            require(proc.returncode == code and "Traceback" not in proc.stderr,
                    f"{line}: exit {proc.returncode}, expected {code}. {proc.stderr[:400]}")
            if code and len(lines) > 1:
                require(step["expected_failed_oracle"] in proc.stdout, "Wrong failure on line 2")
        phases, hashes = check_reports(cwd, files, page)
        return dict(page=page["id"], step=spec["stepId"], archive=spec["archiveHref"],
                    manifest=spec["manifestPath"], command=lines, exit=codes, phases=phases,
                    signal=page["faultSignal"] if "fault" in phases else step.get("expected_failed_oracle"),
                    reportHashes=hashes)


def main():
    results, archives = [], {}
    index = read(SITE / "course-index.json")
    for module in index["modules"]:
        for page in read(SITE / "course-modules" / (module["id"] + ".json"))["pages"]:
            phases = []
            for block in page["blocks"]:
                spec = block["browserLab"]
                if spec["kind"] != "python":
                    continue
                try:
                    result = replay(page, spec, archives)
                except Exception as error:
                    raise RuntimeError(f"{page['id']} / {spec['stepId']}: {error}") from error
                results.append(result)
                phases.extend(result["phases"])
            require(sorted(phases) == sorted(PHASES), f"{page['id']}: incomplete or duplicate phases {phases}")
    pages = {r["page"] for r in results}
    require(pages and pages == {p["id"] for p in index["pages"]}, "Coverage mismatch")
    summary = dict(python=sys.version.split()[0], pages=len(pages), steps=len(results),
                   commandLines=sum(len(r["command"]) for r in results),
                   artifactCount=sum(len(r["reportHashes"]) for r in results),
                   traceFiles=sum(f.endswith(".jsonl") for r in results for f in r["reportHashes"]),
                   signalCount=sum("fault" in r["phases"] for r in results))
    if len(sys.argv) == 2:
        Path(sys.argv[1]).write_text(json.dumps(dict(**summary, archiveHashes=archives, results=results),
                                                ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("Fresh ZIP replay:", summary)


if __name__ == "__main__":
    main()
