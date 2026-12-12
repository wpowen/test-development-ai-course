const PYODIDE_INDEX = "https://cdn.jsdelivr.net/pyodide/v314.0.4/full/";
const PYODIDE_MODULE = "https://cdn.jsdelivr.net/pyodide/v314.0.4/full/pyodide.mjs";
let runtimePromise;

async function runtime() {
  if (!runtimePromise) runtimePromise = (async () => {
    const { loadPyodide } = await import(PYODIDE_MODULE);
    return loadPyodide({ indexURL: PYODIDE_INDEX });
  })();
  return runtimePromise;
}

const pythonRunner = String.raw`
import contextlib, hashlib, io, json, os, runpy, shlex, sys

spec = json.loads(__course_spec)
commands = spec["command"].splitlines()
workspace = __course_workspace
os.chdir(workspace)
with open(spec["manifestPath"], encoding="utf-8") as handle:
    manifest = json.load(handle)
step = next(item for item in manifest["steps"] if item["step_id"] == spec["stepId"])
expected_artifacts = step["expected_artifacts"].copy()
if (step["command"] != spec["command"] or step["expected_exit_code"] != spec["expectedExitCode"]
        or expected_artifacts != spec["expectedArtifacts"]):
    raise ValueError("页面命令与实验包内的执行清单不一致，请刷新课程后重试。")
if spec["stepId"] == "cycle" and "failure_cycle" in manifest:
    phase_ids = manifest["failure_cycle"].values()
    for phase in manifest["steps"]:
        if phase["step_id"] in phase_ids:
            expected_artifacts.extend(p for p in phase["expected_artifacts"] if p not in expected_artifacts)
expected_codes = manifest["expected_sequence"] if len(commands) > 1 else [step["expected_exit_code"]]
if len(commands) != len(expected_codes):
    raise ValueError("命令数量与预期退出码数量不一致。")

# The archive includes sample reports. Only newly written files count as evidence.
for path in expected_artifacts:
    if os.path.commonpath([workspace, os.path.realpath(path)]) != workspace:
        raise ValueError("报告路径超出本次实验目录。")
    if os.path.isfile(path):
        os.remove(path)

def snapshot():
    files = {}
    for root, _, names in os.walk(workspace):
        for name in names:
            path = os.path.join(root, name)
            rel = os.path.relpath(path, workspace)
            with open(path, "rb") as handle:
                files[rel] = hashlib.sha256(handle.read()).hexdigest()
    return files

before = snapshot()

stdout = io.StringIO()
stderr = io.StringIO()
exit_code = 0
results = []
for command, expected_code in zip(commands, expected_codes):
    parts = shlex.split(command)
    if len(parts) < 2 or parts[0] not in ("python", "python3"):
        exit_code = 126
        stderr.write(f"浏览器沙箱只支持 python3 命令：{command}\\n")
        break
    script, args = parts[1], parts[2:]
    source = open(script, encoding="utf-8").read()
    if "import subprocess" in source or "from subprocess" in source:
        exit_code = 125
        stderr.write("该脚本依赖 subprocess，浏览器 WebAssembly 环境不能启动子进程。\\n")
        break
    start = stdout.tell()
    old_argv, old_path = sys.argv[:], sys.path[:]
    sys.path.insert(0, workspace)
    sys.path.insert(0, os.path.dirname(os.path.abspath(script)))
    sys.argv = [script, *args]
    try:
        with contextlib.redirect_stdout(stdout), contextlib.redirect_stderr(stderr):
            runpy.run_path(script, run_name="__main__")
        code = 0
    except SystemExit as exc:
        code = exc.code if isinstance(exc.code, int) else (0 if exc.code is None else 1)
    finally:
        sys.argv, sys.path = old_argv, old_path
        # A reused interpreter must not import helpers from another lesson.
        for name, module in list(sys.modules.items()):
            if (getattr(module, "__file__", None) or "").startswith(workspace + os.sep):
                del sys.modules[name]
    results.append({"command": command, "exit_code": code})
    exit_code = code
    if code != expected_code:
        break
    oracle = step.get("expected_failed_oracle")
    if expected_code != 0 and oracle and oracle not in stdout.getvalue()[start:]:
        raise ValueError(f"未检出约定的失败项 {oracle}。")

after = snapshot()
changed = []
for root, _, files in os.walk(workspace):
    for name in files:
        path = os.path.join(root, name)
        rel = os.path.relpath(path, workspace)
        if before.get(rel) == after.get(rel):
            continue
        item = {"path": rel, "bytes": os.path.getsize(path), "change": "updated" if rel in before else "created"}
        if item["bytes"] <= 100000:
            try:
                item["content"] = open(path, encoding="utf-8").read()
            except Exception:
                pass
        changed.append(item)

artifact_checks = [
    {"path": path, "exists": path in after, "changed": path in after and before.get(path) != after.get(path)}
    for path in expected_artifacts
]

json.dumps({
    "exit_code": exit_code,
    "stdout": stdout.getvalue(),
    "stderr": stderr.getvalue(),
    "commands": results,
    "expected_codes": expected_codes,
    "sequence_ok": [item["exit_code"] for item in results] == expected_codes,
    "changed": changed[:50],
    "artifact_checks": artifact_checks,
    "evidence_boundary": "fixture-tested browser execution; not a real model, enterprise integration, or production run",
})
`;

self.onmessage = async (event) => {
  const { id, spec } = event.data;
  try {
    self.postMessage({ id, type: "progress", message: "正在加载浏览器 Python 环境…" });
    const pyodide = await runtime();
    self.postMessage({ id, type: "progress", message: "正在加载本页已验证材料包…" });
    const response = await fetch(spec.archiveUrl, { cache: "force-cache" });
    if (!response.ok) throw new Error(`材料包加载失败：HTTP ${response.status}`);
    const bytes = new Uint8Array(await response.arrayBuffer());
    const root = `/course-labs/${id}`;
    pyodide.FS.mkdirTree(root);
    pyodide.unpackArchive(bytes, "zip", { extractDir: root });
    // Some archives contain the bundle folder, others start with its contents.
    const rooted = pyodide.FS.analyzePath(`${root}/${spec.archiveRoot}`).exists;
    const relative = rooted ? spec.workingDirectory : spec.workingDirectory.slice(spec.archiveRoot.length + 1);
    const workspace = relative ? `${root}/${relative}` : root;
    pyodide.globals.set("__course_spec", JSON.stringify(spec));
    pyodide.globals.set("__course_workspace", workspace);
    self.postMessage({ id, type: "progress", message: "正在执行课程夹具…" });
    const raw = await pyodide.runPythonAsync(pythonRunner);
    self.postMessage({ id, type: "result", result: JSON.parse(raw) });
  } catch (error) {
    self.postMessage({ id, type: "error", message: error instanceof Error ? error.message : String(error) });
  }
};
