"use client";

import { useState } from "react";

/* ============================================================================
 * 1. TD-A03: 流式耗时（TTFT / ITL / TPOT）交互式时间轴计算器
 * ============================================================================ */
type StreamCaseId = "normal" | "queue_slow" | "decode_jitter" | "single_token";

type StreamCase = {
  label: string;
  badge: string;
  tone: "teal" | "red" | "amber";
  firstByteMs: number;
  tokensMs: number[]; // 各有效 Token 到达时间戳（相对于 0ms 发出请求）
  diagnosis: string;
};

const STREAM_CASES: Record<StreamCaseId, StreamCase> = {
  normal: {
    label: "正常流式输出",
    badge: "基线健康",
    tone: "teal",
    firstByteMs: 120,
    tokensMs: [380, 430, 485, 540, 595],
    diagnosis: "首字响应快、每个 Token 间隔平稳（约 50–55ms），TTFT 与 TPOT 口径清晰。",
  },
  queue_slow: {
    label: "首字排队慢（高 TTFT）",
    badge: "查排队 / Prefill",
    tone: "red",
    firstByteMs: 180,
    tokensMs: [2150, 2200, 2248, 2295, 2345],
    diagnosis: "首包 180ms 就到了，但首个有效 Token 等了 2150ms——后续吐字很快（TPOT 49ms）。瓶颈在排队等待或长上下文 Prefill，不要去优化 Decode！",
  },
  decode_jitter: {
    label: "中途卡顿（高 ITL 尾延迟）",
    badge: "TPOT 均值失真",
    tone: "amber",
    firstByteMs: 110,
    tokensMs: [340, 395, 1380, 1435, 1490],
    diagnosis: "第 2 到第 3 个 Token 之间突然卡顿 985ms（常见于 KV 缓存抢占或批内竞争）。平均 TPOT 会把这次卡顿摊平，必须单独监控 ITL P99！",
  },
  single_token: {
    label: "仅 1 个有效 Token（分母为 0）",
    badge: "TPOT 不可计算",
    tone: "amber",
    firstByteMs: 130,
    tokensMs: [410],
    diagnosis: "TPOT = 首末时间差 ÷ (输出 Token 数 - 1)。当有效 Token 少于 2 个时分母为 0，必须记为 N/A / UNKNOWN，严禁强行填 0 拉低平均耗时！",
  },
};

export function TdA03Workbench() {
  const [caseId, setCaseId] = useState<StreamCaseId>("normal");
  const c = STREAM_CASES[caseId];

  const ttft = c.tokensMs[0];
  const lastToken = c.tokensMs[c.tokensMs.length - 1];
  const tokenCount = c.tokensMs.length;
  const tpot = tokenCount >= 2 ? ((lastToken - ttft) / (tokenCount - 1)).toFixed(1) : null;
  const itls = c.tokensMs.slice(1).map((t, i) => t - c.tokensMs[i]);
  const maxItl = itls.length ? Math.max(...itls) : null;

  const maxMs = Math.max(lastToken * 1.08, 650);
  const W = 860;
  const left = 110;
  const right = 820;
  const scaleX = (ms: number) => left + (ms / maxMs) * (right - left);

  return (
    <div className="p03-workbench" data-flagship="TD-A03">
      <div className="p03-scenario-bar" role="group" aria-label="切换流式耗时场景">
        {(Object.keys(STREAM_CASES) as StreamCaseId[]).map((id) => (
          <button key={id} type="button" className={caseId === id ? "active" : ""} onClick={() => setCaseId(id)}>
            {STREAM_CASES[id].label}
          </button>
        ))}
      </div>

      <div className="fw-kpi-grid">
        <div className="fw-kpi">
          <span>首包耗时</span>
          <b>{c.firstByteMs} ms</b>
          <small>发出请求 → 收到首包</small>
        </div>
        <div className={`fw-kpi ${ttft > 1000 ? "tone-red" : "tone-teal"}`}>
          <span>TTFT（首字延迟）</span>
          <b>{ttft} ms</b>
          <small>发出请求 → 首个有效 Token</small>
        </div>
        <div className={`fw-kpi ${tpot === null ? "tone-amber" : ""}`}>
          <span>TPOT（单字平均）</span>
          <b>{tpot === null ? "不可算 (N/A)" : `${tpot} ms`}</b>
          <small>分母 = 有效 Token 数 − 1（当前 {tokenCount - 1}）</small>
        </div>
        <div className={`fw-kpi ${maxItl !== null && maxItl > 400 ? "tone-red" : ""}`}>
          <span>最大 ITL（相邻间隔）</span>
          <b>{maxItl === null ? "无间隔" : `${maxItl} ms`}</b>
          <small>捕捉 TPOT 均值掩盖的中途卡顿</small>
        </div>
      </div>

      <div className="p03-svg-frame">
        <svg viewBox={`0 0 ${W} 248`} width="100%" role="img" aria-label="客户端流式 Token 事件时间轴">
          <rect width={W} height="248" rx="10" fill="#f8fafc" />
          {/* Main timeline axis */}
          <line x1={left} y1="68" x2={right} y2="68" stroke="#94a3b8" strokeWidth="2" />
          {/* 0ms Request Sent */}
          <circle cx={scaleX(0)} cy="68" r="6" fill="#0f172a" />
          <text x={scaleX(0)} y="46" fontSize="11" fontWeight="700" fill="#0f172a" textAnchor="middle">发请求</text>
          <text x={scaleX(0)} y="90" fontSize="10.5" fill="#64748b" textAnchor="middle">0ms</text>

          {/* First Byte */}
          <circle cx={scaleX(c.firstByteMs)} cy="68" r="5" fill="#64748b" />
          <text x={scaleX(c.firstByteMs)} y="46" fontSize="10.5" fontWeight="600" fill="#475569" textAnchor="middle">首包</text>

          {/* Tokens */}
          {c.tokensMs.map((ms, idx) => {
            const x = scaleX(ms);
            const prevX = idx > 0 ? scaleX(c.tokensMs[idx - 1]) : -999;
            const showMs = idx === 0 || idx === c.tokensMs.length - 1 || (x - prevX >= 46);
            return (
              <g key={idx}>
                <line x1={x} y1="68" x2={x} y2="218" stroke="#cbd5e1" strokeWidth="1" strokeDasharray="3 3" />
                <circle cx={x} cy="68" r="6" fill={idx === 0 ? "#0f766e" : "#2563eb"} />
                <text x={x} y={idx % 2 === 0 ? 32 : 48} fontSize="10.5" fontWeight="700" fill={idx === 0 ? "#0f766e" : "#1d4ed8"} textAnchor="middle">
                  T{idx + 1}
                </text>
                {showMs && <text x={x} y={idx % 2 === 0 ? 90 : 104} fontSize="10" fill="#475569" textAnchor="middle">{ms}ms</text>}
              </g>
            );
          })}

          {/* Bar 1: TTFT */}
          <text x="18" y="130" fontSize="11.5" fontWeight="700" fill="#0f766e">TTFT 区间</text>
          <rect x={scaleX(0)} y="120" width={Math.max(6, scaleX(ttft) - scaleX(0))} height="12" rx="6" fill={ttft > 1000 ? "#dc2626" : "#0f766e"} />

          {/* Bar 2: TPOT Span */}
          <text x="18" y="168" fontSize="11.5" fontWeight="700" fill="#2563eb">TPOT 分子区间</text>
          {tokenCount >= 2 ? (
            <rect x={scaleX(ttft)} y="158" width={Math.max(8, scaleX(lastToken) - scaleX(ttft))} height="12" rx="6" fill="#2563eb" />
          ) : (
            <text x={scaleX(ttft) + 12} y="168" fontSize="11" fontWeight="700" fill="#b45309">仅 1 个 Token，无首末时间差（不可算 TPOT）</text>
          )}

          {/* Bar 3: Max ITL highlight */}
          <text x="18" y="206" fontSize="11.5" fontWeight="700" fill="#b45309">最大相邻 ITL</text>
          {itls.length > 0 && (() => {
            const maxIdx = itls.indexOf(Math.max(...itls));
            const x1 = scaleX(c.tokensMs[maxIdx]);
            const x2 = scaleX(c.tokensMs[maxIdx + 1]);
            return (
              <g>
                <rect x={x1} y="196" width={Math.max(8, x2 - x1)} height="12" rx="6" fill={maxItl! > 400 ? "#dc2626" : "#d97706"} />
                <text x={(x1 + x2) / 2} y="226" fontSize="10.5" fontWeight="700" fill={maxItl! > 400 ? "#dc2626" : "#b45309"} textAnchor="middle">
                  {maxItl}ms
                </text>
              </g>
            );
          })()}
        </svg>
      </div>

      <div className="p03-scenario-summary">
        <span className={`p03-pill tone-${c.tone}`}>{c.badge}</span>
        <p>{c.diagnosis}</p>
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. TD-AP06: 跨层重试风暴放大模拟器 + 写操作对账护栏
 * ============================================================================ */
export function TdAp06Workbench() {
  const [gw, setGw] = useState(3);
  const [sdk, setSdk] = useState(3);
  const [agent, setAgent] = useState(3);
  const [tool, setTool] = useState(3);
  const [isWriteTool, setIsWriteTool] = useState(true);

  const totalCalls = gw * sdk * agent * tool;
  const riskTone = totalCalls >= 16 ? "red" : totalCalls >= 6 ? "amber" : "green";
  const riskLabel = totalCalls >= 16 ? "雪崩风暴风险" : totalCalls >= 6 ? "中度放大警戒" : "受控预算内";

  const layers = [
    { name: "API 网关层", val: gw, set: setGw },
    { name: "模型 / HTTP SDK", val: sdk, set: setSdk },
    { name: "Agent 编排规划", val: agent, set: setAgent },
    { name: "工具执行客户端", val: tool, set: setTool },
  ];

  return (
    <div className="p03-workbench" data-flagship="TD-AP06">
      <div className="p03-panel-hint">
        <span>交互式重试风暴模拟器</span>
        <p>调节四层各自独立的重试次数，直观感受为什么<strong>必须在 Task 层统一核算尝试预算与绝对 deadline</strong>。</p>
      </div>

      <div className="fw-retry-controls">
        {layers.map((layer) => (
          <div key={layer.name} className="fw-retry-slider">
            <div className="fw-retry-head">
              <b>{layer.name}</b>
              <span>{layer.val} 次尝试</span>
            </div>
            <div className="fw-retry-btns">
              {[1, 2, 3, 4].map((n) => (
                <button
                  key={n}
                  type="button"
                  className={layer.val === n ? "active" : ""}
                  onClick={() => layer.set(n)}
                >
                  {n}×
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className={`fw-retry-result tone-${riskTone}`}>
        <div className="fw-retry-math">
          <span className="fw-formula">{gw} × {sdk} × {agent} × {tool}</span>
          <strong>= {totalCalls} 次下游调用</strong>
          <span className={`p03-pill tone-${riskTone}`}>{riskLabel}</span>
        </div>
        <div className="fw-retry-toggle">
          <button type="button" className={isWriteTool ? "active" : ""} onClick={() => setIsWriteTool(true)}>
            退款写操作（有副作用）
          </button>
          <button type="button" className={!isWriteTool ? "active" : ""} onClick={() => setIsWriteTool(false)}>
            只读查询工具（无副作用）
          </button>
        </div>
        <p className="fw-retry-advice">
          {isWriteTool
            ? "写操作护栏：只要发生超时且写入结果未知，无论预算还剩多少，严禁直接重试！必须先凭业务幂等键查独立账本：已生效则直接读回，未查清则保持阻断并转人工核账。"
            : "只读查询护栏：可重试但仍须受 Task 全局尝试上限、绝对 deadline 与 Retry-After 约束；预算耗尽后按合同降级为只读提示或明确失败，避免拖垮下游。"}
        </p>
      </div>
    </div>
  );
}

/* ============================================================================
 * 3. TD-AG-00: Agent 测试架构总览（信任边界 + 四证据环）
 * ============================================================================ */
type AgZoneId = "untrusted" | "agent" | "guard" | "ledger";

const AG_ZONES: Record<AgZoneId, { title: string; role: string; checks: string[]; redline: string }> = {
  untrusted: {
    title: "域 1 · 不可信输入与外部数据",
    role: "用户消息、检索片段、外部网页与第三方工具返回值",
    checks: ["标注数据来源与租户边界", "禁止外部文本直接升级为系统指令", "注入提示词攻击用例必须覆盖"],
    redline: "把检索或网页返回的恶意文本当成合法授权指令执行。",
  },
  agent: {
    title: "域 2 · Agent 推理与候选动作",
    role: "模型只负责规划与提出「拟调用动作」，绝不拥有自授权能力",
    checks: ["最终答复文本与工具调用轨迹分开验收", "记录首错 Span 位置（D2）", "D0 校准过线后才能启用 LLM-as-Judge"],
    redline: "模型嘴上说“已转人工拒绝退款”，实际第 3 步已经偷偷调用了退款工具。",
  },
  guard: {
    title: "域 3 · 服务端策略与写前护栏",
    role: "权限校验、租户隔离、限额与高危写操作审批（D5 独立确定性判定）",
    checks: ["写前强制校验原用户身份与租户范围", "越权动作必须在工具层被确定性拒绝", "记录审批人、有效期与完整调用回执"],
    redline: "仅靠系统提示词约束“不要越权”，服务端工具层没有硬权限检查。",
  },
  ledger: {
    title: "域 4 · 独立业务账本与失败回灌",
    role: "真实资金/状态副作用的唯一独立核验源（Oracle）",
    checks: ["独立回读退款账本与审计日志，不轻信接口 200", "四证据环逐级升级：离线 CI → 沙箱 → 影子 → 在线", "线上失败样本脱敏回灌到下一轮回归集"],
    redline: "只拿离线本地夹具通过记录，就宣称真实生产环境已验证安全。",
  },
};

export function TdAg00Workbench() {
  const [tab, setTab] = useState<"boundary" | "rings">("boundary");
  const [zone, setZone] = useState<AgZoneId>("guard");
  const z = AG_ZONES[zone];

  return (
    <div className="p03-workbench" data-flagship="TD-AG-00">
      <div className="p03-tabs" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
        <button type="button" className={tab === "boundary" ? "active" : ""} onClick={() => setTab("boundary")}>
          <span>01</span>
          <b>信任边界与写前护栏</b>
          <small>点击 4 个信任域查看核验要点与红线</small>
        </button>
        <button type="button" className={tab === "rings" ? "active" : ""} onClick={() => setTab("rings")}>
          <span>02</span>
          <b>四证据环与 D0–D7 职责</b>
          <small>离线 CI · 沙箱 · 影子 · 在线逐级取证</small>
        </button>
      </div>

      {tab === "boundary" ? (
        <div className="p03-panel">
          <div className="fw-ag-zones">
            {(
              [
                { id: "untrusted", tag: "不可信区", title: "输入与检索", sub: "只作数据读取", tone: "amber" },
                { id: "agent", tag: "提议区", title: "Agent 推理", sub: "输出答复 + 候选动作", tone: "teal" },
                { id: "guard", tag: "硬护栏", title: "服务端授权", sub: "写前强制拦截越权", tone: "red" },
                { id: "ledger", tag: "独立真相", title: "业务账本", sub: "独立回读真实副作用", tone: "green" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                className={`fw-ag-card tone-${item.tone} ${zone === item.id ? "active" : ""}`}
                onClick={() => setZone(item.id)}
              >
                <span className={`p03-pill tone-${item.tone}`}>{item.tag}</span>
                <b>{item.title}</b>
                <small>{item.sub}</small>
              </button>
            ))}
          </div>

          <div className="p03-inspector">
            <div className="p03-inspector-head">
              <div>
                <h3>{z.title}</h3>
                <p>{z.role}</p>
              </div>
            </div>
            <div className="p03-inspector-grid">
              <div>
                <b>资深测开必查项</b>
                <ol>{z.checks.map((item) => <li key={item}>{item}</li>)}</ol>
              </div>
              <div className="p03-blocker-box">
                <b>典型失效红线</b>
                <p>{z.redline}</p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="vw-table-wrap is-matrix">
          <table className="vw-table">
            <thead>
              <tr>
                <th>证据环</th>
                <th>输入与隔离方式</th>
                <th>能证明什么（出口证据）</th>
                <th>不能替代什么</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row" className="vw-td-lead">1. 离线 CI</th>
                <td>固定测试集 + 确定性规则/校准后的 Judge</td>
                <td>已知坏版本与越权规则能被稳定拦截</td>
                <td className="vw-cell-tone-warn">不能证明真实工具集成与线上长尾分布</td>
              </tr>
              <tr>
                <th scope="row" className="vw-td-lead">2. 沙箱回放</th>
                <td>隔离的真实工具环境，状态可重置</td>
                <td>重复调用、写前阻断、恢复与账本一致性</td>
                <td className="vw-cell-tone-warn">不能代替真实流量波动与生产权限配置</td>
              </tr>
              <tr>
                <th scope="row" className="vw-td-lead">3. 影子模式</th>
                <td>旁路复制真实请求，不对外返回、不写业务</td>
                <td>真实输入分布漂移、延迟与候选动作对比</td>
                <td className="vw-cell-tone-warn">影子结果绝不直接触发真实业务写入</td>
              </tr>
              <tr>
                <th scope="row" className="vw-td-lead">4. 在线持续</th>
                <td>获准灰度流量，高危写操作全量审计捕获</td>
                <td>真实 SLO 达成、告警止血、分钟级回滚闭环</td>
                <td className="vw-cell-tone-risk">发现越权写入立刻硬阻断并回灌回归集</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
