import { createHash } from "node:crypto";
import { access, cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import { applicationFor, comparisons } from "../content/rfc-blueprints/comparison.ts";
import { getLearnerTechnicalBlockPresentation, pages, publicModules, releaseScope, sourceNotes } from "../content/course.ts";
import { getCuratedPage } from "../content/curated/index.ts";
import { visualDesignsByPath } from "../content/visual-designs.ts";
import { ALL_MODULE_ARCHITECTURES, STAGE_ARCH_BY_PAGE_ID } from "../content/module-architectures/index.ts";
import { LESSON_EXEC_SPEC_BY_PAGE_ID, MODULE_RFC_BY_ID } from "../content/rfc-blueprints/index.ts";
import { buildModulePlan, lessonNote, moduleNote } from "../content/rfc-blueprints/plan.ts";
import { methodsFor, reviewedOn } from "../content/rfc-blueprints/methods.ts";
import { labFaults } from "../content/curated/lab-observations.ts";
import { glossary, glossaryCategories } from "../content/glossary.ts";
import { hasSpecificGlossaryDetails, sharedPageGlossarySources, specificGlossarySources } from "../content/glossary-presentation.ts";
import { moduleOverviews } from "../content/module-overviews.ts";
import { references, referencesByPage, resolveReferences } from "../content/references.ts";
import { buildBrowserLabSpec } from "../app/browser-lab-contract.ts";
import { getReaderDiagram } from "../app/reader-diagram.ts";
import { GITHUB_REPOSITORY_URL, courseIntroduction } from "../content/site.ts";

const here = dirname(fileURLToPath(import.meta.url));
const outputDir = resolve(here, "../dist-github-pages");
const publicDir = resolve(here, "../public");
const lookupVisualDesign = (src: string | undefined) => {
  if (!src) return undefined;
  const clean = src.split(/[?#]/, 1)[0].replace(/^\.?\//, "");
  return visualDesignsByPath[clean];
};
const publicPages = pages.map((rawPage) => {
  const page = getCuratedPage(rawPage);
  const orderedReferenceIds: string[] = [];
  const pushReference = (id: string) => {
    if (references[id] && !orderedReferenceIds.includes(id)) orderedReferenceIds.push(id);
  };
  page.blocks.forEach((block) => block.refs?.forEach(pushReference));
  (page.references ?? referencesByPage[page.id] ?? []).forEach(pushReference);
  return {
    ...page,
    diagram: getReaderDiagram(page.architecture?.visual?.src),
    visualDesign: lookupVisualDesign(page.architecture?.visual?.src),
    lifecycleStage: STAGE_ARCH_BY_PAGE_ID[page.id],
    executionSpec: LESSON_EXEC_SPEC_BY_PAGE_ID[page.id],
    application: applicationFor(page.moduleId, page.id),
    faultSignal: labFaults[page.id][0],
    methodSources: methodsFor(page.id),
    blocks: page.blocks.map((block, blockIndex) => ({
      ...block,
      technicalPresentation: getLearnerTechnicalBlockPresentation(block),
      browserLab: buildBrowserLabSpec(page.id, blockIndex, block),
    })),
    resolvedReferences: resolveReferences(orderedReferenceIds),
  };
});
const indexPages = publicPages.map(({ id, title, summary, artifact, moduleId, type, status, duration, display_number, prerequisites, documentContract }) => ({
  id,
  title,
  summary,
  artifact,
  moduleId,
  type,
  status,
  duration,
  display_number,
  prerequisites,
  documentType: documentContract?.documentType,
  readerJob: documentContract?.readerJob,
  audience: documentContract?.audience,
}));
// 已注册但尚未进入公开模块表的概览留在内容源里，不写进静态导航数据。
const publicModuleOverviews = Object.fromEntries(
  publicModules.flatMap((module) => {
    const overview = moduleOverviews[module.id];
    return overview ? [[module.id, { ...overview, diagram: getReaderDiagram(overview.panorama.src) }]] : [];
  }),
);
const modulePayloads = new Map(publicModules.map((module) => [
  module.id,
  JSON.stringify({ pages: publicPages.filter((page) => page.moduleId === module.id) })
    .replaceAll("<", "\\u003c")
    .replaceAll("\u2028", "\\u2028")
    .replaceAll("\u2029", "\\u2029"),
]));
const moduleVersions = Object.fromEntries([...modulePayloads].map(([moduleId, payload]) => [
  moduleId,
  createHash("sha256").update(payload).digest("hex").slice(0, 12),
]));
const indexPayload = JSON.stringify({
  defaultPageId: pages[0]?.id ?? "",
  modules: publicModules,
  pages: indexPages,
  releaseScope,
  sourceNotes,
  moduleOverviews: publicModuleOverviews,
  moduleVersions,
  glossaryCount: glossary.length,
})
  .replaceAll("<", "\\u003c")
  .replaceAll("\u2028", "\\u2028")
  .replaceAll("\u2029", "\\u2029");
const moduleArchPayloads = new Map(
  ALL_MODULE_ARCHITECTURES.map((pack) => [
    pack.moduleId,
    JSON.stringify({
      moduleId: pack.moduleId,
      moduleName: pack.moduleName,
      masterSvg: pack.masterSvg,
      stages: pack.stages,
      rfc: { ...MODULE_RFC_BY_ID[pack.moduleId], methodSources: methodsFor(pack.moduleId) },
      solutions: comparisons[pack.moduleId].pairs,
    })
      .replaceAll("<", "\\u003c")
      .replaceAll("\u2028", "\\u2028")
      .replaceAll("\u2029", "\\u2029"),
  ])
);
const glossaryPayload = JSON.stringify({
  glossary: glossary.map((entry) => ({
    ...entry,
    hasSpecificDetails: hasSpecificGlossaryDetails(entry),
    ...(entry.kind === "page" ? { specificSources: specificGlossarySources(entry) } : {}),
  })),
  glossaryCategories,
  sharedPageGlossarySources,
})
  .replaceAll("<", "\\u003c")
  .replaceAll("\u2028", "\\u2028")
  .replaceAll("\u2029", "\\u2029");
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
})[character] ?? character);
const initialPage = pages[0];
const initialModule = publicModules.find((module) => module.id === initialPage.moduleId);
const initialContent = `<div class="crumb">${escapeHtml(initialModule?.title ?? "课程首页")} › ${escapeHtml(initialPage.id)}</div>
<div class="meta"><span>资料已审</span><span>${escapeHtml(initialPage.type)}</span><span>${escapeHtml(initialPage.duration)}</span></div>
<h1>${escapeHtml(initialPage.title)}</h1><p class="lead">${escapeHtml(initialPage.summary)}</p>
<section class="why"><b>为什么测试开发需要这一页</b><p>${escapeHtml(initialPage.why)}</p></section>
<section class="practice"><b>完整目录和交互正在载入</b><p>首课正文已经可读；课程数据加载完成后会自动显示目录、脚本物料、架构流程与学习进度。</p></section>`;

const staticPillars = [
  { num: "01", tag: "独立 Oracle · 防假绿", title: "模型既生成答案又打分，等于取消评审", desc: "学会用独立业务规则、账本不变量与变异注入（Mutation）验证用例检测力，彻底识破“全绿却漏缺陷”的自动化假象。", target: "TD-P05", cta: "进入独立 Oracle 专题 →", accent: "teal" },
  { num: "02", tag: "异步状态机 · 资金副作用", title: "接口返回 202，不代表退款只做了一次", desc: "围绕订单取消与异步退款，实操 ACK 丢失重投、支付超时未知先对账、死信安全终态与需求—设计双向对齐矩阵。", target: "TD-P03", cta: "打开 TD-P03 评审专题 →", accent: "blue" },
  { num: "03", tag: "LLM / RAG · 指标与压测", title: "算错 TTFT 与 TPOT 分母，比不算更危险", desc: "拆清客户端流式事件时间戳、开环/闭环容量拐点、RAG 检索漏召回与引用忠实度归因，拒绝均值掩盖长尾卡顿。", target: "TD-A03", cta: "进入流式耗时专题 →", accent: "amber" },
  { num: "04", tag: "Agent 架构 · 权限与稳定性", title: "答复说已拒绝，第 3 步却偷偷调了写工具", desc: "建立写前服务端授权护栏、D0–D7 评估体系、四证据环逐级取证与跨层重试预算控制。", target: "TD-AG-00", cta: "进入 Agent 测试架构 →", accent: "red" },
];
const staticPhases = [
  { phase: "PHASE I", title: "工程地基与传统专项", desc: "先建立需求依据、状态机、独立 Oracle、接口/数据/安全/稳定性专项骨架，再向 AI 平滑演进。", moduleIds: ["TD-M00", "TD-M08"] },
  { phase: "PHASE II", title: "大模型基础、AI 提效与服务性能", desc: "理解 Token、上下文、RAG 与工具调用的真实失效面，把 AI 纳入测试提效并守住流式性能底线。", moduleIds: ["TD-M01", "TD-M02", "TD-M09"] },
  { phase: "PHASE III", title: "LLM、RAG 与 Agent 深度验证", desc: "课程核心深水区：评测集、检索与引用、轨迹首错、写前权限护栏、交接保真与长稳容量压测。", moduleIds: ["TD-M03", "TD-M04", "TD-M12", "TD-M11"] },
  { phase: "PHASE IV", title: "质量体系、Benchmark 与职业跃迁", desc: "从单点测试升级到 CI 门禁、版本追溯、置信区间统计口径、质量平台实战与 90 天作品集计划。", moduleIds: ["TD-M05", "TD-M06", "TD-M07", "TD-M10"] },
];
const moduleMapStatic = new Map<string, (typeof publicModules)[number]>(publicModules.map((m) => [m.id, m]));
const pathOverviewHtml = `<section class="hero-banner" aria-label="课程简介">
  <div class="hero-main">
    <div class="hero-eyebrow">AI QUALITY ENGINEERING · 实战工程教程</div>
    <h1>从传统测试到 <span>AI 质量工程</span></h1>
    <p class="hero-lead">${escapeHtml(courseIntroduction.planSummary)}</p>
    <div class="hero-actions">
      <a class="hero-btn-primary" href="#${pages[0].id}">进入首课 TD-F01 →</a>
      <a class="hero-btn-secondary" href="#TD-P03">查看 TD-P03 评审实战</a>
    </div>
  </div>
  <aside class="hero-spec-card" aria-label="课程工程规格">
    <div class="hero-spec-head"><span class="hero-dot"></span><b>CURRICULUM · OFFLINE LABS</b></div>
    <div class="hero-spec-grid">
      <div><strong>${pages.length}</strong><span>精修实战课页</span></div>
      <div><strong>${publicModules.length}</strong><span>完整工程模块</span></div>
      <div><strong>${publicPages.reduce((n, p) => n + p.blocks.filter((b) => b.browserLab.kind === "python").length, 0)}</strong><span>可运行实验步骤</span></div>
      <div><strong>${glossary.length}</strong><span>术语与避坑词条</span></div>
    </div>
    <div class="hero-spec-foot"><span>离线实验与项目复核表</span><span>独立 Oracle · 变异检测 · 写前护栏</span></div>
  </aside>
</section>
<section class="pro-pillars" aria-label="核心工程专题">
  <div class="section-heading"><div><span class="section-kicker">ENGINEERING DEPTH</span><h2>从四个测试难题开始</h2></div><p>选择与当前项目相关的案例，查看判据、实验和失败处置。</p></div>
  <div class="pillars-grid">${staticPillars.map((p) => `<a class="pillar-card accent-${p.accent}" href="#${p.target}"><div class="pillar-top"><span class="pillar-num">${p.num}</span><span class="pillar-tag">${escapeHtml(p.tag)}</span></div><h3>${escapeHtml(p.title)}</h3><p>${escapeHtml(p.desc)}</p><span class="pillar-cta">${escapeHtml(p.cta)}</span></a>`).join("")}</div>
</section>
<section class="curriculum-phases" aria-label="完整 13 模块学习路线">
  <div class="section-heading"><div><span class="section-kicker">COMPLETE SYLLABUS</span><h2>完整 13 模块 · 四阶段能力演进路线</h2></div><p>点击任意模块卡片查看模块全景架构图与逐课目录</p></div>
  <div class="phases-stack">${staticPhases.map((g) => `<div class="phase-block"><div class="phase-header"><span class="phase-badge">${g.phase}</span><div><h3>${escapeHtml(g.title)}</h3><p>${escapeHtml(g.desc)}</p></div></div><div class="phase-cards${g.moduleIds.length === 3 ? " cols-3" : ""}">${g.moduleIds.map((mId) => {
    const mod = moduleMapStatic.get(mId);
    if (!mod) return "";
    const cnt = pages.filter((p) => p.moduleId === mId).length;
    return `<a class="phase-mod-card" href="#${mod.id}"><div class="phase-mod-top"><span class="phase-mod-id">${escapeHtml(mod.id)}</span><span class="phase-mod-count">${cnt} 页</span></div><h4>${escapeHtml(mod.title)}</h4><p>${escapeHtml(mod.subtitle)}</p><div class="phase-mod-foot"><span class="phase-mod-link">进入模块全景 →</span></div></a>`;
  }).join("")}</div></div>`).join("")}</div>
</section>
<section class="lab-strip"><div><b>浏览器离线实验台 · Technical Workbench</b><p>${escapeHtml(courseIntroduction.lab)}</p></div><a href="#TD-F01">打开 TD-F01 实验 →</a></section>
<p class="footer-note">目前的实验使用离线夹具，便于理解方法和复现结果；真实模型、企业集成和生产效果需要在你的项目中另行验证。</p>`;
const staticPathProjection = `function renderPathOverview(){document.getElementById("tutorial-content").innerHTML=${JSON.stringify(pathOverviewHtml).replaceAll('<', '\\u003c')};renderPageToc()}`;
const staticModuleNavigation = String.raw`function renderNav(){const q=document.getElementById("tutorial-search").value.trim().toLowerCase();const current=currentId();const done=completed();let out="";for(const m of DATA.modules){const group=DATA.pages.filter(p=>p.moduleId===m.id&&(readerJobFilter==="all"||p.readerJob===readerJobFilter)&&(!q||(p.id+" "+p.title+" "+p.summary+" "+p.artifact).toLowerCase().includes(q)));if(!group.length)continue;out+="<section><button data-id=\""+esc(m.id)+"\" class=\"module-overview "+(m.id===current?"active":"")+"\"><span><b>"+esc(m.title)+"</b><small>"+esc(m.subtitle)+"</small></span><i>模块全景 · "+group.length+" 页</i></button>"+group.map(p=>"<button data-id=\""+esc(p.id)+"\" class=\""+(p.id===current?"active":"")+"\"><span class=num>"+String(p.display_number).padStart(2,"0")+"</span><span><b>"+esc(p.title)+"</b><small>"+esc(readerJobLabels[p.readerJob]||p.type)+" · "+statusLabel[p.status]+"</small></span><i class=\"dot "+(done.includes(p.id)?"done":p.status)+"\"></i></button>").join("")+"</section>"}document.getElementById("course-nav").innerHTML=out;document.querySelectorAll("#course-nav button").forEach(b=>b.onclick=()=>go(b.dataset.id));document.querySelectorAll("#reference-nav button").forEach(b=>{b.classList.toggle("active",b.dataset.reference===current);b.onclick=()=>go(b.dataset.reference)});document.querySelectorAll("#document-job-nav button").forEach(b=>b.classList.toggle("active",b.dataset.readerJob===readerJobFilter))}`;

const staticModuleProjection = String.raw`const modArchCache=new Map();async function loadModArch(modId){if(modArchCache.has(modId))return modArchCache.get(modId);const r=await fetch("module-architectures/"+modId+".json?v="+DATA.moduleVersions[modId]);if(!r.ok)return null;const d=await r.json();modArchCache.set(modId,d);return d}
function inlineSpec(value){return esc(value).replace(/\x60([^\x60]+)\x60/g,"<code>$1</code>")}
function planHead(title,id,note){
  return '<div class=rfc-head><span class=rfc-id>'+esc(title)+'</span><a class=rfc-download download href="technical-plans/'+esc(id)+'.md">下载模块方案（Markdown）</a></div><p class=rfc-note>'+esc(note)+'</p>'
}
function planRows(rows){
  return '<dl class=rfc-rows>'+rows.map(([key,val])=>'<div><dt>'+esc(key)+'</dt><dd>'+inlineSpec(val)+'</dd></div>').join("")+'</dl>'
}
function methodNotes(sources){
  return '<details class=rfc-sources><summary>方法来源与适用范围 · ${reviewedOn} 核查</summary><ul>'+sources.map(s=>'<li><a href="'+esc(s.url)+'" target="_blank" rel=noreferrer>'+esc(s.title)+'</a> '+esc(s.scope)+'</li>').join("")+'</ul></details>'
}
function solutionList(pairs){
  const summary=pairs.length===1?pairs[0].vendor[0]+" 与 "+pairs[0].repo[0]:pairs.length+" 组";
  return '<details '+(pairs[0].application?'open ':'')+'class=solution-list><summary>市场方案与开源实现 · '+esc(summary)+'</summary>'+
    pairs.map(s=>'<section class=solution><strong>'+esc(s.topic)+'</strong>'+
      [s.vendor,s.repo].map(([name,url,evidence])=>'<p><a href="'+esc(url)+'" target="_blank" rel=noreferrer>'+esc(name)+'</a> '+esc(evidence)+'</p>').join("")+
      '<p><b>怎么选</b> '+esc(s.choice)+'</p>'+(s.application?'<p class=solution-application><b>本课接入</b> '+esc(s.application)+'</p>':"")+'</section>').join("")+'</details>'
}
function comparisonTable(headers,rows,render){
  return '<table class=compare-table><thead><tr>'+headers.map(h=>'<th scope=col>'+render(h)+'</th>').join("")+
    '</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map((cell,i)=>'<td><span class=cell-label>'+render(headers[i])+'</span>'+render(cell)+'</td>').join("")+'</tr>').join("")+'</tbody></table>';
}
function renderModRfcStatic(rfc,solutions){
  if(!rfc)return"";
  const x=rfc.implementation;
  return '<section class="rfc-box rfc-review">'+planHead(rfc.rfcCode+" · 模块技术方案",rfc.moduleId,${JSON.stringify(moduleNote)})+
    '<h2 id="module-plan-context">场景与约束</h2><p>'+inlineSpec(rfc.problemContext)+'</p><h3>实施分工与验收口径</h3>'+
    planRows([["分工与签核",x.owner],["数据流与异常分支",x.flow],["度量与样本",x.measurement],["交接与恢复",x.handoff]])+
    solutionList(solutions)+methodNotes(rfc.methodSources)+
    '<div class=rfc-two><div class="rfc-panel is-ok"><b>验收目标示例</b><ul>'+rfc.goals.map(g=>"<li>"+inlineSpec(g)+"</li>").join("")+'</ul></div><div class="rfc-panel is-ng"><b>本次不覆盖</b><ul>'+rfc.nonGoals.map(g=>"<li>"+inlineSpec(g)+"</li>").join("")+'</ul></div></div><h3>架构选型与取舍</h3><div class="table tradeoffs">'+comparisonTable(["关键决策","采用方案","放弃方案","工程取舍理由"],rfc.tradeoffs.map(t=>[t.decision,t.chosen,t.rejected,t.rationale]),inlineSpec)+'</div><h3>阶段计划与准入条件</h3><div class=rfc-phases>'+rfc.rolloutPhases.map(p=>'<div class=rfc-phase><div><b>'+inlineSpec(p.phase)+'</b><span>'+inlineSpec(p.window)+'</span></div><p><strong>交付物：</strong>'+inlineSpec(p.deliverable)+'</p><p style=color:#0f766e><strong>准出门禁：</strong>'+inlineSpec(p.exitGate)+'</p></div>').join("")+'</div><h3>风险处置与资源估算</h3><div class=rfc-risks>'+rfc.risksAndRunbook.map((r,i)=>'<div class=rfc-risk><div><strong style=color:#991b1b>风险 '+(i+1)+'：</strong>'+inlineSpec(r.risk)+'</div><div><strong>预防：</strong>'+inlineSpec(r.mitigation)+'</div><div><strong style=color:#0f766e>止损/回滚：</strong>'+inlineSpec(r.rollback)+'</div></div>').join("")+'</div><div class=rfc-cost><b>资源与成本预算口径：</b>'+inlineSpec(rfc.costBudget)+'</div></section>'}
function lifecycleFigure(svg){
  return '<div class=lc-figure><div class=diagram-controls><button type=button data-diagram-zoom aria-pressed="false">放大图</button><span>左右滑动查看全图</span></div><div class=lc-svg-box>'+svg+'</div></div>';
}
function bindLifecycleMaster(lc){if(!lc||lc.moduleId!==currentId())return;const host=document.getElementById("lc-master-host");if(host){let active=lc.stages[0]?.pageId;const cols=lc.stages.length<=9?lc.stages.length:Math.ceil(lc.stages.length/2);const draw=()=>{const cur=lc.stages.find(s=>s.pageId===active)||lc.stages[0];host.innerHTML='<div class=lc-master>'+lifecycleFigure(lc.masterSvg)+'<div class=lc-explorer><div class=lc-explorer-head><div><span class=lc-kicker>STAGE-BY-STAGE ARCHITECTURE · '+lc.stages.length+' STAGES</span><h3>逐阶段精细架构图（点击切换查看每一站的工程架构）</h3></div><button type=button class=lc-open-btn data-go="'+esc(cur.pageId)+'">进入 '+esc(cur.pageId)+' 课页实战 →</button></div><div class=lc-stage-strip style="--stage-columns:'+Math.min(cols,9)+'">'+lc.stages.map(s=>'<button type=button data-lc-pick="'+esc(s.pageId)+'" class="'+(s.pageId===cur.pageId?"active":"")+'"><span>'+esc(s.stageCode)+'</span><b>'+esc(s.name)+'</b><small>'+esc(s.pageId)+'</small></button>').join("")+'</div><div class=lc-stage-panel><div class=lc-stage-meta-grid><div class=lc-meta-item><span>上游输入</span><p>'+esc(cur.input)+'</p></div><div class=lc-meta-item><span>出口工件</span><p><strong>'+esc(cur.output)+'</strong></p></div><div class="lc-meta-item is-gate"><span>门禁阻断红线</span><p>'+esc(cur.gate)+'</p></div></div>'+lifecycleFigure(cur.svg)+'<div class=lc-split-roles><div><span>AI 辅助职责</span><p>'+esc(cur.aiRole)+'</p></div><div><span>人类把关责任</span><p>'+esc(cur.humanRole)+'</p></div></div></div></div></div>';host.querySelectorAll("[data-lc-pick]").forEach(b=>b.onclick=()=>{active=b.dataset.lcPick;draw()});host.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>go(b.dataset.go))};draw()}const rfcHost=document.getElementById("mod-rfc-host");if(rfcHost&&lc.rfc)rfcHost.innerHTML=renderModRfcStatic(lc.rfc,lc.solutions);renderPageToc()}
function renderModuleOverview(){const m=DATA.modules.find(module=>module.id===currentId());const overview=DATA.moduleOverviews[m.id];if(!overview){location.hash=DATA.defaultPageId;return}const byId=new Map(DATA.pages.filter(page=>page.moduleId===m.id).map(page=>[page.id,page]));let body="<div class=crumb>模块全景 › "+esc(m.id)+"</div><div class=meta><span>"+esc(m.id)+"</span><span>"+byId.size+" 页</span><span>"+overview.stages.length+" 个导览单元</span></div><h1>"+terms(m.title)+"</h1><p class=lead>"+terms(overview.thesis)+"</p>";body+="<section class=module-panorama><div class=eyebrow>"+esc(m.title)+" · 端到端总架构 & "+byId.size+" 阶段详图</div>"+(overview.diagram?"<p class=diagram-question>"+terms(overview.diagram.question)+"</p>":"")+'<div id="lc-master-host"><p style="color:var(--muted);font-size:13px">正在加载模块端到端架构图…</p></div>'+"</section><div id=\"mod-rfc-host\"></div>";body+="<section class=module-logic><h2>这个模块是怎么组织的</h2>"+overview.logic.map(paragraph=>"<p>"+terms(paragraph)+"</p>").join("")+"</section><section class=module-stages><h2>逐段导览</h2><p>可以按推荐顺序学习。直接进入某一阶段时，先看课页列出的前置要求和材料。</p><ol>"+overview.stages.map((stage,index)=>"<li><div class=stage-head><b>"+String(index+1).padStart(2,"0")+"</b><div><h3>"+terms(stage.name)+"</h3><p>"+terms(stage.question)+"</p></div></div><p class=stage-output><span>出口工件</span>"+terms(stage.output)+"</p><div class=stage-pages>"+stage.pages.map(pageId=>{const page=byId.get(pageId);return page?"<button data-go=\""+esc(pageId)+"\"><span class=num>"+String(page.display_number).padStart(2,"0")+"</span><span><b>"+esc(page.title)+"</b><small>"+esc(page.duration)+" · "+esc(page.artifact)+"</small></span></button>":""}).join("")+"</div></li>").join("")+"</ol></section><section class=module-boundary><h2>这个模块不负责什么</h2><ul>"+overview.boundary.map(item=>"<li>"+terms(item)+"</li>").join("")+"</ul></section>";document.getElementById("tutorial-content").innerHTML=body;renderPageToc();document.querySelectorAll("[data-go]").forEach(button=>button.onclick=()=>go(button.dataset.go));bindGlossaryTerms();loadModArch(m.id).then(bindLifecycleMaster)}`;

// 冷镜台静态壳跟线上 Pages 对齐：accent #0f766e，正文栏宽 100%。
// --forest 只保留给旧选择器当别名，色值与 accent 相同，避免退回 #174a3a。
// 课文和术语表换内容后都要刷新右侧目录；术语词条标题不进目录。
const html = String.raw`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="测试开发 × AI：需求生命周期、接口与 Web/移动端自动化、AI 性能可靠性，以及 Jira/GitLab/K8s 质量平台实战。">
<link rel="icon" href="data:,">
<title>测试开发 × AI 专业教程</title>
<style>
.home-meta { margin-top: 18px; display: flex; flex-wrap: wrap; gap: 8px; }
.home-meta span { padding: 5px 9px; border: 1px solid var(--line); border-radius: 6px; font-size: 11px; color: var(--muted); background: var(--paper); }
.home-meta b { color: var(--ink); }
.study-guide { margin-top: 24px; }
.study-guide h2 { margin: 18px 0 6px; font-size: 15px; }
.study-guide p { margin: 0; color: var(--muted); font-size: 14px; line-height: 1.75; }
.path-grid { margin-top: 36px; display: grid; gap: 10px; }
.mod-card {
  display: grid;
  grid-template-columns: 56px 1fr auto;
  gap: 14px;
  align-items: start;
  width: 100%;
  padding: 16px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--paper);
  text-align: left;
  cursor: pointer;
  color: inherit;
}
.mod-card:hover { border-color: #cbd5e1; }
.mod-card.featured { box-shadow: inset 2px 0 0 var(--accent); }
.mod-id { font: 700 11px/1.2 ui-monospace, SFMono-Regular, Menlo, monospace; color: #94a3b8; padding-top: 3px; }
.mod-body h2 { margin: 0 0 4px; font-size: 15px; font-weight: 650; letter-spacing: -.01em; }
.mod-body p { margin: 0; color: var(--muted); font-size: 12.5px; line-height: 1.55; }
.mod-link { align-self: center; font-size: 12px; font-weight: 650; color: var(--accent); white-space: nowrap; }
.lab-strip { margin-top: 28px; padding: 18px; border: 1px solid var(--line); border-radius: 8px; background: var(--canvas); display: grid; grid-template-columns: 1fr auto; gap: 16px; align-items: center; }
.lab-strip b { display: block; font-size: 14px; font-weight: 650; }
.lab-strip p { margin: 6px 0 0; color: var(--muted); font-size: 12.5px; line-height: 1.55; }
.lab-strip button { padding: 8px 12px; border-radius: 6px; border: 1px solid var(--ink); background: var(--ink); color: #fff; font-size: 12px; font-weight: 650; cursor: pointer; }
.footer-note { margin-top: 40px; padding-top: 18px; border-top: 1px solid var(--line); color: var(--muted); font-size: 11px; line-height: 1.6; }
.footer-note button { padding: 0; border: 0; background: none; color: var(--accent); font: inherit; font-weight: 650; cursor: pointer; }


.mod-card{text-decoration:none}.brand:focus-visible,.repository-link:focus-visible,.mod-card:focus-visible{outline:2px solid var(--accent);outline-offset:2px}.lab-strip a{color:var(--accent);font-size:12px;font-weight:650;text-decoration:none}@media(max-width:980px){.mod-card,.lab-strip{grid-template-columns:1fr}.mod-link{justify-self:start}}
:root{--ink:#0f172a;--muted:#64748b;--line:#e2e8f0;--paper:#ffffff;--canvas:#f8fafc;--soft:#f1f5f9;--accent:#0f766e;--accent-soft:#ccfbf1;--forest:#0f766e;--dark:#0f172a;--lime:#0f766e;--orange:#f8fafc;--top:52px;--side:260px;--rail:200px}*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--paper);color:var(--ink);font:15px/1.75 system-ui,-apple-system,"PingFang SC",sans-serif}.top{position:fixed;z-index:10;inset:0 0 auto;height:var(--top);display:flex;align-items:center;border-bottom:1px solid var(--line);background:rgba(255,255,255,.94)}.brand{width:var(--side);padding:0 22px;color:var(--dark);font-weight:850;font-size:18px}.brand small{display:block;color:var(--muted);font-weight:500;font-size:11px}.progress{flex:1;padding:0 24px;font-size:12px}.bar{height:5px;margin-top:5px;background:#e7ebe8;border-radius:9px;overflow:hidden}.bar i{display:block;height:100%;background:var(--forest)}.repository-link{margin-right:18px;padding:7px 12px;border:1px solid #d7dfda;border-radius:9px;background:white;color:var(--dark);font-size:11px;font-weight:800;text-decoration:none;white-space:nowrap}.repository-link span{color:var(--muted);margin-right:5px}.repository-link:hover{border-color:var(--forest)}.menu{display:none}.nav-toggle{flex:none;margin-left:12px;width:30px;height:30px;display:grid;place-items:center;border:1px solid var(--line);border-radius:8px;background:white;color:var(--muted);cursor:pointer}.nav-toggle:hover{color:var(--ink);border-color:var(--forest)}.side{position:fixed;top:var(--top);bottom:0;left:0;width:var(--side);overflow:auto;border-right:1px solid var(--line);background:var(--canvas)}.summary{padding:24px;background:var(--dark);color:white}.summary h2{margin:3px 0 8px;font-size:19px}.summary p{margin:0;color:#cbd9d3;font-size:12px}.stats{display:flex;gap:8px;margin-top:14px}.stats span{padding:5px 8px;border:1px solid #ffffff2c;border-radius:6px;font-size:11px}.search{margin:14px 16px 6px}.search>span{display:block;margin:0 0 5px 2px;color:var(--dark);font-size:11px;font-weight:800;letter-spacing:.04em}.search input{width:100%;padding:10px 12px;border:1px solid var(--line);border-radius:8px;background:white}.document-job-nav{padding:8px 12px 0;display:flex;flex-wrap:wrap;gap:5px}.document-job-nav button{padding:5px 8px;border:1px solid var(--line);border-radius:99px;background:white;color:var(--muted);font-size:10px;cursor:pointer}.document-job-nav button:hover,.document-job-nav button.active{border-color:var(--forest);color:var(--forest)}.document-job-nav button.active{background:#edf5f1;font-weight:800}.reference-nav{padding:10px 12px 0;display:grid;gap:6px}.reference-nav button{width:100%;padding:9px 10px;display:block;text-align:left;border:1px solid var(--line);border-radius:8px;background:white;cursor:pointer}.reference-nav button:hover,.reference-nav button.active{border-color:var(--forest)}.reference-nav button.active{box-shadow:inset 3px 0 0 var(--forest)}.reference-nav b{display:block;font-size:12px}.reference-nav small{display:block;color:var(--muted);font-size:10px}.nav section{padding:8px 13px}.nav h3{margin:9px 5px 0;font-size:12px}.nav section>p{margin:0 5px 7px;color:var(--muted);font-size:10px}.nav button{width:100%;display:grid;grid-template-columns:28px 1fr 8px;gap:7px;padding:8px;border:0;border-radius:7px;background:transparent;text-align:left;cursor:pointer}.nav button:hover,.nav button.active{background:white}.nav .num{color:#8a958f;font:10px ui-monospace}.nav b{font-size:12px}.nav small{display:block;color:var(--muted);font-size:9px}.dot{width:7px;height:7px;margin-top:6px;border-radius:50%;background:#779be1}.dot.planned{border:1px solid #abb4b0;background:transparent}.dot.done{background:var(--lime);box-shadow:0 0 0 3px #93bd2c2c}.reader{margin-left:var(--side);margin-right:var(--rail);padding:calc(var(--top) + 24px) 0 80px;min-width:0;overflow-x:clip;background:var(--canvas)}.inner,.reader-inner{width:100%;max-width:none;margin:0;padding:28px 40px 72px;box-sizing:border-box}.right-rail,#page-toc{position:fixed;z-index:30;top:var(--top);right:0;bottom:0;width:var(--rail);padding:28px 16px;border-left:1px solid var(--line);background:var(--paper);overflow:auto}.right-rail h2,#page-toc h2{margin:0 0 12px;font-size:12px;font-weight:700;color:var(--muted)}.right-rail button,#page-toc button{display:block;width:100%;margin:0 0 8px;padding:0;border:0;background:transparent;color:var(--muted);font-size:11px;line-height:1.45;text-align:left;cursor:pointer}.right-rail button:hover,#page-toc button:hover{color:var(--ink)}.rail-toggle{flex:none;margin-right:12px;width:30px;height:30px;display:grid;place-items:center;border:1px solid var(--line);border-radius:8px;background:white;color:var(--muted);cursor:pointer}.rail-toggle:hover{color:var(--ink);border-color:#cbd5e1}.app-shell.rail-collapsed .right-rail,.rail-collapsed #page-toc,.rail-collapsed .right-rail{transform:translateX(100%);visibility:hidden}.app-shell.rail-collapsed .reader,.rail-collapsed .reader{margin-right:0}.side,.reader,.brand,.right-rail,#page-toc{transition:transform .18s ease,margin-left .18s ease,margin-right .18s ease,width .18s ease}.crumb,.eyebrow{color:var(--forest);font-size:11px;font-weight:800;letter-spacing:.08em}.meta{display:flex;flex-wrap:wrap;gap:5px 10px;color:var(--muted);font-size:11px}.meta span{padding-right:10px;border-right:1px solid var(--line);white-space:nowrap}h1{max-width:760px;margin:16px 0 8px;font-size:38px;line-height:1.16;letter-spacing:-.03em}.lead{color:#53615b;font-size:18px}.outcomes{display:grid;grid-template-columns:1.4fr .8fr;gap:22px;margin:32px 0;padding:24px;border-radius:13px;background:var(--dark);color:white}.outcomes strong{font-size:19px}.why{padding:16px 19px;border-left:4px solid var(--lime);background:#f4f8eb}.architecture,.materials{margin:28px 0;padding:23px;border:1px solid var(--line);border-radius:12px}.flow{display:flex;gap:21px;overflow:auto;margin:17px 0}.step{position:relative;min-width:112px;padding:12px;border:1px solid #cfdbd5;border-radius:8px;background:#f5f9f7;font-weight:750;font-size:12px}.step:not(:last-child):after{content:"→";position:absolute;right:-16px;color:var(--forest)}.materials{background:#f7f9f6}.materials>summary{display:flex;align-items:center;justify-content:space-between;gap:18px;cursor:pointer;list-style:none}.materials>summary::-webkit-details-marker{display:none}.materials>summary span{display:grid;gap:4px}.materials>summary b{font-size:18px}.materials>summary small{color:var(--forest);font-size:11px;font-weight:800}.materials>summary small:after{content:" · 展开"}.materials[open]>summary small:after{content:" · 收起"}.material-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:18px}.material-grid a{padding:14px;border:1px solid var(--line);border-radius:8px;color:inherit;text-decoration:none;background:white}.material-grid span,.material-grid i{display:block;color:var(--forest);font-size:10px}.material-grid p{margin:5px 0;color:var(--muted);font-size:11px}.prereq button{margin:6px 6px 0 0;padding:5px 8px;border:1px solid var(--line);border-radius:6px;background:white;color:var(--forest);cursor:pointer}.block{display:grid;grid-template-columns:38px 1fr;gap:10px;padding:34px 0;border-top:1px solid var(--line)}.block h2{margin:0 0 13px;font-size:23px}.idx{color:#91a098;font:11px ui-monospace}.block li{margin:5px 0}.block-refs{display:flex;flex-wrap:wrap;gap:7px;margin-top:16px;padding-top:12px;border-top:1px dashed var(--line);font-size:11px}.block-refs b{width:100%;color:var(--forest)}.block-refs a{padding:3px 7px;border:1px solid var(--line);border-radius:6px;color:var(--forest);text-decoration:none}.references-card{margin:34px 0;padding:24px;border:1px solid var(--line);border-radius:13px;background:#f7f9f6}.reference-list{display:grid;gap:10px}.reference-list article{padding:15px;border:1px solid var(--line);border-radius:9px;background:white}.reference-list h3{margin:5px 0}.reference-list a{color:var(--forest)}.reference-list p{margin:7px 0}.reference-meta{display:flex;gap:6px}.reference-meta span{padding:2px 7px;border-radius:99px;background:#edf3ef;color:var(--forest);font-size:10px}.reference-limit{padding:8px 10px;border-left:3px solid #d89b42;background:var(--orange)}.table{overflow:auto}.table table{width:100%;border-collapse:collapse;font-size:12px}.table th,.table td{padding:9px;border:1px solid var(--line);text-align:left;vertical-align:top}.table th{background:#edf3ef}.code{position:relative;margin:18px 0;padding:18px;border-radius:9px;background:#11241d;color:#d9e7e0;overflow:auto}.code button{position:absolute;right:8px;top:8px}.expected,.warning{margin:15px 0;padding:14px 16px;border-radius:8px}.expected{background:#edf6f1}.warning{background:var(--orange)}.practice,.complete,.planned{margin:34px 0;padding:24px;border:1px solid var(--line);border-radius:13px}.practice{background:var(--canvas)}.complete label{display:block;margin:8px 0}.complete>button{width:100%;padding:11px;border:0;border-radius:7px;background:var(--forest);color:white;font-weight:800;cursor:pointer}.pager{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:38px;padding-top:20px;border-top:1px solid var(--line)}.pager button{padding:13px;border:1px solid var(--line);border-radius:8px;background:white;text-align:left;cursor:pointer}.pager button:last-child{text-align:right}.glossary-controls{margin:28px 0 14px;display:grid;gap:12px}.glossary-filters{display:flex;flex-wrap:wrap;gap:6px}.glossary-filters button{padding:5px 11px;border:1px solid var(--line);border-radius:99px;background:white;font-size:11px;cursor:pointer}.glossary-filters button.active{background:var(--forest);border-color:var(--forest);color:white}.glossary-count{color:var(--muted);font-size:12px}.glossary-list{display:grid;grid-template-columns:minmax(0,1fr);gap:14px}.glossary-entry{min-width:0;overflow-wrap:anywhere;padding:18px 20px;border:1px solid var(--line);border-radius:12px;background:white}.glossary-entry.core{border-left:3px solid var(--forest)}.glossary-entry h2{margin:0 0 8px;font-size:16px}.glossary-entry h2 small{margin-left:8px;color:var(--muted);font-size:11px}.glossary-plain{margin:0}.glossary-why{padding:10px 12px;border-radius:8px;background:#f2f6f2}.glossary-why b{display:block;color:var(--forest)}.glossary-pages{display:flex;flex-wrap:wrap;gap:5px;color:var(--muted);font-size:11px}.glossary-pages button{padding:2px 7px;border:1px solid var(--line);border-radius:6px;background:transparent;color:var(--forest);cursor:pointer}.design-section{margin:34px 0;padding-top:26px;border-top:1px solid var(--line)}.design-section p{line-height:1.85}.design-layers{padding:0;list-style:none;display:grid;gap:10px}.design-layers li{padding:15px 18px;border:1px solid var(--line);border-radius:11px;background:white}.design-layers b,.design-layers span{display:block}.design-layers span{color:var(--forest)}.design-sections div{display:grid;grid-template-columns:118px minmax(0,1fr);gap:14px;padding:9px 0;border-bottom:1px dashed var(--line)}.design-sections dt{font-weight:750}.design-sections dd{margin:0;color:var(--muted)}@media(min-width:981px){.side,.reader,.brand{transition:transform .18s ease,margin-left .18s ease,width .18s ease}.nav-collapsed .side{transform:translateX(-100%);visibility:hidden}.nav-collapsed .reader{margin-left:0}.nav-collapsed.rail-collapsed .reader,.rail-collapsed.nav-collapsed .reader{margin-left:0;margin-right:0}.nav-collapsed .brand{width:auto}.nav-collapsed .nav-toggle{margin-left:18px}}@media(max-width:980px){.top{height:62px}.brand{width:auto;flex:1}.progress{display:none}.repository-link{margin-right:10px;padding:6px 8px;font-size:10px}.menu{display:block;margin-left:12px}.nav-toggle{display:none}.side{top:62px;transform:translateX(-100%);transition:.2s;z-index:9}.side.open{transform:none}.reader{margin:0;padding:88px 18px 55px}h1{font-size:30px}.outcomes,.material-grid{grid-template-columns:1fr}}
.architecture{min-width:0;max-width:100%;overflow:hidden}.flow{width:100%;max-width:100%;min-width:0}.block{grid-template-columns:38px minmax(0,1fr);min-width:0}.block>div,.inner,.reader,.code,.code pre{min-width:0;max-width:100%}.inner,.reader{overflow-x:clip}
.course-visual{min-width:0;max-width:100%;margin:18px 0 8px}
.course-visual>a{display:block;width:100%;max-width:100%;overflow-x:auto;border:1px solid var(--line);border-radius:12px;background:#f7faf8}
.course-visual img{display:block;width:100%;height:auto;border:0;border-radius:11px;background:#f7faf8}
.course-visual figcaption{margin-top:9px;color:var(--muted);font-size:12px;line-height:1.7;overflow-wrap:anywhere}
#tutorial-content h2[id],.course-visual[data-semantic-diagram],.diagram-reading{scroll-margin-top:calc(var(--top) + 28px)}
.diagram-question{margin:6px 0 0;font-size:17px;font-weight:650}
.diagram-controls{display:none}
.diagram-reading{margin-top:12px;padding:10px 14px;border:1px solid var(--line);border-radius:6px;background:var(--paper);color:var(--ink);font-size:14px}
.diagram-reading summary{font-weight:700;cursor:pointer}
.diagram-reading ol,.diagram-reading ul{margin:8px 0 0;padding-inline-start:22px}
.diagram-reading li+li{margin-top:6px}
@media(max-width:980px){.block{grid-template-columns:minmax(0,1fr)}.course-visual:not([data-semantic-diagram]) img{width:760px;max-width:none}}
@media(max-width:760px){
  .reader:has([data-semantic-diagram]){padding-inline:16px}
  .reader .reader-inner:has([data-semantic-diagram]){padding-inline:0}
  .architecture:has([data-semantic-diagram]){padding-inline:12px}
  .course-visual[data-expanded] img{width:760px;max-width:none}
  .diagram-controls{display:flex;margin-bottom:8px}
  .diagram-controls button{padding:6px 12px;border:1px solid var(--line);border-radius:6px;background:var(--paper);color:var(--accent);font:inherit;cursor:pointer}
}
.technical-toolbar{min-height:42px;padding:8px 10px 8px 14px;display:flex;align-items:center;color:#aebfb8;border-bottom:1px solid #263b34}.technical-toolbar>div{margin-left:auto;display:flex;gap:7px}.code .technical-toolbar button,.browser-lab-panel button{position:static}.primary-action{border-color:#9fca54!important;background:#d8f27a!important;color:#17382c!important;font-weight:850}.explanation-label{margin-left:auto;padding:4px 8px;border:1px solid #42574f;border-radius:99px;font-size:10px}.code>small{display:block;padding:0 18px 16px;color:#9db0a8}.browser-lab-panel{padding:18px;border-top:1px solid #344b43;background:#f7faf8;color:var(--ink)}.browser-lab-panel[hidden]{display:none}.lab-status{color:var(--forest);font-weight:750}.lab-error{padding:13px;border:1px solid #efc4bb;border-radius:8px;background:#fce7e3}.lab-tabs{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}.lab-tabs button{border-color:var(--line);background:white;color:var(--muted)}.lab-tabs button.active{border-color:var(--forest);background:var(--forest);color:white}.browser-lab-panel textarea{width:100%;min-height:280px;padding:14px;resize:vertical;border:1px solid var(--line);border-radius:8px;background:#101c18;color:#e0f0e9;font:12px/1.7 ui-monospace}.browser-lab-panel>button{margin-top:10px;background:var(--forest);color:white}.lab-result{padding:15px;border:1px solid var(--line);border-radius:9px;background:white}.lab-result.pass{border-color:#abd0bd}.lab-result.fail{border-color:#e3a997}.lab-result pre{position:static;margin-top:10px;padding:12px;border-radius:7px;background:#12201b;color:#e0f0e9}.lab-result .stderr{color:#ffd0c7}.lab-result article{margin-top:9px;padding-top:9px;border-top:1px solid var(--line)}.lab-result>small{display:block;margin-top:12px;color:var(--muted)}
.glossary-term-trigger{display:inline;margin:0;padding:0 1px;border:0;border-bottom:1px dashed #5f8c7d;border-radius:0;background:transparent;color:inherit;font:inherit;font-weight:inherit;line-height:inherit;letter-spacing:inherit;text-align:inherit;cursor:help}.glossary-term-trigger:hover{color:var(--forest);border-bottom-style:solid;background:#edf6f1}.glossary-term-trigger:focus-visible{outline:2px solid var(--forest);outline-offset:2px}.glossary-drawer-layer{position:fixed;z-index:100;inset:0;pointer-events:none}.glossary-drawer-layer[hidden]{display:none}.glossary-drawer-backdrop{position:absolute;inset:0;width:100%;border:0;background:rgba(10,30,24,.34);pointer-events:auto}.glossary-drawer{position:absolute;z-index:1;top:0;right:0;bottom:0;width:min(440px,92vw);display:grid;grid-template-rows:auto minmax(0,1fr) auto;border-left:1px solid var(--line);background:var(--paper);box-shadow:-20px 0 60px rgba(10,30,24,.18);pointer-events:auto}.glossary-drawer>header{display:flex;justify-content:space-between;gap:18px;padding:24px 24px 18px;border-bottom:1px solid var(--line);background:#f3f7f4}.glossary-drawer>header span{display:block;margin-bottom:7px;color:var(--forest);font-size:11px;font-weight:800}.glossary-drawer>header h2{margin:0;font-size:24px;line-height:1.25}.glossary-drawer>header small{display:block;margin-top:7px;color:var(--muted)}.glossary-drawer>header>button{flex:none;width:34px;height:34px;border:1px solid var(--line);border-radius:50%;background:white;color:var(--muted);font-size:23px;cursor:pointer}.glossary-drawer-content{padding:20px 24px 32px;overflow-y:auto}.glossary-drawer-content section{margin-bottom:22px}.glossary-drawer-content section>b{display:block;margin-bottom:7px;color:var(--forest);font-size:12px}.glossary-drawer-content p,.glossary-drawer-content ul{margin:0;color:#3f4a45;font-size:13px;line-height:1.78}.glossary-drawer-content ul{padding-left:20px}.glossary-drawer-plain{padding:16px;border-radius:10px;background:#edf5f1}.glossary-drawer-related{display:flex;flex-wrap:wrap;gap:7px}.glossary-drawer-related button,.glossary-drawer-related span{padding:4px 8px;border:1px solid var(--line);border-radius:7px;background:white;color:var(--forest);font-size:11px}.glossary-drawer-related button{cursor:pointer}.glossary-drawer-sources{padding:0!important;list-style:none}.glossary-drawer-sources li{display:grid;gap:2px;margin-bottom:9px}.glossary-drawer-sources a{color:var(--forest);font-weight:700}.glossary-drawer-sources small{color:var(--muted);font-size:10px}.glossary-drawer>footer{padding:14px 24px;border-top:1px solid var(--line);background:white}.glossary-drawer>footer button{width:100%;padding:11px 14px;border:0;border-radius:8px;background:var(--forest);color:white;font-weight:800;cursor:pointer}@media(max-width:980px){.glossary-drawer-layer{display:flex;align-items:flex-end}.glossary-drawer{position:relative;top:auto;right:auto;bottom:auto;width:100%;max-height:min(82vh,720px);border-top:1px solid var(--line);border-left:0;border-radius:18px 18px 0 0;box-shadow:0 -20px 60px rgba(10,30,24,.2)}.glossary-drawer>header{padding:20px 18px 15px}.glossary-drawer-content{padding:18px 18px 26px}.glossary-drawer>footer{padding:12px 18px calc(12px + env(safe-area-inset-bottom))}}
@media(max-width:1239px){.right-rail,#page-toc,.rail-toggle{display:none}.reader{margin-right:0!important}}</style></head><body class="app-shell">
<header class="top"><button type="button" class="menu" id="menu" aria-controls="side" aria-expanded="false">目录</button><button class="nav-toggle" id="nav-toggle" type="button" aria-expanded="true" aria-controls="side" aria-label="收起课程目录" title="收起课程目录">«</button><a class="brand" href="#path" style="text-decoration:none">测试开发 × AI<small>从传统测试到 AI 质量工程</small></a><div class="progress"><span id="progressText"></span><div class="bar"><i id="progress-bar"></i></div></div><a class="repository-link" href="${GITHUB_REPOSITORY_URL}" target="_blank" rel="noreferrer" aria-label="在 GitHub 查看课程源码与学习物料"><span aria-hidden="true">↗</span>GitHub 源码</a><button class="rail-toggle" id="rail-toggle" type="button" aria-expanded="true" aria-controls="page-toc" aria-label="收起本页导航" title="收起本页导航">»</button></header>
<button type="button" class="menu-shade" aria-label="关闭课程目录"></button>
<aside class="side" id="side"><div class="summary"><div class="eyebrow">测试开发 × AI 实战</div><h2>从传统测试到 AI 质量工程</h2><p>${escapeHtml(courseIntroduction.reviewBoundary)}</p><div class="stats" id="stats"></div></div><label class="search" for="tutorial-search"><span>搜索课程</span><input id="tutorial-search" aria-label="搜索课程" placeholder="输入需求、执行证据、TTFT、Agent…"></label><nav class="document-job-nav" id="document-job-nav" aria-label="按阅读任务筛选"><button type="button" data-reader-job="all" class="active">全部</button><button type="button" data-reader-job="learn">Learn · 学会</button><button type="button" data-reader-job="do">Do · 完成任务</button><button type="button" data-reader-job="look-up">Look up · 查证</button><button type="button" data-reader-job="understand">Understand · 理解</button><button type="button" data-reader-job="report-decide">Report / Decide · 报告决策</button></nav><nav class="reference-nav" id="reference-nav" aria-label="参考"><button type="button" data-reference="path"><b>课程总览</b><small>了解课程内容与学习顺序</small></button><button type="button" data-reference="glossary"><b>术语表</b><small>${glossary.length} 条 · 不懂的词先查这里</small></button></nav><nav class="nav" id="course-nav"></nav></aside>
<main class="reader"><article class="inner reader-inner" id="tutorial-content">${initialContent}</article></main>
<aside class="right-rail" id="page-toc" aria-label="本页导航"><h2>本页导航</h2><div id="page-toc-list"></div></aside>
<div class="glossary-drawer-layer" id="glossary-drawer-layer" hidden><button class="glossary-drawer-backdrop" id="glossary-drawer-backdrop" type="button" aria-label="关闭术语解释"></button><aside class="glossary-drawer" id="glossary-drawer" role="dialog" aria-modal="true" aria-labelledby="glossary-drawer-title"><header><div><span id="glossary-drawer-category"></span><h2 id="glossary-drawer-title"></h2><small id="glossary-drawer-aka"></small></div><button id="glossary-drawer-close" type="button" aria-label="关闭术语解释">×</button></header><div class="glossary-drawer-content" id="glossary-drawer-content"></div><footer><button id="glossary-drawer-full" type="button">打开完整术语表</button></footer></aside></div>
<script defer src="lesson-calculator.js"></script>
<script>const COURSE_INDEX=${indexPayload};const DATA={...COURSE_INDEX,glossary:[],glossaryCategories:[]};const moduleCache=new Map();let glossaryLoaded=false;let glossaryAliasBuckets=new Map();let glossaryAliasLookup=new Map();let glossaryPreviousFocus=null;
async function loadModule(moduleId){if(moduleCache.has(moduleId))return moduleCache.get(moduleId);const response=await fetch("course-modules/"+moduleId+".json?v="+DATA.moduleVersions[moduleId]);if(!response.ok)throw new Error("无法加载模块数据："+moduleId);const data=await response.json();moduleCache.set(moduleId,data.pages);return data.pages}
async function loadPage(id){const meta=DATA.pages.find(page=>page.id===id)||DATA.pages[0];const pagesForModule=await loadModule(meta.moduleId);return pagesForModule.find(page=>page.id===meta.id)||pagesForModule[0]}
async function loadGlossary(){if(glossaryLoaded)return;const response=await fetch("glossary.json");if(!response.ok)throw new Error("无法加载术语表");const data=await response.json();DATA.glossary=data.glossary;DATA.glossaryCategories=data.glossaryCategories;DATA.sharedPageGlossarySources=data.sharedPageGlossarySources;buildGlossaryIndex();glossaryLoaded=true}
const statusLabel={"desk-researched":"资料已审","fixture-tested":"实验已跑"};
const readerJobLabels={learn:"Learn · 学会",do:"Do · 完成任务","look-up":"Look up · 查证",understand:"Understand · 理解","report-decide":"Report / Decide · 报告决策"};
let readerJobFilter="all";
const referenceKindLabels={repo:"开源实现",spec:"规范",standard:"标准 / RFC",doc:"官方文档"};
const referenceReuseLabels={"code-quotable":"可引用代码","quote-with-share-alike":"署名后短引","link-only":"仅链接"};
const esc=(v)=>String(v??"").replace(/[&<>\"']/g,(c)=>({"&":"&amp;","<":"&lt;",">":"&gt;",'\"':"&quot;","'":"&#39;"}[c]));
const glossaryNormalize=(value)=>String(value??"").trim().toLocaleLowerCase("zh-CN");
function glossaryAliases(entry){const values=new Set();const add=value=>{const alias=String(value??"").trim();if(alias.length>=2&&/[\p{L}\p{N}]/u.test(alias)&&!/^https?:\/\//i.test(alias))values.add(alias)};add(entry.term);const bilingual=entry.term.match(/^(.+?)[（(]([^）)]+)[）)]$/u);if(bilingual){add(bilingual[1]);if(!/^[A-Za-z0-9]{1,2}$/.test(bilingual[2].trim()))add(bilingual[2])}if(entry.aka){add(entry.aka);entry.aka.split(/[、，,；;|]/).forEach(add)}return [...values]}
function buildGlossaryIndex(){glossaryAliasBuckets=new Map();glossaryAliasLookup=new Map();for(const entry of DATA.glossary){for(const alias of glossaryAliases(entry)){const normalized=glossaryNormalize(alias);const existing=glossaryAliasLookup.get(normalized);if(!existing||glossaryNormalize(entry.term)===normalized&&glossaryNormalize(existing.entry.term)!==normalized||entry.kind==="core"&&existing.entry.kind!=="core")glossaryAliasLookup.set(normalized,{alias,normalized,entry})}}for(const item of [...glossaryAliasLookup.values()].sort((a,b)=>b.normalized.length-a.normalized.length)){const first=item.normalized[0];const bucket=glossaryAliasBuckets.get(first)||[];bucket.push(item);glossaryAliasBuckets.set(first,bucket)}}
function glossaryBoundary(text,start,length,alias){const word=/[A-Za-z0-9_]/;const before=text[start-1],after=text[start+length];if(word.test(alias[0])&&before&&word.test(before))return false;if(word.test(alias[alias.length-1])&&after&&word.test(after))return false;return true}
function terms(value){
  return String(value??"").split(/(\x60[^\x60]+\x60)/g).map((part,i)=>i%2?"<code>"+termText(part.slice(1,-1))+"</code>":termText(part)).join("");
}
function termText(value){const text=String(value??"");const normalized=text.toLocaleLowerCase("zh-CN");let out="",cursor=0,plainStart=0;while(cursor<text.length){const candidates=glossaryAliasBuckets.get(normalized[cursor])||[];const match=candidates.find(item=>normalized.startsWith(item.normalized,cursor)&&glossaryBoundary(text,cursor,item.normalized.length,item.alias));if(!match){cursor+=1;continue}if(cursor>plainStart)out+=esc(text.slice(plainStart,cursor));const end=cursor+match.normalized.length;out+="<button type=button class=glossary-term-trigger data-glossary-term=\""+esc(match.entry.term)+"\" aria-haspopup=dialog aria-controls=glossary-drawer title=\"查看术语："+esc(match.entry.term)+"\">"+esc(text.slice(cursor,end))+"</button>";cursor=end;plainStart=end}if(plainStart<text.length)out+=esc(text.slice(plainStart));return out||esc(text)}
function closeGlossaryTerm(){const layer=document.getElementById("glossary-drawer-layer");layer.hidden=true;glossaryPreviousFocus?.focus();glossaryPreviousFocus=null}
function openGlossaryTerm(term){const item=glossaryAliasLookup.get(glossaryNormalize(term));const entry=DATA.glossary.find(value=>value.term===term)||item?.entry;if(!entry)return;glossaryPreviousFocus=document.activeElement;document.getElementById("glossary-drawer-category").textContent=entry.category;document.getElementById("glossary-drawer-title").textContent=entry.term;const aka=document.getElementById("glossary-drawer-aka");aka.textContent=entry.aka?"又称 "+entry.aka:"";aka.hidden=!entry.aka;document.getElementById("glossary-drawer-content").innerHTML="<section class=glossary-drawer-plain><b>一句话说明</b><p>"+esc(entry.plain)+"</p></section>"+(entry.why?"<section><b>为什么测试开发要关心</b><p>"+esc(entry.why)+"</p></section>":"")+(entry.hasSpecificDetails?"<section><b>它怎么工作</b><p>"+esc(entry.mechanism)+"</p></section><section><b>测试时重点看什么</b><ul>"+entry.testFocus.map(value=>"<li>"+esc(value)+"</li>").join("")+"</ul></section><section><b>实际例子</b><p>"+esc(entry.example)+"</p></section><section><b>常见误区</b><ul>"+entry.pitfalls.map(value=>"<li>"+esc(value)+"</li>").join("")+"</ul></section>":"")+(entry.related.length?"<section><b>关联术语</b><div class=glossary-drawer-related>"+entry.related.map(value=>glossaryAliasLookup.has(glossaryNormalize(value))?"<button type=button data-related-term=\""+esc(value)+"\">"+esc(value)+"</button>":"<span>"+esc(value)+"</span>").join("")+"</div></section>":"")+((entry.specificSources??entry.sources).length?"<section><b>延伸来源</b><ul class=glossary-drawer-sources>"+(entry.specificSources??entry.sources).map(source=>"<li><a href=\""+esc(source.url)+"\" target=_blank rel=noreferrer>"+esc(source.title)+"</a><small>"+esc(source.kind)+" · "+esc(source.accessed)+"</small></li>").join("")+"</ul></section>":"");document.querySelectorAll("[data-related-term]").forEach(button=>button.onclick=()=>openGlossaryTerm(button.dataset.relatedTerm));document.getElementById("glossary-drawer-layer").hidden=false;document.getElementById("glossary-drawer-close").focus()}
function bindGlossaryTerms(){document.querySelectorAll("[data-glossary-term]").forEach(button=>button.onclick=()=>openGlossaryTerm(button.dataset.glossaryTerm))}
function renderTechnicalBlock(t,lab,index){if(!t)return"";let action="<span class=explanation-label>说明性内容</span>";if(lab.kind==="python")action="<button class=primary-action data-lab-run=\""+index+"\">在页面运行</button>";else if(lab.kind==="prompt")action="<button class=primary-action data-prompt-open=\""+index+"\">打开完整 Prompt</button>";else if(lab.kind==="config")action="<button class=primary-action data-config-open=\""+index+"\">在线编辑</button>";const copy=t.copyable?"<button data-copy=\""+index+"\">复制使用</button>":"";return "<div class=code data-technical-kind=\""+esc(t.kind)+"\"><div class=technical-toolbar><small>"+esc(t.label)+(t.workingDirectory?" · 工作目录："+esc(t.workingDirectory):"")+"</small><div>"+action+copy+"</div></div>"+(lab.kind==="prompt"?"":"<pre>"+esc(t.content)+"</pre>")+"<small>"+esc(t.reason)+"</small><section class=browser-lab-panel data-lab-panel=\""+index+"\" hidden></section></div>"}
function labPanel(index){const panel=document.querySelector('[data-lab-panel="'+index+'"]');panel.hidden=false;return panel}
function runStaticPythonLab(index,lab){const panel=labPanel(index);panel.innerHTML="<p class=lab-status>正在加载浏览器 Python 环境…</p>";const worker=new Worker(new URL("pyodide-lab-worker.js",document.baseURI),{type:"module"});const id="static-"+index+"-"+Date.now();worker.onmessage=event=>{if(event.data.id!==id)return;if(event.data.type==="progress")panel.innerHTML="<p class=lab-status>"+esc(event.data.message)+"</p>";if(event.data.type==="error"){panel.innerHTML="<div class=lab-error><b>运行未完成</b><p>"+esc(event.data.message)+"</p></div>";worker.terminate()}if(event.data.type==="result"){const r=event.data.result;const passed=r.sequence_ok&&r.exit_code===lab.expectedExitCode&&r.artifact_checks.every(file=>file.changed);const artifactChecks=(r.artifact_checks||[]).length?"<details open><summary>预期证据文件（"+r.artifact_checks.filter(file=>file.exists).length+"/"+r.artifact_checks.length+"）</summary>"+r.artifact_checks.map(file=>"<article><b>"+(file.exists?"✓ ":"缺失 ")+esc(file.path)+"</b><small>"+(file.changed?"本次运行已创建或更新":file.exists?"文件存在，内容未变化":"未找到")+"</small></article>").join("")+"</details>":"";const changed=(r.changed||[]).length?"<details><summary>本次创建或更新的文件（"+r.changed.length+"）</summary>"+r.changed.map(file=>"<article><b>"+esc(file.path)+"</b><small>"+(file.change==="created"?"新建":"更新")+" · "+file.bytes+" bytes</small>"+(file.content?"<pre>"+esc(file.content)+"</pre>":"")+"</article>").join("")+"</details>":"";panel.innerHTML="<div class=\"lab-result "+(passed?"pass":"fail")+"\"><b>"+(passed?"✓ 运行结果符合实验预期":"运行结果与实验预期不符")+"</b><p>实际退出码 "+r.commands.map(c=>c.exit_code).join(" → ")+" 预期 "+r.expected_codes.join(" → ")+"</p>"+(r.stdout?"<pre>"+esc(r.stdout)+"</pre>":"")+(r.stderr?"<pre class=stderr>"+esc(r.stderr)+"</pre>":"")+artifactChecks+changed+"<small>"+"本次使用浏览器中的模拟数据，未接入真实模型、企业系统或生产环境。"+"</small></div>";worker.terminate()}};worker.postMessage({id,spec:{...lab,archiveUrl:new URL(lab.archiveHref,document.baseURI).href}})}
async function openStaticPrompt(index,lab){const panel=labPanel(index);panel.innerHTML="<p class=lab-status>正在加载完整 Prompt 包…</p>";try{const defs=[["prompt","Prompt",lab.promptHref],["input","输入",lab.inputHref],["schema","Schema",lab.schemaHref],["evaluation","评测",lab.evaluationHref],["manifest","Manifest",lab.manifestHref]];const files={};for(const [key,,href]of defs){const response=await fetch(new URL(href,document.baseURI));if(!response.ok)throw new Error(href+"：HTTP "+response.status);files[key]=await response.text()}const draw=key=>{panel.innerHTML="<div class=lab-tabs>"+defs.map(([id,label])=>"<button data-prompt-tab=\""+id+"\" class=\""+(id===key?"active":"")+"\">"+label+"</button>").join("")+"</div><textarea aria-label=\"编辑 Prompt 包\">"+esc(files[key])+"</textarea><button data-copy-prompt>复制当前文件</button>";panel.querySelectorAll("[data-prompt-tab]").forEach(button=>button.onclick=()=>draw(button.dataset.promptTab));panel.querySelector("[data-copy-prompt]").onclick=()=>navigator.clipboard.writeText(panel.querySelector("textarea").value)};draw("prompt")}catch(error){panel.innerHTML="<div class=lab-error><b>加载未完成</b><p>"+esc(error.message)+"</p></div>"}}
function openStaticConfig(index,lab){const panel=labPanel(index);panel.innerHTML="<textarea aria-label=\"编辑配置\">"+esc(lab.content)+"</textarea><button data-copy-config>复制修改后的配置</button>";panel.querySelector("[data-copy-config]").onclick=()=>navigator.clipboard.writeText(panel.querySelector("textarea").value)}
function renderBlockReferences(ids,entries){const wanted=(ids||[]).map(id=>entries.find(entry=>entry.id===id)).filter(Boolean);if(!wanted.length)return"";return"<aside class=block-refs><b>方法与工具参考</b>"+wanted.map(entry=>"<a href=\""+esc(entry.url||entry.repoUrl||entry.anchor?.url||"#")+"\" target=_blank rel=noreferrer>"+esc(entry.title)+"</a>").join("")+"</aside>"}
function renderReferenceCards(entries){if(!entries?.length)return"";return"<section class=references-card><div class=eyebrow>引用与证据边界</div><h2>本页引用</h2><p>引用用于限定结论边界；工具或规范存在，不等于你的系统已经满足结论。</p><div class=reference-list>"+entries.map(entry=>"<article><div class=reference-meta><span>"+esc(referenceKindLabels[entry.kind]||entry.kind)+"</span><span>"+esc(referenceReuseLabels[entry.reuse]||entry.reuse)+"</span></div><h3><a href=\""+esc(entry.url||entry.repoUrl||entry.anchor?.url||"#")+"\" target=_blank rel=noreferrer>"+esc(entry.title)+"</a></h3><p><b>可支持：</b>"+esc(entry.whatItProves)+"</p><p class=reference-limit><b>不能证明：</b>"+esc(entry.whatItDoesNotProve)+"</p></article>").join("")+"</div></section>"}
function setReaderJob(value){readerJobFilter=value;renderNav()}
const completed=()=>JSON.parse(localStorage.getItem("career-ai-completed")||"[]");
const referenceIds=["path","glossary"];
const currentId=()=>{const id=location.hash.slice(1);return DATA.pages.some(p=>p.id===id)||referenceIds.includes(id)?id:DATA.defaultPageId};
const menuButton=document.getElementById("menu");
function setMobileNav(open){
  document.getElementById("side").classList.toggle("open",open);
  menuButton.setAttribute("aria-expanded",String(open));
  menuButton.textContent=open?"关闭":"目录";
}
menuButton.onclick=()=>setMobileNav(menuButton.getAttribute("aria-expanded")!=="true");
document.querySelector(".menu-shade").onclick=()=>setMobileNav(false);
document.querySelector(".brand").onclick=()=>setMobileNav(false);
document.addEventListener("keydown",event=>{
  if(event.key==="Escape"&&menuButton.getAttribute("aria-expanded")==="true"){
    setMobileNav(false);
    menuButton.focus();
  }
});
function go(id){closeGlossaryTerm();location.hash=id==="__glossary__"?"glossary":id;window.scrollTo(0,0);setMobileNav(false)}
function updateProgress(){const done=completed();const count=done.filter(id=>DATA.pages.some(page=>page.id===id)).length;document.getElementById("progressText").textContent="已标记完成 "+count+"/"+DATA.pages.length+" 页";document.getElementById("progress-bar").style.width=(count/DATA.pages.length*100)+"%"}
function renderNav(){const q=document.getElementById("tutorial-search").value.trim().toLowerCase();const current=currentId();const done=completed();let out="";for(const m of DATA.modules){const group=DATA.pages.filter(p=>p.moduleId===m.id&&(!q||(p.id+" "+p.title+" "+p.summary+" "+p.artifact).toLowerCase().includes(q)));if(!group.length)continue;out+="<section><h3>"+esc(m.title)+"</h3><p>"+esc(m.subtitle)+"</p>"+group.map(p=>"<button data-id=\""+esc(p.id)+"\" class=\""+(p.id===current?"active":"")+"\"><span class=num>"+String(p.display_number).padStart(2,"0")+"</span><span><b>"+esc(p.title)+"</b><small>"+esc(p.type)+" · "+statusLabel[p.status]+"</small></span><i class=\"dot "+(done.includes(p.id)?"done":p.status)+"\"></i></button>").join("")+"</section>"}document.getElementById("course-nav").innerHTML=out;document.querySelectorAll("#course-nav button").forEach(b=>b.onclick=()=>go(b.dataset.id));document.querySelectorAll("#reference-nav button").forEach(b=>{b.classList.toggle("active",b.dataset.reference===current);b.onclick=()=>go(b.dataset.reference)})}
function renderGlossary(){const coreCount=DATA.glossary.filter(x=>x.kind==="core").length;document.getElementById("tutorial-content").innerHTML="<div class=crumb>参考 › 术语表</div><h1>术语表</h1><p class=lead>共 "+DATA.glossary.length+" 条。其中 "+coreCount+" 条是核心术语，附有机制、例子和常见误区。逐页术语解释词在课里的用法。点页号可以回到相关课页。</p>"+(DATA.sharedPageGlossarySources.length?"<p class=glossary-sources><b>逐页术语的通用参考</b> "+DATA.sharedPageGlossarySources.map(source=>"<a href=\""+esc(source.url)+"\" target=_blank rel=noreferrer>"+esc(source.title)+"</a>").join(" · ")+"</p>":"")+"<section class=glossary-controls><label class=search><span>搜索术语</span><input id=glossary-search aria-label=\"搜索术语\" placeholder=\"搜索术语、别名或解释…\"></label><div class=glossary-filters id=glossary-filters></div></section><p class=glossary-count id=glossary-count></p><div class=glossary-list id=glossary-list></div>";let category="全部";const draw=()=>{const keyword=document.getElementById("glossary-search").value.trim().toLowerCase();const filtered=DATA.glossary.filter(x=>(category==="全部"||x.category===category)&&(!keyword||(x.term+" "+(x.aka||"")+" "+x.plain+" "+(x.why||"")).toLowerCase().includes(keyword))).sort((a,b)=>a.kind===b.kind?0:a.kind==="core"?-1:1);document.getElementById("glossary-count").textContent=filtered.length+" 条匹配";document.getElementById("glossary-list").innerHTML=filtered.map(x=>"<article class=\"glossary-entry "+x.kind+"\"><h2>"+esc(x.term)+(x.aka?"<small>又称 "+esc(x.aka)+"</small>":"")+"</h2><p class=glossary-plain>"+esc(x.plain)+"</p>"+(x.hasSpecificDetails?"<div class=glossary-detail-grid><section><b>机制</b><p>"+esc(x.mechanism||"")+"</p></section><section><b>测试开发看什么</b><ul>"+(x.testFocus||[]).map(item=>"<li>"+esc(item)+"</li>").join("")+"</ul></section><section><b>可复用例子</b><p>"+esc(x.example||"")+"</p></section><section><b>常见误区</b><ul>"+(x.pitfalls||[]).map(item=>"<li>"+esc(item)+"</li>").join("")+"</ul></section></div>":"")+((x.specificSources??x.sources)?.length?"<p class=glossary-sources><b>延伸来源</b> "+(x.specificSources??x.sources).map(s=>"<a href=\""+esc(s.url)+"\" target=_blank rel=noreferrer>"+esc(s.title)+"</a>").join(" · ")+"</p>":"")+(x.why?"<p class=glossary-why><b>为什么要关心它</b>"+esc(x.why)+"</p>":"")+(x.pages.length?"<p class=glossary-pages>出现在："+x.pages.slice(0,6).map(id=>"<button data-go=\""+esc(id)+"\">"+esc(id)+"</button>").join("")+(x.pages.length>6?"<span>等 "+x.pages.length+" 页</span>":"")+"</p>":"")+"</article>").join("")||"<p>没有匹配的术语。</p>";document.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>go(b.dataset.go));document.querySelectorAll("#glossary-filters button").forEach(b=>b.classList.toggle("active",b.dataset.category===category))};document.getElementById("glossary-filters").innerHTML=["全部",...DATA.glossaryCategories].map(name=>"<button type=button data-category=\""+esc(name)+"\">"+esc(name)+"</button>").join("");document.querySelectorAll("#glossary-filters button").forEach(b=>b.onclick=()=>{category=b.dataset.category;draw()});document.getElementById("glossary-search").oninput=draw;draw();renderPageToc()}
function renderVisualWorkbenchStatic(design,src,diagram){
  const labels={compare:"同轴对照",matrix:"判定矩阵",sequence:"消息时序",state:"状态迁移",decision:"条件分流",boundary:"系统边界",trace:"证据剖面",annotation:"契约批注",timeline:"阶段路径",interval:"时间区间",metric:"指标构成",hierarchy:"结构树",cycle:"反馈闭环",quadrant:"定性象限",proportion:"比例构成"};
  const toneOf=(t,ex)=>ex==="risk"||ex==="fail"?"risk":ex==="good"?"good":ex==="warn"||ex==="secondary"?"warn":/^[×✕]|阻断|越权|拒绝|失败|BLOCKED|FAIL/u.test(t)?"risk":/^[✓✔]|通过|命中|允许|独立核验/u.test(t)?"good":/UNKNOWN|未知|待确认|待裁决|NOT_RUN|超时/u.test(t)?"warn":"neutral";
  const l=design.layout||{};let inner="";
  if(design.family==="matrix"||design.family==="compare"){
    inner='<div class="vw-table-wrap '+(design.family==="matrix"?"is-matrix":"is-compare")+'"><table class=vw-table><thead><tr><th>维度 / 对象</th>'+(l.columns||[]).map(c=>"<th>"+esc(c)+"</th>").join("")+"</tr></thead><tbody>"+(l.rows||[]).map(r=>"<tr><th class=vw-td-lead>"+esc(r[0])+"</th>"+r.slice(1).map(c=>'<td class="vw-cell-tone-'+toneOf(c)+'">'+esc(c)+"</td>").join("")+"</tr>").join("")+"</tbody></table></div>";
  }else if(design.family==="annotation"){
    inner='<div class=vw-trace><div class=vw-trace-case>'+esc(l.artifact||"结构化对象")+'</div><div class=vw-trace-list>'+(l.records||[]).map(([k,v,c,t],i)=>{const tn=toneOf(c,t);return'<div class="vw-trace-row tone-'+tn+'"><div class=vw-trace-step>'+String(i+1).padStart(2,"0")+'</div><div class=vw-trace-main><b>'+esc(k)+'</b><p>'+esc(v)+'</p></div><div class="vw-trace-status tone-'+tn+'">'+esc(c)+'</div></div>'}).join("")+"</div></div>";
  }else if(design.family==="trace"){
    inner='<div class=vw-trace>'+(l.case?'<div class=vw-trace-case>'+esc(l.case)+'</div>':"")+'<div class=vw-trace-list>'+(l.observations||[]).map(([lb,d,s,t],i)=>{const tn=toneOf(s,t);return'<div class="vw-trace-row tone-'+tn+'"><div class=vw-trace-step>'+String(i+1).padStart(2,"0")+'</div><div class=vw-trace-main><b>'+esc(lb)+'</b><p>'+esc(d)+'</p></div><div class="vw-trace-status tone-'+tn+'">'+esc(s)+'</div></div>'}).join("")+"</div></div>";
  }else if(design.family==="boundary"){
    const zs=l.zones||[];
    inner='<div class=vw-boundary><div class=vw-zone-grid style="grid-template-columns:repeat('+Math.min(zs.length||1,4)+',minmax(0,1fr))">'+zs.map(([t,s,objs],i)=>'<div class="vw-zone-card'+(i===0?" is-untrusted":"")+'"><div class=vw-zone-head><span class=vw-zone-idx>域 '+(i+1)+'</span><b>'+esc(t)+'</b><small>'+esc(s)+'</small></div><div class=vw-zone-objs>'+(objs||[]).map(([k,d])=>'<div class=vw-zone-obj><strong>'+esc(k)+'</strong><span>'+esc(d)+'</span></div>').join("")+'</div></div>').join("")+'</div>'+((l.links||[]).length?'<div class=vw-boundary-links><div class=vw-links-title>跨边界流向与校验</div><div class=vw-links-grid>'+(l.links||[]).map(([f,t,lb])=>'<div class=vw-link-chip><span class=vw-link-route><b>'+esc(zs[f]?.[0]||"")+'</b><i>→</i><b>'+esc(zs[t]?.[0]||"")+'</b></span><p>'+esc(lb)+'</p></div>').join("")+'</div></div>':"")+"</div>";
  }else if(design.family==="state"){
    const sm=new Map((l.states||[]).map(([k,lb])=>[k,lb]));
    inner='<div class=vw-state><div class=vw-state-nodes>'+(l.states||[]).map(([k,lb,d,t])=>'<div class="vw-state-pill tone-'+toneOf(lb+(d||""),t)+'"><b>'+esc(lb)+'</b>'+(d?'<small>'+esc(d)+'</small>':"")+'</div>').join("")+'</div><div class=vw-state-edges>'+(l.transitions||[]).map(([f,t,g,kd])=>'<div class="vw-edge-row'+(kd==="risk"?" is-risk":"")+'"><span class=vw-edge-node>'+esc(sm.get(f)||f)+'</span><span class=vw-edge-guard><i>'+esc(g)+'</i><b>→</b></span><span class="vw-edge-node target">'+esc(sm.get(t)||t)+'</span></div>').join("")+"</div></div>";
  }else if(design.family==="decision"){
    const rt=l.root||["判断条件",""];
    inner='<div class=vw-decision><div class=vw-decision-root><b>'+esc(rt[0])+'</b>'+(rt[1]?'<span>'+esc(rt[1])+'</span>':"")+'</div><div class=vw-decision-grid>'+(l.branches||[]).map(([c,a,t])=>'<div class="vw-branch-card tone-'+toneOf(c+a,t)+'"><div class=vw-branch-cond>'+esc(c)+'</div><div class=vw-branch-act>→ '+esc(a)+'</div></div>').join("")+"</div></div>";
  }else if(design.family==="timeline"){
    inner='<div class=vw-timeline>'+(l.axis?'<div class=vw-axis-note>'+esc(l.axis)+'</div>':"")+'<div class=vw-timeline-steps>'+(l.stops||[]).map(([lb,t,d,tn])=>'<div class="vw-step-card tone-'+toneOf(t+d,tn)+'"><div class=vw-step-badge>'+esc(lb)+'</div><b>'+esc(t)+'</b><p>'+esc(d)+'</p></div>').join("")+"</div></div>";
  }else if(design.family==="metric"){
    inner='<div class=vw-metric><div class=vw-fraction-box><div class=vw-frac-num>'+esc(l.numerator)+'</div><div class=vw-frac-bar></div><div class=vw-frac-den>'+esc(l.denominator)+'</div></div><div class=vw-metric-checks>'+(l.checks||[]).map(([lb,d])=>'<div class=vw-metric-row><b>'+esc(lb)+'</b><p>'+esc(d)+'</p></div>').join("")+"</div></div>";
  }else if(design.family==="hierarchy"){
    const rt=l.root||["结构",""];const gs=l.groups||[];
    inner='<div class=vw-hierarchy><div class=vw-tree-root><b>'+esc(rt[0])+'</b>'+(rt[1]?'<span>'+esc(rt[1])+'</span>':"")+'</div><div class=vw-tree-groups style="grid-template-columns:repeat('+Math.min(gs.length||1,4)+',minmax(0,1fr))">'+gs.map(([lb,ch])=>'<div class=vw-tree-col><div class=vw-tree-col-head>'+esc(lb)+'</div><div class=vw-tree-items>'+(ch||[]).map(([t,d])=>'<div class=vw-tree-item><strong>'+esc(t)+'</strong><span>'+esc(d)+'</span></div>').join("")+'</div></div>').join("")+"</div></div>";
  }else if(design.family==="cycle"){
    inner='<div class=vw-cycle><div class=vw-cycle-grid>'+(l.steps||[]).map(([lb,d],i)=>'<div class=vw-cycle-card><span class=vw-cycle-num>'+String(i+1).padStart(2,"0")+'</span><b>'+esc(lb)+'</b><p>'+esc(d)+'</p></div>').join("")+'</div>'+(l.return?'<div class=vw-cycle-return>↺ 闭环回流：'+esc(l.return)+'</div>':"")+"</div>";
  }else if(design.family==="quadrant"){
    const ax=l.axes||["横轴","纵轴"];
    inner='<div class=vw-quadrant><div class=vw-quad-y>↑ '+esc(ax[1])+'</div><div class=vw-quad-grid>'+(l.quadrants||[]).map(([lb,d],i)=>'<div class="vw-quad-cell q-'+i+'"><b>'+esc(lb)+'</b><p>'+esc(d)+'</p></div>').join("")+'</div><div class=vw-quad-x>→ '+esc(ax[0])+'</div></div>';
  }else if(design.family==="proportion"){
    const cols=["#0f766e","#2563eb","#4f46e5","#9333ea","#d97706"];
    inner='<div class=vw-proportion><div class=vw-prop-bar>'+(l.segments||[]).map(([n,v],i)=>'<div class=vw-prop-seg style="width:'+v+'%;background:'+cols[i%5]+'">'+(v>=10?v+"%":"")+'</div>').join("")+'</div><div class=vw-prop-legend>'+(l.segments||[]).map(([n,v],i)=>'<div class=vw-prop-item><i style="background:'+cols[i%5]+'"></i><span>'+esc(n)+'</span><b>'+v+'%</b></div>').join("")+'</div>'+(l.total_note?'<small class=vw-prop-note>'+esc(l.total_note)+'</small>':"")+"</div>";
  }else if(design.family==="sequence"){
    const ac=l.actors||[],evs=l.events||[],n=Math.max(ac.length,2),W=880,pX=28,cW=(W-pX*2)/n,cx=i=>pX+cW*i+cW/2,tc=["#475569","#2563eb","#0f766e","#d97706","#059669","#7c3aed"];
    let yc=96;const rs=evs.map(([f,t,lb,k])=>{const ip=k==="phase",h=ip?36:48,y=yc;yc+=h;return{f,t,lb,k,ip,y,h}});const H=yc+20;
    inner='<div class=vw-svg-frame><svg viewBox="0 0 '+W+' '+H+'" width="100%"><defs><marker id="sa1" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M1 1.5L8.8 5L1 8.5Z" fill="#0f766e"/></marker><marker id="sa2" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M1 1.5L8.8 5L1 8.5Z" fill="#64748b"/></marker><marker id="sa3" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M1 1.5L8.8 5L1 8.5Z" fill="#dc2626"/></marker></defs><rect width="'+W+'" height="'+H+'" rx="10" fill="#f8fafc"/>'+ac.map((_,i)=>'<line x1="'+cx(i)+'" y1="72" x2="'+cx(i)+'" y2="'+(H-12)+'" stroke="#cbd5e1" stroke-width="1.5" stroke-dasharray="5 5"/>').join("")+ac.map((nm,i)=>{const cw=Math.min(156,cW-14),x=cx(i)-cw/2;return'<rect x="'+x+'" y="16" width="'+cw+'" height="54" rx="8" fill="#fff" stroke="#cbd5e1"/><rect x="'+x+'" y="16" width="'+cw+'" height="4.5" rx="2" fill="'+tc[i%6]+'"/><text x="'+cx(i)+'" y="48" font-size="13" font-weight="700" fill="#0f172a" text-anchor="middle">'+esc(nm)+'</text>'}).join("")+rs.map(e=>{if(e.ip)return'<rect x="20" y="'+(e.y+4)+'" width="'+(W-40)+'" height="26" rx="6" fill="#e2e8f0" opacity="0.7"/><text x="34" y="'+(e.y+21)+'" font-size="12" font-weight="700" fill="#1e293b">'+esc(e.lb)+'</text>';const xa=cx(e.f||0),xb=cx(e.t||0),ly=e.y+e.h-12,er=e.k==="fail"||e.k==="error-return",ds=e.k==="return"||e.k==="error-return"||e.k==="async",st=er?"#dc2626":e.k==="return"?"#64748b":"#0f766e",mk=er?"url(#sa3)":e.k==="return"?"url(#sa2)":"url(#sa1)";if(e.f===e.t){const d=e.f===n-1?-1:1;return'<path d="M'+xa+' '+(ly-12)+'H'+(xa+d*44)+'V'+ly+'H'+(xa+d*6)+'" fill="none" stroke="'+st+'" stroke-width="1.8" marker-end="'+mk+'"/><text x="'+(xa+d*10)+'" y="'+(ly-17)+'" font-size="11.5" font-weight="600" fill="'+st+'" text-anchor="'+(d>0?"start":"end")+'">'+esc(e.lb)+'</text>'}if(e.k==="fail"){const sx=xb+(xa<xb?-36:36);return'<text x="'+((xa+xb)/2)+'" y="'+(ly-8)+'" font-size="11.5" font-weight="700" fill="#dc2626" text-anchor="middle">'+esc(e.lb)+'</text><line x1="'+xa+'" y1="'+ly+'" x2="'+sx+'" y2="'+ly+'" stroke="#dc2626" stroke-width="2" stroke-dasharray="5 4"/><circle cx="'+sx+'" cy="'+ly+'" r="7" fill="#dc2626"/>'}return'<text x="'+((xa+xb)/2)+'" y="'+(ly-8)+'" font-size="11.5" font-weight="600" fill="'+st+'" text-anchor="middle">'+esc(e.lb)+'</text><line x1="'+xa+'" y1="'+ly+'" x2="'+(xb+(xa<xb?-6:6))+'" y2="'+ly+'" stroke="'+st+'" stroke-width="1.8"'+(ds?' stroke-dasharray="5 4"':"")+' marker-end="'+mk+'"/>'}).join("")+"</svg></div>";
  }else if(design.family==="interval"){
    const tk=l.ticks||[],sp=l.spans||[],W=880,lw=240,tw=W-lw-40,st=tk.length>1?tw/(tk.length-1):tw,tx=i=>lw+i*st,H=58+sp.length*44+20;
    inner='<div class=vw-svg-frame><svg viewBox="0 0 '+W+' '+H+'" width="100%"><rect width="'+W+'" height="'+H+'" rx="10" fill="#f8fafc"/>'+tk.map((t,i)=>'<line x1="'+tx(i)+'" y1="50" x2="'+tx(i)+'" y2="'+(H-14)+'" stroke="#cbd5e1" stroke-dasharray="4 4"/><circle cx="'+tx(i)+'" cy="50" r="4.5" fill="#0f766e"/><text x="'+tx(i)+'" y="32" font-size="11.5" font-weight="700" fill="#0f172a" text-anchor="middle">'+esc(t)+'</text>').join("")+sp.map(([f,e,lb,tn],i)=>{const cy=58+i*44+22,cl=tn==="risk"?"#dc2626":tn==="secondary"?"#2563eb":"#0f766e",x1=tx(f),x2=tx(e);return'<text x="20" y="'+(cy+4)+'" font-size="12" font-weight="650" fill="#1e293b">'+esc(lb)+'</text><rect x="'+x1+'" y="'+(cy-5)+'" width="'+Math.max(8,x2-x1)+'" height="10" rx="5" fill="'+cl+'" opacity="0.85"/>'}).join("")+"</svg></div>";
  }
  const reading=diagram&&diagram.rows?.length?'<details class=diagram-reading><summary>读图文字版</summary><'+(diagram.ordered?"ol":"ul")+'>'+diagram.rows.map(r=>"<li>"+esc(r)+"</li>").join("")+'</'+(diagram.ordered?"ol":"ul")+'></details>':"";
  return '<div class=vw-shell data-visual-family="'+esc(design.family)+'"><div class=vw-header><div class=vw-header-main><span class=vw-family-badge>'+esc(labels[design.family]||"图解")+'</span><h3>'+esc(design.title)+'</h3></div><a class=vw-raw-link href="'+esc(diagram?.src||src)+'" target=_blank rel=noreferrer>SVG 原图 ↗</a></div>'+(design.inference?'<p class=vw-inference>'+esc(design.inference)+'</p>':"")+'<div class=vw-body>'+inner+'</div>'+(design.note?'<div class=vw-note><span>边界提示</span><p>'+esc(design.note)+'</p></div>':"")+reading+'</div>';
}
function renderCourseVisual(visual,fallbackCaption,diagram,visualDesign){
  if(visualDesign)return renderVisualWorkbenchStatic(visualDesign,visual.src,diagram);
  const {src,alt}=diagram??visual;
  const attributes=diagram?' data-semantic-diagram="true" aria-label="'+esc(diagram.title)+'"':"";
  const zoom=diagram?'<div class=diagram-controls><button type=button data-diagram-zoom aria-pressed="false">放大图</button></div>':"";
  let caption;
  if(diagram){
    const list=diagram.ordered?"ol":"ul";
    caption='<span class=diagram-caption>'+esc(diagram.caption)+'</span><details class=diagram-reading><summary>读图文字版</summary><'+list+'>'+
      diagram.rows.map(row=>"<li>"+esc(row)+"</li>").join("")+"</"+list+"></details>";
  }else{
    caption=terms(fallbackCaption)+" 手机端可在图内左右滑动，点击图片可打开高清原图。";
  }
  return '<figure class=course-visual'+attributes+'>'+zoom+'<a href="'+esc(src)+'" target=_blank rel=noreferrer aria-label="打开高清原图：'+
    esc(alt)+'"><img loading=lazy decoding=async src="'+esc(src)+'" alt="'+esc(alt)+'"></a><figcaption>'+caption+'</figcaption></figure>';
}
document.getElementById("tutorial-content").addEventListener("click",event=>{
  const button=event.target.closest("[data-diagram-zoom]");
  if(!button)return;
  const figure=button.closest(".course-visual, .lc-figure");
  const expanded=figure.toggleAttribute("data-expanded");
  button.setAttribute("aria-pressed",String(expanded));
  button.textContent=expanded?"适合屏幕":"放大图";
  figure.querySelector("a, .lc-svg-box").scrollLeft=0;
});
function renderLifecycleStageStatic(entry,diagram){
  const {moduleId,moduleName,stage,allStages}=entry;
  const reading=diagram&&diagram.rows?.length?'<details class=diagram-reading><summary>读图文字版</summary><'+(diagram.ordered?"ol":"ul")+'>'+diagram.rows.map(r=>"<li>"+esc(r)+"</li>").join("")+'</'+(diagram.ordered?"ol":"ul")+'></details>':"";
  return '<div class=lc-stage-card><div class=lc-nav-bar><button type=button class=lc-back-master data-go="'+esc(moduleId)+'">← 查看「'+esc(moduleName)+'」总架构</button><div class=lc-mini-chain>'+allStages.map(st=>'<button type=button data-go="'+esc(st.pageId)+'" class="'+(st.pageId===stage.pageId?"active":"")+'" title="'+esc(st.stageCode+" · "+st.name)+'">'+esc(st.stageCode)+'</button>').join("")+'</div></div>'+lifecycleFigure(stage.svg)+'<div class=lc-stage-meta-grid><div class=lc-meta-item><span>本阶段输入</span><p>'+esc(stage.input)+'</p></div><div class=lc-meta-item><span>交付工件</span><p><strong>'+esc(stage.output)+'</strong></p></div><div class="lc-meta-item is-gate"><span>阶段门禁红线</span><p>'+esc(stage.gate)+'</p></div></div>'+reading+'</div>';
}
function renderLessonArchitecture(architecture,diagram,visualDesign,lifecycleStage){
  const {visual,title,caption,nodes}=architecture;
  let body="<section class=architecture><div class=eyebrow>"+(lifecycleStage?"阶段工程架构图":(diagram?"本课图解":"架构 / 流程"))+"</div><h2>"+terms(lifecycleStage?.stage?.title??diagram?.question??title)+"</h2>";
  if(lifecycleStage)body+=renderLifecycleStageStatic(lifecycleStage,diagram);
  else if(visual)body+=renderCourseVisual(visual,caption,diagram,visualDesign);
  if(!diagram)body+="<div class=flow>"+nodes.map((node,index)=>"<div class=step>"+String(index+1).padStart(2,"0")+" · "+terms(node)+"</div>").join("")+"</div>";
  if(!visual)body+="<p>"+terms(caption)+"</p>";
  return body+"</section>";
}

function render(){const id=currentId();if(id==="glossary"){renderGlossary();return}const p=DATA.pages.find(x=>x.id===id)||DATA.pages[0];const m=DATA.modules.find(x=>x.id===p.moduleId);const idx=DATA.pages.findIndex(x=>x.id===p.id);let body="<div class=crumb>"+esc(m.title)+" › "+esc(p.id)+"</div><div class=meta><span>"+statusLabel[p.status]+"</span><span>"+esc(p.type)+"</span><span>"+esc(p.duration)+"</span><span>原课程校验 "+esc(DATA.releaseScope.validatedAt)+"</span><span>方案修订 ${reviewedOn}</span></div><h1>"+terms(p.title)+"</h1><p class=lead>"+terms(p.summary)+"</p>";
body+="<section class=outcomes><div><b>学完能做到</b><ul>"+p.outcomes.map(x=>"<li>"+terms(x)+"</li>").join("")+"</ul></div><div><b>本页必须交付</b><br><strong>"+terms(p.artifact)+"</strong></div></section>";
body+="<section class=why><b>为什么测试开发需要这一页</b><p>"+terms(p.why)+"</p></section>";
if(p.executionSpec){
  const s=p.executionSpec,x=s.verification;
  body+='<section class=rfc-review aria-label="实施与验收">'+planHead(p.id+" · 实施与验收",p.moduleId,${JSON.stringify(lessonNote)})+
    planRows([["准备输入",x.input],["独立判定",x.check],["算例与结论",x.example],["交付与复验",x.handoff]])+
    '<lesson-calculator page-id="'+esc(p.id)+'"></lesson-calculator>'+solutionList([p.application])+
    '<details><summary>验收条件、选型与故障处置</summary>'+
    planRows([["验收条件示例",s.sloThreshold],["本次不覆盖",s.nonGoal],["选型与代价",s.keyTradeoff],["执行时机与接入点",s.ciHook],["失败处置与回退",s.fallbackRollback]])+
    '</details>'+methodNotes(p.methodSources)+'</section>'
}
if(p.architecture)body+=renderLessonArchitecture(p.architecture,p.diagram,p.visualDesign,p.lifecycleStage);
if(p.prerequisites.length)body+="<section class=prereq><b>前置页面</b><div>"+p.prerequisites.map(id=>"<button data-go=\""+esc(id)+"\">"+esc(id)+"</button>").join("")+"</div></section>";
body+=p.blocks.map((b,i)=>{const technical=renderTechnicalBlock(b.technicalPresentation,b.browserLab,i);return "<section class=block><div class=idx>"+String(i+1).padStart(2,"0")+"</div><div><h2>"+terms(b.title)+"</h2>"+b.body.map(x=>"<p>"+terms(x)+"</p>").join("")+(b.bullets?"<ul>"+b.bullets.map(x=>"<li>"+terms(x)+"</li>").join("")+"</ul>":"")+(b.table?"<div class=table>"+comparisonTable(b.table.headers,b.table.rows,terms)+""+(b.table.caption?"<small class=table-caption>"+terms(b.table.caption)+"</small>":"")+"</div>":"")+technical+(b.expected?"<div class=expected><b>预期结果</b><p>"+terms(b.expected)+"</p></div>":"")+(b.warning?"<div class=warning><b>常见误区</b><p>"+terms(b.warning)+"</p></div>":"")+renderBlockReferences(b.refs,p.resolvedReferences)+"</div></section>"}).join("");
body+="<section class=practice><div class=eyebrow>实操</div><h2>练习与项目替换</h2><ol>"+p.practice.map(x=>"<li>"+terms(x)+"</li>").join("")+"</ol></section><section class=complete><h2>满足这些条件才算学完</h2>"+p.completion.map(x=>"<label><input type=checkbox> "+terms(x)+"</label>").join("")+"<button id=complete>"+(completed().includes(p.id)?"✓ 已标记完成":"标记本页完成")+"</button></section>";
if(p.materials?.length)body+="<details class=materials><summary><span><span class=eyebrow>随课物料</span><b>需要时再展开下载</b></span><small>"+p.materials.length+" 项物料</small></summary><div class=material-grid>"+p.materials.map(x=>"<a target=_blank rel=noreferrer href=\""+esc(x.href)+"\"><span>"+esc(x.kind)+" · "+esc(x.validation)+"</span><b>"+esc(x.title)+"</b><p>"+esc(x.description)+"</p><i>打开 / 下载物料 →</i></a>").join("")+"</div></details>";
body+=renderReferenceCards(p.resolvedReferences);
body+="<nav class=pager>"+(idx>0?"<button data-go=\""+DATA.pages[idx-1].id+"\">← 上一页<br><b>"+esc(DATA.pages[idx-1].title)+"</b></button>":"<span></span>")+(idx<DATA.pages.length-1?"<button data-go=\""+DATA.pages[idx+1].id+"\">下一页 →<br><b>"+esc(DATA.pages[idx+1].title)+"</b></button>":"")+"</nav>";document.getElementById("tutorial-content").innerHTML=body;renderPageToc();
document.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>go(b.dataset.go));document.querySelectorAll("[data-copy]").forEach(b=>b.onclick=()=>navigator.clipboard.writeText(p.blocks[Number(b.dataset.copy)].technicalPresentation.content));document.querySelectorAll("[data-lab-run]").forEach(button=>button.onclick=()=>runStaticPythonLab(Number(button.dataset.labRun),p.blocks[Number(button.dataset.labRun)].browserLab));document.querySelectorAll("[data-prompt-open]").forEach(button=>button.onclick=()=>openStaticPrompt(Number(button.dataset.promptOpen),p.blocks[Number(button.dataset.promptOpen)].browserLab));document.querySelectorAll("[data-config-open]").forEach(button=>button.onclick=()=>openStaticConfig(Number(button.dataset.configOpen),p.blocks[Number(button.dataset.configOpen)].browserLab));bindGlossaryTerms();const cb=document.getElementById("complete");if(cb)cb.onclick=()=>{let d=completed();d=d.includes(p.id)?d.filter(x=>x!==p.id):d.concat(p.id);localStorage.setItem("career-ai-completed",JSON.stringify(d));renderAll()}}
function renderAll(){document.getElementById("stats").innerHTML="<span><b>"+DATA.pages.length+"</b> 可学习页面</span><span><b>"+DATA.modules.length+"</b> 课程模块</span>";updateProgress();renderNav();render()}
function setNavCollapsed(collapsed){document.body.classList.toggle("nav-collapsed",collapsed);const toggle=document.getElementById("nav-toggle");toggle.textContent=collapsed?"»":"«";toggle.setAttribute("aria-expanded",String(!collapsed));toggle.setAttribute("aria-label",collapsed?"展开课程目录":"收起课程目录");toggle.title=collapsed?"展开课程目录":"收起课程目录";localStorage.setItem("career-ai-nav-collapsed",collapsed?"1":"0")}function setRailCollapsed(collapsed){document.body.classList.toggle("rail-collapsed",collapsed);const toggle=document.getElementById("rail-toggle");if(!toggle)return;toggle.textContent=collapsed?"«":"»";toggle.setAttribute("aria-expanded",String(!collapsed));toggle.setAttribute("aria-label",collapsed?"展开本页导航":"收起本页导航");toggle.title=collapsed?"展开本页导航":"收起本页导航";localStorage.setItem("career-ai-rail-collapsed",collapsed?"1":"0")}function renderPageToc(){const list=document.getElementById("page-toc-list");if(!list)return;const heads=[...document.querySelectorAll("#tutorial-content h2")].filter((h)=>!h.closest(".glossary-entry"));list.innerHTML=heads.length?heads.map((h,i)=>{if(!h.id)h.id="section-"+(i+1);return "<button type=button data-toc=\""+h.id+"\">"+esc(h.textContent||("段落 "+(i+1)))+"</button>"}).join(""):"<p style=\"color:var(--muted);font-size:11px\">本页暂无分节</p>";list.querySelectorAll("[data-toc]").forEach(b=>b.onclick=()=>{const el=document.getElementById(b.dataset.toc);if(el)el.scrollIntoView({behavior:"smooth",block:"start"})})}
document.getElementById("tutorial-search").oninput=renderNav;document.querySelectorAll("#document-job-nav button").forEach(button=>button.onclick=()=>setReaderJob(button.dataset.readerJob));document.getElementById("nav-toggle").onclick=()=>setNavCollapsed(!document.body.classList.contains("nav-collapsed"));document.getElementById("rail-toggle").onclick=()=>setRailCollapsed(!document.body.classList.contains("rail-collapsed"));document.getElementById("glossary-drawer-close").onclick=closeGlossaryTerm;document.getElementById("glossary-drawer-backdrop").onclick=closeGlossaryTerm;document.getElementById("glossary-drawer-full").onclick=()=>go("glossary");document.addEventListener("keydown",event=>{if(event.key==="Escape"&&!document.getElementById("glossary-drawer-layer").hidden)closeGlossaryTerm()});window.addEventListener("hashchange",()=>{setMobileNav(false);closeGlossaryTerm();window.scrollTo(0,0);renderAll()});setNavCollapsed(localStorage.getItem("career-ai-nav-collapsed")==="1");setRailCollapsed(localStorage.getItem("career-ai-rail-collapsed")==="1");renderAll();
</script></body></html>`;

await rm(outputDir, { recursive: true, force: true });
await cp(publicDir, outputDir, { recursive: true });
await Promise.all(Object.keys(moduleOverviews)
  .filter((moduleId) => !publicModules.some((module) => module.id === moduleId))
  .map((moduleId) => rm(resolve(outputDir, "visuals", "modules", `${moduleId}.svg`), { force: true })));
await mkdir(outputDir, { recursive: true });
await mkdir(resolve(outputDir, "course-modules"), { recursive: true });
await mkdir(resolve(outputDir, "technical-plans"), { recursive: true });
await Promise.all(publicModules.map((module) => writeFile(
  resolve(outputDir, "technical-plans", module.id + ".md"), buildModulePlan(module, publicPages), "utf8",
)));
await mkdir(resolve(outputDir, "module-architectures"), { recursive: true });
await writeFile(resolve(outputDir, "course-index.json"), indexPayload, "utf8");
await writeFile(resolve(outputDir, "glossary.json"), glossaryPayload, "utf8");
await Promise.all([...moduleArchPayloads].map(([moduleId, payload]) => writeFile(
  resolve(outputDir, "module-architectures", `${moduleId}.json`),
  payload,
  "utf8",
)));
await Promise.all([...modulePayloads].map(([moduleId, modulePayload]) => writeFile(
  resolve(outputDir, "course-modules", `${moduleId}.json`),
  modulePayload,
  "utf8",
)));
await build({
  configFile: false, publicDir: false, logLevel: "error",
  build: {
    outDir: outputDir, emptyOutDir: false,
    lib: { entry: resolve(here, "../app/lesson-calculator.ts"), name: "LessonCalculator", formats: ["iife"], fileName: () => "lesson-calculator.js" },
  },
});
const planCss = await readFile(resolve(here, "../app/rfc.css"), "utf8");
const mobileCss = await readFile(resolve(here, "../app/mobile.css"), "utf8");
const cssVersion = createHash("sha256").update(mobileCss).digest("hex").slice(0, 12);
await writeFile(resolve(outputDir, "mobile.css"), mobileCss);
const publishedHtml = html
  .replace("</head>", `<link rel="stylesheet" href="mobile.css?v=${cssVersion}"></head>`)
  .replace("</style>", planCss + "</style>")
  // Keep the static projection aligned with the dynamic app.
  .replace('function renderGlossary(){const', 'async function renderGlossary(){await loadGlossary();if(currentId()!=="glossary")return;const')
  .replace(/function renderNav\(\)\{[\s\S]*?\}\n(?:async )?function renderGlossary\(\)/, `${staticModuleNavigation}\nasync function renderGlossary()`)
  .replace(
    'const currentId=()=>{const id=location.hash.slice(1);return DATA.pages.some(p=>p.id===id)||referenceIds.includes(id)?id:DATA.defaultPageId};',
    'const currentId=()=>{const id=location.hash.slice(1);if(!id)return"path";return DATA.pages.some(p=>p.id===id)||DATA.modules.some(module=>module.id===id)||referenceIds.includes(id)?id:DATA.defaultPageId};',
  )
  .replace(
    'function render(){const id=currentId();if(id==="glossary")',
    `${staticPathProjection}\n${staticModuleProjection}\nasync function render(){const id=currentId();if(id==="path"){renderPathOverview();return}await loadGlossary();if(currentId()!==id)return;if(DATA.modules.some(module=>module.id===id)){renderModuleOverview();return}if(id==="glossary")`,
  )
  .replace('if(id==="glossary"){renderGlossary();return}', 'if(id==="glossary"){await renderGlossary();return}')
  .replace(
    'const p=DATA.pages.find(x=>x.id===id)||DATA.pages[0];',
    'const pageMeta=DATA.pages.find(x=>x.id===id)||DATA.pages[0];document.getElementById("tutorial-content").innerHTML="<section class=practice><b>正在载入课程页面</b><p>按模块加载内容，避免首次下载整套 103 页课程。</p></section>";const p=await loadPage(pageMeta.id);if(currentId()!==id)return;',
  )
  .replace('renderNav();render()}', 'renderNav();void render().catch(error=>{document.getElementById("tutorial-content").innerHTML="<section class=practice><b>页面载入失败</b><p>"+esc(error.message)+"</p></section>"})}')
  .replace('<article class=\\"glossary-entry "+x.kind+"\\"><h2>', '<article class=\\"glossary-entry "+x.kind+"\\"><div class=glossary-category-label>"+esc(x.category)+"<small>"+(x.kind==="core"?"核心术语":"页面术语")+"</small></div><h2>')
  .replace('body+="<nav class=pager>"', 'body+="<section class=glossary-footer><span class=eyebrow>阅读辅助</span><p>遇到不熟的词？可以查它在课里的用法。核心术语还附有例子和来源。</p><a href=#glossary>打开术语表（"+DATA.glossaryCount+" 条） →</a></section>";body+="<nav class=pager>"')
  .replace("</style>", ".rfc-box{margin:24px 0;padding:22px;border:1px solid #cbd5e1;border-radius:12px;background:#fff;display:grid;gap:14px}.rfc-box h2,.rfc-box h3{margin:4px 0 0;color:#0f172a}.rfc-box p{margin:0;font-size:13.5px;line-height:1.7;color:#334155}.rfc-two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.rfc-panel{padding:12px 14px;border-radius:9px;font-size:13px}.rfc-panel.is-ok{background:#f0fdfa;border:1px solid #99f6e4}.rfc-panel.is-ng{background:#fff7ed;border:1px solid #fed7aa}.rfc-panel ul{margin:6px 0 0;padding-left:18px}.rfc-phases{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.rfc-phase{padding:12px;border:1px solid #e2e8f0;border-top:3px solid #0f766e;border-radius:9px;background:#f8fafc;display:grid;gap:6px}.rfc-phase>div{display:flex;justify-content:space-between;align-items:center}.rfc-phase>div span{padding:2px 7px;border-radius:99px;background:#ccfbf1;color:#0f766e;font-size:11px;font-weight:700}.rfc-risks{display:grid;gap:8px}.rfc-risk{padding:10px 13px;border:1px solid #fecaca;border-radius:8px;background:#fef2f2;font-size:12.5px;line-height:1.6}.rfc-cost{padding:11px 14px;border-radius:8px;background:#0f172a;color:#e2e8f0;font-size:12.5px;line-height:1.6}.rfc-cost b{color:#5eead4}@media(max-width:760px){.rfc-two,.rfc-phases{grid-template-columns:minmax(0,1fr)}}.lc-master,.lc-stage-card{margin-top:14px;display:grid;gap:14px}.lc-svg-box{border:1px solid var(--line);border-radius:12px;background:var(--canvas);overflow-x:auto}.lc-svg-box svg{display:block;width:100%;height:auto;min-width:660px}.lc-explorer{padding:18px;border:1px solid var(--line);border-radius:12px;background:var(--paper);display:grid;gap:14px}.lc-explorer-head{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px}.lc-kicker{display:block;font:700 10.5px/1 ui-monospace;letter-spacing:.08em;color:var(--accent);margin-bottom:4px}.lc-explorer-head h3{margin:0;font-size:16px}.lc-open-btn{padding:8px 14px;border:1px solid var(--ink);border-radius:8px;background:var(--ink);color:#fff;font-size:12px;font-weight:700;cursor:pointer}.lc-stage-strip{display:grid;grid-template-columns:repeat(var(--stage-columns,9),minmax(0,1fr));gap:6px}.lc-stage-strip button{padding:8px 5px;border:1px solid var(--line);border-radius:8px;background:var(--canvas);text-align:center;cursor:pointer;display:grid;gap:2px}.lc-stage-strip button.active{border-color:var(--accent);background:#f0fdfa;box-shadow:inset 0 2px 0 var(--accent)}.lc-stage-strip button span{font:700 10.5px/1 ui-monospace;color:var(--accent)}.lc-stage-strip button b{font-size:11.5px;color:var(--ink)}.lc-stage-strip button small{font:600 9.5px/1 ui-monospace;color:var(--muted)}.lc-stage-panel{display:grid;gap:12px}.lc-stage-meta-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.lc-meta-item{padding:11px 13px;border:1px solid var(--line);border-radius:8px;background:var(--canvas)}.lc-meta-item.is-gate{background:#fef2f2;border-color:#fecaca}.lc-meta-item span{display:block;font-size:10.5px;font-weight:700;color:var(--muted);margin-bottom:4px}.lc-meta-item.is-gate span{color:#b91c1c}.lc-meta-item p{margin:0;font-size:12px;line-height:1.55;color:#334155}.lc-meta-item.is-gate p{color:#7f1d1d}.lc-split-roles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.lc-split-roles>div{padding:11px 13px;border:1px solid var(--line);border-radius:8px;background:var(--canvas)}.lc-split-roles span{display:block;font-size:11px;font-weight:700;color:var(--accent);margin-bottom:4px}.lc-split-roles p{margin:0;font-size:12px;line-height:1.55;color:#334155}.lc-nav-bar{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px}.lc-back-master{padding:6px 11px;border:1px solid var(--line);border-radius:7px;background:var(--paper);color:var(--accent);font-size:12px;font-weight:700;cursor:pointer}.lc-mini-chain{display:flex;flex-wrap:wrap;gap:5px}.lc-mini-chain button{padding:4px 8px;border:1px solid var(--line);border-radius:6px;background:var(--canvas);font:700 10.5px/1 ui-monospace;color:var(--muted);cursor:pointer}.lc-mini-chain button.active{background:var(--ink);border-color:var(--ink);color:#5eead4}@media(max-width:900px){.lc-stage-strip{grid-template-columns:repeat(3,minmax(0,1fr))}.lc-stage-meta-grid,.lc-split-roles{grid-template-columns:1fr}}.hero-banner{position:relative;overflow:hidden;padding:34px 32px;border-radius:16px;background:radial-gradient(circle at 88% 12%,rgba(20,184,166,.22),transparent 44%),radial-gradient(circle at 10% 95%,rgba(37,99,235,.16),transparent 45%),linear-gradient(135deg,#090f1d 0%,#0f172a 58%,#0e242a 100%);color:#f8fafc;display:grid;grid-template-columns:minmax(0,1.32fr) minmax(250px,1fr);gap:26px;align-items:center;box-shadow:0 18px 42px rgba(15,23,42,.15)}.hero-eyebrow{display:inline-flex;padding:4px 11px;border-radius:99px;border:1px solid rgba(94,234,212,.35);background:rgba(15,118,110,.24);color:#5eead4;font:700 10.5px/1 ui-monospace;letter-spacing:.08em}.hero-banner h1{margin:15px 0 11px;color:#fff;font-size:35px;line-height:1.15;letter-spacing:-.03em;max-width:none}.hero-lead{margin:0;color:#cbd5e1;font-size:14.5px;line-height:1.75}.hero-actions{margin-top:20px;display:flex;flex-wrap:wrap;gap:10px}.hero-btn-primary,.hero-btn-secondary,.hero-btn-ghost{padding:10px 16px;border-radius:8px;font-size:13px;font-weight:700;text-decoration:none;display:inline-flex;align-items:center}.hero-btn-primary{background:#14b8a6;color:#042f2e}.hero-btn-secondary{border:1px solid rgba(226,232,240,.28);background:rgba(255,255,255,.08);color:#f8fafc}.hero-btn-ghost{color:#94a3b8}.hero-spec-card{padding:18px 20px;border-radius:12px;border:1px solid rgba(148,163,184,.22);background:rgba(15,23,42,.68);display:grid;gap:14px}.hero-spec-head{display:flex;align-items:center;gap:8px;padding-bottom:10px;border-bottom:1px solid rgba(148,163,184,.18);font:700 10.5px/1 ui-monospace;color:#94a3b8}.hero-dot{width:8px;height:8px;border-radius:99px;background:#10b981;box-shadow:0 0 0 3px rgba(16,185,129,.22)}.hero-spec-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.hero-spec-grid>div{padding:10px 12px;border-radius:8px;background:rgba(30,41,59,.62);border:1px solid rgba(148,163,184,.14)}.hero-spec-grid strong{display:block;font:800 22px/1.1 ui-monospace;color:#fff}.hero-spec-grid span{display:block;margin-top:4px;font-size:11.5px;color:#94a3b8}.hero-spec-foot{display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px;padding-top:10px;border-top:1px solid rgba(148,163,184,.16);font-size:11px;color:#94a3b8}.section-heading{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:8px 16px;margin-bottom:16px}.section-kicker{display:block;font:700 10.5px/1 ui-monospace;letter-spacing:.1em;color:var(--accent);margin-bottom:5px}.section-heading h2{margin:0;font-size:21px;color:var(--ink)}.section-heading p{margin:0;font-size:13px;color:var(--muted)}.pro-pillars{margin-top:34px}.pillars-grid,.phase-cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px}.phase-cards.cols-3{grid-template-columns:repeat(3,minmax(0,1fr))}.pillar-card{padding:20px;border:1px solid var(--line);border-top:3.5px solid var(--accent);border-radius:12px;background:var(--paper);text-decoration:none;color:inherit;display:grid;gap:8px;align-content:start}.pillar-card.accent-blue{border-top-color:#1d4ed8}.pillar-card.accent-amber{border-top-color:#d97706}.pillar-card.accent-red{border-top-color:#dc2626}.pillar-top{display:flex;align-items:center;gap:8px}.pillar-num{font:800 11px/1 ui-monospace;color:#94a3b8}.pillar-tag{padding:2px 8px;border-radius:99px;background:var(--soft);color:#334155;font-size:11px;font-weight:700}.pillar-card h3{margin:0;font-size:16px;line-height:1.35;color:var(--ink)}.pillar-card p{margin:0;font-size:13px;line-height:1.65;color:#475569}.pillar-cta{margin-top:4px;font-size:12.5px;font-weight:700;color:var(--accent)}.curriculum-phases{margin-top:38px}.phases-stack{display:grid;gap:20px}.phase-block{padding:20px;border:1px solid var(--line);border-radius:12px;background:var(--paper);display:grid;gap:14px}.phase-header{display:flex;align-items:flex-start;gap:12px}.phase-badge{flex:none;padding:4px 10px;border-radius:6px;background:var(--ink);color:#5eead4;font:700 10.5px/1.2 ui-monospace}.phase-header h3{margin:0 0 3px;font-size:16.5px}.phase-header p{margin:0;font-size:12.5px;color:var(--muted)}.phase-mod-card{padding:15px 16px;border:1px solid var(--line);border-radius:10px;background:var(--canvas);text-decoration:none;color:inherit;display:grid;gap:6px;align-content:start}.phase-mod-card:hover{border-color:var(--accent);background:var(--paper)}.phase-mod-top{display:flex;justify-content:space-between;align-items:center}.phase-mod-id{font:700 11px/1 ui-monospace;color:var(--accent)}.phase-mod-count{padding:2px 7px;border-radius:99px;background:var(--paper);border:1px solid var(--line);font-size:10.5px;color:var(--muted)}.phase-mod-card h4{margin:2px 0 0;font-size:15px}.phase-mod-card p{margin:0;font-size:12.5px;color:#475569;line-height:1.55}.phase-mod-link{font-size:12px;font-weight:700;color:var(--accent)}@media(max-width:860px){.hero-banner,.pillars-grid,.phase-cards{grid-template-columns:1fr}}.vw-shell{margin-top:14px;display:grid;gap:12px}.vw-header{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px}.vw-header-main{display:flex;flex-wrap:wrap;align-items:center;gap:8px}.vw-family-badge{padding:2px 9px;border-radius:99px;background:#ccfbf1;color:#0f766e;font-size:11px;font-weight:700}.vw-header h3{margin:0;font-size:16.5px;font-weight:720;color:var(--ink)}.vw-raw-link{padding:4px 9px;border:1px solid var(--line);border-radius:6px;background:var(--canvas);color:var(--muted);font-size:11px;font-weight:600;text-decoration:none}.vw-inference{margin:0;padding:9px 12px;border-left:3px solid var(--accent);border-radius:0 6px 6px 0;background:var(--canvas);color:#334155;font-size:13px;line-height:1.65}.vw-note{display:flex;flex-wrap:wrap;gap:8px;padding:8px 12px;border-radius:7px;background:#fffbeb;border:1px solid #fde68a;font-size:12px;color:#78350f}.vw-note span{font-weight:700;color:#92400e}.vw-note p{margin:0;flex:1 1 240px}.vw-table-wrap{border:1px solid var(--line);border-radius:9px;overflow-x:auto;background:var(--paper)}.vw-table{width:100%;border-collapse:collapse;font-size:12.5px;line-height:1.6}.vw-table th,.vw-table td{padding:10px 12px;border-right:1px solid var(--line);border-bottom:1px solid var(--line);text-align:left;vertical-align:top;overflow-wrap:anywhere}.vw-table thead th{background:#0f172a;color:#f8fafc;border-color:#1e293b}.vw-table.is-compare thead th{background:var(--soft);color:var(--ink);border-color:var(--line)}.vw-td-lead{background:var(--canvas);font-weight:700;width:20%}.vw-cell-tone-risk{color:#b91c1c;background:#fef2f2}.vw-cell-tone-good{color:#065f46;background:#f0fdf4}.vw-cell-tone-warn{color:#92400e;background:#fffbeb}.vw-trace{display:grid;gap:8px}.vw-trace-case{font-size:12px;font-weight:700;color:var(--accent)}.vw-trace-list{display:grid;gap:8px}.vw-trace-row{display:grid;grid-template-columns:32px minmax(0,1.5fr) minmax(120px,1fr);gap:12px;align-items:center;padding:11px 14px;border:1px solid var(--line);border-left:3px solid var(--accent);border-radius:8px;background:var(--paper)}.vw-trace-row.tone-risk{border-left-color:#dc2626;background:#fffafb}.vw-trace-row.tone-warn{border-left-color:#d97706;background:#fffdf5}.vw-trace-step{font:700 11px/1 ui-monospace;color:var(--muted)}.vw-trace-main b{display:block;font-size:13px}.vw-trace-main p{margin:3px 0 0;font-size:12.5px;color:#475569}.vw-trace-status{justify-self:end;padding:4px 10px;border-radius:6px;background:var(--soft);font-size:11.5px;font-weight:650}.vw-trace-status.tone-risk{background:#fee2e2;color:#b91c1c}.vw-trace-status.tone-good{background:#d1fae5;color:#065f46}.vw-trace-status.tone-warn{background:#fef3c7;color:#b45309}.vw-boundary,.vw-state,.vw-decision,.vw-hierarchy,.vw-cycle,.vw-quadrant,.vw-proportion{display:grid;gap:10px}.vw-zone-grid,.vw-tree-groups{display:grid;gap:10px}.vw-zone-card{padding:12px;border:1.2px solid #cbd5e1;border-top:3px solid var(--accent);border-radius:9px;background:var(--paper);display:grid;gap:8px}.vw-zone-card.is-untrusted{border-style:dashed;border-top-style:solid;border-top-color:#d97706;background:#fffdf7}.vw-zone-head b{display:block;font-size:13.5px}.vw-zone-head small,.vw-zone-idx{font-size:11px;color:var(--muted)}.vw-zone-objs{display:grid;gap:6px}.vw-zone-obj{padding:7px 9px;border-radius:6px;background:var(--canvas);border:1px solid var(--line)}.vw-zone-obj strong{display:block;font-size:12px}.vw-zone-obj span{font-size:11.5px;color:#475569}.vw-boundary-links{padding:12px;border-radius:8px;background:var(--canvas);border:1px solid var(--line);display:grid;gap:8px}.vw-links-title{font-size:11.5px;font-weight:700;color:var(--muted)}.vw-links-grid,.vw-decision-grid,.vw-quad-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.vw-link-chip,.vw-step-card,.vw-cycle-card,.vw-metric-row{padding:10px 12px;border-radius:7px;background:var(--paper);border:1px solid var(--line)}.vw-link-route{display:flex;gap:6px;font-size:12px;color:var(--accent)}.vw-link-chip p,.vw-step-card p,.vw-cycle-card p,.vw-metric-row p{margin:4px 0 0;font-size:12px;color:#475569}.vw-svg-frame{border:1px solid var(--line);border-radius:10px;background:var(--canvas);overflow-x:auto}.vw-svg-frame svg{display:block;width:100%;height:auto}.vw-state-nodes{display:flex;flex-wrap:wrap;gap:8px}.vw-state-pill{padding:7px 13px;border:1.5px solid #cbd5e1;border-radius:99px;background:var(--paper);font-size:12px}.vw-state-edges{display:grid;gap:7px}.vw-edge-row{display:grid;grid-template-columns:minmax(88px,auto) 1fr minmax(88px,auto);align-items:center;gap:10px;padding:9px 12px;border:1px solid var(--line);border-radius:8px;background:var(--paper)}.vw-edge-node{padding:4px 10px;border-radius:6px;background:var(--soft);font-size:12px;font-weight:700;text-align:center}.vw-edge-node.target{background:#ecfdf5;color:#065f46}.vw-edge-guard{display:flex;justify-content:center;gap:8px;font-size:12px}.vw-decision-root{padding:14px 16px;border-radius:9px;background:#0f172a;color:#fff;text-align:center}.vw-decision-root span{display:block;margin-top:4px;font-size:12px;color:#cbd5e1}.vw-branch-card{padding:12px 14px;border:1px solid var(--line);border-left:3.5px solid var(--accent);border-radius:8px;background:var(--paper)}.vw-branch-card.tone-risk{border-left-color:#dc2626;background:#fffafb}.vw-branch-cond{font-size:12.5px;font-weight:700}.vw-branch-act{margin-top:5px;font-size:12.5px;color:#334155}.vw-timeline-steps,.vw-cycle-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:9px}.vw-step-badge{display:inline-block;padding:2px 8px;border-radius:99px;background:var(--soft);font-size:11px;font-weight:700;color:var(--accent);margin-bottom:6px}.vw-metric{display:grid;grid-template-columns:1fr 1.3fr;gap:14px}.vw-fraction-box{padding:20px 14px;border-radius:9px;background:#f0fdfa;border:1.2px solid #99f6e4;text-align:center;display:grid;gap:10px}.vw-frac-num{font-size:15px;font-weight:750;color:#0f766e}.vw-frac-bar{height:2px;background:#0f766e}.vw-tree-root{padding:12px;border-radius:8px;background:var(--soft);border:1px solid var(--line);text-align:center}.vw-tree-col{border:1px solid var(--line);border-radius:8px;background:var(--paper);overflow:hidden}.vw-tree-col-head{padding:9px 12px;background:#f0fdfa;font-size:13px;font-weight:750;color:#0f766e}.vw-tree-items{padding:10px 12px;display:grid;gap:8px}.vw-tree-item strong{display:block;font-size:12.5px}.vw-tree-item span{font-size:12px;color:#475569}.vw-cycle-return{padding:9px 12px;border-radius:7px;background:#f0fdfa;border:1px dashed #5eead4;font-size:12.5px;font-weight:650;color:#0f766e}.vw-quad-cell{padding:14px;border-radius:8px;border:1px solid var(--line);background:var(--paper)}.vw-prop-bar{display:flex;height:32px;border-radius:8px;overflow:hidden}.vw-prop-seg{display:grid;place-items:center;color:#fff;font-size:12px;font-weight:700}.vw-prop-legend{display:flex;flex-wrap:wrap;gap:10px 18px}.vw-prop-item{display:flex;align-items:center;gap:6px;font-size:12.5px}.vw-prop-item i{width:10px;height:10px;border-radius:99px;display:inline-block}.glossary-detail-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:12px}.glossary-detail-grid section{padding:12px 14px;border-radius:9px;background:#f7f9f6}.glossary-category-label{display:flex;align-items:center;gap:8px;margin-bottom:7px;color:var(--forest);font-size:11px;font-weight:800}.glossary-category-label small{padding:2px 7px;border:1px solid var(--line);border-radius:99px;color:var(--muted);font-size:10px;font-weight:600}.glossary-footer{margin:32px 0 8px;padding:18px 20px;border:1px solid #cfdcd6;border-radius:12px;background:#f5f9f7}.glossary-footer p{margin:4px 0 8px;color:var(--muted);font-size:13px}.glossary-footer a{color:var(--forest);font-size:12px;font-weight:800}.nav button.module-overview{display:block;margin:5px 0;padding:10px;border:1px solid #c8d7d0;background:#f7faf8}.nav button.module-overview span{display:block}.nav button.module-overview small{margin-top:2px}.nav button.module-overview i{display:block;margin-top:4px;color:var(--forest);font-size:10px;font-style:normal;font-weight:800}.module-panorama,.module-logic,.module-stages,.module-boundary{margin:30px 0;padding:22px;border:1px solid var(--line);border-radius:12px;background:white}.module-stages ol{display:grid;gap:14px;padding:0;list-style:none}.module-stages li{padding:16px;border:1px solid #d8e2dd;border-radius:10px;background:#f8faf8}.stage-head{display:flex;gap:12px}.stage-head>b{display:grid;place-items:center;width:30px;height:30px;border-radius:50%;background:var(--forest);color:white;font:11px ui-monospace}.stage-head h3,.stage-head p{margin:0}.stage-head p{color:var(--muted);font-size:13px}.stage-output{margin:12px 0}.stage-output span{display:inline-block;margin-right:8px;color:var(--forest);font-size:11px;font-weight:800}.stage-pages{display:grid;gap:6px}.stage-pages button{display:grid;grid-template-columns:28px 1fr;gap:8px;padding:9px;border:1px solid var(--line);border-radius:7px;background:white;text-align:left;cursor:pointer}.stage-pages button:hover{border-color:var(--forest)}.table-caption{display:block;margin-top:8px;color:var(--muted);font-size:12px;overflow-wrap:anywhere}@media(max-width:760px){.glossary-detail-grid,.vw-links-grid,.vw-decision-grid,.vw-quad-grid,.vw-metric,.vw-zone-grid,.vw-tree-groups{grid-template-columns:minmax(0,1fr)!important}}</style>");
await writeFile(resolve(outputDir, "index.html"), publishedHtml, "utf8");

const localMaterialPaths = [...new Set(
  publicPages.flatMap((page) => page.materials ?? [])
    .map((material) => material.href)
    .filter((href) => !/^(?:[a-z]+:)?\/\//i.test(href))
    .map((href) => href.split(/[?#]/, 1)[0]),
)];
const allowedMaterialRoots = new Set(
  localMaterialPaths
    .filter((href) => href.startsWith("materials/"))
    .map((href) => href.slice("materials/".length).split("/", 1)[0]),
);
const staticMaterialsDir = resolve(outputDir, "materials");
const staticMaterialEntries = await readdir(staticMaterialsDir, { withFileTypes: true });
const staticMaterialNames = new Set(staticMaterialEntries.map((entry) => entry.name));
for (const root of [...allowedMaterialRoots]) {
  if (root.endsWith(".zip")) {
    const directoryName = root.slice(0, -4);
    if (staticMaterialNames.has(directoryName)) allowedMaterialRoots.add(directoryName);
  } else if (staticMaterialNames.has(`${root}.zip`)) {
    allowedMaterialRoots.add(`${root}.zip`);
  }
}
for (const entry of staticMaterialEntries) {
  if (!allowedMaterialRoots.has(entry.name)) {
    await rm(resolve(staticMaterialsDir, entry.name), { recursive: true, force: true });
  }
}
await Promise.all(localMaterialPaths.map((href) => access(resolve(outputDir, href))));
console.log(`Static tutorial exported: ${pages.length} pages -> ${resolve(outputDir, "index.html")}`);
