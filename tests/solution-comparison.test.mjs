import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { pages, publicModules } from "../content/course.ts";
import { comparisons, applicationFor } from "../content/rfc-blueprints/comparison.ts";
import { exercises, recalculate } from "../content/rfc-blueprints/calculation.ts";

const read = name => readFileSync(new URL("../dist-github-pages/" + name, import.meta.url), "utf8");

test("each published lesson has an applied comparison and two traceable alternatives", () => {
  assert.deepEqual(Object.keys(comparisons).sort(), publicModules.map(m => m.id).sort());
  const instructions = new Set();
  const lessons = new Set();
  for (const { id } of publicModules) {
    const { pairs, lessons: mapping } = comparisons[id];
    assert.deepEqual(JSON.parse(read("module-architectures/" + id + ".json")).solutions, pairs);
    const output = JSON.parse(read("course-modules/" + id + ".json")).pages;
    assert.deepEqual(Object.keys(mapping).sort(), output.map(p => p.id).sort());
    const plan = read("technical-plans/" + id + ".md");
    for (const [index, pair] of pairs.entries()) {
      assert.ok(Object.values(mapping).some(([i]) => i === index), pair.topic);
      assert.equal(new URL(pair.repo[1]).hostname, "github.com");
      for (const [name, link, fact] of [pair.vendor, pair.repo]) {
        assert.ok(name && fact && pair.choice && pair.topic);
        assert.equal(new URL(link).protocol, "https:");
        assert.ok(plan.includes(link) && plan.includes(fact) && plan.includes(pair.choice), name);
      }
    }
    for (const p of output) {
      const record = applicationFor(id, p.id);
      assert.deepEqual(p.application, record);
      assert.ok(plan.includes(record.application) && plan.includes(exercises[p.id].context), p.id);
      instructions.add(record.application);
      lessons.add(p.id);
    }
  }
  assert.deepEqual(lessons, new Set(pages.map(p => p.id)));
  assert.equal(instructions.size, pages.length);
});

test("all single-factor exercises handle both outcomes, invalid input and the full integer range", () => {
  assert.deepEqual(Object.keys(exercises).sort(), pages.map(p => p.id).sort());
  assert.match(read("index.html"), /src="lesson-calculator.js"/);
  const script = read("lesson-calculator.js");
  for (const [id, x] of Object.entries(exercises)) {
    assert.ok(script.includes(id), id);
    assert.notEqual(x.expected[0], x.expected[1], id);
    assert.deepEqual([x.initial, x.alternate].map(n => recalculate(id, String(n)).decision), x.expected, id);
    for (const raw of ["", " ", "1.5", "-1", "NaN", "1e3", String(x.max + 1)]) {
      assert.equal(recalculate(id, raw).decision, "待核", id);
    }
    for (let i = 0; i <= x.max; i++) {
      const result = recalculate(id, String(i));
      assert.ok(["通过", "阻断", "待核"].includes(result.decision), id);
      assert.ok(result.result && !/NaN|Infinity|undefined/.test(result.result), id);
    }
  }
});

test("a reassuring aggregate cannot override missing evidence or a hard stop", () => {
  const check = (id, value) => recalculate("TD-" + id, String(value));
  assert.equal(check("P08", 1).decision, "阻断");
  assert.equal(check("T09", 4).decision, "通过");
  assert.equal(check("T09", 5).decision, "阻断");
  assert.match(check("T10", 0).result, /25%.*0\.125/);
  assert.match(check("T10", 10).result, /100%.*1\.000/);
  assert.match(check("PS02", 16).result, /80%.*2 个超时/);
  assert.equal(check("A01", 1).decision, "阻断");
  assert.match(check("AP04", 540).result, /100%.*90\.00%/);
  for (const n of [0, 540, 588, 594, 595]) assert.equal(check("AP04", n).decision, "阻断");
  assert.equal(check("AP04", 596).decision, "通过");
  assert.equal(check("AP08", 103).decision, "通过");
  assert.equal(check("AP08", 104).decision, "阻断");
  assert.equal(check("AG-01", 0).decision, "待核");
  assert.match(check("AG-01", 148).result, /2\.004%/);
  assert.equal(check("AG-01", 148).decision, "待核");
  assert.match(check("AG-01", 149).result, /1\.990%/);
  assert.equal(check("AG-01", 149).decision, "通过");
});
