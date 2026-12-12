import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

import { catalogPages, pages, releaseScope } from "../content/course.ts";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import { getReaderDiagram } from "../app/reader-diagram.ts";
import { glossary } from "../content/glossary.ts";
import { semanticDiagrams } from "../content/diagram-presentation.ts";

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);
  return worker.fetch(
    new Request("http://localhost/", { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

test("server-renders the complete test plan on first visit", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);
  const html = await response.text();
  assert.match(html, /测试开发 × AI/);
  assert.match(html, /class="app-shell nav-collapsed rail-collapsed"/);
  assert.match(html, /aria-label="展开方案目录"/);
  assert.match(html, /软件与 AI 系统通用测试方案/);
  assert.match(html, />搜索方案和专题</);
  assert.match(html, /https:\/\/github\.com\/wpowen\/test-development-ai-course/);
  assert.match(html, /GitHub 源码/);
  assert.doesNotMatch(html, /GitHub Star|点 Star|支持项目/);
  assert.match(html, new RegExp(`${glossary.length}(?:<!-- -->)? 条`));
  assert.match(html, /不懂的词先查这里/);
  assert.match(html, /aria-label="按阅读任务筛选"/);
  for (const label of ["识别风险", "实施验证", "查证规则", "定位原因", "评审决策"]) {
    assert.match(html, new RegExp(label));
  }
  assert.match(html, /测试前确认版本、验证范围、通过条件和责任人/);
  assert.doesNotMatch(html, /已经完成逐题研究|已通过逐题研究/);
  assert.doesNotMatch(html, />设计思路</);
  assert.match(html, /下载执行包/);
  assert.match(html, /从需求评审到发布验收/);
  assert.match(html, /run_plan.py report round-01/);
  assert.doesNotMatch(html, /cdn\.tailwindcss|codex-preview|Your site is taking shape|SkeletonPreview/);
});

// URL fragments stay in the browser. The root request renders the overall plan,
// so exercise the reader and its fallback figure as React components separately.
test("the first lesson renders its execution plan, stage, workbench and reading aids", async (t) => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true },
  });
  t.after(() => vite.close());
  const { default: Home } = await vite.ssrLoadModule("/app/page.tsx");
  const { CourseVisual } = await vite.ssrLoadModule("/app/course-visual.tsx");
  const { GlossaryView } = await vite.ssrLoadModule("/app/reference-views.tsx");
  const glossaryHtml = renderToStaticMarkup(createElement(GlossaryView, { onOpenPage() {} }));
  assert.match(glossaryHtml, /机制/);
  assert.match(glossaryHtml, /测试开发看什么/);
  assert.match(glossaryHtml, /延伸来源/);
  const directory = renderToStaticMarkup(createElement(Home, { initialView: "path" }));
  assert.match(directory, /阅读测试总方案/);
  assert.match(directory, /测试方法与判定条件索引/);
  assert.match(directory, /必测用例清单/);
  assert.match(directory, /每份专项都可下载 Markdown/);
  const topic = renderToStaticMarkup(createElement(Home, { initialView: "lesson" }));
  assert.doesNotMatch(topic, /退款|订单|算例与结论|模拟输入|浏览器实验台|离线演示/);
  for (const text of ["环境与数据准备", "测试步骤", "判定与复测", "交付记录", "下载测试方法"]) assert.ok(topic.includes(text));
  const overall = renderToStaticMarkup(createElement(Home, { initialView: "plan" }));
  assert.match(overall, /软件与 AI 系统通用测试方案/);
  const html = renderToStaticMarkup(createElement(Home, { initialView: "lesson", initialArchive: true }));
  assert.match(html, /下载方案（Markdown）/);
  for (const label of ["准备输入", "独立判定", "算例与结论", "交付与复验", "方法来源与适用范围"]) {
    assert.ok(html.includes(label), label);
  }
  assert.match(html, /打开术语表/);
  assert.match(html, /data-glossary-term=/);
  assert.match(html, /aria-haspopup="dialog"/);
  assert.match(html, /浏览器实验台/);
  assert.match(html, /id="technical-workbench"/);
  assert.doesNotMatch(html, /cdn\.tailwindcss/);
  assert.equal(html.match(/<h1>(.*?)<\/h1>/s)?.[1].replace(/<[^>]*>/g, ""), "AI 辅助测试的任务分工与审核机制");
  assert.match(html, /下载测试方法/);
  assert.doesNotMatch(html, /学习目标|练习成果|标记本课完成/);
  assert.doesNotMatch(html, /测试开发职业责任与 AI 授权边界/);
  const path = pages[0].architecture.visual.src;
  const diagram = semanticDiagrams[path];
  const src = path + "?v=" + diagram.sha256.slice(0, 12);
  const architecture = html.match(/<section class="architecture-card">([\s\S]*?)<\/section>/)?.[1] ?? "";
  assert.match(architecture, /流程图解/);
  assert.equal(architecture.match(/<h2>(.*?)<\/h2>/s)?.[1].replace(/<[^>]*>/g, ""), diagram.question);
  assert.match(architecture, /data-lifecycle-stage="TD-F01"/);
  assert.match(architecture, /哪些情况必须暂停/);
  assert.match(architecture, /<svg\b/);
  assert.ok(architecture.includes("<li>" + getReaderDiagram(path).rows[0] + "</li>"));
  const figure = renderToStaticMarkup(createElement(CourseVisual, {
    visualSrc: path, visualAlt: diagram.title, diagram: getReaderDiagram(path),
  }));
  assert.match(figure, /<figure class="course-visual" data-semantic-diagram="true"/);
  assert.ok(figure.includes('href="' + src + '"'));
  assert.ok(figure.includes('src="' + src + '" alt="' + diagram.title + "。" + diagram.inference + '"'));
  assert.match(figure, /loading="lazy" decoding="async"/);
  assert.ok(figure.includes([diagram.inference, diagram.note].filter(Boolean).join(" ")));
  assert.match(figure, /aria-pressed="false">放大图<\/button>/);
  assert.match(figure, /<details class="diagram-reading"><summary>读图文字版<\/summary>/);
  assert.ok(figure.includes("<li>" + diagram.rows[0].join("，") + "</li>"));
  assert.doesNotMatch(architecture, /class="architecture-flow"/);
  assert.match(html, />复制使用<\/button>/);
  assert.match(html, />在页面运行<\/button>/);
  assert.match(html, />打开完整 Prompt<\/button>/);
  assert.doesNotMatch(html, /aria-label="不可复制"/);
  assert.match(html, /<details class="materials-card">/);
  assert.doesNotMatch(html, /<details class="materials-card" open>/);
  assert.doesNotMatch(html, />证据与边界</);
  assert.ok(
    html.includes('data-topic="TD-F01"') && html.indexOf('data-topic="TD-F01"') < html.indexOf('class="materials-card"'),
    "配套资料必须位于专题判断之后",
  );
  assert.doesNotMatch(html, /未分类技术内容（不可复制）/);
  assert.doesNotMatch(html, /codex-preview|Your site is taking shape|SkeletonPreview/);
});

test("document-task navigation is styled and contains no retired learning-path UI", async () => {
  const css = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
  const source = await readFile(new URL("../app/reference-views.tsx", import.meta.url), "utf8");
  assert.match(css, /\.document-job-nav/);
  assert.doesNotMatch(source, /三条路径|再从 TD-F01 顺着读|从 TD-F02 进/);
});

test("cold-mirror shell keeps the locked tokens and does not reopen retired directions", async () => {
  const css = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
  const layout = await readFile(new URL("../app/layout.tsx", import.meta.url), "utf8");
  const page = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  const pathOverview = await readFile(new URL("../app/path-overview.tsx", import.meta.url), "utf8");
  assert.match(css, /--canvas:\s*#f8fafc/);
  assert.match(css, /--paper:\s*#ffffff/);
  assert.match(css, /--ink:\s*#0f172a/);
  assert.match(css, /--muted:\s*#64748b/);
  assert.match(css, /--line:\s*#e2e8f0/);
  assert.match(css, /--accent:\s*#0f766e/);
  assert.match(css, /--accent-soft:\s*#ccfbf1/);
  assert.match(css, /--top:\s*52px/);
  assert.match(css, /--side:\s*260px/);
  assert.match(css, /--rail:\s*200px/);
  assert.match(css, /IBM Plex Sans/);
  assert.match(layout, /IBM_Plex_Sans/);
  assert.match(css, /--font-plex/);
  assert.match(page, /浏览器实验台/);
  assert.match(page, /technical-workbench/);
  assert.match(pathOverview, /SolutionDirectory/);
  assert.doesNotMatch(`${css}\n${layout}\n${page}\n${pathOverview}`, /cdn\.tailwindcss|#155e4b|#0e4034|#2563eb|#d8f27a|TD-M13/);
});

test("reader fills the column between the rails and the page rail can collapse", async () => {
  const css = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
  const page = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  assert.match(css, /--rail:\s*200px/);
  assert.match(css, /rail-collapsed/);
  assert.match(css, /\.app-shell\.rail-collapsed \.reader\s*\{[^}]*margin-right:\s*0/);
  assert.match(css, /\.reader-inner\s*\{[^}]*width:\s*100%/);
  assert.match(page, /career-ai-rail-collapsed/);
  assert.match(page, /rail-collapsed/);
  assert.match(page, /收起本页导航/);
  assert.match(page, /展开本页导航/);
  assert.match(page, /aria-expanded=\{!railCollapsed\}/);
  assert.doesNotMatch(css, /min\(760px/);
  assert.doesNotMatch(css, /min\(880px/);
});

test("dynamic build excludes internal topic support files", async () => {
  await assert.rejects(access(new URL("../dist/client/materials/internal-topics/README.md", import.meta.url)));
});

test("ships only validated public pages without empty catalog placeholders", async () => {
  const response = await render();
  const html = await response.text();
  assert.equal(
    releaseScope.promisedPageIds.length,
    new Set(releaseScope.promisedPageIds).size,
    "the release scope must not contain duplicate page IDs",
  );
  assert.deepEqual(
    releaseScope.promisedPageIds,
    pages.map((page) => page.id),
    "the release scope must equal the ordered delivered catalog projection",
  );
  for (const id of releaseScope.promisedPageIds) assert.match(html, new RegExp(`data-page-id="${id}"`));
  for (const id of catalogPages.map((page) => page.id).filter((id) => !releaseScope.promisedPageIds.includes(id))) {
    assert.doesNotMatch(html, new RegExp(`data-page-id="${id}"`));
  }
  assert.doesNotMatch(html, /完整课程|仅提纲|待开发|仅保留知识位置|本页尚未通过逐题研究/);
  assert.doesNotMatch(html, /实验已跑|资料已审/);
  assert.match(html, /测试总方案/);
});
