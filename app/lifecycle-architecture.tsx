"use client";

import { type CSSProperties, useRef, useState } from "react";
import { MODULE_ARCH_BY_ID, STAGE_ARCH_BY_PAGE_ID } from "../content/module-architectures";

function ArchitectureFigure({ svg }: { svg: string }) {
  const [expanded, setExpanded] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  return (
    <div className="lc-figure" data-expanded={expanded ? "" : undefined}>
      <div className="diagram-controls">
        <button type="button" aria-pressed={expanded} onClick={() => {
          if (frame.current) frame.current.scrollLeft = 0;
          setExpanded(!expanded);
        }}>{expanded ? "适合屏幕" : "放大图"}</button>
        {expanded && <span>左右滑动查看全图</span>}
      </div>
      <div className="lc-svg-box" ref={frame} dangerouslySetInnerHTML={{ __html: svg }} />
    </div>
  );
}

/**
 * 全站 13 模块通用：端到端模块总架构 SVG + 可交互逐阶段精细架构浏览器
 */
export function ModuleMasterArchitectureWorkbench({
  moduleId,
  onOpenPage,
}: {
  moduleId: string;
  onOpenPage: (pageId: string) => void;
}) {
  const pack = MODULE_ARCH_BY_ID[moduleId];
  const [selectedId, setSelectedId] = useState<string>(pack?.stages[0]?.pageId ?? "");
  if (!pack) return null;

  const current = pack.stages.find((s) => s.pageId === selectedId) ?? pack.stages[0];
  const cols = pack.stages.length <= 6 ? pack.stages.length : pack.stages.length <= 9 ? pack.stages.length : Math.ceil(pack.stages.length / 2);

  return (
    <div className="lc-master" data-lifecycle-master={moduleId}>
      <ArchitectureFigure svg={pack.masterSvg} />

      <div className="lc-explorer">
        <div className="lc-explorer-head">
          <div>
            <span className="lc-kicker">分课图解 · 共 {pack.stages.length} 节课</span>
            <h3>选一节课，查看流程和分工</h3>
          </div>
          <button type="button" className="lc-open-btn" onClick={() => onOpenPage(current.pageId)}>
            学习 {current.pageId} →
          </button>
        </div>

        <div
          className="lc-stage-strip"
          style={{ "--stage-columns": Math.min(cols, 9) } as CSSProperties}
          role="tablist"
          aria-label={`${pack.moduleName} 阶段架构切换`}
        >
          {pack.stages.map((st) => (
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
              <span>准备材料</span>
              <p>{current.input}</p>
            </div>
            <div className="lc-meta-item">
              <span>完成后交给下一步的材料</span>
              <p><strong>{current.output}</strong></p>
            </div>
            <div className="lc-meta-item is-gate">
              <span>哪些情况必须暂停</span>
              <p>{current.gate}</p>
            </div>
          </div>

          <ArchitectureFigure key={current.pageId} svg={current.svg} />

          <div className="lc-split-roles">
            <div>
              <span>AI 可以协助的工作</span>
              <p>{current.aiRole}</p>
            </div>
            <div>
              <span>谁来复核</span>
              <p>{current.humanRole}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * 全站 103 课页通用：本模块阶段坐标条 + 本课专属工程架构图
 */
export function ModuleStageArchitectureCard({
  pageId,
  onOpenPage,
  onOpenModule,
}: {
  pageId: string;
  onOpenPage: (pageId: string) => void;
  onOpenModule: (moduleId: string) => void;
}) {
  const entry = STAGE_ARCH_BY_PAGE_ID[pageId];
  if (!entry) return null;
  const { moduleId, moduleName, stage, allStages } = entry;

  return (
    <div className="lc-stage-card" data-lifecycle-stage={pageId}>
      <div className="lc-nav-bar">
        <button type="button" className="lc-back-master" onClick={() => onOpenModule(moduleId)}>
          ← 查看「{moduleName}」总架构
        </button>
        <div className="lc-mini-chain" aria-label="模块阶段定位">
          {allStages.map((st) => (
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

      <ArchitectureFigure key={pageId} svg={stage.svg} />

      <div className="lc-stage-meta-grid">
        <div className="lc-meta-item">
          <span>开始前准备</span>
          <p>{stage.input}</p>
        </div>
        <div className="lc-meta-item">
          <span>交付内容</span>
          <p><strong>{stage.output}</strong></p>
        </div>
        <div className="lc-meta-item is-gate">
          <span>哪些情况必须暂停</span>
          <p>{stage.gate}</p>
        </div>
      </div>
    </div>
  );
}
