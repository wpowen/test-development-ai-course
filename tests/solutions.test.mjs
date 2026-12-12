import { routes } from "../content/execution/index.ts";
import { diagrams, markdownFigure } from "../content/plan-diagrams/index.ts";
import { diagramSvg } from "../app/plan-plots.ts";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { overview } from "../content/solutions/overview.ts";
import test from "node:test";
import { Script } from "node:vm";
import { renderToStaticMarkup } from "react-dom/server";
import { SolutionBody } from "../app/solution-view.ts";
import { solutions } from "../content/solutions/index.ts";
import { solutionMarkdown } from "../content/solutions/markdown.ts";

const read = path => readFileSync(new URL("../dist-github-pages/" + path, import.meta.url), "utf8");
const index = JSON.parse(read("course-index.json"));

test("the shipped script parses and the directory leads to a distinct design for every topic", () => {
  const scripts = [...read("index.html").matchAll(/<script>([\s\S]+?)<\/script>/g)];
  assert.ok(scripts.length);
  for (const [, code] of scripts) new Script(code);
  assert.deepEqual(Object.keys(solutions).sort(), index.modules.map(m => m.id).sort());
  assert.equal(new Set(Object.values(solutions).map(s => s.title)).size, 13);
  for (const page of index.pages) assert.ok(solutions[page.moduleId], page.id);
});

for (const [id, design] of Object.entries(solutions)) {
  test(id + " serves the same test strategy, references and acceptance methods online and in Markdown", () => {
    const payload = read("module-architectures/" + id + ".json");
    const html = JSON.parse(payload).designHtml;
    const published = read("plan-pages/" + id + ".json");
    const normal = JSON.parse(published);
    assert.equal(index.readerVersions[id], createHash("sha256").update(published).digest("hex").slice(0, 12));
    assert.equal(normal.designHtml, html);
    const archived = JSON.parse(read("course-modules/" + id + ".json"));
    assert.deepEqual(normal.pages, archived.pages.map(({ id, moduleId, title, topicHtml }) => ({ id, moduleId, title, topicHtml })));
    assert.doesNotMatch(published, /退款|订单|客服|模拟账本|R-17|离线演示|算例与结论|browserLab|executionSpec/);
    assert.equal(index.designVersions[id], createHash("sha256").update(payload).digest("hex").slice(0, 12));
    assert.equal(html, renderToStaticMarkup(SolutionBody({ id })));
    const md = read("technical-plans/" + id + ".md");
    const primary = md.split("\n## 实施附录")[0].trim();
    assert.equal(primary, solutionMarkdown(id, design));
    assert.doesNotMatch(primary, /学习目标|本课|课后|学员|练习任务/);
    assert.match(html, /class="design-article"/);
    assert.ok(design.sources.length > 0);
    for (const source of design.sources) {
      assert.equal(new URL(source.url).protocol, "https:");
      assert.ok(source.use.trim() && source.label.trim());
    }
    for (const { blocks } of design.sections) {
      for (const block of blocks) {
        if (typeof block !== "string" && "rows" in block)
          assert.ok(block.rows.every(row => row.length === block.headers.length));
      }
    }
    assert.ok(design.sections.length >= 5);
    assert.ok(design.sections.some(s => s.blocks.some(b => typeof b === "object" && "rows" in b)));
    assert.doesNotMatch(primary, /~~~python|模拟输入|退款|客服|订单|本例|R-17/);
  });
}

test("the overall plan is available online and offline with no fixed project or fabricated results", () => {
  const payload = read("module-architectures/plan.json");
  assert.equal(index.designVersions.plan, createHash("sha256").update(payload).digest("hex").slice(0, 12));
  const html = JSON.parse(payload).designHtml;
  assert.equal(html, renderToStaticMarkup(SolutionBody({ id: "plan" })));
  const md = read("technical-plans/TECHNICAL-PLAN.md");
  assert.equal(md, solutionMarkdown("总方案", overview) + "\n");
  assert.doesNotMatch(md, /退款|客服|订单|本例|R-17/);
  for (const command of ["python3 run_plan.py prepare case-plan.csv round-01", "python3 run_plan.py report round-01"]) {
    assert.ok(html.includes(command) && md.includes(command));
  }
  for (const file of ["technical-plans.zip", "case-plan.csv", "test-matrix.csv", "project-template.md"]) {
    assert.ok(html.includes('download="' + file + '"'));
  }
  for (const target of ["design-3", "design-6"]) {
    assert.ok(html.includes('data-jump="' + target + '"') && html.includes('id="' + target + '"'));
  }
  for (const { title } of overview.sections) assert.ok(html.includes(title) && md.includes(title));
  for (const id of Object.keys(solutions)) assert.ok(html.includes('href="#' + id + '"'));
});

test("default pages show the current diagrams, with compact layouts, zoom and matching downloads", () => {
  const seen = new Set();
  function verify(html, ids, file) {
    const found = [...html.matchAll(/<figure class="plan-figure" data-figure="([^"]+)"/g)].map(m => m[1]);
    assert.deepEqual(found, ids, file);
    const md = read("technical-plans/" + file);
    for (const id of ids) {
      assert.ok(!seen.has(id), "Duplicate diagram " + id);
      seen.add(id);
      const chart = diagrams[id];
      const svg = read("technical-plans/figures/" + id + ".svg");
      assert.ok(html.includes(svg) && html.includes(renderToStaticMarkup(diagramSvg(chart, true))), id);
      assert.ok(html.includes('popoverTarget="viewer-' + id + '"') && html.includes('id="viewer-' + id + '"'), id);
      assert.ok(md.includes(markdownFigure(id)), id);
      assert.ok(svg.includes('aria-label=') && svg.includes("<title>") && svg.includes("<desc>"), id);
      const limit = (s, width) => assert.ok(s.trim() && Array.from(s).length <= width, id + " " + s);
      if ("nodes" in chart || chart.kind === "cases") {
        for (const [heading, detail] of ("nodes" in chart ? chart.nodes : chart.rows)) {
          limit(heading, 7);
          limit(detail, 8);
        }
      } else if (chart.kind === "sequence") {
        chart.actors.forEach(s => limit(s, 5));
        for (const [from, to, message] of chart.messages) {
          assert.notEqual(from, to, id);
          limit(message, 8);
        }
      } else if (chart.kind === "matrix") {
        [...chart.columns, ...chart.rows, ...chart.cells].forEach(s => limit(s, 6));
      }
    }
  }
  assert.match(read("index.html"), /directory-map/);
  verify(JSON.parse(read("module-architectures/plan.json")).designHtml,
    ["plan", "oracle", "retest", "decision", "recovery"], "TECHNICAL-PLAN.md");
  for (const { id } of index.modules) {
    const current = JSON.parse(read("plan-pages/" + id + ".json"));
    verify(current.designHtml, [id + "-flow", id, id + "-extra"], id + ".md");
    for (const page of current.pages) verify(page.topicHtml, [page.id], "topics/" + page.id + ".md");
  }
  assert.deepEqual([...seen].sort(), Object.keys(diagrams).sort());
  assert.equal(new Set(Object.values(diagrams).map(d => d.title)).size, seen.size);
});

test("every specialty assigns its methods to actionable stages without omissions or duplicates", () => {
  assert.deepEqual(Object.keys(routes).sort(), Object.keys(solutions).sort());
  for (const [id, route] of Object.entries(routes)) {
    const { designHtml: html, pages } = JSON.parse(read("plan-pages/" + id + ".json"));
    const md = read("technical-plans/" + id + ".md");
    const ids = route.stages.flatMap(stage => stage.ids);
    assert.deepEqual([...ids].sort(), pages.map(p => p.id).sort(), id);
    assert.deepEqual([...md.matchAll(/^### (TD-\S+) /gm)].map(m => m[1]), ids, id);
    assert.equal(route.stages.length, 3);
    for (const text of [route.entry, route.caption, ...route.stages.map(stage => stage.check)]) {
      assert.ok(html.includes(text) && md.includes(text), id + " " + text);
    }
    for (const stage of route.stages) {
      assert.ok(stage.label.length <= 8 && stage.ids.length, id);
      for (const mid of stage.ids) assert.ok(html.includes('href="#' + mid + '"'), mid);
    }
    assert.ok(route.gate.length <= 8 && route.hold.length <= 9 && route.deliver.length <= 9, id);
  }
});
