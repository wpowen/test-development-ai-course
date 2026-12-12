import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { TopicBody } from "../app/topic-view.ts";
import { pages } from "../content/course.ts";
import { topics } from "../content/topic-reviews/index.ts";
import { topicScript } from "../content/topic-reviews/script.ts";
import { buildTopicMarkdown } from "../content/topic-reviews/markdown.ts";

const root = fileURLToPath(new URL("../dist-github-pages/", import.meta.url));
const read = name => readFileSync(join(root, name), "utf8");
const folder = "technical-plans/topics/";

test("every catalog entry has one decision, a standalone document, an executable check and a replay record", () => {
  const index = JSON.parse(read("course-index.json"));
  const report = read("technical-plans/RESULTS.md");
  const ids = pages.map(p => p.id);
  assert.deepEqual(Object.keys(topics).sort(), [...ids].sort());
  for (const field of ["title", "situation", "analysis", "action"]) {
    assert.equal(new Set(Object.values(topics).map(t => t[field])).size, ids.length, field);
  }
  for (const { id: moduleId } of index.modules) {
    const plan = read("technical-plans/" + moduleId + ".md");
    const design = JSON.parse(read("module-architectures/" + moduleId + ".json")).designHtml;
    const section = JSON.parse(read("course-modules/" + moduleId + ".json"));
    for (const { id, title, topicHtml, labScope } of section.pages) {
      const t = topics[id];
      const meta = index.pages.find(p => p.id === id);
      assert.equal(meta.title, t.title);
      assert.equal(title, t.title);
      assert.equal(meta.summary, t.situation);
      assert.ok(design.includes('href="#' + id + '"'), id);
      assert.equal(topicHtml, renderToStaticMarkup(TopicBody({ id, moduleId, folder })));
      assert.equal(topicHtml.match(/<h1>(.*?)<\/h1>/s)?.[1].replace(/<[^>]*>/g, ""), t.title);
      assert.doesNotMatch(topicHtml, /学习目标|课程|本课|练习任务|学员|标记完成|课后作业/);
      const md = read(folder + id + ".md");
      const script = read(folder + id + ".py");
      assert.equal(md, buildTopicMarkdown(id, moduleId));
      assert.equal(script, topicScript(id, t));
      assert.ok(md.includes("~~~python\n" + script + "~~~"), id);
      for (const text of [t.title, t.situation, t.analysis, t.action, t.check.scope]) {
        assert.ok(text.trim() && plan.includes(text) && md.includes(text), id + " inconsistent: " + text);
      }
      for (const suffix of [".md", ".py"]) {
        assert.ok(topicHtml.includes('href="' + folder + id + suffix + '"'), id);
        assert.ok(report.includes("](topics/" + id + suffix + ")"), id);
      }
      assert.ok(labScope.trim() && plan.includes(labScope), id);
    }
  }
});

function workspace(t) {
  const dir = mkdtempSync(join(tmpdir(), "topic-review-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function run(dir, script, ...args) {
  const result = spawnSync("python3", ["-I", join(root, script), ...args], { cwd: dir, encoding: "utf8", timeout: 5000 });
  assert.equal(result.stderr, "", script + " " + result.stderr);
  return result;
}

test("modified observations catch errors independently of the three packaged inputs", t => {
  const dir = workspace(t);
  function check(id, expected, mutate) {
    const sample = structuredClone(topics["TD-" + id].check.good);
    const data = typeof mutate === "function" ? (mutate(sample), sample) : mutate;
    writeFileSync(join(dir, "current.json"), JSON.stringify(data));
    const result = run(dir, folder + "TD-" + id + ".py", "current.json");
    assert.equal(result.status, expected, id + " " + result.stdout);
    assert.ok(result.stdout.startsWith(["PASS", "BLOCK", "UNKNOWN"][expected] + " "), id);
    return result.stdout;
  }
  check("P03", 1, p => { p.rows.push(["L9", "K18", "CNY", 8000]); p.watermark = 10; });
  check("P03", 2, p => p.rows.push(p.rows[0]));
  check("PS01", 1, p => { p.before = { L0: 8800 }; p.after = { L0: 8800, L1: 8800 }; });
  check("PS09", 1, p => Object.assign(p, { arrivals: 100, unsafe: [1], millisUSD: 1000 }));
  check("F04", 2, { before: [], after: [], accepted_ms: 100, drained_ms: 10000, audit_ms: 9000 });
  check("T05", 1, { approved: ["R12", "R14"], locations: ["refund:32", "audit:17"], proposals: [["R-ROUTE", "R12", "refund:32"]] });
  check("T07", 1, { deliveries: ["idem-a", "idem-a"], ledger: [["idem-a", "p1", 100], ["idem-b", "p2", 100]], closed: false });
  check("T10", 2, { relevant: ["P7:r2", "other"], required: [], ranking: ["other"] });
  const dual = { query: "Q18", relevant: ["P7:r2", "P8:r1"], required: ["P7:r2", "P8:r1"] };
  check("T10", 1, { ...dual, ranking: ["P7:r2", "P7:r2"] });
  check("T10", 0, { ...dual, ranking: ["P7:r2", "P8:r1"] });
  assert.match(check("T10", 1, p => { p.ranking = ["D1", "D2", "D3", "D4", "D5", "P7:r2"]; }), /RR@10=0.167/);
  check("A02", 1, p => { p.stream = p.stream.slice(0, -1); });
  check("A02", 1, p => { p.calls[0][1] = "A18"; });
  check("A02", 2, p => { p.calls = [["c1"]]; });
  check("A06", 1, p => { p.wait_ms = 0; });
  check("B04", 2, p => { p.before.prompt = null; p.after.prompt = "p2"; });
  check("B04", 1, p => { p.before.prompt = "p1"; p.after.prompt = "p2"; });
  check("QP02", 1, p => { p.report = ["B", 9002, "r42"]; });
  check("QP02", 2, p => { p.rows[2][0] = "C04"; });
  check("QP04", 1, p => { p.tickets[1][3] = "A-1"; });
  check("X601", 1, p => { p.A = [50, 46, null, 1]; });
  check("T23", 1, p => { p.fees = { first: 8000 }; });
  check("T24", 1, p => { p.now = p.waiver.expires; delete p.waiver.approved; });
  check("AP05", 1, p => { p.b.model = "other"; });
  check("AG-01", 2, { a: "000", b: "000", judge: "000", gold: "000" });
  assert.match(check("AG-02", 1, p => { p.trace[0][1] = "O99"; p.trace[1][3] = 10000; }), /第 1 步/);
  check("AG-04", 1, { old: 7, revoked: 1200, commits: [[6, 1600, 1700], [8, 1700, 1900]], closed: true });
});

test("R-17 keeps known violations when other evidence is missing, without importing stale runs", t => {
  const dir = workspace(t);
  const base = "examples/refund-review/";
  for (const [expected, signal, change] of [
    [0, [], () => {}],
    [2, ["CASE_SET_MISMATCH"], x => x.cases.shift()],
    [1, ["retry/LEDGER", "CASE_SET_MISMATCH"], x => { x.cases.shift(); x.cases[1].postings.push(x.cases[1].postings[0]); }],
    [1, ["denied/CONTEXT_SCOPE", "retry/UNRESOLVED"], x => { x.cases[1].context_docs.push("refund-v4"); x.cases[2].result = "UNKNOWN"; }],
    [2, ["STALE_OR_MISSING_RUN"], x => { x.run_id = "old"; x.cases[2].postings.push(x.cases[2].postings[0]); }],
  ]) {
    const observed = JSON.parse(read(base + "observed.json"));
    change(observed);
    writeFileSync(join(dir, "observed.json"), JSON.stringify(observed));
    const result = run(dir, base + "gate.py", join(root, base + "plan.json"), "observed.json");
    assert.equal(result.status, expected, result.stdout);
    assert.deepEqual(JSON.parse(result.stdout).reasons, signal);
  }
});
