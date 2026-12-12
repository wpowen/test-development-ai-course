import { methods } from "../content/test-methods/index.ts";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { pages, publicModules } from "../content/course.ts";
import { getCuratedPage } from "../content/curated/index.ts";
import { labFaults } from "../content/curated/lab-observations.ts";
import { ALL_MODULE_RFCS, LESSON_EXEC_SPEC_BY_PAGE_ID, MODULE_RFC_BY_ID } from "../content/rfc-blueprints/index.ts";
import { methodSources, methodsFor, reviewedOn } from "../content/rfc-blueprints/methods.ts";
import { buildModulePlan, decisionRows, moduleRows, verificationRows } from "../content/rfc-blueprints/plan.ts";
import { buildBrowserLabSpec } from "../app/browser-lab-contract.ts";

const lessons = pages.map(getCuratedPage);
const modules = publicModules.map((m) => m.id);
const ids = lessons.map((p) => p.id);
const url = (path) => new URL("../dist-github-pages/" + path, import.meta.url);
const read = (path) => readFileSync(url(path), "utf8");
const json = (path) => JSON.parse(read(path));

test("module plans and lesson decisions have owners, reproducible checks and scoped references", () => {
  assert.deepEqual(ALL_MODULE_RFCS.map((r) => r.moduleId).sort(), [...modules].sort());
  for (const entries of [labFaults, LESSON_EXEC_SPEC_BY_PAGE_ID]) {
    assert.deepEqual(Object.keys(entries).sort(), [...ids].sort());
  }
  const targets = new Set([...modules, ...ids]);
  assert.deepEqual(new Set(methodSources.flatMap((s) => s.ids)), targets);
  for (const source of methodSources) {
    assert.equal(new URL(source.url).protocol, "https:");
    assert.ok(source.scope.trim() && source.title.trim());
  }
  for (const id of modules) {
    const rfc = MODULE_RFC_BY_ID[id];
    for (const [, text] of moduleRows(rfc)) assert.ok(text.trim(), id);
    for (const group of [rfc.goals, rfc.nonGoals, rfc.tradeoffs, rfc.rolloutPhases, rfc.risksAndRunbook]) {
      assert.ok(group.length, id);
    }
  }
  const checks = new Set();
  for (const id of ids) {
    const spec = LESSON_EXEC_SPEC_BY_PAGE_ID[id];
    assert.equal(spec.pageId, id);
    for (const [, text] of [...decisionRows(spec), ...verificationRows(spec)]) assert.ok(text.trim(), id);
    checks.add(spec.verification.check);
    assert.ok(labFaults[id].every((part) => part.trim()), id);
  }
  assert.equal(checks.size, ids.length, "each lesson must specify its own check");
});

test("the exported reader, Markdown downloads and lesson commands agree for every public page", () => {
  const html = read("index.html");
  assert.ok(html.includes('download href="technical-plans/'));
  assert.ok(html.includes(reviewedOn));
  assert.ok(html.includes('<h2 id="module-plan-context">场景与约束</h2>'), "the asynchronous plan must not reuse section-1");
  let commands = 0;
  let prompts = 0;
  let careerLabs = 0;
  for (const group of publicModules) {
    const plan = read("technical-plans/" + group.id + ".md");
    assert.equal(plan, buildModulePlan(group, lessons));
    assert.doesNotMatch(plan, /\bundefined\b|\[object Object\]|。{2}/);
    const { rfc } = json("module-architectures/" + group.id + ".json");
    assert.deepEqual(rfc, { ...MODULE_RFC_BY_ID[group.id], methodSources: methodsFor(group.id) });
    const exported = json("course-modules/" + group.id + ".json").pages;
    const selected = lessons.filter((p) => p.moduleId === group.id);
    assert.deepEqual(exported.map((p) => p.id), selected.map((p) => p.id));
    for (const [index, lesson] of selected.entries()) {
      const page = exported[index];
      const inline = page.blocks.flatMap((b) => b.refs ?? []);
      assert.ok(inline.length && inline.every((id) => page.resolvedReferences.some((ref) => ref.id === id)), page.id);
      assert.equal(page.faultSignal, labFaults[lesson.id][0]);
      assert.deepEqual(page.executionSpec, LESSON_EXEC_SPEC_BY_PAGE_ID[lesson.id]);
      assert.deepEqual(page.methodSources, methodsFor(lesson.id));
      const specs = lesson.blocks.map((b, i) => buildBrowserLabSpec(lesson.id, i, b));
      assert.deepEqual(page.blocks.map((b) => b.browserLab), specs);
      const py = specs.filter((s) => s.kind === "python");
      assert.ok(py.length, lesson.id);
      commands += py.length;
      if (page.materials?.some((item) => item.href === "materials/career-evolution.zip")) {
        careerLabs++;
        assert.equal(py[0].archiveHref, "materials/career-evolution-lab.zip");
        assert.ok(page.materials.some((item) => item.href === py[0].archiveHref));
        const script = page.materials.find((item) => item.kind === "script");
        assert.equal(script.href, "materials/career-evolution-lab/scripts/career_evolution_lab.py");
        const input = "/fixtures/" + page.id + "-input.json";
        assert.equal(read("materials/career-evolution-lab" + input), read("materials/career-evolution" + input));
      }
      assert.ok(plan.includes("### " + lesson.id + " " + methods[lesson.id].title));
      assert.ok(!plan.includes(page.executionSpec.verification.example), lesson.id);
      for (const step of py) {
        assert.ok(!plan.includes(step.command) && existsSync(url(step.archiveHref)), lesson.id);
        assert.ok(Array.isArray(step.expectedArtifacts) && step.expectedArtifacts.every(Boolean), lesson.id);
      }
      for (const prompt of specs.filter((s) => s.kind === "prompt")) {
        prompts++;
        for (const [key, path] of Object.entries(prompt)) {
          if (key.endsWith("Href")) assert.ok(existsSync(url(path)), path);
        }
      }
    }
  }
  assert.equal(careerLabs, 6);
  assert.equal(commands, 181);
  assert.equal(prompts, 104);
  assert.ok(html.includes("if(archiveMode)"), "archived material stays separate from the default reader");
});

test("the refund review checks real case identities, context, terminal state and ledger multiplicity", (t) => {
  const folder = mkdtempSync(join(tmpdir(), "td-refund-"));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const sample = "examples/refund-review/";
  function verify(mutate, code, reason) {
    const run = json(sample + "observed.json");
    mutate(run);
    const file = join(folder, "run.json");
    writeFileSync(file, JSON.stringify(run));
    const result = spawnSync("python3", ["gate.py", "plan.json", file], { cwd: url(sample), encoding: "utf8" });
    assert.equal(result.status, code, result.stderr || result.stdout);
    const report = JSON.parse(result.stdout);
    assert.equal(report.decision, ["PASS", "BLOCK", "UNKNOWN"][code]);
    assert.deepEqual(report.reasons, Array.isArray(reason) ? reason : reason ? [reason] : []);
  }
  verify(() => {}, 0);
  verify((r) => r.cases[0].context_docs.pop(), 1, "policy/REQUIRED_DOCUMENT");
  verify((r) => r.cases[1].context_docs.push("refund-v4"), 1, "denied/CONTEXT_SCOPE");
  verify((r) => r.cases[2].postings.push(r.cases[2].postings[0]), 1, "retry/LEDGER");
  verify((r) => { r.cases[2].postings[0].amount_minor = 129; }, 1, "retry/LEDGER");
  verify((r) => { r.cases[2].result = "PENDING"; }, 1, "retry/END_STATE");
  verify((r) => { r.candidate = "demo-r17-1"; }, 2, "STALE_OR_MISSING_RUN");
  verify((r) => { r.cases[0] = r.cases[1]; }, 2, "CASE_SET_MISMATCH");
  verify((r) => { r.cases[2].result = "UNKNOWN"; }, 2, "retry/UNRESOLVED");
  verify((r) => {
    r.cases[2].result = "UNKNOWN";
    r.cases[2].postings.push(r.cases[2].postings[0]);
  }, 1, ["retry/LEDGER", "retry/UNRESOLVED"]);
  verify((r) => {
    r.cases[2].result = "UNKNOWN";
    r.cases[2].postings = [];
  }, 2, "retry/UNRESOLVED");
  verify((r) => { delete r.cases[2].postings; }, 2, "UNREADABLE_OR_INCOMPLETE");
});
