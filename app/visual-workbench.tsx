"use client";

import { useState } from "react";
import { visualDesignsByPath, type VisualDesignSpec } from "../content/visual-designs";
import type { ReaderDiagram } from "./reader-diagram";

const FAMILY_LABELS: Record<string, string> = {
  compare: "同轴对照",
  matrix: "判定矩阵",
  sequence: "消息时序",
  state: "状态迁移",
  decision: "条件分流",
  boundary: "系统边界",
  trace: "证据剖面",
  annotation: "契约批注",
  timeline: "阶段路径",
  interval: "时间区间",
  metric: "指标构成",
  hierarchy: "结构树",
  cycle: "反馈闭环",
  quadrant: "定性象限",
  proportion: "比例构成",
};

function classifyTone(text: string, explicitTone?: string): "risk" | "good" | "warn" | "neutral" {
  if (explicitTone === "risk" || explicitTone === "fail") return "risk";
  if (explicitTone === "good") return "good";
  if (explicitTone === "warn" || explicitTone === "secondary") return "warn";
  if (/^[×✕]|阻断|越权|拒绝|失败|BLOCKED|FAIL/u.test(text)) return "risk";
  if (/^[✓✔]|通过|命中|允许|独立核验/u.test(text)) return "good";
  if (/UNKNOWN|未知|待确认|待裁决|NOT_RUN|超时/u.test(text)) return "warn";
  return "neutral";
}

export function getVisualDesignForSrc(src: string | undefined): VisualDesignSpec | undefined {
  if (!src) return undefined;
  const clean = src.split(/[?#]/, 1)[0].replace(/^\.?\//, "");
  return visualDesignsByPath[clean];
}

export function VisualWorkbench({
  src,
  diagram,
}: {
  src: string;
  diagram?: ReaderDiagram;
}) {
  const design = getVisualDesignForSrc(src);
  if (!design) return null;

  const badge = FAMILY_LABELS[design.family] ?? "图解";
  const cleanSrc = src.split(/[?#]/, 1)[0];

  return (
    <div className="vw-shell" data-visual-family={design.family} data-visual-id={design.id}>
      <div className="vw-header">
        <div className="vw-header-main">
          <span className="vw-family-badge">{badge}</span>
          <h3>{design.title}</h3>
        </div>
        <a className="vw-raw-link" href={diagram?.src ?? cleanSrc} target="_blank" rel="noreferrer">
          SVG 原图 ↗
        </a>
      </div>

      {design.inference && <p className="vw-inference">{design.inference}</p>}

      <div className="vw-body">
        {(design.family === "matrix" || design.family === "compare") && (
          <MatrixCompareView layout={design.layout} isMatrix={design.family === "matrix"} />
        )}
        {design.family === "annotation" && <AnnotationView layout={design.layout} />}
        {design.family === "trace" && <TraceView layout={design.layout} />}
        {design.family === "boundary" && <BoundaryView layout={design.layout} />}
        {design.family === "sequence" && <SequenceView layout={design.layout} />}
        {design.family === "state" && <StateView layout={design.layout} />}
        {design.family === "decision" && <DecisionView layout={design.layout} />}
        {design.family === "interval" && <IntervalView layout={design.layout} />}
        {design.family === "timeline" && <TimelineView layout={design.layout} />}
        {design.family === "metric" && <MetricView layout={design.layout} />}
        {design.family === "hierarchy" && <HierarchyView layout={design.layout} />}
        {design.family === "cycle" && <CycleView layout={design.layout} />}
        {design.family === "quadrant" && <QuadrantView layout={design.layout} />}
        {design.family === "proportion" && <ProportionView layout={design.layout} />}
      </div>

      {design.note && (
        <div className="vw-note">
          <span>边界提示</span>
          <p>{design.note}</p>
        </div>
      )}

      {diagram && diagram.rows.length > 0 && (
        <details className="diagram-reading">
          <summary>读图文字版</summary>
          {diagram.ordered ? (
            <ol>{diagram.rows.map((row, i) => <li key={i}>{row}</li>)}</ol>
          ) : (
            <ul>{diagram.rows.map((row, i) => <li key={i}>{row}</li>)}</ul>
          )}
        </details>
      )}
    </div>
  );
}

/* ==================== 1. Matrix & Compare (Native HTML Table) ==================== */
function MatrixCompareView({ layout, isMatrix }: { layout: Record<string, any>; isMatrix: boolean }) {
  const columns: string[] = layout.columns ?? [];
  const rows: string[][] = layout.rows ?? [];
  return (
    <div className={`vw-table-wrap ${isMatrix ? "is-matrix" : "is-compare"}`}>
      <table className="vw-table">
        <thead>
          <tr>
            <th className="vw-th-lead">维度 / 对象</th>
            {columns.map((col, idx) => <th key={idx}>{col}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rIdx) => (
            <tr key={rIdx}>
              <th scope="row" className="vw-td-lead">{row[0]}</th>
              {row.slice(1).map((cell, cIdx) => {
                const tone = classifyTone(cell);
                return (
                  <td key={cIdx} className={`vw-cell-tone-${tone}`}>
                    {cell}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ==================== 2. Annotation (Contract + Interactive Diagnostic) ==================== */
function AnnotationView({ layout }: { layout: Record<string, any> }) {
  const records: [string, string, string, string?][] = layout.records ?? [];
  const [active, setActive] = useState(0);
  const current = records[active] ?? records[0];
  const activeTone = current ? classifyTone(current[2], current[3]) : "neutral";

  return (
    <div className="vw-split-review">
      <div className="vw-code-panel">
        <div className="vw-code-head">{layout.artifact ?? "结构化对象"}</div>
        <div className="vw-code-list">
          {records.map(([key, value, check, tone], idx) => {
            const t = classifyTone(check, tone);
            return (
              <button
                key={idx}
                type="button"
                className={`vw-code-row tone-${t} ${active === idx ? "active" : ""}`}
                onClick={() => setActive(idx)}
              >
                <span className="vw-code-key">{key}</span>
                <span className="vw-code-val">{value}</span>
              </button>
            );
          })}
        </div>
      </div>

      {current && (
        <div className={`vw-review-card tone-${activeTone}`}>
          <div className="vw-review-eyebrow">字段核对要点 · {active + 1}/{records.length}</div>
          <h4>{current[0]}</h4>
          <div className="vw-review-val"><code>{current[1]}</code></div>
          <p>{current[2]}</p>
        </div>
      )}
    </div>
  );
}

/* ==================== 3. Trace (Evidence Profile) ==================== */
function TraceView({ layout }: { layout: Record<string, any> }) {
  const obs: [string, string, string, string?][] = layout.observations ?? [];
  return (
    <div className="vw-trace">
      {layout.case && <div className="vw-trace-case">{layout.case}</div>}
      <div className="vw-trace-list">
        {obs.map(([label, detail, status, tone], idx) => {
          const t = classifyTone(status, tone);
          return (
            <div key={idx} className={`vw-trace-row tone-${t}`}>
              <div className="vw-trace-step">{String(idx + 1).padStart(2, "0")}</div>
              <div className="vw-trace-main">
                <b>{label}</b>
                <p>{detail}</p>
              </div>
              <div className={`vw-trace-status tone-${t}`}>{status}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ==================== 4. Boundary (Interactive Trust Zones + Flows) ==================== */
function BoundaryView({ layout }: { layout: Record<string, any> }) {
  const zones: [string, string, [string, string][]][] = layout.zones ?? [];
  const links: [number, number, string][] = layout.links ?? [];
  const [selectedZone, setSelectedZone] = useState<number | null>(null);

  return (
    <div className="vw-boundary">
      <div className="vw-zone-grid" style={{ gridTemplateColumns: `repeat(${Math.min(zones.length, 4)}, minmax(0, 1fr))` }}>
        {zones.map(([title, scope, objects], idx) => {
          const isSelected = selectedZone === idx;
          const isUntrusted = idx === 0;
          return (
            <div
              key={idx}
              role="button"
              tabIndex={0}
              className={`vw-zone-card ${isUntrusted ? "is-untrusted" : ""} ${isSelected ? "active" : ""}`}
              onClick={() => setSelectedZone(isSelected ? null : idx)}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") setSelectedZone(isSelected ? null : idx); }}
            >
              <div className="vw-zone-head">
                <span className="vw-zone-idx">域 {idx + 1}</span>
                <b>{title}</b>
                <small>{scope}</small>
              </div>
              <div className="vw-zone-objs">
                {objects.map(([k, d], oIdx) => (
                  <div key={oIdx} className="vw-zone-obj">
                    <strong>{k}</strong>
                    <span>{d}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {links.length > 0 && (
        <div className="vw-boundary-links">
          <div className="vw-links-title">跨边界流向与校验（点击上方任意域可高亮关联流向）</div>
          <div className="vw-links-grid">
            {links.map(([from, to, label], idx) => {
              const highlighted = selectedZone === null || selectedZone === from || selectedZone === to;
              return (
                <div key={idx} className={`vw-link-chip ${highlighted ? "highlighted" : "dimmed"}`}>
                  <span className="vw-link-route">
                    <b>{zones[from]?.[0] ?? `域 ${from + 1}`}</b>
                    <i>→</i>
                    <b>{zones[to]?.[0] ?? `域 ${to + 1}`}</b>
                  </span>
                  <p>{label}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================== 5. Sequence (Publication-grade Dynamic SVG) ==================== */
function SequenceView({ layout }: { layout: Record<string, any> }) {
  const actors: string[] = layout.actors ?? [];
  const events: [number | null, number | null, string, string][] = layout.events ?? [];
  const n = Math.max(actors.length, 2);
  const W = 880;
  const padX = 28;
  const colW = (W - padX * 2) / n;
  const colX = (i: number) => padX + colW * i + colW / 2;

  let yCursor = 98;
  const rows = events.map(([from, to, label, kind], idx) => {
    const isPhase = kind === "phase";
    const h = isPhase ? 38 : (from === to ? 54 : 50);
    const y = yCursor;
    yCursor += h;
    return { from, to, label, kind, isPhase, y, h, idx };
  });
  const H = yCursor + 24;
  const topColors = ["#475569", "#2563eb", "#0f766e", "#d97706", "#059669", "#7c3aed"];

  return (
    <div className="vw-svg-frame">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="消息时序图">
        <defs>
          <marker id="vw-arr-teal" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M1 1.5 L8.8 5 L1 8.5 Z" fill="#0f766e" />
          </marker>
          <marker id="vw-arr-slate" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M1 1.5 L8.8 5 L1 8.5 Z" fill="#64748b" />
          </marker>
          <marker id="vw-arr-red" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M1 1.5 L8.8 5 L1 8.5 Z" fill="#dc2626" />
          </marker>
        </defs>
        <rect width={W} height={H} rx="10" fill="#f8fafc" />

        {/* Lifelines */}
        {actors.map((_, i) => (
          <line key={i} x1={colX(i)} y1="74" x2={colX(i)} y2={H - 14} stroke="#cbd5e1" strokeWidth="1.5" strokeDasharray="5 5" />
        ))}

        {/* Actor cards */}
        {actors.map((name, i) => {
          const cardW = Math.min(156, colW - 14);
          const x = colX(i) - cardW / 2;
          const accent = topColors[i % topColors.length];
          return (
            <g key={i}>
              <rect x={x} y="16" width={cardW} height="56" rx="8" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.2" />
              <rect x={x} y="16" width={cardW} height="4.5" rx="2" fill={accent} />
              <text x={colX(i)} y="49" fontSize="13" fontWeight="700" fill="#0f172a" textAnchor="middle">{name}</text>
            </g>
          );
        })}

        {/* Events */}
        {rows.map((ev) => {
          if (ev.isPhase) {
            return (
              <g key={ev.idx}>
                <rect x="20" y={ev.y + 4} width={W - 40} height="28" rx="6" fill="#e2e8f0" opacity="0.7" />
                <text x="34" y={ev.y + 22} fontSize="12" fontWeight="700" fill="#1e293b">{ev.label}</text>
              </g>
            );
          }
          const from = ev.from ?? 0;
          const to = ev.to ?? 0;
          const xa = colX(from);
          const xb = colX(to);
          const lineY = ev.y + ev.h - 14;
          const isErr = ev.kind === "fail" || ev.kind === "error-return";
          const isDash = ev.kind === "return" || ev.kind === "error-return" || ev.kind === "async";
          const stroke = isErr ? "#dc2626" : (ev.kind === "return" ? "#64748b" : "#0f766e");
          const marker = isErr ? "url(#vw-arr-red)" : (ev.kind === "return" ? "url(#vw-arr-slate)" : "url(#vw-arr-teal)");

          if (from === to) {
            const dir = from === n - 1 ? -1 : 1;
            const loopX = xa + dir * 46;
            return (
              <g key={ev.idx}>
                <path d={`M${xa} ${lineY - 12} H${loopX} V${lineY} H${xa + dir * 6}`} fill="none" stroke={stroke} strokeWidth="1.8" markerEnd={marker} />
                <text x={xa + dir * 10} y={lineY - 18} fontSize="11.5" fontWeight="600" fill={stroke} textAnchor={dir > 0 ? "start" : "end"}>{ev.label}</text>
              </g>
            );
          }

          if (ev.kind === "fail") {
            const stopX = xb + (xa < xb ? -36 : 36);
            return (
              <g key={ev.idx}>
                <text x={(xa + xb) / 2} y={lineY - 9} fontSize="11.5" fontWeight="700" fill="#dc2626" textAnchor="middle">{ev.label}</text>
                <line x1={xa} y1={lineY} x2={stopX} y2={lineY} stroke="#dc2626" strokeWidth="2" strokeDasharray="5 4" />
                <circle cx={stopX} cy={lineY} r="7" fill="#dc2626" />
                <path d={`M${stopX - 3} ${lineY - 3} L${stopX + 3} ${lineY + 3} M${stopX + 3} ${lineY - 3} L${stopX - 3} ${lineY + 3}`} stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
              </g>
            );
          }

          return (
            <g key={ev.idx}>
              <text x={(xa + xb) / 2} y={lineY - 8} fontSize="11.5" fontWeight="600" fill={stroke} textAnchor="middle">{ev.label}</text>
              <line x1={xa} y1={lineY} x2={xb + (xa < xb ? -6 : 6)} y2={lineY} stroke={stroke} strokeWidth="1.8" strokeDasharray={isDash ? "5 4" : undefined} markerEnd={marker} />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/* ==================== 6. State Machine (Interactive Nodes + Transitions) ==================== */
function StateView({ layout }: { layout: Record<string, any> }) {
  const states: [string, string, string?, string?][] = layout.states ?? [];
  const transitions: [string, string, string, string?][] = layout.transitions ?? [];
  const [selectedState, setSelectedState] = useState<string | null>(null);
  const stateMap = new Map(states.map(([k, label, detail, tone]) => [k, { label, detail, tone }]));

  return (
    <div className="vw-state">
      <div className="vw-state-nodes">
        {states.map(([key, label, detail, tone]) => {
          const t = classifyTone(label + (detail ?? ""), tone);
          const active = selectedState === key;
          return (
            <button
              key={key}
              type="button"
              className={`vw-state-pill tone-${t} ${active ? "active" : ""}`}
              onClick={() => setSelectedState(active ? null : key)}
            >
              <b>{label}</b>
              {detail && <small>{detail}</small>}
            </button>
          );
        })}
      </div>

      <div className="vw-state-edges">
        {transitions.map(([from, to, guard, kind], idx) => {
          const sFrom = stateMap.get(from);
          const sTo = stateMap.get(to);
          const highlighted = !selectedState || selectedState === from || selectedState === to;
          const isRisk = kind === "risk";
          return (
            <div key={idx} className={`vw-edge-row ${highlighted ? "highlighted" : "dimmed"} ${isRisk ? "is-risk" : ""}`}>
              <span className="vw-edge-node">{sFrom?.label ?? from}</span>
              <span className="vw-edge-guard">
                <i>{guard}</i>
                <b>→</b>
              </span>
              <span className="vw-edge-node target">{sTo?.label ?? to}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ==================== 7. Decision Tree ==================== */
function DecisionView({ layout }: { layout: Record<string, any> }) {
  const root: [string, string] = layout.root ?? ["判断条件", ""];
  const branches: [string, string, string?][] = layout.branches ?? [];
  const [active, setActive] = useState<number | null>(null);

  return (
    <div className="vw-decision">
      <div className="vw-decision-root">
        <b>{root[0]}</b>
        {root[1] && <span>{root[1]}</span>}
      </div>
      <div className="vw-decision-grid">
        {branches.map(([cond, action, tone], idx) => {
          const t = classifyTone(cond + action, tone);
          return (
            <button
              key={idx}
              type="button"
              className={`vw-branch-card tone-${t} ${active === idx ? "active" : ""}`}
              onClick={() => setActive(active === idx ? null : idx)}
            >
              <div className="vw-branch-cond">{cond}</div>
              <div className="vw-branch-act">→ {action}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ==================== 8. Interval Timeline SVG ==================== */
function IntervalView({ layout }: { layout: Record<string, any> }) {
  const ticks: string[] = layout.ticks ?? [];
  const spans: [number, number, string, string?][] = layout.spans ?? [];
  const W = 880;
  const leftW = 240;
  const rightPad = 40;
  const trackW = W - leftW - rightPad;
  const stepX = ticks.length > 1 ? trackW / (ticks.length - 1) : trackW;
  const tickX = (i: number) => leftW + i * stepX;
  const rowH = 44;
  const topY = 58;
  const H = topY + spans.length * rowH + 24;

  return (
    <div className="vw-interval">
      {layout.axis && <div className="vw-axis-note">{layout.axis}</div>}
      <div className="vw-svg-frame">
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="时间区间图">
          <rect width={W} height={H} rx="10" fill="#f8fafc" />
          {ticks.map((t, i) => (
            <g key={i}>
              <line x1={tickX(i)} y1={topY - 8} x2={tickX(i)} y2={H - 16} stroke="#cbd5e1" strokeWidth="1.2" strokeDasharray="4 4" />
              <circle cx={tickX(i)} cy={topY - 8} r="4.5" fill="#0f766e" />
              <text x={tickX(i)} y="32" fontSize="11.5" fontWeight="700" fill="#0f172a" textAnchor="middle">{t}</text>
            </g>
          ))}
          {spans.map(([from, end, label, tone], idx) => {
            const cy = topY + idx * rowH + rowH / 2;
            const color = tone === "risk" ? "#dc2626" : tone === "secondary" ? "#2563eb" : "#0f766e";
            const x1 = tickX(from);
            const x2 = tickX(end);
            return (
              <g key={idx}>
                <text x="20" y={cy + 4} fontSize="12" fontWeight="650" fill="#1e293b">{label}</text>
                <rect x={x1} y={cy - 5} width={Math.max(8, x2 - x1)} height="10" rx="5" fill={color} opacity="0.85" />
                <line x1={x1} y1={cy - 10} x2={x1} y2={cy + 10} stroke={color} strokeWidth="2" />
                <line x1={x2} y1={cy - 10} x2={x2} y2={cy + 10} stroke={color} strokeWidth="2" />
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

/* ==================== 9. Timeline / Pathway ==================== */
function TimelineView({ layout }: { layout: Record<string, any> }) {
  const stops: [string, string, string, string?][] = layout.stops ?? [];
  return (
    <div className="vw-timeline">
      {layout.axis && <div className="vw-axis-note">{layout.axis}</div>}
      <div className="vw-timeline-steps">
        {stops.map(([label, title, detail, tone], idx) => {
          const t = classifyTone(title + detail, tone);
          return (
            <div key={idx} className={`vw-step-card tone-${t}`}>
              <div className="vw-step-badge">{label}</div>
              <b>{title}</b>
              <p>{detail}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ==================== 10. Metric Formula ==================== */
function MetricView({ layout }: { layout: Record<string, any> }) {
  const checks: [string, string][] = layout.checks ?? [];
  return (
    <div className="vw-metric">
      <div className="vw-fraction-box">
        <div className="vw-frac-num">{layout.numerator}</div>
        <div className="vw-frac-bar" />
        <div className="vw-frac-den">{layout.denominator}</div>
      </div>
      <div className="vw-metric-checks">
        {checks.map(([label, detail], idx) => (
          <div key={idx} className="vw-metric-row">
            <b>{label}</b>
            <p>{detail}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ==================== 11. Hierarchy Tree ==================== */
function HierarchyView({ layout }: { layout: Record<string, any> }) {
  const root: [string, string] = layout.root ?? ["结构根", ""];
  const groups: [string, [string, string][]][] = layout.groups ?? [];
  return (
    <div className="vw-hierarchy">
      <div className="vw-tree-root">
        <b>{root[0]}</b>
        {root[1] && <span>{root[1]}</span>}
      </div>
      <div className="vw-tree-groups" style={{ gridTemplateColumns: `repeat(${Math.min(groups.length, 4)}, minmax(0, 1fr))` }}>
        {groups.map(([label, children], idx) => (
          <div key={idx} className="vw-tree-col">
            <div className="vw-tree-col-head">{label}</div>
            <div className="vw-tree-items">
              {children.map(([t, d], cIdx) => (
                <div key={cIdx} className="vw-tree-item">
                  <strong>{t}</strong>
                  <span>{d}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ==================== 12. Cycle ==================== */
function CycleView({ layout }: { layout: Record<string, any> }) {
  const steps: [string, string][] = layout.steps ?? [];
  return (
    <div className="vw-cycle">
      <div className="vw-cycle-grid">
        {steps.map(([label, detail], idx) => (
          <div key={idx} className="vw-cycle-card">
            <span className="vw-cycle-num">{String(idx + 1).padStart(2, "0")}</span>
            <b>{label}</b>
            <p>{detail}</p>
          </div>
        ))}
      </div>
      {layout.return && <div className="vw-cycle-return">↺ 闭环回流：{layout.return}</div>}
    </div>
  );
}

/* ==================== 13. Quadrant ==================== */
function QuadrantView({ layout }: { layout: Record<string, any> }) {
  const axes: [string, string] = layout.axes ?? ["横轴", "纵轴"];
  const quads: [string, string][] = layout.quadrants ?? [];
  return (
    <div className="vw-quadrant">
      <div className="vw-quad-y">↑ {axes[1]}</div>
      <div className="vw-quad-grid">
        {quads.map(([label, detail], idx) => (
          <div key={idx} className={`vw-quad-cell q-${idx}`}>
            <b>{label}</b>
            <p>{detail}</p>
          </div>
        ))}
      </div>
      <div className="vw-quad-x">→ {axes[0]}</div>
    </div>
  );
}

/* ==================== 14. Proportion ==================== */
function ProportionView({ layout }: { layout: Record<string, any> }) {
  const segments: [string, number][] = layout.segments ?? [];
  const colors = ["#0f766e", "#2563eb", "#4f46e5", "#9333ea", "#d97706"];
  return (
    <div className="vw-proportion">
      <div className="vw-prop-bar">
        {segments.map(([name, val], idx) => (
          <div
            key={idx}
            className="vw-prop-seg"
            style={{ width: `${val}%`, background: colors[idx % colors.length] }}
            title={`${name} ${val}%`}
          >
            {val >= 10 ? `${val}%` : ""}
          </div>
        ))}
      </div>
      <div className="vw-prop-legend">
        {segments.map(([name, val], idx) => (
          <div key={idx} className="vw-prop-item">
            <i style={{ background: colors[idx % colors.length] }} />
            <span>{name}</span>
            <b>{val}%</b>
          </div>
        ))}
      </div>
      {layout.total_note && <small className="vw-prop-note">{layout.total_note}</small>}
    </div>
  );
}
