"use client";

/**
 * 课程路径总览（#path）。
 * 提供按当前工作场景快速切入的 4 条精选入口，以及 13 个模块的进度化路线图。
 */

import type { TutorialPage } from "../content/course";
import { courseIntroduction } from "../content/site";

type Props = {
  modules: readonly { id: string; title: string; subtitle: string }[];
  pages: readonly TutorialPage[];
  completed: readonly string[];
  onOpenModule: (moduleId: string) => void;
  onOpenPage: (pageId: string) => void;
  onOpenLab: () => void;
};

const QUICK_TRACKS = [
  {
    tag: "系统入门",
    title: "传统测开转 AI 质量工程",
    desc: "先建立需求、技术评审、独立 Oracle 与自动化防假绿骨架，再平滑过渡到 AI。",
    target: "TD-F01",
    action: "从第 01 课开始 →",
  },
  {
    tag: "旗舰样板 · 评审实战",
    title: "技术方案评审与异步故障演练",
    desc: "体验交互式系统剖面、ACK 丢失/超时/死信 4 种故障演练与需求对齐矩阵。",
    target: "TD-P03",
    action: "打开 TD-P03 工作台 →",
  },
  {
    tag: "LLM & 性能专题",
    title: "流式耗时、RAG 评测与压测口径",
    desc: "拆清 TTFT/ITL/TPOT 分母边界、开环/闭环容量压测与 RAG 检索/引用归因。",
    target: "TD-A03",
    action: "体验耗时计算器 →",
  },
  {
    tag: "Agent 架构与稳定性",
    title: "Agent 信任边界、权限与重试风暴",
    desc: "直击越权工具调用、多跳交接、D0–D7 评估体系与跨层重试 81× 放大护栏。",
    target: "TD-AG-00",
    action: "进入 Agent 架构 →",
  },
] as const;

export function PathOverview({ modules, pages, completed, onOpenModule, onOpenPage, onOpenLab }: Props) {
  const firstPage = pages[0];
  const completedSet = new Set(completed);
  const totalDone = pages.filter((p) => completedSet.has(p.id)).length;
  const firstPageOf = (moduleId: string) => pages.find((page) => page.moduleId === moduleId);

  return (
    <main className="reader reader-wide path-view">
      <div className="reader-inner">
        <div className="breadcrumb"><span>课程路径</span><span>›</span><span>总览</span></div>
        <p className="home-kicker">AI Quality Engineering Curriculum</p>
        <h1>从传统测试到 AI 质量工程</h1>
        <p className="lead">{courseIntroduction.description}</p>

        <div className="home-meta">
          <span><b>{pages.length}</b> 精修课页</span>
          <span><b>{modules.length}</b> 课程模块</span>
          <span><b>133</b> 浏览器离线实验</span>
          <span>已完成 <b>{totalDone}/{pages.length}</b> 页</span>
        </div>

        <section className="quick-tracks" aria-label="按当前问题快速切入">
          <div className="quick-tracks-head">
            <h2>按你当前的工作场景选起点</h2>
            <span>不必从头死磕，也可以直接挑最紧迫的痛点切入</span>
          </div>
          <div className="quick-tracks-grid">
            {QUICK_TRACKS.map((track) => (
              <button
                key={track.target}
                type="button"
                className="track-card"
                onClick={() => onOpenPage(track.target)}
              >
                <span className="track-tag">{track.tag}</span>
                <h3>{track.title}</h3>
                <p>{track.desc}</p>
                <i>{track.action}</i>
              </button>
            ))}
          </div>
        </section>

        <div className="lab-strip">
          <div>
            <b>浏览器离线实验台 · Technical Workbench</b>
            <p>每课内置可一键运行的离线 Python 夹具（基线通过 → 故障打红 → 修复恢复），不依赖外部密钥即可验证门禁检测力。</p>
          </div>
          <button type="button" onClick={onOpenLab}>打开 TD-F01 实验 →</button>
        </div>

        <div className="path-grid-head">
          <h2>完整 13 模块学习路线</h2>
          <span>点击模块查看全景图与逐课目录</span>
        </div>
        <div className="path-grid" aria-label="模块路径">
          {modules.map((module, index) => {
            const entry = firstPageOf(module.id);
            const modulePages = pages.filter((p) => p.moduleId === module.id);
            const doneCount = modulePages.filter((p) => completedSet.has(p.id)).length;
            const pct = modulePages.length ? Math.round((doneCount / modulePages.length) * 100) : 0;
            const featured = index === 0 && entry;
            return (
              <button
                key={module.id}
                type="button"
                className={featured ? "mod-card featured" : "mod-card"}
                onClick={() => (featured ? onOpenPage(entry.id) : onOpenModule(module.id))}
              >
                <span className="mod-id">
                  <b>{module.id}</b>
                  <small>{modulePages.length} 页</small>
                </span>
                <span className="mod-body">
                  <h2>{module.title}</h2>
                  <p>{module.subtitle}</p>
                  <span className="mod-progress">
                    <span className="mod-progress-bar"><i style={{ width: `${pct}%` }} /></span>
                    <small>{doneCount}/{modulePages.length} 已完成</small>
                  </span>
                </span>
                <span className="mod-link">{featured ? "进入首课 →" : "模块全景 →"}</span>
              </button>
            );
          })}
        </div>

        <p className="footer-note">
          所有课页与离线实验均可在浏览器内直接演练；迁移到真实业务项目时，请结合团队真实数据与发布权限重新核验。
          {firstPage && <button type="button" onClick={() => onOpenPage(firstPage.id)}>从首课 {firstPage.id} 开始 →</button>}
        </p>
      </div>
    </main>
  );
}
