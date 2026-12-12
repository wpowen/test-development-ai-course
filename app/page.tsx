"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getLearnerTechnicalBlockPresentation, pages as catalogPages, publicModules as catalogModules, releaseScope } from "../content/course";
import { readerGlossary as glossary } from "../content/glossary-presentation";
import type { GlossaryEntry } from "../content/glossary";
import { references, referencesByPage, resolveReferences, type ReferenceEntry } from "../content/references";
import { GlossaryView } from "./reference-views";
import { ModuleOverviewView } from "./module-view";
import { CourseVisual } from "./course-visual";
import { TdP03DeepVisual } from "./td-p03-deep-visual";
import { TdA03Workbench, TdAg00Workbench, TdAp06Workbench } from "./flagship-workbenches";
import { EXTRA_FLAGSHIP_WORKBENCHES } from "./flagship-workbenches-extra";
import { ModuleStageArchitectureCard } from "./lifecycle-architecture";
import { readerTopic } from "../content/test-methods/index";
import { labScope } from "../content/rfc-blueprints/plan";
import { SolutionBody } from "./solution-view";
import { overview } from "../content/solutions/overview";
import { solutionMarkdown } from "../content/solutions/markdown";
import { TopicBody, topicSections } from "./topic-view";
import { LessonExecutionSpecCard } from "./rfc-blueprint";
import { STAGE_ARCH_BY_PAGE_ID } from "../content/module-architectures";
import { VisualWorkbench, getVisualDesignForSrc } from "./visual-workbench";
import { getCuratedPage } from "../content/curated";
import { getReaderDiagram } from "./reader-diagram";
import { PathOverview } from "./path-overview";
import { GlossaryDrawer, GlossaryText } from "./glossary-interaction";
import { TechnicalWorkbench } from "./technical-workbench";
import { courseIntroduction, GITHUB_REPOSITORY_URL, readerModule } from "../content/site";

const pages = catalogPages.map(getCuratedPage).map(readerTopic);
const publicModules = catalogModules.map(readerModule);


const DEFAULT_PAGE_ID = pages[0]?.id ?? "";
const PATH_HASH = "path";
const LAB_PAGE_ID = "TD-F01";
const READER_JOB_LABELS = {
  learn: "识别风险",
  do: "实施验证",
  "look-up": "查证规则",
  understand: "定位原因",
  "report-decide": "评审决策",
} as const;

const REFERENCE_KIND_LABEL: Record<ReferenceEntry["kind"], string> = {
  repo: "开源实现",
  spec: "规范",
  standard: "标准 / RFC",
  doc: "官方文档",
};

/**
 * 复用口径直接印在卡片上，而不是藏进一份单独的合规文档。
 * 读者据此判断「这段代码我能不能抄进自己仓库」，这本身就是专业信息。
 */
const REFERENCE_REUSE_LABEL: Record<ReferenceEntry["reuse"], string> = {
  "code-quotable": "可引用源码",
  "quote-with-share-alike": "可短引 · 需署名",
  "link-only": "仅链接",
};

/** 引用锚点日期只到天；没有日期的（tag / commit 锚点）不显示括号，避免出现空括号。 */
const anchorText = (anchor: ReferenceEntry["anchor"]) =>
  anchor ? `${anchor.value}${anchor.date ? ` · ${anchor.date}` : ""}` : null;

/**
 * 术语表不是课程页面：它不参与页面深度门禁，但通过每页底部锚点提供回跳入口。
 */
const REFERENCE_VIEWS = ["glossary", "plan"] as const;
type ReferenceView = (typeof REFERENCE_VIEWS)[number];

function setHash(id: string, behavior: "top" | "keep" = "top") {
  window.location.hash = id;
  if (behavior === "top") window.scrollTo(0, 0);
}

/** 课页架构图会在首帧之后撑开高度，实验台锚点要补滚一次才落在命令块上。 */
function scrollToWorkbench() {
  const target = document.getElementById("technical-workbench");
  const appendix = target?.closest("details");
  if (appendix) appendix.open = true;
  target?.scrollIntoView({ behavior: "auto", block: "start" });
}

export default function Home({ initialView = "plan", initialArchive = false }: { initialView?: "path" | "lesson" | "plan"; initialArchive?: boolean }) {
  const [archive, setArchive] = useState(initialArchive);
  const [currentId, setCurrentId] = useState(DEFAULT_PAGE_ID);
  const [query, setQuery] = useState("");
  const [readerJob, setReaderJob] = useState<"all" | keyof typeof READER_JOB_LABELS>("all");
  const [completed, setCompleted] = useState<string[]>([]);
  const [mobileNav, setMobileNav] = useState(false);
  // 先用全宽阅读，挂载后恢复用户主动选择的侧栏状态。
  const [navCollapsed, setNavCollapsed] = useState(true);
  const [railCollapsed, setRailCollapsed] = useState(true);
  const [view, setView] = useState<"lesson" | "module" | "path" | ReferenceView>(initialView);
  // 从路径总览跳进实验台时，等课页挂上后再滚到 TD-F01 的 cycle 命令，避免被滚回页顶。
  const pendingLabScroll = useRef(false);
  // 模块全景（「总」层）当前展示的模块；view === "module" 时有效。
  const [moduleId, setModuleId] = useState<string>(publicModules[0].id);
  const [copied, setCopied] = useState<string | null>(null);
  const [selectedGlossaryEntry, setSelectedGlossaryEntry] = useState<GlossaryEntry | null>(null);

  useEffect(() => {
    if (!mobileNav) return;
    const closeMenu = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileNav(false);
    };
    const mobile = window.matchMedia("(max-width: 980px)");
    const closeDrawer = () => setMobileNav(false);
    mobile.addEventListener("change", closeDrawer);
    window.addEventListener("keydown", closeMenu);
    return () => {
      mobile.removeEventListener("change", closeDrawer);
      window.removeEventListener("keydown", closeMenu);
    };
  }, [mobileNav]);

  useEffect(() => {
    const sync = () => {
      const id = window.location.hash.replace("#", "");
      setArchive(new URLSearchParams(window.location.search).get("archive") === "1");
      if (!id || id === PATH_HASH) {
        setView(id ? "path" : "plan");
      } else if ((REFERENCE_VIEWS as readonly string[]).includes(id)) {
        setView(id as ReferenceView);
      } else if (publicModules.some((item) => item.id === id)) {
        setView("module");
        setModuleId(id);
      } else {
        setView("lesson");
        setCurrentId(pages.some((page) => page.id === id) ? id : DEFAULT_PAGE_ID);
      }
      setMobileNav(false);
      setSelectedGlossaryEntry(null);
    };
    sync();
    const restoreTimer = window.setTimeout(() => {
      const saved = window.localStorage.getItem("career-ai-completed");
      if (saved) setCompleted(JSON.parse(saved));
      setNavCollapsed(window.localStorage.getItem("career-ai-nav-collapsed") !== "0");
      setRailCollapsed(window.localStorage.getItem("career-ai-rail-collapsed") !== "0");
    }, 0);
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    return () => {
      window.clearTimeout(restoreTimer);
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
    };
  }, []);

  useEffect(() => {
    if (!pendingLabScroll.current || view !== "lesson") return;
    pendingLabScroll.current = false;
    let lastTop = Number.NaN;
    let stableTicks = 0;
    const timer = window.setInterval(() => {
      const node = document.getElementById("technical-workbench");
      if (!node) return;
      const top = node.getBoundingClientRect().top;
      const settled = Math.abs(top - lastTop) < 2;
      lastTop = top;
      stableTicks = settled ? stableTicks + 1 : 0;
      if (top < 40 || top > 160) scrollToWorkbench();
      if (stableTicks >= 2 && top >= 40 && top <= 160) window.clearInterval(timer);
    }, 140);
    const stop = window.setTimeout(() => window.clearInterval(timer), 2200);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(stop);
    };
  }, [view, currentId]);

  const current = pages.find((page) => page.id === currentId) ?? pages[0];
  const readCount = completed.filter(id => pages.some(page => page.id === id)).length;
  const workbenchIndex = current.blocks.findIndex((item) => getLearnerTechnicalBlockPresentation(item)?.kind === "command");
  const currentIndex = pages.findIndex((page) => page.id === current.id);
  const previous = currentIndex > 0 ? pages[currentIndex - 1] : undefined;
  const next = currentIndex < pages.length - 1 ? pages[currentIndex + 1] : undefined;
  const visiblePages = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return pages.filter((page) => {
      const matchesJob = readerJob === "all" || page.documentContract?.readerJob === readerJob;
      const group = publicModules.find((item) => item.id === page.moduleId);
      const matchesQuery = !keyword || `${group?.id} ${group?.title} ${group?.subtitle} ${page.id} ${page.title} ${page.summary} ${page.artifact}`.toLowerCase().includes(keyword);
      return matchesJob && matchesQuery;
    });
  }, [query, readerJob]);

  const toggleComplete = () => {
    const updated = completed.includes(current.id)
      ? completed.filter((id) => id !== current.id)
      : [...completed, current.id];
    setCompleted(updated);
    window.localStorage.setItem("career-ai-completed", JSON.stringify(updated));
  };

  // 术语表里的「出现在 TD-xxx」和每页底部的术语入口都走这里。
  const openFromReference = (pageId: string) => setHash(pageId === "__glossary__" ? "glossary" : pageId);

  const selectFromMenu = (id: string) => {
    setMobileNav(false);
    setHash(id);
  };

  const toggleNav = () => {
    const next = !navCollapsed;
    setNavCollapsed(next);
    window.localStorage.setItem("career-ai-nav-collapsed", next ? "1" : "0");
  };

  const toggleRail = () => {
    const next = !railCollapsed;
    setRailCollapsed(next);
    window.localStorage.setItem("career-ai-rail-collapsed", next ? "1" : "0");
  };

  const copy = async (value: string, key: string) => {
    await navigator.clipboard.writeText(value);
    setCopied(key);
    window.setTimeout(() => setCopied(null), 1200);
  };

  const openLab = useCallback(() => {
    setMobileNav(false);
    const labPage = pages.find((page) => page.id === LAB_PAGE_ID) ?? pages[0];
    if (!labPage) return;
    pendingLabScroll.current = true;
    if (window.location.hash === `#${labPage.id}`) {
      scrollToWorkbench();
      pendingLabScroll.current = false;
      return;
    }
    setHash(labPage.id, "keep");
  }, []);

  const openGlossaryEntry = useCallback((entry: GlossaryEntry) => setSelectedGlossaryEntry(entry), []);
  const closeGlossaryEntry = useCallback(() => setSelectedGlossaryEntry(null), []);
  const openFullGlossary = useCallback(() => {
    setSelectedGlossaryEntry(null);
    setHash("glossary");
  }, []);

  const currentModule = publicModules.find((item) => item.id === current.moduleId)!;

  /**
   * 页尾引用清单的顺序 = 正文里被引到的先来（按出现顺序），其余补在后面。
   *
   * 这样读者从正文「依据」小链接跳下来时，命中的位置和阅读顺序一致；
   * 而没有被任何一段直接引用、但属于本页知识范围的资料仍然可见，不会被悄悄丢掉。
   */
  const pageReferences = useMemo(() => {
    const ordered: string[] = [];
    const push = (id: string) => { if (references[id] && !ordered.includes(id)) ordered.push(id); };
    current.blocks.forEach((block) => block.refs?.forEach(push));
    (current.references ?? referencesByPage[current.id] ?? []).forEach(push);
    return resolveReferences(ordered);
  }, [current]);

  const architecture = current.architecture;
  const diagram = getReaderDiagram(architecture?.visual?.src);

  return (
    <div className={`app-shell${navCollapsed ? " nav-collapsed" : ""}${railCollapsed ? " rail-collapsed" : ""}`}>
      <header className="topbar">
        <button className="mobile-menu" onClick={() => setMobileNav(!mobileNav)} aria-controls="course-sidebar" aria-expanded={mobileNav}>{mobileNav ? "关闭" : "目录"}</button>
        <a className="brand" href={`#${PATH_HASH}`} onClick={() => setMobileNav(false)}>
          <span className="brand-mark">QE</span>
          <span><b>测试开发 × AI</b><small>通用测试方案</small></span>
        </a>
        <button
          className="nav-toggle"
          onClick={toggleNav}
          aria-expanded={!navCollapsed}
          aria-controls="course-sidebar"
          aria-label={navCollapsed ? "展开方案目录" : "收起方案目录"}
          title={navCollapsed ? "展开方案目录" : "收起方案目录"}
        >
          <span aria-hidden="true">{navCollapsed ? "»" : "«"}</span>
        </button>
        <a
          className="repository-link"
          href={GITHUB_REPOSITORY_URL}
          target="_blank"
          rel="noreferrer"
          aria-label="在 GitHub 查看项目源码与实验资料"
        >
          <span aria-hidden="true">↗</span><b>GitHub 源码</b><small>方案与脚本</small>
        </a>
        {view === "lesson" && <button
          className="rail-toggle"
          onClick={toggleRail}
          aria-expanded={!railCollapsed}
          aria-controls="page-rail"
          aria-label={railCollapsed ? "展开本页导航" : "收起本页导航"}
          title={railCollapsed ? "展开本页导航" : "收起本页导航"}
        >
          <span aria-hidden="true">{railCollapsed ? "«" : "»"}</span>
        </button>}
      </header>

      {mobileNav && <button className="menu-shade" aria-label="关闭方案目录" onClick={() => setMobileNav(false)} />}
      <aside id="course-sidebar" className={`sidebar ${mobileNav ? "open" : ""}`} aria-hidden={navCollapsed && !mobileNav}>
        <div className="course-summary">
          <p className="eyebrow">测试方案库</p>
          <h2>测试开发 × AI</h2>
          <p>{courseIntroduction.reviewBoundary}</p>
          <div className="summary-stats"><span><b>{pages.length}</b> 个专题</span><span><b>{publicModules.length}</b> 份方案</span>{readCount > 0 && <span>已读专题 {readCount}</span>}</div>
        </div>
        <div className="course-search">
          <label htmlFor="course-search-input">搜索方案和专题</label>
          <div className="search-box">
            <span aria-hidden="true">⌕</span>
            <input id="course-search-input" aria-label="搜索方案和专题" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="输入回归、RAG、TTFT…" />
          </div>
        </div>
        <details className="design-filter"><summary>按用途筛选专题</summary>
        <nav className="document-job-nav" aria-label="按阅读任务筛选">
          <button className={readerJob === "all" ? "active" : ""} onClick={() => setReaderJob("all")}>全部文档</button>
          {Object.entries(READER_JOB_LABELS).map(([job, label]) => (
            <button key={job} className={readerJob === job ? "active" : ""} onClick={() => setReaderJob(job as keyof typeof READER_JOB_LABELS)}>{label}</button>
          ))}
        </nav>
        </details>
        <nav className="reference-nav" aria-label="参考与实验">
          <button type="button" onClick={() => selectFromMenu(PATH_HASH)}>
            <b>方案总览</b><small>按系统问题选方案</small>
          </button>
          <button type="button" onClick={() => selectFromMenu("plan")}><b>测试总方案</b><small>风险、执行与发布条件</small></button>
          {archive && <button type="button" className="lab-entry" onClick={openLab}>
            <b>浏览器实验台</b><small>运行示例，观察故障和修复结果</small>
          </button>}
          <button className={view === "glossary" ? "active" : ""} onClick={() => selectFromMenu("glossary")}>
            <b>术语表</b><small>{glossary.length} 条 · 不懂的词先查这里</small>
          </button>
        </nav>
        <nav className="course-nav" aria-label="方案目录">
          {publicModules.map((group) => {
            const groupPages = visiblePages.filter((page) => page.moduleId === group.id);
            if (!groupPages.length) return null;
            return <section key={group.id}>
              <button
                className={`nav-module ${view === "module" && moduleId === group.id ? "active" : ""}`}
                onClick={() => selectFromMenu(group.id)}
                title="打开技术方案"
              >
                <h3>{group.title}</h3>
                <p>{group.subtitle}</p>
                <small className="nav-module-hint">技术方案</small>
              </button>
              <details className="design-topics" open={!!query || readerJob !== "all" || (view === "lesson" && current.moduleId === group.id)}>
                <summary>{groupPages.length} 个相关专题</summary>
              {groupPages.map((page) => <button
                key={page.id}
                data-page-id={page.id}
                className={`nav-page ${view === "lesson" && page.id === current.id ? "active" : ""}`}
                onClick={() => selectFromMenu(page.id)}
              >
                <span className="page-number">{String(page.display_number).padStart(2, "0")}</span>
                <span className="page-name">{page.title}<small>{page.documentContract ? READER_JOB_LABELS[page.documentContract.readerJob] : page.type} · {page.id}</small></span>
                <span className={`status-dot ${completed.includes(page.id) ? "done" : page.status}`} />
              </button>)}
              </details>
            </section>;
          })}
        </nav>
      </aside>

      {view === "path" && <PathOverview modules={publicModules} pages={pages} />}
      {view === "glossary" && <GlossaryView onOpenPage={openFromReference} />}
      {view === "plan" && <main className="reader reader-wide"><div className="reader-inner">
        <div className="design-topline">
          <button className="crumb-link" onClick={() => setHash(PATH_HASH)}>← 方案目录</button>
          <a className="rfc-download" download="TECHNICAL-PLAN.md" href={"data:text/markdown;charset=utf-8," + encodeURIComponent(solutionMarkdown("总方案", overview))}>下载总方案（Markdown）</a>
        </div>
        <SolutionBody id="plan" folder="https://wpowen.github.io/test-development-ai-course/technical-plans/" />
      </div></main>}
      {view === "module" && <ModuleOverviewView
        archive={archive}
        module={publicModules.find((item) => item.id === moduleId)!}
        pages={pages.filter((page) => page.moduleId === moduleId)}
        completed={completed}
        onOpenPage={setHash}
        onOpenPath={() => setHash(PATH_HASH)}
        onOpenTerm={openGlossaryEntry}
      />}
      {view === "lesson" && <>
      <main className="reader">
        <div className="reader-inner">
          <div className="breadcrumb topic-crumb">
            <button type="button" className="crumb-link" onClick={() => setHash(PATH_HASH)}>方案目录</button>
            <span>›</span>
            <button type="button" className="crumb-link" onClick={() => setHash(currentModule.id)}>{currentModule.title}</button>
            <span>›</span>
            <span>{current.id}</span>
          </div>
          <TopicBody key={current.id} id={current.id} moduleId={current.moduleId} />
          {archive && <><details key={current.id + "-spec"} className="design-extra">
            <summary>实施附录 · 验收条件、工具对照与独立算例</summary>
            <LessonExecutionSpecCard pageId={current.id} moduleId={current.moduleId} />
          </details>
          <details key={current.id + "-lab"} className="design-extra">
            <summary>流程图与原始演示 · {current.id}</summary>
            <p className="design-note">{labScope(current)}</p>
            <p className="design-note">原始资料核验于 {releaseScope.validatedAt}。附件中的批次和数据单独使用。</p>
          {architecture && <section className="architecture-card">
            <p className="eyebrow">{(["TD-P03", "TD-A03", "TD-AP06", "TD-AG-00"].includes(current.id) || Object.hasOwn(EXTRA_FLAGSHIP_WORKBENCHES, current.id)) ? "核对过程" : (diagram ? "流程图解" : "架构 / 流程")}</p>
            <h2><GlossaryText text={current.id === "TD-P03" ? "沿着退款流程查一遍，哪些故障还没写进方案？" : (diagram?.question ?? architecture.title)} onOpen={openGlossaryEntry} /></h2>
            {current.id === "TD-P03" ? (
              <>
                <TdP03DeepVisual />
                {diagram && <details className="diagram-reading">
                  <summary>读图文字版（ACK 丢失幂等重投）</summary>
                  <ol>{diagram.rows.map((row, index) => <li key={index}>{row}</li>)}</ol>
                </details>}
              </>
            ) : current.id === "TD-A03" ? (
              <>
                <TdA03Workbench />
                {diagram && <details className="diagram-reading">
                  <summary>读图文字版</summary>
                  <ul>{diagram.rows.map((row, index) => <li key={index}>{row}</li>)}</ul>
                </details>}
              </>
            ) : current.id === "TD-AP06" ? (
              <>
                <TdAp06Workbench />
                {diagram && <details className="diagram-reading">
                  <summary>读图文字版</summary>
                  <ul>{diagram.rows.map((row, index) => <li key={index}>{row}</li>)}</ul>
                </details>}
              </>
            ) : current.id === "TD-AG-00" ? (
              <>
                <TdAg00Workbench />
                {diagram && <details className="diagram-reading">
                  <summary>读图文字版</summary>
                  <ul>{diagram.rows.map((row, index) => <li key={index}>{row}</li>)}</ul>
                </details>}
              </>
            ) : Object.hasOwn(EXTRA_FLAGSHIP_WORKBENCHES, current.id) ? (
              <>
                {EXTRA_FLAGSHIP_WORKBENCHES[current.id]()}
                {diagram && <details className="diagram-reading">
                  <summary>读图文字版</summary>
                  <ul>{diagram.rows.map((row, index) => <li key={index}>{row}</li>)}</ul>
                </details>}
              </>
            ) : Object.hasOwn(STAGE_ARCH_BY_PAGE_ID, current.id) ? (
              <>
                <ModuleStageArchitectureCard pageId={current.id} onOpenPage={setHash} onOpenModule={setHash} />
                {diagram && <details className="diagram-reading">
                  <summary>读图文字版</summary>
                  <ul>{diagram.rows.map((row, index) => <li key={index}>{row}</li>)}</ul>
                </details>}
              </>
            ) : architecture.visual && getVisualDesignForSrc(architecture.visual.src) ? (
              <VisualWorkbench key={current.id} src={architecture.visual.src} diagram={diagram} />
            ) : (
              <>
                {architecture.visual && <CourseVisual
                  key={current.id}
                  visualSrc={architecture.visual.src}
                  visualAlt={architecture.visual.alt}
                  diagram={diagram}
                  fallbackCaption={<GlossaryText text={architecture.caption} onOpen={openGlossaryEntry} />}
                />}
                {!diagram && <div className="architecture-flow">{architecture.nodes.map((node, index) => <div className="architecture-step" key={node}><b>{String(index + 1).padStart(2, "0")}</b><span><GlossaryText text={node} onOpen={openGlossaryEntry} /></span></div>)}</div>}
                {!architecture.visual && <p><GlossaryText text={architecture.caption} onOpen={openGlossaryEntry} /></p>}
              </>
            )}
          </section>}

              {current.prerequisites.length > 0 && <section className="prerequisites"><b>建议先读</b>{current.prerequisites.map((id) => {
                const page = pages.find((item) => item.id === id);
                return <button key={id} onClick={() => setHash(id)}>{id} · {page?.title}</button>;
              })}</section>}

              {current.blocks.map((block, index) => {
                const technical = getLearnerTechnicalBlockPresentation(block);
                const copyKey = `${current.id}-${index}`;
                const table = block.table;
                return <section className="content-block" key={block.title} id={`section-${index}`}>
                <div className="section-index">{String(index + 1).padStart(2, "0")}</div>
                <div className="section-body">
                  <h2><GlossaryText text={block.title} onOpen={openGlossaryEntry} /></h2>
                  {block.body.map((paragraph) => <p key={paragraph}><GlossaryText text={paragraph} onOpen={openGlossaryEntry} /></p>)}
                  {block.bullets && <ul>{block.bullets.map((item) => <li key={item}><GlossaryText text={item} onOpen={openGlossaryEntry} /></li>)}</ul>}
                  {table && <div className="table-wrap">
                    <table className="compare-table">
                      <thead><tr>{table.headers.map((header) =>
                        <th scope="col" key={header}><GlossaryText text={header} onOpen={openGlossaryEntry} /></th>
                      )}</tr></thead>
                      <tbody>{table.rows.map((row, rowIndex) => <tr key={rowIndex}>
                        {row.map((cell, cellIndex) => <td key={cellIndex}>
                          <span className="cell-label"><GlossaryText text={table.headers[cellIndex]} onOpen={openGlossaryEntry} /></span>
                          <GlossaryText text={cell} onOpen={openGlossaryEntry} />
                        </td>)}
                      </tr>)}</tbody>
                    </table>
                    {table.caption && <small><GlossaryText text={table.caption} onOpen={openGlossaryEntry} /></small>}
                  </div>}
                  {technical && <TechnicalWorkbench
                    anchorId={technical.kind === "command" && index === workbenchIndex ? "technical-workbench" : undefined}
                    pageId={current.id}
                    blockIndex={index}
                    block={block}
                    presentation={technical}
                    copied={copied === copyKey}
                    onCopy={(content) => copy(content, copyKey)}
                  />}
                  {block.expected && <div className="expected"><b>预期结果</b><p><GlossaryText text={block.expected} onOpen={openGlossaryEntry} /></p></div>}
                  {block.warning && <div className="warning"><b>常见误区</b><p><GlossaryText text={block.warning} onOpen={openGlossaryEntry} /></p></div>}
                  {resolveReferences(block.refs).length > 0 && <p className="block-refs">
                    <span>方法与工具参考</span>
                    {resolveReferences(block.refs).map((entry) => <a
                      key={entry.id}
                      href={`#ref-${entry.id}`}
                      title={`${entry.title}｜${anchorText(entry.anchor) ?? "未锚定版本"}`}
                      onClick={(event) => {
                        event.preventDefault();
                        const target = document.getElementById(`ref-${entry.id}`);
                        const refs = target?.closest("details");
                        if (refs) refs.open = true;
                        target?.scrollIntoView({ behavior: "smooth", block: "center" });
                      }}
                    >{entry.repo ?? entry.publisher ?? entry.id}</a>)}
                  </p>}
                </div>
              </section>})}

          </details></>}
          <button type="button" className="topic-saved" onClick={toggleComplete}>{completed.includes(current.id) ? "取消已读标记" : "标记为已读"}</button>

              {archive && current.materials && current.materials.length > 0 && <details className="materials-card">
                <summary>
                  <span><span className="eyebrow">配套资料</span><b>展开查看文件和下载链接</b></span>
                  <small>{current.materials.length} 份资料</small>
                </summary>
                <div className="material-grid">{current.materials.map((material) => <a href={material.href} key={material.href} target="_blank" rel="noreferrer">
                  <span>{material.kind} · {material.validation === "fixture-tested" ? "示例已运行" : "静态复核"}</span>
                  <b>{material.title}</b>
                  <p>{material.description}</p>
                  <i>查看或下载 →</i>
                </a>)}</div>
              </details>}

              {archive && pageReferences.length > 0 && <details key={current.id + "-ref"} className="design-extra">
                <summary>参考资料与版本依据</summary><section className="references-card" id="references">
                <p className="eyebrow">来源与延伸阅读</p>
                <h2>哪些结论有资料支持</h2>
                <p className="references-intro">
                  版本号、许可证与最近更新时间在构建时通过 GitHub API 获取，可按记录核对。
                  每条来源都说明它支持哪些判断、有哪些限制；工具存在或规范发布，并不能证明你的系统已经满足要求。
                </p>
                <ol className="reference-list">
                  {pageReferences.map((entry) => <li key={entry.id} id={`ref-${entry.id}`}>
                    <div className="reference-head">
                      <span className={`reference-kind kind-${entry.kind}`}>{REFERENCE_KIND_LABEL[entry.kind]}</span>
                      <span className="reference-role">{entry.role}</span>
                      <span className={`reference-reuse reuse-${entry.reuse}`} title={entry.reuseNote}>
                        {REFERENCE_REUSE_LABEL[entry.reuse]}
                      </span>
                    </div>
                    {entry.url
                      ? <a className="reference-title" href={entry.url} target="_blank" rel="noreferrer">{entry.title} ↗</a>
                      : <b className="reference-title">{entry.title}</b>}
                    <p className="reference-proves"><b>能证明</b>{entry.whatItProves}</p>
                    <p className="reference-limits"><b>不能证明</b>{entry.whatItDoesNotProve}</p>
                    <div className="reference-meta">
                      {entry.repoUrl && <a href={entry.repoUrl} target="_blank" rel="noreferrer">{entry.repo}</a>}
                      {entry.anchor && <a href={entry.anchor.url} target="_blank" rel="noreferrer">
                        {entry.anchor.type === "release" ? "版本" : entry.anchor.type === "tag" ? "tag" : "commit"} {anchorText(entry.anchor)}
                      </a>}
                      {entry.license && <span>{entry.license}</span>}
                      {entry.lastPushedAt && <span>最近提交 {entry.lastPushedAt.slice(0, 10)}</span>}
                    </div>
                  </li>)}
                </ol>
                <small className="references-note">
                  引用锚定的是抓取当时的版本。上游发新版后本页结论未必自动失效，但阈值、参数名与默认行为必须按你实际锁定的版本重新核对。
                </small>
              </section></details>}

              <section className="glossary-footer" id="glossary-entry">
                <span className="eyebrow">阅读辅助</span>
                <p>查阅技术术语、判定口径和资料来源。</p>
                <a href="#glossary">打开术语表（{glossary.length} 条） →</a>
              </section>

          <nav className="page-nav">
            {previous ? <button onClick={() => setHash(previous.id)}><small>← 上一页</small><b>{previous.title}</b></button> : <span />}
            {next && <button className="next" onClick={() => setHash(next.id)}><small>下一页 →</small><b>{next.title}</b></button>}
          </nav>
        </div>
      </main>

      <aside id="page-rail" className="right-rail" aria-label="本页导航" aria-hidden={railCollapsed}>
        <p className="eyebrow">本页导航</p>
        {topicSections.map(([id, label]) => <button key={id} onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" })}>{label}</button>)}
        <div className="route-card"><b>所属方案</b><button onClick={() => setHash(current.moduleId)}>{currentModule.title}</button></div>
      </aside>
      </>}
      <GlossaryDrawer
        entry={selectedGlossaryEntry}
        onClose={closeGlossaryEntry}
        onOpen={openGlossaryEntry}
        onOpenGlossary={openFullGlossary}
      />
    </div>
  );
}
