import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { access, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

import { catalogPages, pages, publicModules, releaseScope } from "../content/course.ts";
import { moduleOverviews } from "../content/module-overviews.ts";
import { semanticDiagrams } from "../content/diagram-presentation.ts";
import { solutions } from "../content/solutions/index.ts";
import { searchDirectory } from "../app/directory-client.ts";
import { designGroups, readerModule } from "../content/site.ts";

const siteRoot = fileURLToPath(new URL("..", import.meta.url));
const html = await readFile(new URL("../dist-github-pages/index.html", import.meta.url), "utf8");
const staticIndex = JSON.parse(await readFile(new URL("../dist-github-pages/course-index.json", import.meta.url), "utf8"));
const staticGlossary = JSON.parse(await readFile(new URL("../dist-github-pages/glossary.json", import.meta.url), "utf8"));
const staticModulesText = await Promise.all(
  publicModules.map((module) => readFile(new URL(`../dist-github-pages/course-modules/${module.id}.json`, import.meta.url), "utf8")),
).then((modules) => modules.join("\n"));
const courseSource = await readFile(new URL("../content/course.ts", import.meta.url), "utf8");

test("the directory links the general plan, all specialties and editable project documents", () => {
  const rendered = JSON.parse(html.match(/function renderPathOverview\(\).*?innerHTML=(.*?);renderPageToc\(\)/)[1]);
  assert.deepEqual(staticIndex.modules, publicModules.map(readerModule));
  assert.deepEqual(designGroups.flatMap((g) => g.moduleIds).sort(), publicModules.map((m) => m.id).sort());
  assert.ok(rendered.includes(`href="#plan"`));
  for (const { id } of staticIndex.modules) {
    assert.ok(rendered.includes('href="#' + id + '"'), id);
    assert.ok(rendered.includes(solutions[id].title), id);
  }
  assert.doesNotMatch(rendered, /退款|客服|折扣|促销|订单|R-17|算例|案例|学习目标/);
  for (const link of ["test-matrix.csv", "project-template.md", "technical-plans.zip"]) assert.ok(rendered.includes(link));
});

function assertReviewedDiagram(diagram, visual) {
  const assetPath = visual.src.split(/[?#]/, 1)[0].replace(/^\.?\//, "");
  const reviewed = semanticDiagrams[assetPath];
  assert.ok(reviewed, assetPath);
  assert.deepEqual(diagram, {
    src: assetPath + "?v=" + reviewed.sha256.slice(0, 12),
    title: reviewed.title,
    question: reviewed.question,
    alt: reviewed.title + "。" + reviewed.inference,
    caption: [reviewed.inference, reviewed.note].filter(Boolean).join(" "),
    ordered: reviewed.ordered,
    rows: reviewed.rows.map((row) => row.map((phrase, index) =>
      index > 0 && !/[。？！；：，、]$/.test(row[index - 1]) ? "，" + phrase : phrase,
    ).join("")),
  }, assetPath);
}

function validateMaterials(...args) {
  return spawnSync("python3", ["scripts/validate-material-archives.py", "--skip-labs", ...args], {
    cwd: siteRoot,
    encoding: "utf8",
  });
}

test("static GitHub Pages export contains the professional curriculum", async () => {
  assert.ok(Buffer.byteLength(html) < 250_000, "the entry shell must not inline every lesson and glossary record");
  assert.deepEqual(pages.map((page) => page.id), releaseScope.promisedPageIds);
  for (const id of releaseScope.promisedPageIds) assert.match(JSON.stringify(staticIndex.pages), new RegExp(`"id":"${id}"`));
  for (const id of catalogPages.map((page) => page.id).filter((id) => !releaseScope.promisedPageIds.includes(id))) {
    assert.doesNotMatch(JSON.stringify(staticIndex.pages), new RegExp(`"id":"${id}"`));
  }
  assert.match(html, /已读专题/);
  assert.doesNotMatch(html, /学习目标|练习成果|标记本课完成/);
  assert.doesNotMatch(html, /firstUsablePath|专业主路径已完成|当前深度路径/);
  assert.equal(staticIndex.defaultPageId, pages[0].id);
  assert.match(html, /localStorage/);
  assert.match(html, /输入回归、RAG、TTFT/);
  assert.match(html, />搜索方案和专题</);
  assert.match(html, /id="document-job-nav"/);
  assert.match(html, /aria-controls="document-job-nav"/);
  for (const label of ["识别风险", "实施验证", "查证规则", "定位原因", "评审决策"]) {
    assert.match(html, new RegExp(label));
  }
  assert.match(html, /class=references-card/);
  assert.match(html, /class=block-refs/);
  assert.match(html, /不能证明/);
  assert.match(html, /测试前确认版本、验证范围、通过条件和责任人/);
  assert.doesNotMatch(html, /已经完成逐题研究|已通过逐题研究/);
  assert.match(html, /https:\/\/github\.com\/wpowen\/test-development-ai-course/);
  assert.match(html, /GitHub 源码/);
  assert.doesNotMatch(html, /GitHub Star|点 Star|支持项目/);
  assert.match(html, /id="nav-toggle"/);
  assert.match(html, /career-ai-nav-collapsed/);
  assert.match(html, /aria-controls="side"/);
  assert.match(html, /id="reference-nav"/);
  assert.equal(staticIndex.moduleOverviews, undefined);
  assert.match(html, /function renderModuleOverview\(\)/);
  assert.match(html, /实施附录 · 流程图、工具对比与排期/);
  const directory = html.match(/<nav id="course-nav"[\s\S]*?<\/nav>/)[0];
  assert.deepEqual(Array.from(directory.matchAll(/<div class="dir-row"><a href="#([^"]+)"/g), m => m[1]),
    designGroups.flatMap(group => group.moduleIds));
  assert.deepEqual(Array.from(directory.matchAll(/data-page-id="([^"]+)"/g), m => m[1]).sort(),
    pages.map(page => page.id).sort());
  assert.match(html, /DATA\.modules\.some\(module=>module\.id===id\)/);
  const publicIds = new Set(publicModules.map((module) => module.id));
  for (const [moduleId, overview] of Object.entries(moduleOverviews)) {
    if (!publicIds.has(moduleId)) {
      assert.equal(staticIndex.designVersions[moduleId], undefined, `${moduleId} stays out of the public nav payload`);
      await assert.rejects(access(new URL(`../dist-github-pages/course-modules/${moduleId}.json`, import.meta.url)));
      await assert.rejects(access(new URL(`../dist-github-pages/visuals/modules/${moduleId}.svg`, import.meta.url)));
      continue;
    }
    const { diagram, ...canonicalOverview } = JSON.parse(await readFile(new URL(`../dist-github-pages/module-architectures/${moduleId}.json`, import.meta.url), "utf8")).overview;
    assert.deepEqual(canonicalOverview, overview);
    assertReviewedDiagram(diagram, overview.panorama);
    const modulePayload = await readFile(new URL(`../dist-github-pages/course-modules/${moduleId}.json`, import.meta.url), "utf8");
    assert.equal(staticIndex.moduleVersions[moduleId], createHash("sha256").update(modulePayload).digest("hex").slice(0, 12));
    const moduleData = JSON.parse(modulePayload);
    assert.ok(moduleData.pages.length > 0);
    for (const page of moduleData.pages) {
      const canonical = pages.find((item) => item.id === page.id);
      assert.ok(canonical, page.id);
      assert.deepEqual(page.architecture, canonical.architecture);
      if (canonical.architecture?.visual) assertReviewedDiagram(page.diagram, canonical.architecture.visual);
    }
  }
  assert.doesNotMatch(html, /TD-M13|TD-AI-00|TD-AI-06|TD-AI-07|进入 Agent 测试入门/);
  assert.ok(html.includes('fetch("course-modules/"+moduleId+".json?v="+DATA.moduleVersions[moduleId])'));
  assert.match(html, /<details class=diagram-reading><summary>读图文字版<\/summary>/);
  assert.match(html, /glossary\.json/);
  const references = html.match(/<nav id="reference-nav"[\s\S]*?<\/nav>/)[0];
  assert.deepEqual(Array.from(references.matchAll(/href="#([^"]+)"/g), m => m[1]), ["plan", "path", "glossary"]);
  assert.match(html, />术语表</);
  assert.ok(staticGlossary.glossary.length > 0);
  assert.match(JSON.stringify(staticGlossary), /AI（人工智能）/);
  assert.match(JSON.stringify(staticGlossary), /机制：/);
  assert.match(JSON.stringify(staticGlossary), /测试开发看什么：/);
  assert.match(JSON.stringify(staticGlossary), /延伸来源：/);
  assert.doesNotMatch(JSON.stringify(staticGlossary), /退款|订单|客服|本课程|可复用例子/);
  assert.ok(staticGlossary.glossary.every(entry => !entry.example));
  assert.match(JSON.stringify(staticGlossary), /pass@1 衡量单次尝试的成功概率/);
  assert.match(JSON.stringify(staticGlossary), /取值可为负/);
  assert.match(JSON.stringify(staticGlossary), /直接估计差值及其区间/);
  assert.ok(html.includes('fetch("plan-pages/"+id+".json?v="+DATA.readerVersions[id])'));
  assert.equal(staticIndex.glossaryCount, staticGlossary.glossary.length);
  assert.match(html, /打开术语表（"\+DATA\.glossaryCount\+" 条）/);
  assert.match(html, /data-glossary-term/);
  assert.match(html, /class=["']?glossary-drawer/);
  assert.match(html, /aria-haspopup=dialog/);
  assert.match(html, /event\.key==="Escape"/);
  assert.match(html, /function terms\(/);
  assert.match(html, /function openGlossaryTerm\(/);
  assert.equal((html.match(/"moduleId":"TD-/g) ?? []).length, releaseScope.promisedPageIds.length);
  assert.match(html, new RegExp(`"validatedAt":"${releaseScope.validatedAt}"`));
  assert.match(html, /DATA\.releaseScope\.validatedAt/);
  assert.doesNotMatch(html, /"status":"planned"/);
  assert.doesNotMatch(html, /"status":"outlined"|"status":"blocked"/);
  assert.doesNotMatch(html, /仅保留知识位置|本页尚未开发|本页尚未通过逐题研究|提纲\/待重写/);
  assert.match(html, /测试方法与判定条件索引/);
  assert.match(html, /必测用例清单/);
  assert.ok(html.includes('if(!id)return"plan"'));
  for (const material of ["api-ai-automation.zip", "ui-mobile-automation.zip", "reliability-chaos-observability.zip", "quality-platform-integrations.zip"]) assert.match(staticModulesText, new RegExp(material));
  assert.match(staticModulesText, /basis_gate_and_candidate_review\.py/);
  assert.match(staticModulesText, /gitlab_sha_junit_gate\.py/);
  assert.match(staticModulesText, /ephemeral_namespace_cleanup\.py/);
  assert.match(staticModulesText, /event_replay_and_reconcile\.py/);
  assert.doesNotMatch(html, /本页完成后|你会带走|轮到你动手|你应该看到 \/ 得出|别踩这个坑/);
  assert.match(courseSource, /incompleteStatuses[^;]+planned[^;]+outlined[^;]+blocked/s);
  assert.doesNotMatch(staticModulesText, /"technicalPresentation":\{"kind":"legacy-untyped"/);
  assert.doesNotMatch(html, /未分类技术内容（不可复制）/);
  assert.match(staticModulesText, /"technicalPresentation":\{"kind":"command"/);
  assert.match(staticModulesText, /"technicalPresentation":\{"kind":"prompt"/);
  assert.match(html, /复制使用/);
  assert.match(html, /在页面运行/);
  assert.match(html, /打开完整 Prompt/);
  assert.match(html, /pyodide-lab-worker\.js/);
  assert.doesNotMatch(html, /aria-label="不可复制"/);
  assert.match(html, /<details class=materials><summary>/);
  assert.doesNotMatch(html, /<details class=materials open>/);
  assert.doesNotMatch(html, /<section class=evidence>|>证据与边界</);
  assert.ok(
    html.includes("p.topicHtml") && html.indexOf("p.topicHtml") < html.indexOf("<details class=materials><summary>"),
    "静态站点先显示专题判断，再显示附件",
  );
  assert.ok(
    html.indexOf("<details class=materials><summary>") < html.indexOf("class=glossary-footer"),
    "静态站点的术语入口必须位于随课物料之后",
  );
  assert.match(html, /technicalPresentation\.content/);
  assert.doesNotMatch(html, /clipboard\.writeText\(p\.blocks\[Number\(b\.dataset\.copy\)\]\.code\)/);
});

test("static export excludes unreferenced internal material surfaces", async () => {
  await assert.rejects(access(new URL("../dist-github-pages/materials/internal-topics/README.md", import.meta.url)));
});

test("static export ships syntactically valid client JavaScript", () => {
  const match = html.match(/<script>([\s\S]*)<\/script>/);
  assert.ok(match, "inline client script must exist");
  assert.doesNotThrow(() => new vm.Script(match[1], { filename: "github-pages-inline.js" }));
});

test("the mobile stylesheet follows the desktop rules and changes its URL with the content", async () => {
  const css = await readFile(new URL("../dist-github-pages/mobile.css", import.meta.url), "utf8");
  const sources = await Promise.all(["mobile.css", "solutions.css", "directory-icons.css", "directory.css"].map((name) =>
    readFile(new URL("../app/" + name, import.meta.url), "utf8")));
  assert.equal(css, sources.join("\n"));
  const version = createHash("sha256").update(css).digest("hex").slice(0, 12);
  const link = '<link rel="stylesheet" href="mobile.css?v=' + version + '">';
  assert.ok(html.indexOf(link) > html.lastIndexOf("</style>"));
  assert.ok(html.indexOf(link) < html.indexOf("</head>"));
});

test("directory search resolves public IDs, abbreviations and tasks without promoting every sibling", () => {
  const ids = (q, task = "all") => searchDirectory(staticIndex, q, task).map(hit => hit.id);
  for (const entry of [...staticIndex.modules, ...staticIndex.pages]) {
    assert.deepEqual(ids(entry.id), [entry.id]);
    assert.deepEqual(ids(entry.id.slice(3).replaceAll("-", "").toLowerCase()), [entry.id]);
    assert.ok(ids(entry.title).includes(entry.id), entry.title);
  }
  assert.deepEqual(ids(" ＴＴＦＴ "), ["TD-A03"]);
  assert.equal(ids("rag")[0], "TD-T12");
  assert.ok(ids("RAG").includes("TD-M03"));
  assert.ok(ids("agent 吞吐").includes("TD-AP02"));
  assert.ok(!ids("agent").includes("TD-AP06"));
  assert.deepEqual(ids("rag", "do"), ["TD-T09", "TD-T10", "TD-T11"]);
  assert.deepEqual(ids("没这个编号123"), []);
  for (const job of new Set(staticIndex.pages.map(p => p.readerJob))) {
    assert.deepEqual(ids("", job), staticIndex.pages.filter(p => p.readerJob === job).map(p => p.id));
  }
});

test("the reading area and diagrams fill the space left by the navigation panels", async () => {
  const css = await readFile(new URL("../dist-github-pages/mobile.css", import.meta.url), "utf8");
  for (const selector of [".solution-directory, .design-article", ".topic-crumb, .reader-inner", ".plot-canvas svg, .plot-scroll svg"]) {
    const start = css.indexOf(selector);
    assert.notEqual(start, -1, selector);
    const rule = css.slice(start, css.indexOf("}", start));
    assert.match(rule, /(?:^|[;{])\s*width:\s*100%/);
    assert.doesNotMatch(rule, /max-width:\s*\d+px/);
  }
  assert.match(css, /@container article \(min-width:/);
  assert.match(html, /class="app-shell nav-collapsed rail-collapsed"/);
  for (const panel of ["nav", "rail"]) {
    assert.ok(html.includes('getItem("career-ai-' + panel + '-collapsed")!=="0"'));
  }
});

test("narrow tables retain column labels and every architecture has its own zoom control", () => {
  const table = html.match(/function comparisonTable\([\s\S]*?\n\}/)?.[0];
  const figure = html.match(/function lifecycleFigure\([\s\S]*?\n\}/)?.[0];
  assert.ok(table && figure);
  const render = vm.runInNewContext(table + "\n" + figure + "\n({comparisonTable,lifecycleFigure})");
  const output = render.comparisonTable(["输入", "结论"], [["A", "通过"], ["B", "阻断"]], String);
  assert.deepEqual([...output.matchAll(/<span class=cell-label>(.+?)<\/span>(.+?)<\/td>/g)]
    .map(([, label, value]) => [label, value]), [["输入", "A"], ["结论", "通过"], ["输入", "B"], ["结论", "阻断"]]);
  assert.match(render.lifecycleFigure("<svg></svg>"), /data-diagram-zoom aria-pressed="false"[^]*class=lc-svg-box><svg>/);
  for (const source of ["lc.masterSvg", "cur.svg", "stage.svg"]) assert.ok(html.includes("lifecycleFigure(" + source + ")"));
});

test("static export does not include private Sites configuration", () => {
  assert.doesNotMatch(html, /hosting\.json|"project_id"\s*:|"account_id"\s*:/i);
});

test("static material folders and ZIPs exactly match the canonical public projection", () => {
  const result = validateMaterials("--static-root", "dist-github-pages");
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
  assert.match(result.stdout, /canonical\/public projection/);
  assert.match(result.stdout, /public\/static projection/);
  assert.match(result.stdout, /ZIP member\/hash closure/);
});

test("an obsolete PASS release manifest fails explicitly as stale", async () => {
  const releaseRoot = await mkdtemp(path.join(tmpdir(), "stale-course-release-"));
  try {
    await writeFile(
      path.join(releaseRoot, "RELEASE-MANIFEST.json"),
      JSON.stringify({ validation_verdict: "PASS", content_hash: "sha256:obsolete" }),
    );
    const result = validateMaterials("--skip-source", "--release-root", releaseRoot);
    assert.notEqual(result.status, 0, "a legacy PASS manifest must not pass the current release contract");
    assert.match(result.stderr, /stale release manifest/);
    assert.match(result.stderr, /SOLUTION-MANIFEST\.json/);
  } finally {
    await rm(releaseRoot, { recursive: true, force: true });
  }
});

test("material validation dynamically discovers a newly added bundle", async () => {
  const materialsRoot = await mkdtemp(path.join(tmpdir(), "dynamic-material-bundle-"));
  try {
    const bundleRoot = path.join(materialsRoot, "future-bundle");
    await mkdir(bundleRoot);
    await writeFile(path.join(bundleRoot, "README.md"), "future bundle\n");
    const archived = spawnSync("zip", ["-qr", "future-bundle.zip", "future-bundle"], { cwd: materialsRoot, encoding: "utf8" });
    assert.equal(archived.status, 0, archived.stderr);
    const result = validateMaterials("--skip-source", materialsRoot);
    assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
    assert.match(result.stdout, /1 dynamically discovered material bundle/);
  } finally {
    await rm(materialsRoot, { recursive: true, force: true });
  }
});
