"use client";

import { useState } from "react";
import {
  LIFECYCLE_MASTER_SVG,
  LIFECYCLE_STAGE_ARCHITECTURES,
  LIFECYCLE_STAGE_BY_PAGE_ID,
} from "../content/lifecycle-architectures";

/**
 * TD-M00 模块全景专属：端到端完整测试生命周期总架构 + 可交互 9 阶段专属架构浏览器
 */
export function LifecycleMasterWorkbench({ onOpenPage }: { onOpenPage: (pageId: string) => void }) {
  const [selectedId, setSelectedId] = useState<string>("TD-P01");
  const current = LIFECYCLE_STAGE_BY_PAGE_ID[selectedId] ?? LIFECYCLE_STAGE_ARCHITECTURES[0];

  return (
    <div className="lc-master" data-lifecycle-master="TD-M00">
      <div className="lc-svg-box" dangerouslySetInnerHTML={{ __html: LIFECYCLE_MASTER_SVG }} />

      <div className="lc-explorer">
        <div className="lc-explorer-head">
          <div>
            <span className="lc-kicker">STAGE-BY-STAGE ARCHITECTURE</span>
            <h3>逐阶段精细架构图（点击切换查看每一站的工程架构）</h3>
          </div>
          <button type="button" className="lc-open-btn" onClick={() => onOpenPage(current.pageId)}>
            进入 {current.pageId} 课页实战 →
          </button>
        </div>

        <div className="lc-stage-strip" role="tablist" aria-label="切换生命周期阶段架构图">
          {LIFECYCLE_STAGE_ARCHITECTURES.map((st) => (
            <button
              key={st.pageId}
              type="button"
              role="tab"
              aria-selected={st.pageId === current.pageId}
              className={st.pageId === current.pageId ? "active" : ""}
              onClick={() => setSelectedId(st.pageId)}
            >
              <span>{st.stageCode}</span>
              <b>{st.name}</b>
              <small>{st.pageId}</small>
            </button>
          ))}
        </div>

        <div className="lc-stage-panel">
          <div className="lc-stage-meta-grid">
            <div className="lc-meta-item">
              <span>上游输入</span>
              <p>{current.input}</p>
            </div>
            <div className="lc-meta-item">
              <span>出口工件</span>
              <p><strong>{current.output}</strong></p>
            </div>
            <div className="lc-meta-item is-gate">
              <span>门禁阻断红线</span>
              <p>{current.gate}</p>
            </div>
          </div>

          <div className="lc-svg-box" dangerouslySetInnerHTML={{ __html: current.svg }} />

          <div className="lc-split-roles">
            <div>
              <span>AI 辅助职责</span>
              <p>{current.aiRole}</p>
            </div>
            <div>
              <span>人类把关责任</span>
              <p>{current.humanRole}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * TD-M00 各课页专属：生命周期阶段坐标条 + 本阶段精细工程架构图
 */
export function LifecycleStageArchitectureCard({
  pageId,
  onOpenPage,
  onOpenModule,
}: {
  pageId: string;
  onOpenPage: (pageId: string) => void;
  onOpenModule: (moduleId: string) => void;
}) {
  const stage = LIFECYCLE_STAGE_BY_PAGE_ID[pageId];
  if (!stage) return null;

  return (
    <div className="lc-stage-card" data-lifecycle-stage={pageId}>
      <div className="lc-nav-bar">
        <button type="button" className="lc-back-master" onClick={() => onOpenModule("TD-M00")}>
          ← 查看完整生命周期总架构
        </button>
        <div className="lc-mini-chain" aria-label="生命周期阶段定位">
          {LIFECYCLE_STAGE_ARCHITECTURES.map((st) => (
            <button
              key={st.pageId}
              type="button"
              className={st.pageId === pageId ? "active" : ""}
              title={`${st.stageCode} · ${st.name} (${st.pageId})`}
              onClick={() => onOpenPage(st.pageId)}
            >
              {st.stageCode}
            </button>
          ))}
        </div>
      </div>

      <div className="lc-svg-box" dangerouslySetInnerHTML={{ __html: stage.svg }} />

      <div className="lc-stage-meta-grid">
        <div className="lc-meta-item">
          <span>本阶段输入</span>
          <p>{stage.input}</p>
        </div>
        <div className="lc-meta-item">
          <span>交付工件</span>
          <p><strong>{stage.output}</strong></p>
        </div>
        <div className="lc-meta-item is-gate">
          <span>阶段门禁红线</span>
          <p>{stage.gate}</p>
        </div>
      </div>
    </div>
  );
}
