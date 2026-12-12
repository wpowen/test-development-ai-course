"use client";

import { createElement } from "react";
import "./lesson-calculator.ts";
import { applicationFor, comparisons, type SolutionPair } from "../content/rfc-blueprints/comparison.ts";
import { pages, publicModules } from "../content/course.ts";
import { getCuratedPage } from "../content/curated/index.ts";
import { methodsFor, reviewedOn } from "../content/rfc-blueprints/methods.ts";
import { buildModulePlan, decisionRows, lessonNote, moduleNote, moduleRows, verificationRows } from "../content/rfc-blueprints/plan.ts";
import { LESSON_EXEC_SPEC_BY_PAGE_ID, MODULE_RFC_BY_ID } from "../content/rfc-blueprints/index.ts";

function InlineCodeText({ text }: { text: string }) {
  const parts = text.split(/(`[^`]+`)/g);
  return (
    <>
      {parts.map((part, idx) =>
        part.startsWith("`") && part.endsWith("`") && part.length > 2 ? (
          <code key={idx}>{part.slice(1, -1)}</code>
        ) : (
          <span key={idx}>{part}</span>
        )
      )}
    </>
  );
}

export function PlanHeader({ id, moduleId, note }: { id: string; moduleId: string; note: string }) {
  function download() {
    const selectedModule = publicModules.find((item) => item.id === moduleId)!;
    const lessons = pages.filter((page) => page.moduleId === moduleId).map(getCuratedPage);
    const url = URL.createObjectURL(new Blob([buildModulePlan(selectedModule, lessons)], { type: "text/markdown;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = moduleId + ".md";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <>
    <div className="rfc-head">
      <span className="rfc-id">{id}</span>
      <button type="button" className="rfc-download" onClick={download}>下载方案（Markdown）</button>
    </div>
    {note && <p className="rfc-note">{note}</p>}
  </>;
}

function PlanRows({ rows }: { rows: string[][] }) {
  return <dl className="rfc-rows">{rows.map(([label, value]) => (
    <div key={label}><dt>{label}</dt><dd><InlineCodeText text={value} /></dd></div>
  ))}</dl>;
}

function Methods({ id }: { id: string }) {
  return <details className="rfc-sources">
    <summary>方法来源与适用范围 · {reviewedOn} 核查</summary>
    <ul>{methodsFor(id).map(({ title, url, scope }) => (
      <li key={url}><a href={url} target="_blank" rel="noreferrer">{title}</a> {scope}</li>
    ))}</ul>
  </details>;
}

function Solution({ pair, application }: { pair: SolutionPair; application?: string }) {
  return <section className="solution">
    <strong>{pair.topic}</strong>
    {[pair.vendor, pair.repo].map(([name, url, evidence]) =>
      <p key={url}><a href={url} target="_blank" rel="noreferrer">{name}</a> {evidence}</p>)}
    <p><b>怎么选</b> {pair.choice}</p>
    {application && <p className="solution-application"><b>接入方法</b> {application}</p>}
  </section>;
}

export function ModuleRfcBlueprintCard({ moduleId }: { moduleId: string }) {
  const rfc = MODULE_RFC_BY_ID[moduleId];
  if (!rfc) return null;

  return (
    <section className="section-block rfc-review" aria-label={`${rfc.rfcCode} 模块技术方案`}>
      <PlanHeader id={rfc.rfcCode + " · 模块技术方案"} moduleId={moduleId} note={moduleNote} />
      <h2 style={{ margin: "0 0 10px 0", fontSize: "20px", color: "#0f172a" }}>
        场景与约束
      </h2>
      <p style={{ margin: "0 0 18px 0", fontSize: "14.5px", lineHeight: 1.75, color: "#334155" }}>
        <InlineCodeText text={rfc.problemContext} />
      </p>

      <h3>谁来实施，怎样验收</h3>
      <PlanRows rows={moduleRows(rfc)} />
      <details className="solution-list">
        <summary>市场方案与开源实现 · {comparisons[moduleId].pairs.length} 组</summary>
        {comparisons[moduleId].pairs.map((pair) => <Solution key={pair.topic} pair={pair} />)}
      </details>
      <Methods id={moduleId} />
      <div
        style={{
          marginTop: "16px",
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 280px), 1fr))",
          gap: "14px",
          marginBottom: "20px",
        }}
      >
        <div style={{ background: "#f0fdfa", border: "1px solid #99f6e4", borderRadius: "10px", padding: "14px 16px" }}>
          <div style={{ fontSize: "13px", fontWeight: 700, color: "#0f766e", marginBottom: "8px" }}>
            验收目标示例
          </div>
          <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "13.5px", lineHeight: 1.65, color: "#1e293b" }}>
            {rfc.goals.map((g, i) => (
              <li key={i} style={{ marginBottom: "4px" }}><InlineCodeText text={g} /></li>
            ))}
          </ul>
        </div>

        <div style={{ background: "#fff7ed", border: "1px solid #fed7aa", borderRadius: "10px", padding: "14px 16px" }}>
          <div style={{ fontSize: "13px", fontWeight: 700, color: "#c2410c", marginBottom: "8px" }}>
            本次不覆盖
          </div>
          <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "13.5px", lineHeight: 1.65, color: "#1e293b" }}>
            {rfc.nonGoals.map((ng, i) => (
              <li key={i} style={{ marginBottom: "4px" }}><InlineCodeText text={ng} /></li>
            ))}
          </ul>
        </div>
      </div>

      {/* 核心技术选型与权衡 */}
      <h3 style={{ margin: "0 0 10px 0", fontSize: "16px", color: "#0f172a" }}>
        架构选型与取舍
      </h3>
      <div style={{ overflowX: "auto", marginBottom: "20px" }}>
        <table className="compare-table" style={{ width: "100%", borderCollapse: "collapse", fontSize: "13.5px", textAlign: "left" }}>
          <thead>
            <tr style={{ background: "#f8fafc", borderBottom: "1px solid #cbd5e1" }}>
              <th style={{ padding: "10px 12px", color: "#334155", fontWeight: 700 }}>关键决策</th>
              <th style={{ padding: "10px 12px", color: "#0f766e", fontWeight: 700 }}>采用方案</th>
              <th style={{ padding: "10px 12px", color: "#64748b", fontWeight: 700 }}>备选方案</th>
              <th style={{ padding: "10px 12px", color: "#334155", fontWeight: 700 }}>选择理由</th>
            </tr>
          </thead>
          <tbody>
            {rfc.tradeoffs.map((t, i) => (
              <tr key={i} style={{ borderBottom: "1px solid #e2e8f0" }}>
                <td style={{ padding: "10px 12px", fontWeight: 600, color: "#0f172a" }}><span className="cell-label">关键决策</span><InlineCodeText text={t.decision} /></td>
                <td style={{ padding: "10px 12px", color: "#0f766e", fontWeight: 600 }}><span className="cell-label">采用方案</span><InlineCodeText text={t.chosen} /></td>
                <td style={{ padding: "10px 12px", color: "#64748b" }}><span className="cell-label">备选方案</span><InlineCodeText text={t.rejected} /></td>
                <td style={{ padding: "10px 12px", color: "#334155", lineHeight: 1.6 }}><span className="cell-label">选择理由</span><InlineCodeText text={t.rationale} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* 三阶段落地路线图 */}
      <h3 style={{ margin: "0 0 10px 0", fontSize: "16px", color: "#0f172a" }}>
        分阶段计划
      </h3>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 240px), 1fr))",
          gap: "12px",
          marginBottom: "20px",
        }}
      >
        {rfc.rolloutPhases.map((rp, i) => (
          <div
            key={i}
            style={{
              border: "1px solid #e2e8f0",
              borderTop: "3px solid #0f766e",
              borderRadius: "10px",
              padding: "13px 15px",
              background: "#f8fafc",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
              <span style={{ fontSize: "13.5px", fontWeight: 700, color: "#0f172a" }}>{rp.phase}</span>
              <span
                style={{
                  fontSize: "11.5px",
                  fontWeight: 600,
                  color: "#0f766e",
                  background: "#ccfbf1",
                  padding: "2px 8px",
                  borderRadius: "999px",
                }}
              >
                {rp.window}
              </span>
            </div>
            <p style={{ margin: "0 0 8px 0", fontSize: "13px", lineHeight: 1.6, color: "#334155" }}>
              <strong>要交的材料</strong> <InlineCodeText text={rp.deliverable} />
            </p>
            <p style={{ margin: 0, fontSize: "12.5px", lineHeight: 1.55, color: "#0f766e" }}>
              <strong>进入下一阶段的条件</strong> <InlineCodeText text={rp.exitGate} />
            </p>
          </div>
        ))}
      </div>

      {/* 风险、止损与成本预算 */}
      <h3 style={{ margin: "0 0 10px 0", fontSize: "16px", color: "#0f172a" }}>
        风险处置与资源估算
      </h3>
      <div style={{ display: "grid", gap: "10px", marginBottom: "14px" }}>
        {rfc.risksAndRunbook.map((item, i) => (
          <div
            key={i}
            style={{
              border: "1px solid #fecaca",
              background: "#fef2f2",
              borderRadius: "9px",
              padding: "11px 14px",
              fontSize: "13px",
              lineHeight: 1.6,
              color: "#1e293b",
            }}
          >
            <div><strong style={{ color: "#991b1b" }}>风险 {i + 1}</strong> <InlineCodeText text={item.risk} /></div>
            <div><strong style={{ color: "#334155" }}>如何预防</strong> <InlineCodeText text={item.mitigation} /></div>
            <div><strong style={{ color: "#0f766e" }}>如何恢复</strong> <InlineCodeText text={item.rollback} /></div>
          </div>
        ))}
      </div>

      <div
        style={{
          background: "#0f172a",
          color: "#e2e8f0",
          borderRadius: "9px",
          padding: "12px 15px",
          fontSize: "13px",
          lineHeight: 1.6,
        }}
      >
        <strong style={{ color: "#5eead4" }}>资源和预算</strong>{" "}
        <InlineCodeText text={rfc.costBudget} />
      </div>
    </section>
  );
}

export function LessonExecutionSpecCard({ pageId, moduleId }: { pageId: string; moduleId: string }) {
  const spec = LESSON_EXEC_SPEC_BY_PAGE_ID[pageId];
  if (!spec) return null;
  const pair = applicationFor(moduleId, pageId);
  return <section className="section-block rfc-review" aria-label={`${pageId} 实施与验收`}>
    <PlanHeader id={pageId + " · 实施与验收"} moduleId={moduleId} note={lessonNote} />
    <PlanRows rows={verificationRows(spec)} />
    {createElement("lesson-calculator", { "page-id": pageId, key: pageId })}
    <details open className="solution-list" key={pageId}>
      <summary>市场方案与开源实现 · {pair.vendor[0]} 与 {pair.repo[0]}</summary>
      <Solution pair={pair} application={pair.application} />
    </details>
    <details>
      <summary>验收条件、选型与故障处置</summary>
      <PlanRows rows={decisionRows(spec)} />
    </details>
    <Methods id={pageId} />
  </section>;
}
