import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const archive = fileURLToPath(new URL("../public/materials/agent-load-stability.zip", import.meta.url));
const read = (file) => JSON.parse(readFileSync(file, "utf8"));
const digest = (file) => createHash("sha256").update(readFileSync(file)).digest("hex");

test("Agent load ZIP reproduces eight cycles with coherent arrival, generation and deadline clocks", (t) => {
  const temp = mkdtempSync(join(tmpdir(), "td-agent-lab-"));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  execFileSync("python3", ["-m", "zipfile", "-e", archive, temp]);
  const cwd = join(temp, "agent-load-stability");
  const evidence = read(join(cwd, "reports/execution-evidence.json"));
  assert.equal(Object.keys(evidence.topics).length, 8);
  for (const [id, record] of Object.entries(evidence.topics)) {
    const profile = read(join(cwd, "profiles", id + ".json"));
    const output = join(temp, id);
    execFileSync("python3", ["scripts/agent_performance_lab.py", "--manifest", "manifests/" + id + "-lab.json",
      "--mode", "cycle", "--report-dir", output], { cwd });
    const cycle = read(join(output, "cycle-summary.json"));
    assert.deepEqual(cycle.observed_exit_codes, { baseline: 0, fault: 1, repair: 0 });
    assert.equal(digest(join(output, "cycle-summary.json")), record.cycle_report_sha256);
    assert.equal(digest(join(cwd, record.cycle_report)), record.cycle_report_sha256);
    for (const phase of ["baseline", "fault", "repair"]) {
      for (const name of ["traces.jsonl", "summary.json"]) {
        assert.equal(digest(join(output, phase, name)), digest(join(cwd, "reports", id, phase, name)));
      }
      const { metrics } = read(join(output, phase, "summary.json"));
      const rows = readFileSync(join(output, phase, "traces.jsonl"), "utf8").trim().split("\n").map(JSON.parse);
      const interval = profile.phases[phase].arrival_interval_ms;
      assert.equal(rows.length, profile.tasks);
      for (const [index, row] of rows.entries()) {
        assert.ok(Math.abs(row.completed_at_ms - row.admitted_at_ms - row.e2e_ms) < 0.002, row.task_id);
        assert.equal(row.scheduled_at_ms, index * interval);
        assert.equal(row.sent_at_ms, row.admitted_at_ms);
        assert.ok(row.sent_at_ms >= row.scheduled_at_ms);
        assert.ok(Math.abs(row.started_at_ms - row.sent_at_ms - row.queue_ms) < 0.002);
        assert.ok(Math.abs(row.first_token_at_ms - row.sent_at_ms - row.ttft_ms) < 0.002);
        assert.ok(Math.abs(row.last_token_at_ms - row.first_token_at_ms - (row.output_tokens - 1) * row.tpot_ms) < 0.002);
        assert.ok(Math.abs(row.completed_at_ms - row.last_token_at_ms - row.tool_ms - row.retry_delay_ms - row.orchestration_ms) < 0.002);
      }
      const inWindow = rows.filter((row) => row.sent_at_ms < rows.length * interval).length;
      assert.equal(metrics.arrival_rate_fidelity, Number((inWindow / rows.length).toFixed(5)));
      assert.equal(metrics.coordinated_omission_detected, Number(rows.some((row) => row.sent_at_ms > row.scheduled_at_ms)));
      assert.equal(metrics.timeout_budget_valid, Number(rows.every((row) => row.e2e_ms <= profile.good_task_latency_ms)));
      assert.equal(metrics.retry_budget_valid, Number(rows.every((row) => row.retry_count <= profile.good_task_retry_limit)));
      const good = rows.filter((row) => row.business_success && row.e2e_ms <= profile.good_task_latency_ms
        && row.retry_count <= profile.good_task_retry_limit);
      const elapsed = Math.max(...rows.map((row) => row.completed_at_ms)) - rows[0].sent_at_ms;
      assert.ok(Math.abs(metrics.goodput_tasks_per_s - good.length * 1000 / elapsed) < 0.00001);
      if (id === "TD-AP04") {
        assert.equal(metrics.coordinated_omission_detected, Number(phase === "fault"));
        assert.equal(metrics.arrival_rate_fidelity === 1, phase !== "fault");
      }
    }
  }
});

test("closed scheduling without delay is valid, a slow single token still consumes the deadline", () => {
  const cwd = fileURLToPath(new URL("../public/materials/agent-load-stability/", import.meta.url));
  const result = JSON.parse(execFileSync("python3", ["-B", "-c", `
import json, runpy
from pathlib import Path
simulate = runpy.run_path("scripts/agent_performance_lab.py")["simulate"]
profile = json.loads(Path("profiles/TD-AP04.json").read_text())
profile["phases"]["fault"].update(arrival_interval_ms=5000, output_tokens=1,
                                  ttft_ms=1700, retry_count=0, retry_peak=0)
summary, traces = simulate("TD-AP04", "fault", profile)
print(json.dumps(summary["metrics"]))
`], { cwd, encoding: "utf8" }));
  assert.equal(result.coordinated_omission_detected, 0);
  assert.equal(result.arrival_rate_fidelity, 1);
  assert.equal(result.tpot_p95_ms, null);
  assert.equal(result.timeout_budget_valid, 0);
  assert.equal(result.retry_budget_valid, 1);
});
