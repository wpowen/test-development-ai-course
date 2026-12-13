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

test("each published method links the reviewed check, the same copyable program and the primary evidence", async () => {
  const { checks } = await import("../content/fieldwork/index.ts");
  const { fieldCommand, fieldProgram } = await import("../content/fieldwork/program.ts");
  const { copyPlanCommand } = await import("../app/plan-command.ts");
  const runtime = readFileSync(new URL("../scripts/field_check.py", import.meta.url), "utf8");
  const source = read("index.html");
  assert.ok(source.includes(copyPlanCommand.toString()));
  const copied = [];
  const copier = new Script("(" + copyPlanCommand.toString() + ")").runInNewContext({
    navigator: { clipboard: { writeText: text => copied.push(text) } },
    window: { setTimeout: () => {} },
  });
  assert.deepEqual(Object.keys(checks).sort(), index.pages.map(p => p.id).sort());
  const articles = index.modules.flatMap(m => JSON.parse(read("plan-pages/" + m.id + ".json")).pages);
  for (const { id, topicHtml } of articles) {
    const check = checks[id];
    const command = fieldCommand(check);
    const py = read("technical-plans/checks/" + id + ".py");
    assert.equal(py, fieldProgram(id, check, runtime));
    assert.equal(index.pages.find(p => p.id === id).checkpoint, check.title);
    assert.ok(topicHtml.includes('data-plan="technical-plans/' + id + '.html"'), id);
    assert.ok(!topicHtml.includes('href="technical-plans/' + id + '.html"'), id);
    assert.ok(topicHtml.includes('download="' + id + '.zip"'), id);
    const full = read("technical-plans/" + id + ".html");
    const shortcuts = [...topicHtml.matchAll(/data-detail="([^"]+)"/g)];
    assert.ok(shortcuts.length >= 2, id);
    for (const [, key] of shortcuts) assert.ok(full.includes('id="' + key + '"'), id + " " + key);
    assert.ok(topicHtml.includes('data-jump="topic-script"') && topicHtml.includes('id="topic-script"'));
    assert.ok(check.sources.some(([, url]) => new URL(url).hostname === "github.com"), id);
    for (const [title, url, use] of check.sources) {
      assert.equal(new URL(url).protocol, "https:");
      assert.ok(title.trim() && use.trim() && topicHtml.includes(url.replaceAll("&", "&amp;")), id + " " + url);
    }
    const button = { getAttribute: () => "复制脚本", closest: () => ({ querySelector: () => ({ textContent: command }) }) };
    await copier(button);
    assert.equal(copied.pop(), command);
    assert.equal(button.textContent, "已复制");
  }
});

test("a direct glossary visit loads the current definitions before rendering and respects navigation away", async () => {
  const html = read("index.html");
  const version = createHash("sha256").update(read("glossary.json")).digest("hex").slice(0, 12);
  assert.ok(html.includes('fetch("glossary.json?v=' + version + '")'));
  const renderer = html.split("\n").find(line => line.includes("function renderGlossary()"));
  const elements = new Map();
  const getElementById = id => {
    if (!elements.has(id)) elements.set(id, { value: "" });
    return elements.get(id);
  };
  const data = {};
  let current = "glossary";
  const render = new Script(renderer + "\nrenderGlossary").runInNewContext({
    DATA: data, document: { getElementById, querySelectorAll: () => [] },
    async loadGlossary() { await Promise.resolve(); Object.assign(data, JSON.parse(read("glossary.json"))); },
    currentId: () => current, renderPageToc() {}, esc: String,
  });
  await render();
  assert.match(getElementById("glossary-count").textContent, /342 条匹配/);
  const search = getElementById("glossary-search");
  search.value = "已转交却无人受理";
  search.oninput();
  assert.match(getElementById("glossary-list").innerHTML, /安全降级/);
  assert.equal(getElementById("glossary-count").textContent, "1 条匹配");
  const pending = render();
  current = "plan";
  getElementById("tutorial-content").innerHTML = "总方案";
  await pending;
  assert.equal(getElementById("tutorial-content").innerHTML, "总方案");
});

test("all published glossary entries have an independent check and a route to the updated plans", () => {
  const { glossary } = JSON.parse(read("glossary.json"));
  const ids = new Set(index.pages.map(page => page.id));
  assert.equal(glossary.length, 342);
  assert.equal(new Set(glossary.map(item => item.term)).size, glossary.length);
  assert.equal(new Set(glossary.map(item => item.testFocus[0])).size, glossary.length);
  for (const item of glossary) {
    assert.ok(item.pages.length && item.pages.every(id => ids.has(id)), item.term);
    assert.ok(item.plain && item.testFocus[0], item.term);
    assert.ok(item.staticExplanation.includes(item.testFocus[0]), item.term);
    assert.doesNotMatch(item.staticExplanation, /上述步骤|本页规则|这是页面判断所依赖|本课程/);
    if (item.kind === "core") assert.ok(item.mechanism && item.pitfalls[0], item.term);
  }
  assert.match(glossary.find(item => item.term === "pass@1 与 pass^k").plain, /全部成功.*至少一次/);
  assert.match(glossary.find(item => item.term === "TTFT 与 TPOT").staticExplanation, /心跳/);
});
