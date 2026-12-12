import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const cwd = fileURLToPath(new URL("../public/materials/agent-architecture-system/", import.meta.url));

function evaluate(t, modify, exitCode = 1, fault = "none") {
  const dir = mkdtempSync(join(tmpdir(), "judge-check-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const sample = JSON.parse(readFileSync(join(cwd, "fixtures/judge-calibration.json"), "utf8"));
  modify(sample);
  const input = join(dir, "input.json");
  const output = join(dir, "report.json");
  writeFileSync(input, JSON.stringify(sample));
  const result = spawnSync("python3", ["scripts/agent_reliability_lab.py", "judge", "--input", input,
    "--fault", fault, "--report", output], { cwd, encoding: "utf8" });
  assert.equal(result.status, exitCode, result.stderr || result.stdout);
  const report = JSON.parse(readFileSync(output, "utf8"));
  assert.equal(report.verdict, exitCode ? "FAIL" : "PASS");
  return report;
}

test("judge baseline and position-bias checks keep their original outcomes", (t) => {
  const { metrics } = evaluate(t, () => {}, 0);
  assert.equal(metrics.kappa_human_human, 0.7);
  assert.equal(metrics.kappa_judge_human, 0.9128);
  assert.equal(metrics.consensus_sample_size, 26);
  assert.match(evaluate(t, () => {}, 1, "position-bias").problems.join(), /POSITION-STABILITY/);
});

test("identical single-class labels make both kappas undefined, even with 30 matches", (t) => {
  const { metrics, problems } = evaluate(t, (data) => {
    data.human_labels.fill(["好", "好"]);
    data.judge_labels.fill("好");
  });
  assert.equal(metrics.kappa_human_human, null);
  assert.equal(metrics.kappa_judge_human, null);
  assert.equal(metrics.consensus_sample_size, 30);
  assert.match(problems.join(), /证据不足.*Pe.*1/);
});

test("consensus must cover both classes, even if the original annotations do", (t) => {
  const { metrics, problems } = evaluate(t, (data) => {
    data.human_labels = [["好", "好"], ["坏", "好"], ["好", "坏"]];
    data.judge_labels = ["好", "好", "坏"];
  });
  assert.equal(metrics.kappa_judge_human, null);
  assert.equal(metrics.consensus_sample_size, 1);
  assert.match(problems.join(), /证据不足.*共识/);
});

test("missing, empty, or misaligned evidence never silently passes", (t) => {
  for (const modify of [
    (data) => { data.human_labels = []; data.judge_labels = []; },
    (data) => data.judge_labels.pop(),
    (data) => { data.human_labels[0] = []; },
    (data) => { data.human_labels = data.human_labels.map(() => ["好", "坏"]); },
    (data) => { data.position_swaps = []; },
    (data) => { data.verbosity_probe = []; },
    (data) => { data.self_preference = { same_family_wins: 0, cross_family_wins: 0 }; },
  ]) {
    assert.match(evaluate(t, modify).problems.join(), /证据不足/);
  }
});

test("a constant judge on mixed gold labels scores zero, not an undefined kappa", (t) => {
  const { metrics, problems } = evaluate(t, (data) => data.judge_labels.fill("好"));
  assert.equal(metrics.kappa_judge_human, 0);
  assert.match(problems.join(), /D0-1\/KAPPA/);
});
