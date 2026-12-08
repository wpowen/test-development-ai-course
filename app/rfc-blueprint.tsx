"use client";

import { LESSON_EXEC_SPEC_BY_PAGE_ID, MODULE_RFC_BY_ID } from "../content/rfc-blueprints/index.ts";

function InlineCodeText({ text }: { text: string }) {
  const parts = text.split(/(`[^`]+`)/g);
  return (
    <>
      {parts.map((part, idx) =>
        part.startsWith("`") && part.endsWith("`") && part.length > 2 ? (
          <code
            key={idx}
            style={{
              fontFamily: "var(--mono, ui-monospace, monospace)",
              fontSize: "0.9em",
              padding: "1px 5px",
              borderRadius: "4px",
              background: "#e2e8f0",
              color: "#0f172a",
            }}
          >
            {part.slice(1, -1)}
          </code>
        ) : (
          <span key={idx}>{part}</span>
        )
      )}
    </>
  );
}

export function ModuleRfcBlueprintCard({ moduleId }: { moduleId: string }) {
  const rfc = MODULE_RFC_BY_ID[moduleId];
  if (!rfc) return null;

  return (
    <section
      className="section-block rfc-blueprint-section"
      aria-label={`${rfc.rfcCode} 标准工程技术方案书`}
      style={{
        border: "1px solid #cbd5e1",
        borderRadius: "14px",
        background: "#ffffff",
        padding: "24px",
        marginTop: "24px",
        boxShadow: "0 1px 3px rgba(15, 23, 42, 0.04)",
      }}
    >
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px", marginBottom: "10px" }}>
        <span
          style={{
            display: "inline-block",
            padding: "3px 10px",
            borderRadius: "999px",
            background: "#0f172a",
            color: "#5eead4",
            fontSize: "12px",
            fontWeight: 700,
            fontFamily: "var(--mono, ui-monospace, monospace)",
          }}
        >
          {rfc.rfcCode} · 标准工程技术方案（Engineering RFC）
        </span>
        <span style={{ fontSize: "13px", color: "#475569" }}>
          可直接用于立项评审、CI 门禁排期与值班止损对齐
        </span>
      </div>

      <h2 style={{ margin: "0 0 10px 0", fontSize: "20px", color: "#0f172a" }}>
        问题背景与生产约束
      </h2>
      <p style={{ margin: "0 0 18px 0", fontSize: "14.5px", lineHeight: 1.75, color: "#334155" }}>
        {rfc.problemContext}
      </p>

      {/* 目标 SLO vs 非目标 */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
          gap: "14px",
          marginBottom: "20px",
        }}
      >
        <div style={{ background: "#f0fdfa", border: "1px solid #99f6e4", borderRadius: "10px", padding: "14px 16px" }}>
          <div style={{ fontSize: "13px", fontWeight: 700, color: "#0f766e", marginBottom: "8px" }}>
            ✓ 量化验收目标（Goals & SLO）
          </div>
          <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "13.5px", lineHeight: 1.65, color: "#1e293b" }}>
            {rfc.goals.map((g, i) => (
              <li key={i} style={{ marginBottom: "4px" }}>{g}</li>
            ))}
          </ul>
        </div>

        <div style={{ background: "#fff7ed", border: "1px solid #fed7aa", borderRadius: "10px", padding: "14px 16px" }}>
          <div style={{ fontSize: "13px", fontWeight: 700, color: "#c2410c", marginBottom: "8px" }}>
            ✕ 明确非目标（Non-Goals / 边界外）
          </div>
          <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "13.5px", lineHeight: 1.65, color: "#1e293b" }}>
            {rfc.nonGoals.map((ng, i) => (
              <li key={i} style={{ marginBottom: "4px" }}>{ng}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* 核心技术选型与权衡 */}
      <h3 style={{ margin: "0 0 10px 0", fontSize: "16px", color: "#0f172a" }}>
        核心架构选型与权衡（Trade-offs）
      </h3>
      <div style={{ overflowX: "auto", marginBottom: "20px" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13.5px", textAlign: "left" }}>
          <thead>
            <tr style={{ background: "#f8fafc", borderBottom: "1px solid #cbd5e1" }}>
              <th style={{ padding: "10px 12px", color: "#334155", fontWeight: 700 }}>关键决策</th>
              <th style={{ padding: "10px 12px", color: "#0f766e", fontWeight: 700 }}>采用方案</th>
              <th style={{ padding: "10px 12px", color: "#64748b", fontWeight: 700 }}>放弃方案</th>
              <th style={{ padding: "10px 12px", color: "#334155", fontWeight: 700 }}>工程取舍理由</th>
            </tr>
          </thead>
          <tbody>
            {rfc.tradeoffs.map((t, i) => (
              <tr key={i} style={{ borderBottom: "1px solid #e2e8f0" }}>
                <td style={{ padding: "10px 12px", fontWeight: 600, color: "#0f172a" }}>{t.decision}</td>
                <td style={{ padding: "10px 12px", color: "#0f766e", fontWeight: 600 }}>{t.chosen}</td>
                <td style={{ padding: "10px 12px", color: "#64748b" }}>{t.rejected}</td>
                <td style={{ padding: "10px 12px", color: "#334155", lineHeight: 1.6 }}>{t.rationale}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* 三阶段落地路线图 */}
      <h3 style={{ margin: "0 0 10px 0", fontSize: "16px", color: "#0f172a" }}>
        分阶段落地路线图（Phased Rollout）
      </h3>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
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
              <strong>交付物：</strong>{rp.deliverable}
            </p>
            <p style={{ margin: 0, fontSize: "12.5px", lineHeight: 1.55, color: "#0f766e" }}>
              <strong>准出门禁：</strong>{rp.exitGate}
            </p>
          </div>
        ))}
      </div>

      {/* 风险、止损与成本预算 */}
      <h3 style={{ margin: "0 0 10px 0", fontSize: "16px", color: "#0f172a" }}>
        高频风险、降级止损与成本预算（Runbook & Budget）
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
            <div><strong style={{ color: "#991b1b" }}>风险 {i + 1}：</strong>{item.risk}</div>
            <div><strong style={{ color: "#334155" }}>预防措施：</strong>{item.mitigation}</div>
            <div><strong style={{ color: "#0f766e" }}>止损/回滚动作：</strong>{item.rollback}</div>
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
        <strong style={{ color: "#5eead4" }}>资源与成本预算口径：</strong>
        {rfc.costBudget}
      </div>
    </section>
  );
}

export function LessonExecutionSpecCard({ pageId }: { pageId: string }) {
  const spec = LESSON_EXEC_SPEC_BY_PAGE_ID[pageId];
  if (!spec) return null;

  return (
    <section
      className="section-block lesson-exec-spec-card"
      aria-label={`${pageId} 工程落地执行规格`}
      style={{
        border: "1px solid #cbd5e1",
        borderLeft: "4px solid #0f766e",
        borderRadius: "12px",
        background: "#f8fafc",
        padding: "18px 20px",
        marginTop: "18px",
        marginBottom: "22px",
      }}
    >
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px", marginBottom: "12px" }}>
        <span
          style={{
            display: "inline-block",
            padding: "2px 9px",
            borderRadius: "999px",
            background: "#0f172a",
            color: "#5eead4",
            fontSize: "11.5px",
            fontWeight: 700,
            fontFamily: "var(--mono, ui-monospace, monospace)",
          }}
        >
          RFC 执行规格 · {pageId}
        </span>
        <span style={{ fontSize: "13px", color: "#475569", fontWeight: 600 }}>
          按标准技术方案推进落地时必须拍板的 5 项硬边界
        </span>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
          gap: "10px",
        }}
      >
        <div style={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "8px", padding: "11px 13px" }}>
          <div style={{ fontSize: "12px", fontWeight: 700, color: "#0f766e", marginBottom: "4px" }}>
            硬性验收阈值（SLO / 门禁）
          </div>
          <div style={{ fontSize: "13px", lineHeight: 1.6, color: "#1e293b" }}><InlineCodeText text={spec.sloThreshold} /></div>
        </div>

        <div style={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "8px", padding: "11px 13px" }}>
          <div style={{ fontSize: "12px", fontWeight: 700, color: "#c2410c", marginBottom: "4px" }}>
            明确非目标（Non-Goal / 不做）
          </div>
          <div style={{ fontSize: "13px", lineHeight: 1.6, color: "#1e293b" }}><InlineCodeText text={spec.nonGoal} /></div>
        </div>

        <div style={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "8px", padding: "11px 13px" }}>
          <div style={{ fontSize: "12px", fontWeight: 700, color: "#1d4ed8", marginBottom: "4px" }}>
            关键选型权衡（Trade-off）
          </div>
          <div style={{ fontSize: "13px", lineHeight: 1.6, color: "#1e293b" }}><InlineCodeText text={spec.keyTradeoff} /></div>
        </div>

        <div style={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "8px", padding: "11px 13px" }}>
          <div style={{ fontSize: "12px", fontWeight: 700, color: "#334155", marginBottom: "4px" }}>
            CI/CD 接入点与执行节奏
          </div>
          <div style={{ fontSize: "13px", lineHeight: 1.6, color: "#1e293b" }}><InlineCodeText text={spec.ciHook} /></div>
        </div>

        <div
          style={{
            background: "#fef2f2",
            border: "1px solid #fecaca",
            borderRadius: "8px",
            padding: "11px 13px",
            gridColumn: "1 / -1",
          }}
        >
          <div style={{ fontSize: "12px", fontWeight: 700, color: "#991b1b", marginBottom: "4px" }}>
            误报 / 超时 / 故障降级与止损预案（Fallback & Rollback）
          </div>
          <div style={{ fontSize: "13px", lineHeight: 1.6, color: "#1e293b" }}><InlineCodeText text={spec.fallbackRollback} /></div>
        </div>
      </div>
    </section>
  );
}
