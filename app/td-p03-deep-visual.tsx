"use client";

import { useState } from "react";

type ViewMode = "architecture" | "faults" | "matrix";
type ArchNodeId = "api" | "mq" | "worker" | "payment" | "ledger";
type FaultScenarioId = "ack_lost" | "pay_timeout" | "dlq_blocked" | "normal";
type MatrixItemId = "covered" | "gap_dlq" | "conflict_shipped" | "unknown_trace";

const ARCH_NODES: Record<
  ArchNodeId,
  {
    name: string;
    role: string;
    layer: string;
    tone: string;
    probes: string[];
    questions: string[];
    blocker: string;
  }
> = {
  api: {
    name: "订单服务 · POST /cancel",
    role: "同步受理入口（返回 202 Accepted）",
    layer: "同步受理区",
    tone: "#2563eb",
    probes: ["HTTP 202 / 409 / 403", "request_id & trace_id", "订单状态 PAID → CANCEL_PENDING"],
    questions: [
      "返回 202 只代表受理，前端和调用方如何区分「已受理」与「已退款」？",
      "已发货（SHIPPED）或非本人订单（403）是否在入口就同步拦截？",
      "重复点击取消接口时，是否按业务幂等键返回同一受理状态而非重复发事件？",
    ],
    blocker: "若只写「返回 200 取消成功」而不拆出 CANCEL_PENDING 中间态，测试将漏掉所有异步卡死缺陷。",
  },
  mq: {
    name: "投递层 · MQ / 死信队列",
    role: "至少一次投递（At-Least-Once）",
    layer: "异步边界",
    tone: "#7c3aed",
    probes: ["refund.requested 事件体", "dedupe_key / message_id", "重试次数、退避策略与 DLQ 监控"],
    questions: [
      "重试策略是否明确：最大次数、指数退避间隔、进入 DLQ 的阈值？",
      "消费 ACK 丢失触发重复投递时，消息体里是否携带稳定的业务幂等键 K？",
      "进入死信队列后，谁负责告警响应、人工恢复与补偿 Runbook？",
    ],
    blocker: "方案只写「消息自动重试」却无退避、死信与恢复 owner → 评审直接判 BLOCKED。",
  },
  worker: {
    name: "退款 Worker · 幂等消费者",
    role: "状态校验 + 幂等去重 + 编排执行",
    layer: "核心消费区",
    tone: "#0f766e",
    probes: ["幂等表命中日志", "Worker 执行 Span & trace_id", "状态终态写回 CANCELLED / FAILED"],
    questions: [
      "收到重投消息 K 时，是在调用支付前先查持久化结果，还是事后靠异常兜底？",
      "若两个并发 Worker 同时消费同一笔订单，如何防竞态（唯一约束 / 分布式锁）？",
      "处理失败时，订单如何从 CANCEL_PENDING 进入可恢复的安全终态（safe terminal）？",
    ],
    blocker: "缺少写前幂等校验或并发防重机制 → 必然在高并发或 ACK 丢失时产生重复退款。",
  },
  payment: {
    name: "支付网关 · 外部资金端",
    role: "不可逆资金副作用边界",
    layer: "外部依赖",
    tone: "#d97706",
    probes: ["外部交易流水号", "超时阈值 & 错误码分类", "外部对账查询接口"],
    questions: [
      "调用支付超时（Read Timeout）时，资金可能已经扣成功——是否禁止盲目重试？",
      "支付端本身是否支持透传同一幂等键 K？不支持时本地如何先对账？",
      "余额不足、渠道限流、明确拒绝三类错误，哪些可重试、哪些必须立刻终止？",
    ],
    blocker: "把「超时」直接当成「失败」并自动重试 → 极易触发双倍退款资金事故。",
  },
  ledger: {
    name: "独立业务账本 & 审计记录",
    role: "测试独立 Oracle（不轻信接口返回）",
    layer: "独立核验层",
    tone: "#059669",
    probes: ["refund_count <= 1（不变量）", "refund_total <= paid_amount", "audit.cancel_id & 最终状态"],
    questions: [
      "测试验收能否独立回读账本与审计日志，而不依赖接口返回值自证？",
      "trace_id 是否从 POST /cancel 贯通到 MQ、Worker、支付回执与审计表？",
      "出现账本与订单终态不一致时，是否有离线对账任务和人工处置入口？",
    ],
    blocker: "关键副作用没有独立账本或跨服务 trace_id 断链 → 线上出事故后无法归因，状态记 UNKNOWN。",
  },
};

const FAULT_SCENARIOS: Record<
  FaultScenarioId,
  {
    label: string;
    badge: string;
    badgeTone: "teal" | "red" | "amber" | "green";
    summary: string;
    assertions: { layer: string; check: string; status: "pass" | "block" | "warn" }[];
  }
> = {
  ack_lost: {
    label: "故障 A：ACK 丢失重投",
    badge: "幂等拦截",
    badgeTone: "green",
    summary:
      "首次退款已成功且结果已落库，但消费 ACK 丢失导致 MQ 重投同一消息 K。Worker 先查结果表命中 SUCCESS，直接跳过支付端并回复 ACK。",
    assertions: [
      { layer: "消息层", check: "同键 K 触发第 2 次投递并最终 ACK", status: "pass" },
      { layer: "支付端", check: "支付调用次数严格等于 1（第 2 次被跳过）", status: "pass" },
      { layer: "业务账本", check: "独立核对 refund_count = 1，金额一致", status: "pass" },
      { layer: "终态审计", check: "订单终态 CANCELLED，审计记录无重复", status: "pass" },
    ],
  },
  pay_timeout: {
    label: "故障 B：支付超时（结果未知）",
    badge: "禁止盲目重试",
    badgeTone: "amber",
    summary:
      "Worker 调用支付网关超时，此时资金可能已退也可能未退。严禁直接重试退款！必须先查支付端对账接口或标记 UNKNOWN 进入人工/异步对账。",
    assertions: [
      { layer: "状态判定", check: "未对账前标记 UNKNOWN，严禁直接判失败", status: "warn" },
      { layer: "重试护栏", check: "禁止未经对账直接再次调用执行退款接口", status: "block" },
      { layer: "对账动作", check: "凭幂等键 K 调用支付端查询/对账接口确认终态", status: "pass" },
      { layer: "订单状态", check: "维持 CANCEL_PENDING，触发超时补偿监控", status: "warn" },
    ],
  },
  dlq_blocked: {
    label: "故障 C：重试耗尽进死信",
    badge: "缺终态 → BLOCKED",
    badgeTone: "red",
    summary:
      "支付网关持续 5xx，Worker 重试 3 次耗尽后消息进入死信队列（DLQ）。如果技术方案未定义告警、人工恢复与 safe terminal，评审必须直接阻断。",
    assertions: [
      { layer: "重试上限", check: "记录每次重试与退避间隔，防止无限重试雪崩", status: "pass" },
      { layer: "死信落地", check: "消息带完整 trace_id 与错误上下文进入 DLQ", status: "pass" },
      { layer: "安全终态", check: "若方案未定义 safe terminal 与恢复 owner → BLOCKED", status: "block" },
      { layer: "告警闭环", check: "触发具名值班告警与可执行补偿 Runbook", status: "warn" },
    ],
  },
  normal: {
    label: "基线：正常异步闭环",
    badge: "完整观察面",
    badgeTone: "teal",
    summary:
      "即使正常路径也要分清四步：入口 202 受理（CANCEL_PENDING）→ 异步执行退款 → 结果落库 → 订单进入 CANCELLED 终态，绝不能只断言 HTTP 202。",
    assertions: [
      { layer: "接口受理", check: "POST /cancel 返回 202，订单切至 CANCEL_PENDING", status: "pass" },
      { layer: "异步执行", check: "Worker 消费 K 并成功调用支付端", status: "pass" },
      { layer: "结果持久化", check: "落库幂等结果与订单终态 CANCELLED", status: "pass" },
      { layer: "链路追踪", check: "trace_id 贯通受理、事件、支付与审计账本", status: "pass" },
    ],
  },
};

const MATRIX_ITEMS: {
  id: MatrixItemId;
  field: string;
  snippet: string;
  verdict: string;
  tone: "green" | "red" | "amber";
  title: string;
  diagnosis: string;
  action: string;
}[] = [
  {
    id: "covered",
    field: "REQ-CANCEL-001 · 主链路与账本不变量",
    snippet: `"observations": ["refund.requested", "refund_count", "audit.cancel_id"]`,
    verdict: "COVERED",
    tone: "green",
    title: "可观测闭环已成立",
    diagnosis: "事件、账本不变量（refund_count <= 1）与审计记录三类探针均已绑定到具体组件，下游用例有独立 Oracle。",
    action: "放行进入 TD-P04 风险策略与 TD-P05 用例设计。",
  },
  {
    id: "gap_dlq",
    field: "gap · 死信队列与安全终态缺失",
    snippet: `"gap": "publisher retry exhaust 后的 safe terminal 未定义"`,
    verdict: "GAP → BLOCKED",
    tone: "red",
    title: "典型技术缺口：只写重试，不写失败终点",
    diagnosis: "方案只写了「最多重试 3 次」，没说明第 3 次失败后订单是否永久卡在 CANCEL_PENDING，也无人负责死信恢复。",
    action: "创建带技术 owner 与 close_with 的评审单，补齐 DLQ + safe terminal + 恢复 Runbook 前阻断下游。",
  },
  {
    id: "conflict_shipped",
    field: "TECH-a13f#S04 · 已发货仍允许退款",
    snippet: `"unapproved_behavior": "TECH-a13f#S04 允许 SHIPPED 状态触发退款"`,
    verdict: "越界实现 → SOURCE_CONFLICT",
    tone: "amber",
    title: "研发「顺手实现」超出 PRD 授权边界",
    diagnosis: "已批准 PRD-v3#R17 明确禁止已发货订单直接取消退款，但旧技术设计仍保留了该分支，直接写用例会把错误行为固化。",
    action: "严禁测试替产品拍板！标为 SOURCE_CONFLICT，升级具名产品 owner 与架构 owner 书面裁决。",
  },
  {
    id: "unknown_trace",
    field: "observability · 异步事件未透传 trace_id",
    snippet: `"trace_propagation": "MQ header 未要求透传 trace_id"`,
    verdict: "不可观测 → UNKNOWN",
    tone: "amber",
    title: "架构图画了可观测，实际异步断链",
    diagnosis: "同步入口有 request_id，但进入 MQ 和 Worker 后没有关联 ID，一旦发生重复退款或超时，测试与线上都无法归因。",
    action: "要求在事件 Schema 中把 trace_id 与 idempotency_key 设为必填字段，并纳入契约测试。",
  },
];

export function TdP03DeepVisual() {
  const [mode, setMode] = useState<ViewMode>("architecture");
  const [activeNode, setActiveNode] = useState<ArchNodeId>("worker");
  const [scenario, setScenario] = useState<FaultScenarioId>("ack_lost");
  const [activeMatrix, setActiveMatrix] = useState<MatrixItemId>("gap_dlq");

  const nodeInfo = ARCH_NODES[activeNode];
  const faultInfo = FAULT_SCENARIOS[scenario];
  const matrixInfo = MATRIX_ITEMS.find((m) => m.id === activeMatrix) ?? MATRIX_ITEMS[1];

  return (
    <div className="p03-workbench" data-deep-visual="TD-P03">
      {/* Top Mode Switcher */}
      <div className="p03-tabs" role="tablist" aria-label="TD-P03 深度评审工作台视角切换">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "architecture"}
          className={mode === "architecture" ? "active" : ""}
          onClick={() => setMode("architecture")}
        >
          <span>01</span>
          <b>可观测系统剖面</b>
          <small>组件 · 状态机 · 探针</small>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "faults"}
          className={mode === "faults" ? "active" : ""}
          onClick={() => setMode("faults")}
        >
          <span>02</span>
          <b>4 种故障演练时序</b>
          <small>ACK 丢失 · 超时 · 死信</small>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "matrix"}
          className={mode === "matrix" ? "active" : ""}
          onClick={() => setMode("matrix")}
        >
          <span>03</span>
          <b>需求—技术矩阵审查</b>
          <small>缺口 · 越界 · 阻断门禁</small>
        </button>
      </div>

      {/* ==================== TAB 1: ARCHITECTURE & OBSERVABILITY ==================== */}
      {mode === "architecture" && (
        <div className="p03-panel">
          <div className="p03-panel-hint">
            <span>资深测开视角</span>
            <p>点击图中任意节点，查看该环节必须追问的<strong>评审问题、观测探针与阻断红线</strong>。</p>
          </div>

          <div className="p03-svg-frame">
            <svg viewBox="0 0 880 410" width="100%" role="img" aria-label="订单取消与异步退款可观测系统剖面与状态机图">
              <defs>
                <pattern id="p03-grid" width="20" height="20" patternUnits="userSpaceOnUse">
                  <circle cx="2" cy="2" r="1" fill="#e2e8f0" opacity="0.7" />
                </pattern>
                <marker id="p03-arr" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M1 1.5 L8.8 5 L1 8.5 Z" fill="#475569" />
                </marker>
                <marker id="p03-arr-teal" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M1 1.5 L8.8 5 L1 8.5 Z" fill="#0f766e" />
                </marker>
                <marker id="p03-arr-green" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M1 1.5 L8.8 5 L1 8.5 Z" fill="#059669" />
                </marker>
                <marker id="p03-arr-red" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M1 1.5 L8.8 5 L1 8.5 Z" fill="#dc2626" />
                </marker>
              </defs>

              <rect width="880" height="410" rx="10" fill="#f8fafc" />
              <rect width="880" height="410" rx="10" fill="url(#p03-grid)" />

              {/* Zone boxes */}
              <rect x="18" y="18" width="204" height="236" rx="10" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.2" />
              <text x="30" y="38" fontSize="11.5" fontWeight="700" fill="#2563eb">同步受理区（仅代表已受理）</text>

              <rect x="238" y="18" width="406" height="236" rx="10" fill="#f0fdfa" stroke="#99f6e4" strokeWidth="1.2" strokeDasharray="5 4" />
              <text x="252" y="38" fontSize="11.5" fontWeight="700" fill="#0f766e">异步执行与失败恢复区（幂等 · 重试 · 死信）</text>

              <rect x="660" y="18" width="202" height="236" rx="10" fill="#fffbeb" stroke="#fde68a" strokeWidth="1.2" />
              <text x="674" y="38" fontSize="11.5" fontWeight="700" fill="#b45309">外部资金与独立核验层</text>

              {/* Edges between components */}
              <line x1="206" y1="108" x2="254" y2="108" stroke="#475569" strokeWidth="2" markerEnd="url(#p03-arr)" />
              <text x="230" y="99" fontSize="10.5" fontWeight="600" fill="#475569" textAnchor="middle">事件</text>

              <line x1="422" y1="108" x2="458" y2="108" stroke="#0f766e" strokeWidth="2" strokeDasharray="5 3" markerEnd="url(#p03-arr-teal)" />
              <text x="440" y="99" fontSize="10.5" fontWeight="600" fill="#0f766e" textAnchor="middle">键 K</text>

              {/* Worker -> Payment */}
              <path d="M628 96 H674" fill="none" stroke="#475569" strokeWidth="2" markerEnd="url(#p03-arr)" />
              <text x="651" y="88" fontSize="10.5" fontWeight="600" fill="#b45309" textAnchor="middle">写副作用</text>

              {/* Worker -> Ledger */}
              <path d="M628 122 C648 122 648 196 674 196" fill="none" stroke="#059669" strokeWidth="2" strokeDasharray="4 3" markerEnd="url(#p03-arr-green)" />
              <text x="646" y="176" fontSize="10.5" fontWeight="600" fill="#059669" textAnchor="middle">落库/审计</text>

              {/* MQ -> DLQ warning pill */}
              <line x1="338" y1="154" x2="338" y2="188" stroke="#dc2626" strokeWidth="1.6" strokeDasharray="4 3" markerEnd="url(#p03-arr-red)" />
              <rect x="260" y="192" width="156" height="44" rx="7" fill="#fef2f2" stroke="#fca5a5" strokeWidth="1.2" />
              <text x="338" y="211" fontSize="11.5" fontWeight="700" fill="#b91c1c" textAnchor="middle">死信队列 (DLQ)</text>
              <text x="338" y="227" fontSize="10.5" fill="#991b1b" textAnchor="middle">缺 safe terminal → BLOCKED</text>

              {/* Worker -> Idempotency Note */}
              <rect x="462" y="192" width="166" height="44" rx="7" fill="#ffffff" stroke="#5eead4" strokeWidth="1.2" />
              <text x="545" y="211" fontSize="11.5" fontWeight="700" fill="#0f766e" textAnchor="middle">写前幂等校验</text>
              <text x="545" y="227" fontSize="10.5" fill="#334155" textAnchor="middle">命中键 K → 跳过支付端</text>
              <line x1="545" y1="154" x2="545" y2="190" stroke="#0f766e" strokeWidth="1.4" strokeDasharray="3 3" />

              {/* Interactive Nodes */}
              {(
                [
                  { id: "api", x: 32, y: 62, w: 174, h: 92, title: "订单服务", sub: "POST /cancel → 202", tag: "探针: HTTP / trace_id", color: "#2563eb" },
                  { id: "mq", x: 256, y: 62, w: 166, h: 92, title: "投递层 · MQ", sub: "refund.requested", tag: "探针: 重试 / 退避 / ACK", color: "#7c3aed" },
                  { id: "worker", x: 462, y: 62, w: 166, h: 92, title: "退款 Worker", sub: "幂等消费 + 状态机", tag: "探针: 幂等表 / Span", color: "#0f766e" },
                  { id: "payment", x: 676, y: 56, w: 172, h: 82, title: "支付网关", sub: "外部真实资金副作用", tag: "超时禁止盲目重试", color: "#d97706" },
                  { id: "ledger", x: 676, y: 156, w: 172, h: 82, title: "独立账本 & 审计", sub: "refund_count <= 1", tag: "测试独立 Oracle", color: "#059669" },
                ] as const
              ).map((n) => {
                const selected = activeNode === n.id;
                return (
                  <g
                    key={n.id}
                    className="p03-svg-node"
                    onClick={() => setActiveNode(n.id)}
                    style={{ cursor: "pointer" }}
                  >
                    <rect
                      x={n.x}
                      y={n.y}
                      width={n.w}
                      height={n.h}
                      rx="9"
                      fill="#ffffff"
                      stroke={selected ? n.color : "#cbd5e1"}
                      strokeWidth={selected ? "2.4" : "1.2"}
                    />
                    <rect x={n.x} y={n.y} width={n.w} height="5" rx="2" fill={n.color} />
                    <text x={n.x + 12} y={n.y + 27} fontSize="13.5" fontWeight="750" fill="#0f172a">{n.title}</text>
                    <text x={n.x + 12} y={n.y + 46} fontSize="11.5" fill="#475569">{n.sub}</text>
                    <rect x={n.x + 10} y={n.y + n.h - 28} width={n.w - 20} height="20" rx="5" fill={selected ? "#f1f5f9" : "#f8fafc"} />
                    <text x={n.x + 16} y={n.y + n.h - 14} fontSize="10.5" fontWeight="650" fill={n.color}>{n.tag}</text>
                  </g>
                );
              })}

              {/* Bottom State Machine Track */}
              <rect x="18" y="270" width="844" height="122" rx="10" fill="#ffffff" stroke="#e2e8f0" strokeWidth="1.2" />
              <text x="34" y="294" fontSize="12" fontWeight="750" fill="#0f172a">订单状态机与非法转换护栏（测试必须验证的终态闭环）</text>

              {/* Legal flow */}
              <rect x="34" y="314" width="112" height="38" rx="19" fill="#eff6ff" stroke="#3b82f6" strokeWidth="1.5" />
              <text x="90" y="337" fontSize="12.5" fontWeight="700" fill="#1d4ed8" textAnchor="middle">PAID</text>

              <line x1="146" y1="333" x2="236" y2="333" stroke="#0f766e" strokeWidth="2" markerEnd="url(#p03-arr-teal)" />
              <text x="191" y="325" fontSize="10.5" fontWeight="600" fill="#0f766e" textAnchor="middle">202 受理</text>

              <rect x="240" y="314" width="166" height="38" rx="19" fill="#fef3c7" stroke="#f59e0b" strokeWidth="1.5" />
              <text x="323" y="337" fontSize="12.5" fontWeight="700" fill="#b45309" textAnchor="middle">CANCEL_PENDING</text>

              <line x1="406" y1="333" x2="496" y2="333" stroke="#059669" strokeWidth="2" markerEnd="url(#p03-arr-green)" />
              <text x="451" y="325" fontSize="10.5" fontWeight="600" fill="#059669" textAnchor="middle">退款+落库</text>

              <rect x="500" y="314" width="132" height="38" rx="19" fill="#ecfdf5" stroke="#059669" strokeWidth="2" />
              <text x="566" y="337" fontSize="12.5" fontWeight="700" fill="#065f46" textAnchor="middle">CANCELLED</text>

              {/* Illegal transition guard */}
              <rect x="668" y="310" width="178" height="66" rx="8" fill="#fef2f2" stroke="#fca5a5" strokeWidth="1.3" strokeDasharray="4 3" />
              <text x="757" y="331" fontSize="12" fontWeight="750" fill="#dc2626" textAnchor="middle">✕ 越权非法转换</text>
              <text x="757" y="349" fontSize="11" fontWeight="600" fill="#991b1b" textAnchor="middle">SHIPPED ↛ CANCEL</text>
              <text x="757" y="365" fontSize="10.5" fill="#b91c1c" textAnchor="middle">PRD 禁止，返回 409 且零副作用</text>

              <text x="323" y="374" fontSize="11" fill="#64748b" textAnchor="middle">中间态若卡死，必须定义超时对账 / 补偿 / safe terminal</text>
            </svg>
          </div>

          {/* Interactive Inspector Drawer */}
          <div className="p03-inspector" style={{ borderLeftColor: nodeInfo.tone }}>
            <div className="p03-inspector-head">
              <div>
                <span className="p03-tag" style={{ color: nodeInfo.tone }}>{nodeInfo.layer}</span>
                <h3>{nodeInfo.name}</h3>
                <p>{nodeInfo.role}</p>
              </div>
              <div className="p03-probes">
                <b>必查观测探针</b>
                <div>{nodeInfo.probes.map((p) => <code key={p}>{p}</code>)}</div>
              </div>
            </div>
            <div className="p03-inspector-grid">
              <div>
                <b>评审会上必须追问研发的 3 个问题</b>
                <ol>{nodeInfo.questions.map((q) => <li key={q}>{q}</li>)}</ol>
              </div>
              <div className="p03-blocker-box">
                <b>什么时候必须判 BLOCKED / 阻断</b>
                <p>{nodeInfo.blocker}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: 4 FAULT SCENARIOS SEQUENCE ==================== */}
      {mode === "faults" && (
        <div className="p03-panel">
          <div className="p03-scenario-bar" role="group" aria-label="切换故障演练场景">
            {(Object.keys(FAULT_SCENARIOS) as FaultScenarioId[]).map((id) => (
              <button
                key={id}
                type="button"
                className={scenario === id ? "active" : ""}
                onClick={() => setScenario(id)}
              >
                {FAULT_SCENARIOS[id].label}
              </button>
            ))}
          </div>

          <div className="p03-scenario-summary">
            <span className={`p03-pill tone-${faultInfo.badgeTone}`}>{faultInfo.badge}</span>
            <p>{faultInfo.summary}</p>
          </div>

          {scenario === "ack_lost" ? (
            <div className="p03-svg-frame">
              <a href="visuals/course/TD-P03.svg?v=4af9492158de" target="_blank" rel="noreferrer" aria-label="打开 ACK 丢失重投高清原图">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="visuals/course/TD-P03.svg?v=4af9492158de" alt="ACK 丢失后幂等重投跳过支付端时序图" />
              </a>
            </div>
          ) : (
            <div className="p03-svg-frame">
              <FaultScenarioSvg scenario={scenario} />
            </div>
          )}

          <div className="p03-assertions">
            <b>资深测开验收断言（四面核对，绝不只看 HTTP 200/202）</b>
            <div className="p03-assertion-grid">
              {faultInfo.assertions.map((a) => (
                <div key={a.layer} className={`p03-assert-card status-${a.status}`}>
                  <span>{a.layer}</span>
                  <p>{a.check}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 3: REQUIREMENT-DESIGN MATRIX ==================== */}
      {mode === "matrix" && (
        <div className="p03-panel">
          <div className="p03-panel-hint">
            <span>结构化审查示例</span>
            <p>对应正文第 3 节《需求—设计对齐表》：把评审结论写成机器可读字段后，点击左侧任意条目即可查看<strong>缺口、越界与阻断动作</strong>。</p>
          </div>

          <div className="p03-matrix-layout">
            <div className="p03-matrix-list">
              {MATRIX_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`p03-matrix-row ${activeMatrix === item.id ? "active" : ""}`}
                  onClick={() => setActiveMatrix(item.id)}
                >
                  <div className="p03-matrix-row-head">
                    <b>{item.field}</b>
                    <span className={`p03-pill tone-${item.tone}`}>{item.verdict}</span>
                  </div>
                  <code>{item.snippet}</code>
                </button>
              ))}
            </div>

            <div className={`p03-matrix-detail tone-${matrixInfo.tone}`}>
              <span className={`p03-pill tone-${matrixInfo.tone}`}>{matrixInfo.verdict}</span>
              <h3>{matrixInfo.title}</h3>
              <div className="p03-matrix-block">
                <b>测开诊断依据</b>
                <p>{matrixInfo.diagnosis}</p>
              </div>
              <div className="p03-matrix-block">
                <b>评审动作与准出要求</b>
                <p>{matrixInfo.action}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function FaultScenarioSvg({ scenario }: { scenario: Exclude<FaultScenarioId, "ack_lost"> }) {
  const cols = [
    { x: 100, name: "订单服务", sub: "入口" },
    { x: 270, name: "投递层 · MQ", sub: "队列 / DLQ" },
    { x: 440, name: "退款 Worker", sub: "消费者" },
    { x: 610, name: "支付端", sub: "资金副作用" },
    { x: 780, name: "账本 / 告警", sub: "独立核验" },
  ];

  return (
    <svg viewBox="0 0 880 390" width="100%" role="img" aria-label={`故障演练时序图：${scenario}`}>
      <defs>
        <marker id="fs-teal" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M1 1.5 L8.8 5 L1 8.5 Z" fill="#0f766e" />
        </marker>
        <marker id="fs-amber" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M1 1.5 L8.8 5 L1 8.5 Z" fill="#d97706" />
        </marker>
        <marker id="fs-red" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M1 1.5 L8.8 5 L1 8.5 Z" fill="#dc2626" />
        </marker>
        <marker id="fs-green" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M1 1.5 L8.8 5 L1 8.5 Z" fill="#059669" />
        </marker>
      </defs>

      <rect width="880" height="390" rx="10" fill="#f8fafc" />
      {cols.map((c) => (
        <g key={c.name}>
          <line x1={c.x} y1="74" x2={c.x} y2="366" stroke="#cbd5e1" strokeWidth="1.5" strokeDasharray="5 5" />
          <rect x={c.x - 66} y="18" width="132" height="54" rx="8" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.2" />
          <text x={c.x} y="42" fontSize="13" fontWeight="750" fill="#0f172a" textAnchor="middle">{c.name}</text>
          <text x={c.x} y="60" fontSize="11" fill="#64748b" textAnchor="middle">{c.sub}</text>
        </g>
      ))}

      {scenario === "pay_timeout" && (
        <g>
          <rect x="435" y="106" width="10" height="232" rx="3" fill="#fef3c7" stroke="#d97706" />
          <text x="355" y="114" fontSize="12" fontWeight="650" fill="#0f766e" textAnchor="middle">1. 投递退款消息 K</text>
          <line x1="270" y1="124" x2="431" y2="124" stroke="#0f766e" strokeWidth="1.8" markerEnd="url(#fs-teal)" />

          <text x="525" y="154" fontSize="12" fontWeight="650" fill="#b45309" textAnchor="middle">2. 调用执行退款 (K)</text>
          <line x1="445" y1="164" x2="606" y2="164" stroke="#d97706" strokeWidth="1.8" markerEnd="url(#fs-amber)" />

          <rect x="476" y="184" width="114" height="24" rx="12" fill="#fef2f2" stroke="#fca5a5" />
          <text x="533" y="200" fontSize="11.5" fontWeight="700" fill="#dc2626" textAnchor="middle">Read Timeout</text>
          <line x1="606" y1="216" x2="466" y2="216" stroke="#dc2626" strokeWidth="2" strokeDasharray="5 4" />
          <circle cx="460" cy="216" r="8" fill="#dc2626" />
          <text x="460" y="220" fontSize="11" fontWeight="800" fill="#ffffff" textAnchor="middle">?</text>

          <rect x="206" y="238" width="214" height="44" rx="7" fill="#fef2f2" stroke="#fca5a5" strokeWidth="1.4" />
          <text x="313" y="257" fontSize="12" fontWeight="750" fill="#b91c1c" textAnchor="middle">✕ 严禁直接重试退款</text>
          <text x="313" y="273" fontSize="10.5" fill="#991b1b" textAnchor="middle">资金可能已成功，盲目重试会双倍扣款</text>

          <text x="612" y="294" fontSize="12" fontWeight="650" fill="#059669" textAnchor="middle">3. 凭 K 查支付对账 / 独立账本</text>
          <line x1="445" y1="304" x2="774" y2="304" stroke="#059669" strokeWidth="1.8" markerEnd="url(#fs-green)" />

          <text x="612" y="334" fontSize="11.5" fontWeight="650" fill="#b45309" textAnchor="middle">未查清前保持 UNKNOWN，进入补偿对账队列</text>
          <line x1="774" y1="344" x2="449" y2="344" stroke="#d97706" strokeWidth="1.6" strokeDasharray="5 4" markerEnd="url(#fs-amber)" />
        </g>
      )}

      {scenario === "dlq_blocked" && (
        <g>
          <rect x="435" y="106" width="10" height="224" rx="3" fill="#fef2f2" stroke="#dc2626" />
          <text x="355" y="114" fontSize="12" fontWeight="650" fill="#0f766e" textAnchor="middle">1. 投递消息 K（退避重试 ×3）</text>
          <line x1="270" y1="124" x2="431" y2="124" stroke="#0f766e" strokeWidth="1.8" markerEnd="url(#fs-teal)" />

          <text x="525" y="156" fontSize="12" fontWeight="650" fill="#dc2626" textAnchor="middle">2. 连续 3 次返回 503 不可用</text>
          <line x1="445" y1="166" x2="606" y2="166" stroke="#dc2626" strokeWidth="1.8" markerEnd="url(#fs-red)" />
          <line x1="606" y1="188" x2="449" y2="188" stroke="#dc2626" strokeWidth="1.6" strokeDasharray="4 4" markerEnd="url(#fs-red)" />

          <text x="355" y="226" fontSize="12" fontWeight="700" fill="#dc2626" textAnchor="middle">3. 重试耗尽 → 转入死信队列 (DLQ)</text>
          <line x1="435" y1="236" x2="276" y2="236" stroke="#dc2626" strokeWidth="2" markerEnd="url(#fs-red)" />

          <rect x="148" y="264" width="668" height="84" rx="9" fill="#fef2f2" stroke="#f87171" strokeWidth="1.5" />
          <text x="482" y="290" fontSize="13.5" fontWeight="750" fill="#991b1b" textAnchor="middle">技术方案评审门禁：此处若缺 safe terminal，直接判 BLOCKED</text>
          <text x="482" y="314" fontSize="11.5" fill="#7f1d1d" textAnchor="middle">必须写清：① 订单是否退出 CANCEL_PENDING ② 谁收到 DLQ 告警 ③ 人工恢复 Runbook 如何验证</text>
          <text x="482" y="334" fontSize="11" fill="#b91c1c" textAnchor="middle">只写「重试 3 次失败抛异常」不是可测试方案，必须补齐 owner 与关闭证据</text>
        </g>
      )}

      {scenario === "normal" && (
        <g>
          <rect x="435" y="160" width="10" height="172" rx="3" fill="#ccfbf1" stroke="#0f766e" />
          <text x="185" y="114" fontSize="12" fontWeight="650" fill="#2563eb" textAnchor="middle">1. POST /cancel → 202</text>
          <line x1="100" y1="124" x2="266" y2="124" stroke="#0f766e" strokeWidth="1.8" strokeDasharray="5 3" markerEnd="url(#fs-teal)" />

          <text x="355" y="156" fontSize="12" fontWeight="650" fill="#0f766e" textAnchor="middle">2. 首次投递 K（带 trace_id）</text>
          <line x1="270" y1="166" x2="431" y2="166" stroke="#0f766e" strokeWidth="1.8" markerEnd="url(#fs-teal)" />

          <text x="525" y="200" fontSize="12" fontWeight="650" fill="#0f766e" textAnchor="middle">3. 执行退款 K → 成功</text>
          <line x1="445" y1="210" x2="606" y2="210" stroke="#0f766e" strokeWidth="1.8" markerEnd="url(#fs-teal)" />

          <text x="612" y="254" fontSize="12" fontWeight="650" fill="#059669" textAnchor="middle">4. 写回终态 CANCELLED + 账本 + 审计</text>
          <line x1="445" y1="264" x2="774" y2="264" stroke="#059669" strokeWidth="1.8" markerEnd="url(#fs-green)" />

          <text x="355" y="308" fontSize="12" fontWeight="650" fill="#059669" textAnchor="middle">5. 确认消费 (ACK)</text>
          <line x1="435" y1="318" x2="276" y2="318" stroke="#059669" strokeWidth="1.8" strokeDasharray="5 3" markerEnd="url(#fs-green)" />
        </g>
      )}
    </svg>
  );
}
