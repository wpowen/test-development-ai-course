"use client";

import { useMemo } from "react";
import { courseCases, courseIntroduction, learningStages } from "../content/site";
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

export function PathOverview({ modules, pages, completed, onOpenModule, onOpenPage, onOpenLab }: Props) {
  const firstPage = pages[0];
  const labCount = useMemo(() => pages.reduce((n, page) =>
    n + page.blocks.filter((block) => block.technical?.kind === "command").length, 0), [pages]);
  const completedSet = new Set(completed);
  const totalDone = pages.filter((p) => completedSet.has(p.id)).length;
  const moduleById = new Map(modules.map((m) => [m.id, m]));

  return (
    <main className="reader reader-wide path-view">
      <div className="reader-inner">
        {/* ==================== HERO BANNER ==================== */}
        <section className="hero-banner" aria-label="课程简介">
          <div className="hero-main">
            <div className="hero-eyebrow">测试开发案例课</div>
            <h1>从传统测试到 <span>AI 质量工程</span></h1>
            <p className="hero-lead">
              {courseIntroduction.planSummary}
            </p>
            <div className="hero-actions">
              <button type="button" className="hero-btn-primary" onClick={() => onOpenPage(firstPage?.id ?? "TD-F01")}>
                从第一课开始 →
              </button>
              <button type="button" className="hero-btn-secondary" onClick={() => onOpenPage("TD-P03")}>
                看退款评审案例
              </button>
            </div>
          </div>

          <aside className="hero-spec-card" aria-label="课程内容">
            <div className="hero-spec-head">
              <span className="hero-dot" />
              <b>课程内容</b>
            </div>
            <div className="hero-spec-grid">
              <div>
                <strong>{pages.length}</strong>
                <span>课程</span>
              </div>
              <div>
                <strong>{modules.length}</strong>
                <span>学习模块</span>
              </div>
              <div>
                <strong>{labCount}</strong>
                <span>实验步骤</span>
              </div>
              <div>
                <strong>{glossary.length}</strong>
                <span>术语解释</span>
              </div>
            </div>
            <div className="hero-spec-foot">
              <span>已完成 <b>{totalDone}/{pages.length}</b></span>
              <span>每个模块都可下载技术方案</span>
            </div>
          </aside>
        </section>

        {/* ==================== CASE STUDIES ==================== */}
        <section className="pro-pillars" aria-label="案例选读">
          <div className="section-heading">
            <div>
              <span className="section-kicker">案例选读</span>
              <h2>从一个具体问题开始</h2>
            </div>
            <p>选一个案例，跟着记录查原因。</p>
          </div>
          <div className="pillars-grid">
            {courseCases.map((item) => (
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
        <section className="curriculum-phases" aria-label="学习路线">
          <div className="section-heading">
            <div>
              <span className="section-kicker">课程目录</span>
              <h2>按四个阶段学习</h2>
            </div>
            <p>打开模块可以看流程图、技术方案和每节课的内容。</p>
          </div>

          <div className="phases-stack">
            {learningStages.map((group) => (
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
                          <span className="phase-mod-count">{modPages.length} 节课</span>
                        </div>
                        <h4>{mod.title}</h4>
                        <p>{mod.subtitle}</p>
                        <div className="phase-mod-foot">
                          <span className="mod-progress">
                            <span className="mod-progress-bar"><i style={{ width: `${pct}%` }} /></span>
                            <small>{doneCount}/{modPages.length}</small>
                          </span>
                          <span className="phase-mod-link">查看目录 →</span>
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
            <b>在浏览器里做第一次实验</b>
            <p>{courseIntroduction.lab}</p>
          </div>
          <button type="button" onClick={onOpenLab}>打开第一课 →</button>
        </section>

        <p className="footer-note">
          {courseIntroduction.labScope}
          {firstPage && <button type="button" onClick={() => onOpenPage(firstPage.id)}>从第一课开始 →</button>}
        </p>
      </div>
    </main>
  );
}
