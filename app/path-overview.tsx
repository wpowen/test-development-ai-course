"use client";

/**
 * 课程专业首页（#path / 默认入口）。
 * 面向资深测试开发与质量架构师：深色工程 Hero + 实时规格终端卡 + 4 大真实生产痛点专题 + 4 阶段 13 模块路线图。
 */

import { useMemo } from "react";
import { getCuratedPage } from "../content/curated";
import { courseIntroduction } from "../content/site";
import { glossary } from "../content/glossary";
import type { TutorialPage } from "../content/course";

type ModuleItem = { id: string; title: string; subtitle: string };

type Props = {
  modules: readonly ModuleItem[];
  pages: readonly TutorialPage[];
  completed: readonly string[];
  onOpenModule: (moduleId: string) => void;
  onOpenPage: (pageId: string) => void;
  onOpenLab: () => void;
};

const HARDCORE_PILLARS = [
  {
    num: "01",
    tag: "独立 Oracle · 防假绿",
    title: "模型既生成答案又打分，等于取消评审",
    desc: "学会用独立业务规则、账本不变量与变异注入（Mutation）验证用例检测力，彻底识破“全绿却漏缺陷”的自动化假象。",
    target: "TD-P05",
    cta: "进入独立 Oracle 专题 →",
    accent: "teal",
  },
  {
    num: "02",
    tag: "异步状态机 · 资金副作用",
    title: "接口返回 202，不代表退款只做了一次",
    desc: "围绕订单取消与异步退款，实操 ACK 丢失重投、支付超时未知先对账、死信安全终态与需求—设计双向对齐矩阵。",
    target: "TD-P03",
    cta: "打开 TD-P03 评审工作台 →",
    accent: "blue",
  },
  {
    num: "03",
    tag: "LLM / RAG · 指标与压测",
    title: "算错 TTFT 与 TPOT 分母，比不算更危险",
    desc: "拆清客户端流式事件时间戳、开环/闭环容量拐点、RAG 检索漏召回与引用忠实度归因，拒绝均值掩盖长尾卡顿。",
    target: "TD-A03",
    cta: "体验流式耗时计算器 →",
    accent: "amber",
  },
  {
    num: "04",
    tag: "Agent 架构 · 权限与稳定性",
    title: "答复说已拒绝，第 3 步却偷偷调了写工具",
    desc: "建立写前服务端授权护栏、D0–D7 评估体系、四证据环逐级取证与跨层重试预算控制。",
    target: "TD-AG-00",
    cta: "进入 Agent 测试架构 →",
    accent: "red",
  },
] as const;

const CURRICULUM_PHASES = [
  {
    phase: "PHASE I",
    title: "工程地基与传统专项",
    desc: "先建立需求依据、状态机、独立 Oracle、接口/数据/安全/稳定性专项骨架，再向 AI 平滑演进。",
    moduleIds: ["TD-M00", "TD-M08"],
  },
  {
    phase: "PHASE II",
    title: "大模型基础、AI 提效与服务性能",
    desc: "理解 Token、上下文、RAG 与工具调用的真实失效面，把 AI 纳入测试提效并守住流式性能底线。",
    moduleIds: ["TD-M01", "TD-M02", "TD-M09"],
  },
  {
    phase: "PHASE III",
    title: "LLM、RAG 与 Agent 深度验证",
    desc: "课程核心深水区：评测集、检索与引用、轨迹首错、写前权限护栏、交接保真与长稳容量压测。",
    moduleIds: ["TD-M03", "TD-M04", "TD-M12", "TD-M11"],
  },
  {
    phase: "PHASE IV",
    title: "质量体系、Benchmark 与职业跃迁",
    desc: "从单点测试升级到 CI 门禁、版本追溯、置信区间统计口径、质量平台实战与 90 天作品集计划。",
    moduleIds: ["TD-M05", "TD-M06", "TD-M07", "TD-M10"],
  },
] as const;

export function PathOverview({ modules, pages, completed, onOpenModule, onOpenPage, onOpenLab }: Props) {
  const firstPage = pages[0];
  const labCount = useMemo(() => pages.reduce((n, page) =>
    n + getCuratedPage(page).blocks.filter((block) => block.technical?.kind === "command").length, 0), [pages]);
  const completedSet = new Set(completed);
  const totalDone = pages.filter((p) => completedSet.has(p.id)).length;
  const moduleById = new Map(modules.map((m) => [m.id, m]));

  return (
    <main className="reader reader-wide path-view">
      <div className="reader-inner">
        {/* ==================== HERO BANNER ==================== */}
        <section className="hero-banner" aria-label="课程简介">
          <div className="hero-main">
            <div className="hero-eyebrow">AI QUALITY ENGINEERING · 实战工程教程</div>
            <h1>从传统测试到 <span>AI 质量工程</span></h1>
            <p className="hero-lead">
              {courseIntroduction.planSummary}
            </p>
            <div className="hero-actions">
              <button type="button" className="hero-btn-primary" onClick={() => onOpenPage(firstPage?.id ?? "TD-F01")}>
                进入首课 TD-F01 →
              </button>
              <button type="button" className="hero-btn-secondary" onClick={() => onOpenPage("TD-P03")}>
                查看 TD-P03 评审实战
              </button>
            </div>
          </div>

          <aside className="hero-spec-card" aria-label="课程工程规格">
            <div className="hero-spec-head">
              <span className="hero-dot" />
              <b>CURRICULUM · OFFLINE LABS</b>
            </div>
            <div className="hero-spec-grid">
              <div>
                <strong>{pages.length}</strong>
                <span>精修实战课页</span>
              </div>
              <div>
                <strong>{modules.length}</strong>
                <span>完整工程模块</span>
              </div>
              <div>
                <strong>{labCount}</strong>
                <span>可运行实验步骤</span>
              </div>
              <div>
                <strong>{glossary.length}</strong>
                <span>术语与避坑词条</span>
              </div>
            </div>
            <div className="hero-spec-foot">
              <span>已完成进度 <b>{totalDone}/{pages.length}</b></span>
              <span>独立 Oracle · 变异检测 · 写前护栏</span>
            </div>
          </aside>
        </section>

        {/* ==================== 4 HARDCORE PRODUCTION PILLARS ==================== */}
        <section className="pro-pillars" aria-label="核心工程专题">
          <div className="section-heading">
            <div>
              <span className="section-kicker">ENGINEERING DEPTH</span>
              <h2>从四个测试难题开始</h2>
            </div>
            <p>选择与当前项目相关的案例，查看判据、实验和失败处置。</p>
          </div>
          <div className="pillars-grid">
            {HARDCORE_PILLARS.map((item) => (
              <button
                key={item.target}
                type="button"
                className={`pillar-card accent-${item.accent}`}
                onClick={() => onOpenPage(item.target)}
              >
                <div className="pillar-top">
                  <span className="pillar-num">{item.num}</span>
                  <span className="pillar-tag">{item.tag}</span>
                </div>
                <h3>{item.title}</h3>
                <p>{item.desc}</p>
                <span className="pillar-cta">{item.cta}</span>
              </button>
            ))}
          </div>
        </section>

        {/* ==================== 4-PHASE 13-MODULE CURRICULUM ==================== */}
        <section className="curriculum-phases" aria-label="完整 13 模块学习路线">
          <div className="section-heading">
            <div>
              <span className="section-kicker">COMPLETE SYLLABUS</span>
              <h2>完整 13 模块 · 四阶段能力演进路线</h2>
            </div>
            <p>点击任意模块卡片查看模块全景架构图与逐课目录</p>
          </div>

          <div className="phases-stack">
            {CURRICULUM_PHASES.map((group) => (
              <div key={group.phase} className="phase-block">
                <div className="phase-header">
                  <span className="phase-badge">{group.phase}</span>
                  <div>
                    <h3>{group.title}</h3>
                    <p>{group.desc}</p>
                  </div>
                </div>
                <div className={`phase-cards${group.moduleIds.length === 3 ? " cols-3" : ""}`}>
                  {group.moduleIds.map((mId) => {
                    const mod = moduleById.get(mId);
                    if (!mod) return null;
                    const modPages = pages.filter((p) => p.moduleId === mId);
                    const doneCount = modPages.filter((p) => completedSet.has(p.id)).length;
                    const pct = modPages.length ? Math.round((doneCount / modPages.length) * 100) : 0;
                    return (
                      <button
                        key={mId}
                        type="button"
                        className="phase-mod-card"
                        onClick={() => onOpenModule(mId)}
                      >
                        <div className="phase-mod-top">
                          <span className="phase-mod-id">{mod.id}</span>
                          <span className="phase-mod-count">{modPages.length} 页</span>
                        </div>
                        <h4>{mod.title}</h4>
                        <p>{mod.subtitle}</p>
                        <div className="phase-mod-foot">
                          <span className="mod-progress">
                            <span className="mod-progress-bar"><i style={{ width: `${pct}%` }} /></span>
                            <small>{doneCount}/{modPages.length}</small>
                          </span>
                          <span className="phase-mod-link">模块全景 →</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ==================== BROWSER LAB STRIP ==================== */}
        <section className="lab-strip">
          <div>
            <b>浏览器离线实验台 · Technical Workbench</b>
            <p>{courseIntroduction.lab}</p>
          </div>
          <button type="button" onClick={onOpenLab}>打开 TD-F01 实验 →</button>
        </section>

        <p className="footer-note">
          本教程全部实验基于可复现的离线夹具，便于掌握方法与排查假绿；迁移到真实企业系统时，请结合业务数据、权限与生产观测重新验证。
          {firstPage && <button type="button" onClick={() => onOpenPage(firstPage.id)}>立即开始 {firstPage.id} →</button>}
        </p>
      </div>
    </main>
  );
}
