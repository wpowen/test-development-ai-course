/**
 * TD-M00「完整测试生命周期」总架构图 + 9 个阶段专属工程架构 SVG（同构纯函数，供 React 站与静态导出复用）。
 * 视觉体系：冷镜台（#f8fafc 点阵底、#0f172a 深墨、#0f766e 青主色、#2563eb 蓝、#059669 绿、#d97706 琥珀、#dc2626 珊瑚红）。
 */

export type LifecycleStageMeta = {
  id: string;
  stageCode: string;
  name: string;
  pageId: string;
  title: string;
  question: string;
  input: string;
  output: string;
  gate: string;
  aiRole: string;
  humanRole: string;
  svg: string;
};

const SVG_DEFS = (prefix: string) => `<defs>
  <style>
    .t{font-family:"IBM Plex Sans","PingFang SC","Microsoft YaHei","Noto Sans CJK SC",system-ui,sans-serif}
    .m{font-family:ui-monospace,"SFMono-Regular",Menlo,Consolas,monospace}
  </style>
  <pattern id="${prefix}-grid" width="20" height="20" patternUnits="userSpaceOnUse">
    <circle cx="2" cy="2" r="1" fill="#e2e8f0" opacity="0.72"/>
  </pattern>
  <marker id="${prefix}-teal" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
    <path d="M1 1.5 L8.8 5 L1 8.5 Z" fill="#0f766e"/>
  </marker>
  <marker id="${prefix}-blue" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
    <path d="M1 1.5 L8.8 5 L1 8.5 Z" fill="#2563eb"/>
  </marker>
  <marker id="${prefix}-green" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
    <path d="M1 1.5 L8.8 5 L1 8.5 Z" fill="#059669"/>
  </marker>
  <marker id="${prefix}-amber" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
    <path d="M1 1.5 L8.8 5 L1 8.5 Z" fill="#d97706"/>
  </marker>
  <marker id="${prefix}-red" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
    <path d="M1 1.5 L8.8 5 L1 8.5 Z" fill="#dc2626"/>
  </marker>
  <marker id="${prefix}-slate" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
    <path d="M1 1.5 L8.8 5 L1 8.5 Z" fill="#475569"/>
  </marker>
</defs>`;

function wrapSvg(prefix: string, w: number, h: number, label: string, body: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="${label}">
${SVG_DEFS(prefix)}
<rect width="${w}" height="${h}" rx="12" fill="#f8fafc"/>
<rect width="${w}" height="${h}" rx="12" fill="url(#${prefix}-grid)"/>
${body}
</svg>`;
}

/**
 * TD-M00 完整测试生命周期端到端总架构图（960 × 560）
 */
export const LIFECYCLE_MASTER_SVG = wrapSvg(
  "lcm",
  960,
  566,
  "完整测试生命周期端到端架构图：人类责任治理层、8 阶段工件交接主干流与 3 条阻断回流闭环",
  `
  <!-- Header -->
  <g class="t">
    <rect x="24" y="20" width="168" height="22" rx="11" fill="#ccfbf1"/>
    <text x="108" y="35" font-size="11" font-weight="700" fill="#0f766e" text-anchor="middle">TD-M00 · 端到端生命周期总架构</text>
    <text x="24" y="68" font-size="20" font-weight="750" fill="#0f172a">完整测试生命周期：从职责边界到具名发布决策</text>
    <text x="936" y="66" font-size="11.5" fill="#64748b" text-anchor="end">8 个阶段 · 9 节实战 · 每一站交接可核查工件</text>
  </g>

  <!-- Layer 1: Human Governance vs AI Boundary Bar -->
  <g class="t">
    <rect x="24" y="84" width="602" height="58" rx="9" fill="#0f172a"/>
    <text x="40" y="106" font-size="11.5" font-weight="700" fill="#5eead4">人类责任治理层（硬边界：不可外包给 AI）</text>
    <text x="40" y="128" font-size="11.5" fill="#e2e8f0">产品裁决冲突  ·  研发确认失败恢复  ·  测开独立举证  ·  发布人具名签字与豁免</text>

    <rect x="638" y="84" width="298" height="58" rx="9" fill="#f0fdfa" stroke="#5eead4" stroke-width="1.2" stroke-dasharray="4 3"/>
    <text x="654" y="106" font-size="11.5" font-weight="700" fill="#0f766e">AI 辅助沙箱边界（只产候选）</text>
    <text x="654" y="128" font-size="11.5" fill="#334155">起草契约 / 用例 / 代码 · 归集日志证据</text>
  </g>

  <!-- Row 1 Zone: 上半场 · 冻结依据与契约策略 (S0 -> S3) -->
  <g class="t">
    <rect x="24" y="158" width="912" height="148" rx="10" fill="#ffffff" stroke="#e2e8f0" stroke-width="1.2"/>
    <rect x="36" y="168" width="236" height="22" rx="6" fill="#eff6ff"/>
    <text x="48" y="183" font-size="11" font-weight="700" fill="#1d4ed8">上半场 · 冻结依据、建立契约与风险策略</text>

    <!-- S0: TD-F01 -->
    <g>
      <rect x="38" y="200" width="194" height="92" rx="8" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.2"/>
      <rect x="38" y="200" width="194" height="4.5" rx="2" fill="#475569"/>
      <text x="50" y="220" class="m" font-size="10.5" font-weight="700" fill="#475569">S0 · TD-F01</text>
      <text x="50" y="239" font-size="13.5" font-weight="750" fill="#0f172a">定位职责边界</text>
      <text x="50" y="257" font-size="11" fill="#475569">划清五方责任与 AI 权限</text>
      <rect x="48" y="266" width="174" height="19" rx="4" fill="#f1f5f9"/>
      <text x="56" y="279" font-size="10.5" font-weight="650" fill="#334155">工件：职业责任地图</text>
    </g>
    <line x1="232" y1="246" x2="262" y2="246" stroke="#2563eb" stroke-width="2" marker-end="url(#lcm-blue)"/>

    <!-- S1: TD-P01 -->
    <g>
      <rect x="266" y="200" width="194" height="92" rx="8" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.2"/>
      <rect x="266" y="200" width="194" height="4.5" rx="2" fill="#dc2626"/>
      <text x="278" y="220" class="m" font-size="10.5" font-weight="700" fill="#dc2626">S1 · TD-P01</text>
      <text x="278" y="239" font-size="13.5" font-weight="750" fill="#0f172a">冻结多源依据</text>
      <text x="278" y="257" font-size="11" fill="#475569">权威排序 · 冲突即阻断</text>
      <rect x="276" y="266" width="174" height="19" rx="4" fill="#fef2f2"/>
      <text x="284" y="279" font-size="10.5" font-weight="650" fill="#b91c1c">工件：Test Basis Pack</text>
    </g>
    <line x1="460" y1="246" x2="490" y2="246" stroke="#2563eb" stroke-width="2" marker-end="url(#lcm-blue)"/>

    <!-- S2: TD-P02 & P03 -->
    <g>
      <rect x="494" y="200" width="206" height="92" rx="8" fill="#ffffff" stroke="#0f766e" stroke-width="1.4"/>
      <rect x="494" y="200" width="206" height="4.5" rx="2" fill="#0f766e"/>
      <text x="506" y="220" class="m" font-size="10.5" font-weight="700" fill="#0f766e">S2 · TD-P02 / P03</text>
      <text x="506" y="239" font-size="13.5" font-weight="750" fill="#0f172a">需求与技术双契约</text>
      <text x="506" y="257" font-size="11" fill="#475569">状态机 · 失败恢复 · 观测探针</text>
      <rect x="504" y="266" width="186" height="19" rx="4" fill="#f0fdfa"/>
      <text x="512" y="279" font-size="10.5" font-weight="650" fill="#0f766e">工件：需求/技术契约 + 对齐表</text>
    </g>
    <line x1="700" y1="246" x2="726" y2="246" stroke="#2563eb" stroke-width="2" marker-end="url(#lcm-blue)"/>

    <!-- S3: TD-P04 -->
    <g>
      <rect x="730" y="200" width="192" height="92" rx="8" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.2"/>
      <rect x="730" y="200" width="192" height="4.5" rx="2" fill="#2563eb"/>
      <text x="742" y="220" class="m" font-size="10.5" font-weight="700" fill="#2563eb">S3 · TD-P04</text>
      <text x="742" y="239" font-size="13.5" font-weight="750" fill="#0f172a">风险分层策略</text>
      <text x="742" y="257" font-size="11" fill="#475569">单元/契约/集成/E2E/监控</text>
      <rect x="740" y="266" width="172" height="19" rx="4" fill="#eff6ff"/>
      <text x="748" y="279" font-size="10.5" font-weight="650" fill="#1d4ed8">工件：Risk Test Plan</text>
    </g>
  </g>

  <!-- Connector from S3 (Row 1 right) down and across to S4 (Row 2 left) -->
  <path d="M826 292 V315 H135 V332" fill="none" stroke="#0f766e" stroke-width="2" marker-end="url(#lcm-teal)"/>
  <rect x="386" y="305" width="192" height="19" rx="9" fill="#ccfbf1"/>
  <text x="482" y="318" class="t" font-size="10.5" font-weight="700" fill="#0f766e" text-anchor="middle">带风险优先级进入下半场验证</text>

  <!-- Row 2 Zone: 下半场 · 独立判据、执行归因与发布治理 (S4 -> S7) -->
  <g class="t">
    <rect x="24" y="336" width="912" height="148" rx="10" fill="#ffffff" stroke="#e2e8f0" stroke-width="1.2"/>
    <rect x="36" y="346" width="248" height="22" rx="6" fill="#ecfdf5"/>
    <text x="48" y="361" font-size="11" font-weight="700" fill="#065f46">下半场 · 独立判据、自动化执行与发布治理</text>

    <!-- S4: TD-P05 -->
    <g>
      <rect x="38" y="378" width="194" height="92" rx="8" fill="#ffffff" stroke="#059669" stroke-width="1.4"/>
      <rect x="38" y="378" width="194" height="4.5" rx="2" fill="#059669"/>
      <text x="50" y="398" class="m" font-size="10.5" font-weight="700" fill="#059669">S4 · TD-P05</text>
      <text x="50" y="417" font-size="13.5" font-weight="750" fill="#0f172a">固定独立判据</text>
      <text x="50" y="435" font-size="11" fill="#475569">防自证假绿 · 四面断言</text>
      <rect x="48" y="444" width="174" height="19" rx="4" fill="#ecfdf5"/>
      <text x="56" y="457" font-size="10.5" font-weight="650" fill="#065f46">工件：Oracle + Test Pkg</text>
    </g>
    <line x1="232" y1="424" x2="262" y2="424" stroke="#059669" stroke-width="2" marker-end="url(#lcm-green)"/>

    <!-- S5: TD-P06 -->
    <g>
      <rect x="266" y="378" width="194" height="92" rx="8" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.2"/>
      <rect x="266" y="378" width="194" height="4.5" rx="2" fill="#0f766e"/>
      <text x="278" y="398" class="m" font-size="10.5" font-weight="700" fill="#0f766e">S5 · TD-P06</text>
      <text x="278" y="417" font-size="13.5" font-weight="750" fill="#0f172a">安全接入自动化</text>
      <text x="278" y="435" font-size="11" fill="#475569">适配器解耦 · 禁吞异常</text>
      <rect x="276" y="444" width="174" height="19" rx="4" fill="#f0fdfa"/>
      <text x="284" y="457" font-size="10.5" font-weight="650" fill="#0f766e">工件：Adapter + 追溯索引</text>
    </g>
    <line x1="460" y1="424" x2="490" y2="424" stroke="#059669" stroke-width="2" marker-end="url(#lcm-green)"/>

    <!-- S6: TD-P07 -->
    <g>
      <rect x="494" y="378" width="206" height="92" rx="8" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.2"/>
      <rect x="494" y="378" width="206" height="4.5" rx="2" fill="#d97706"/>
      <text x="506" y="398" class="m" font-size="10.5" font-weight="700" fill="#b45309">S6 · TD-P07</text>
      <text x="506" y="417" font-size="13.5" font-weight="750" fill="#0f172a">执行留证与五层归因</text>
      <text x="506" y="435" font-size="11" fill="#475569">冻结版本 · 缺证据标 UNKNOWN</text>
      <rect x="504" y="444" width="186" height="19" rx="4" fill="#fffbeb"/>
      <text x="512" y="457" font-size="10.5" font-weight="650" fill="#92400e">工件：Run Manifest + 归因单</text>
    </g>
    <line x1="700" y1="424" x2="726" y2="424" stroke="#059669" stroke-width="2" marker-end="url(#lcm-green)"/>

    <!-- S7: TD-P08 -->
    <g>
      <rect x="730" y="378" width="192" height="92" rx="8" fill="#ffffff" stroke="#059669" stroke-width="1.6"/>
      <rect x="730" y="378" width="192" height="4.5" rx="2" fill="#0f172a"/>
      <text x="742" y="398" class="m" font-size="10.5" font-weight="700" fill="#0f172a">S7 · TD-P08</text>
      <text x="742" y="417" font-size="13.5" font-weight="750" fill="#0f172a">变更回归与发布</text>
      <text x="742" y="435" font-size="11" fill="#475569">影响传播 · 旧 PASS 废止</text>
      <rect x="740" y="444" width="172" height="19" rx="4" fill="#0f172a"/>
      <text x="748" y="457" font-size="10.5" font-weight="650" fill="#5eead4">工件：发布证据包 + 签字</text>
    </g>
  </g>

  <!-- Layer 3: Three Hard Feedback & Blocking Loops -->
  <g class="t">
    <rect x="24" y="498" width="294" height="48" rx="8" fill="#fef2f2" stroke="#fca5a5" stroke-width="1.2"/>
    <text x="38" y="518" font-size="11.5" font-weight="700" fill="#b91c1c">↺ 阻断环 1：上游冲突 / 缺口未决</text>
    <text x="38" y="536" font-size="10.5" fill="#7f1d1d">S1 冲突或 S2 缺安全终态 → BLOCKED 禁下游</text>

    <rect x="333" y="498" width="294" height="48" rx="8" fill="#fffbeb" stroke="#fcd34d" stroke-width="1.2"/>
    <text x="347" y="518" font-size="11.5" font-weight="700" fill="#92400e">↺ 阻断环 2：假绿与自证判据拦截</text>
    <text x="347" y="536" font-size="10.5" fill="#78350f">S4/S5 变异存活或吞异常 → 打回重写 Oracle</text>

    <rect x="642" y="498" width="294" height="48" rx="8" fill="#f0fdfa" stroke="#5eead4" stroke-width="1.2"/>
    <text x="656" y="518" font-size="11.5" font-weight="700" fill="#0f766e">↺ 回归闭环 3：变更沿血缘传播</text>
    <text x="656" y="536" font-size="10.5" fill="#115e59">S7 变更 Diff → 旧 PASS 标 STALE → 精准重跑</text>
  </g>
`
);

/**
 * 9 个课页（TD-F01 + TD-P01..TD-P08）专属阶段架构图
 */
export const LIFECYCLE_STAGE_ARCHITECTURES: LifecycleStageMeta[] = [
  {
    id: "TD-F01",
    stageCode: "S0",
    name: "定位职责边界",
    pageId: "TD-F01",
    title: "研发测试全链路人机权限边界架构",
    question: "在需求到发布的整条链路上，AI 能做哪些、哪些责任必须锁死在人类角色手中？",
    input: "研发流程、组织角色分工与 AI 工具接入点",
    output: "《测开职业责任地图》与《人机权限边界清单》",
    gate: "缺少独立判据或发布签字责任人时，禁止把 AI 输出直接当放行依据。",
    aiRole: "起草用例/脚本候选、整理文档差异、归集测试证据与日志摘要",
    humanRole: "产品裁决业务规则 · 研发确认技术方案 · 测开独立举证 · 发布人签字放行",
    svg: wrapSvg(
      "f01",
      920,
      360,
      "TD-F01 研发测试人机权限边界架构图",
      `
      <g class="t">
        <text x="24" y="34" font-size="16" font-weight="750" fill="#0f172a">研发测试全链路：五方人类责任域 vs AI 辅助沙箱边界</text>
        <!-- Human Accountability Band -->
        <rect x="24" y="50" width="872" height="148" rx="10" fill="#ffffff" stroke="#0f172a" stroke-width="1.4"/>
        <rect x="36" y="60" width="240" height="22" rx="6" fill="#0f172a"/>
        <text x="48" y="75" font-size="11" font-weight="700" fill="#5eead4">人类独占责任域（具名签字 · 不可替代）</text>

        ${[
          { x: 38, title: "产品 / 业务", role: "裁决需求规则与例外", out: "获批 PRD 规则", c: "#2563eb" },
          { x: 208, title: "研发 / 架构", role: "解释接口状态与恢复", out: "带版本技术方案", c: "#475569" },
          { x: 378, title: "测试开发", role: "核对独立判据与举证", out: "可复现风险证据", c: "#0f766e" },
          { x: 548, title: "发布负责人", role: "具名放行或接受例外", out: "放行与豁免签字", c: "#dc2626" },
          { x: 718, title: "运行 / SRE", role: "准备回滚与线上应急", out: "可执行恢复预案", c: "#d97706" },
        ]
          .map(
            (n) => `
          <rect x="${n.x}" y="94" width="160" height="90" rx="8" fill="#f8fafc" stroke="#cbd5e1"/>
          <rect x="${n.x}" y="94" width="160" height="4" rx="2" fill="${n.c}"/>
          <text x="${n.x + 12}" y="116" font-size="13" font-weight="750" fill="#0f172a">${n.title}</text>
          <text x="${n.x + 12}" y="136" font-size="11" fill="#475569">${n.role}</text>
          <rect x="${n.x + 10}" y="152" width="140" height="22" rx="4" fill="#ffffff" stroke="#e2e8f0"/>
          <text x="${n.x + 18}" y="167" font-size="10.5" font-weight="650" fill="${n.c}">${n.out}</text>`
          )
          .join("")}

        <!-- Guardrail divider -->
        <line x1="24" y1="220" x2="896" y2="220" stroke="#dc2626" stroke-width="1.8" stroke-dasharray="6 4"/>
        <rect x="312" y="208" width="296" height="24" rx="12" fill="#fef2f2" stroke="#fca5a5"/>
        <text x="460" y="224" font-size="11.5" font-weight="700" fill="#b91c1c" text-anchor="middle">✕ 硬边界：AI 禁止裁决冲突 / 自证 Oracle / 代签放行</text>

        <!-- AI Sandbox Band -->
        <rect x="24" y="244" width="872" height="96" rx="10" fill="#f0fdfa" stroke="#5eead4" stroke-width="1.3" stroke-dasharray="5 4"/>
        <text x="40" y="268" font-size="12" font-weight="750" fill="#0f766e">AI 提效辅助区（受控输入 · 产出候选项供人类复核）</text>
        ${[
          { x: 40, t: "起草需求与契约结构", s: "从 PRD 提取字段，缺出处标 UNKNOWN" },
          { x: 326, t: "生成测试包与代码骨架", s: "必须绑定独立 Oracle，由 CR/变异校验" },
          { x: 612, t: "归集运行日志与影响集", s: "按追溯链聚合证据，不替代原始日志" },
        ]
          .map(
            (a) => `
          <rect x="${a.x}" y="280" width="268" height="46" rx="7" fill="#ffffff" stroke="#99f6e4"/>
          <text x="${a.x + 12}" y="299" font-size="12" font-weight="700" fill="#0f172a">${a.t}</text>
          <text x="${a.x + 12}" y="317" font-size="10.5" fill="#475569">${a.s}</text>`
          )
          .join("")}
      </g>`
    ),
  },
  {
    id: "TD-P01",
    stageCode: "S1",
    name: "冻结多源依据",
    pageId: "TD-P01",
    title: "多源依据冻结与跨文档冲突阻断架构",
    question: "PRD、技术方案、OpenAPI 互相矛盾时，依据冻结流水线如何拦截冲突并生成唯一基线？",
    input: "PRD-v3、TECH-a13f、OpenAPI-v7 与群聊补充记录",
    output: "《测试依据包（Test Basis Pack，带 Hash）》与冲突裁决记录",
    gate: "检测到权威冲突（SOURCE_CONFLICT）立即 BLOCKED，严禁让 AI 自动折中合并。",
    aiRole: "逐段抽取规则与出处锚点，比对跨文档矛盾点并列出冲突清单",
    humanRole: "具名业务/架构负责人书面裁决冲突并批准新版基线",
    svg: wrapSvg(
      "p01",
      920,
      366,
      "TD-P01 多源依据冻结与冲突阻断架构图",
      `
      <g class="t">
        <text x="24" y="34" font-size="16" font-weight="750" fill="#0f172a">多源依据冻结：权威优先级 → 冲突阻断闸门 → 唯一 Basis Hash</text>

        <!-- Left: 3 Sources -->
        <rect x="24" y="54" width="212" height="286" rx="10" fill="#ffffff" stroke="#cbd5e1"/>
        <text x="38" y="78" font-size="12" font-weight="750" fill="#2563eb">1. 原始多源输入（带版本）</text>
        <rect x="38" y="94" width="184" height="64" rx="7" fill="#eff6ff" stroke="#93c5fd"/>
        <text x="50" y="114" font-size="12" font-weight="750" fill="#1d4ed8">PRD-v3#R17（业务权威）</text>
        <text x="50" y="134" font-size="11" fill="#334155">已发货 (SHIPPED) 禁止取消</text>
        <text x="50" y="150" class="m" font-size="10" fill="#64748b">owner: product-owner</text>

        <rect x="38" y="172" width="184" height="64" rx="7" fill="#fef2f2" stroke="#fca5a5"/>
        <text x="50" y="192" font-size="12" font-weight="750" fill="#b91c1c">TECH-a13f#S04（旧设计）</text>
        <text x="50" y="212" font-size="11" fill="#7f1d1d">仍允许 SHIPPED 触发退款</text>
        <text x="50" y="228" class="m" font-size="10" fill="#991b1b">⚠ 与 PRD-v3 规则相反</text>

        <rect x="38" y="250" width="184" height="64" rx="7" fill="#f8fafc" stroke="#cbd5e1"/>
        <text x="50" y="270" font-size="12" font-weight="750" fill="#334155">OpenAPI-v7#/cancel</text>
        <text x="50" y="290" font-size="11" fill="#475569">仅声明 202 / 409 接口表面</text>
        <text x="50" y="306" class="m" font-size="10" fill="#64748b">不裁决业务规则语义</text>

        <line x1="236" y1="196" x2="274" y2="196" stroke="#2563eb" stroke-width="2" marker-end="url(#p01-blue)"/>

        <!-- Middle: Conflict Gate -->
        <rect x="278" y="54" width="320" height="286" rx="10" fill="#ffffff" stroke="#dc2626" stroke-width="1.5"/>
        <rect x="278" y="54" width="320" height="5" rx="2" fill="#dc2626"/>
        <text x="294" y="80" font-size="12.5" font-weight="750" fill="#b91c1c">2. 冲突检测与冻结闸门</text>

        <rect x="294" y="96" width="288" height="64" rx="7" fill="#f8fafc" stroke="#e2e8f0"/>
        <text x="306" y="116" font-size="12" font-weight="700" fill="#0f172a">建立 Source Manifest 索引</text>
        <text x="306" y="136" font-size="11" fill="#475569">绑定每份文档的 owner、版本号、hash 与生效期</text>
        <text x="306" y="152" font-size="10.5" fill="#64748b">禁止把群聊口头结论直接当需求事实</text>

        <rect x="294" y="176" width="288" height="72" rx="7" fill="#fef2f2" stroke="#fca5a5"/>
        <text x="306" y="197" font-size="12" font-weight="750" fill="#dc2626">发现矛盾 → 触发 SOURCE_CONFLICT</text>
        <text x="306" y="216" font-size="11" fill="#7f1d1d">双向保留双方出处锚点，设置状态 BLOCKED</text>
        <text x="306" y="234" font-size="11" font-weight="700" fill="#b91c1c">严禁 AI 按“更合理”自行合并！</text>

        <rect x="294" y="262" width="288" height="62" rx="7" fill="#fffbeb" stroke="#fcd34d"/>
        <text x="306" y="283" font-size="12" font-weight="700" fill="#92400e">具名负责人书面裁决</text>
        <text x="306" y="303" font-size="11" fill="#78350f">产品 owner 确认采用 PRD-v3，架构更新设计</text>

        <line x1="598" y1="196" x2="636" y2="196" stroke="#059669" stroke-width="2" marker-end="url(#p01-green)"/>

        <!-- Right: Frozen Basis Pack -->
        <rect x="640" y="54" width="256" height="286" rx="10" fill="#f0fdf9" stroke="#059669" stroke-width="1.5"/>
        <rect x="640" y="54" width="256" height="5" rx="2" fill="#059669"/>
        <text x="656" y="80" font-size="12.5" font-weight="750" fill="#065f46">3. 冻结出口：Test Basis Pack</text>

        <rect x="656" y="98" width="224" height="64" rx="7" fill="#ffffff" stroke="#a7f3d0"/>
        <text x="668" y="119" font-size="12" font-weight="700" fill="#0f172a">唯一基线摘要 (Basis Hash)</text>
        <text x="668" y="139" font-size="11" fill="#475569">下游契约、用例、报告全部绑定此 Hash</text>

        <rect x="656" y="176" width="224" height="64" rx="7" fill="#ffffff" stroke="#a7f3d0"/>
        <text x="668" y="197" font-size="12" font-weight="700" fill="#0f172a">冲突裁决留痕</text>
        <text x="668" y="217" font-size="11" fill="#475569">保留原冲突记录与裁决人签字版本</text>

        <rect x="656" y="254" width="224" height="66" rx="7" fill="#0f172a"/>
        <text x="668" y="275" font-size="12" font-weight="700" fill="#5eead4">旧收据自动失效机制</text>
        <text x="668" y="295" font-size="11" fill="#e2e8f0">裁决产生新 Hash → 旧 PASS 标 STALE</text>
        <text x="668" y="311" font-size="10.5" fill="#94a3b8">放行进入 TD-P02 需求契约拆解</text>
      </g>`
    ),
  },
  {
    id: "TD-P02",
    stageCode: "S2a",
    name: "结构化需求契约",
    pageId: "TD-P02",
    title: "自然语言 PRD 到可执行需求契约的双门禁架构",
    question: "JSON 格式完全合法时，为什么依然可能是坏契约？需要经过哪两道门禁？",
    input: "已冻结的 Test Basis Pack（PRD-v3#R17 等原文）",
    output: "《结构化需求契约表（Requirement Contract）》与未知项清单",
    gate: "格式门禁（JSON Schema）通过 ≠ 业务语义通过；无来源猜测字段一律标 UNKNOWN 并阻断依赖门禁。",
    aiRole: "从 PRD 抽取 6 维契约候选字段并附原文锚点",
    humanRole: "逐字段核对出处、删除模型臆造阈值、确认未知项责任人",
    svg: wrapSvg(
      "p02",
      920,
      366,
      "TD-P02 需求契约双门禁校验架构图",
      `
      <g class="t">
        <text x="24" y="34" font-size="16" font-weight="750" fill="#0f172a">需求契约架构：6 维字段提取 → 格式/语义双门禁 → 下游测试消费</text>

        <!-- Stage 1: Extract 6 fields -->
        <rect x="24" y="56" width="248" height="284" rx="10" fill="#ffffff" stroke="#cbd5e1"/>
        <text x="38" y="80" font-size="12.5" font-weight="750" fill="#0f766e">1. 拆解 6 维结构化字段</text>
        ${[
          ["actors", "BUYER（权限主体）"],
          ["preconditions", "PAID + NOT_SHIPPED"],
          ["states", "PAID → PENDING → CANCELLED"],
          ["side_effects", "refund.requested 事件"],
          ["invariants", "refund_count <= 1"],
          ["unknowns", "refund_timeout_hours: 未知"],
        ]
          .map(
            ([k, v], i) => `
          <rect x="38" y="${94 + i * 39}" width="220" height="32" rx="6" fill="${i === 5 ? "#fef2f2" : "#f8fafc"}" stroke="${i === 5 ? "#fca5a5" : "#e2e8f0"}"/>
          <text x="48" y="${114 + i * 39}" class="m" font-size="10.5" font-weight="700" fill="${i === 5 ? "#dc2626" : "#0f766e"}">${k}</text>
          <text x="136" y="${114 + i * 39}" font-size="10.5" fill="#334155">${v}</text>`
          )
          .join("")}

        <line x1="272" y1="198" x2="306" y2="198" stroke="#0f766e" stroke-width="2" marker-end="url(#p02-teal)"/>

        <!-- Stage 2: Dual Gates -->
        <rect x="310" y="56" width="308" height="284" rx="10" fill="#ffffff" stroke="#dc2626" stroke-width="1.4"/>
        <text x="326" y="80" font-size="12.5" font-weight="750" fill="#0f172a">2. 双门禁校验（缺一不可）</text>

        <rect x="326" y="96" width="276" height="84" rx="8" fill="#eff6ff" stroke="#93c5fd"/>
        <text x="338" y="117" font-size="12" font-weight="750" fill="#1d4ed8">门禁 A · 结构校验（JSON Schema）</text>
        <text x="338" y="137" font-size="11" fill="#334155">只检查必填项、枚举值与数据类型</text>
        <text x="338" y="156" font-size="11" fill="#1e40af">⚠ 即使填入臆造值 24 小时，此门也会绿！</text>
        <text x="338" y="172" font-size="10.5" fill="#64748b">结构合法 ≠ 业务正确</text>

        <line x1="464" y1="180" x2="464" y2="206" stroke="#dc2626" stroke-width="2" marker-end="url(#p02-red)"/>

        <rect x="326" y="210" width="276" height="112" rx="8" fill="#fef2f2" stroke="#fca5a5"/>
        <text x="338" y="232" font-size="12" font-weight="750" fill="#dc2626">门禁 B · 来源与语义校验（硬阻断）</text>
        <text x="338" y="252" font-size="11" fill="#7f1d1d">逐字段回查 PRD 原文锚点（source_ref）</text>
        <text x="338" y="271" font-size="11" fill="#7f1d1d">• PRD 未给退款时限 → 严禁填 24，标 UNKNOWN</text>
        <text x="338" y="290" font-size="11" fill="#7f1d1d">• 依赖该时限的性能门禁 → 标 BLOCKED</text>
        <text x="338" y="309" font-size="11" font-weight="700" fill="#b91c1c">→ 退回产品 owner 补齐权威依据</text>

        <line x1="618" y1="198" x2="652" y2="198" stroke="#059669" stroke-width="2" marker-end="url(#p02-green)"/>

        <!-- Stage 3: Downstream Consumers -->
        <rect x="656" y="56" width="240" height="284" rx="10" fill="#f0fdf9" stroke="#059669" stroke-width="1.4"/>
        <text x="670" y="80" font-size="12.5" font-weight="750" fill="#065f46">3. 下游测试精准消费</text>
        ${[
          ["actors", "驱动非本人 403 越权用例"],
          ["states", "驱动合法与非法状态机测试"],
          ["invariants", "驱动独立账本与属性断言"],
          ["side_effects", "驱动消息幂等与重放测试"],
          ["unknowns", "驱动评审待办与门禁阻断"],
        ]
          .map(
            ([k, d], i) => `
          <rect x="670" y="${96 + i * 46}" width="212" height="38" rx="6" fill="#ffffff" stroke="#a7f3d0"/>
          <text x="680" y="${113 + i * 46}" class="m" font-size="10.5" font-weight="700" fill="#059669">${k}</text>
          <text x="680" y="${128 + i * 46}" font-size="10.5" fill="#334155">${d}</text>`
          )
          .join("")}
      </g>`
    ),
  },
  {
    id: "TD-P03",
    stageCode: "S2b",
    name: "技术方案与可观测契约",
    pageId: "TD-P03",
    title: "技术方案可观测剖面与异步失败恢复架构",
    question: "接口返回 202 后，退款链路经过哪些异步边界、状态跃迁与故障恢复检查点？",
    input: "Requirement Contract、架构设计、OpenAPI 与事件 Schema",
    output: "《技术方案评审检查表》与《需求—设计对齐与阻塞问题单》",
    gate: "缺幂等键、缺死信安全终态或异步断链缺 trace_id → 评审直接 BLOCKED。",
    aiRole: "按 6 维拆解技术文档初稿并标出疑似缺口与越界实现",
    humanRole: "追问 ACK 丢失/超时/死信恢复，推动研发 owner 书面关闭阻塞单",
    svg: wrapSvg(
      "p03s",
      920,
      360,
      "TD-P03 订单取消与异步退款可观测架构图",
      `
      <g class="t">
        <text x="24" y="34" font-size="16" font-weight="750" fill="#0f172a">技术方案评审剖面：同步受理 ≠ 业务完成，必须画清异步失败与独立账本</text>
        <!-- Zones -->
        <rect x="24" y="52" width="196" height="178" rx="9" fill="#ffffff" stroke="#cbd5e1"/>
        <text x="36" y="72" font-size="11.5" font-weight="700" fill="#2563eb">同步受理区 (202)</text>
        <rect x="36" y="88" width="172" height="72" rx="7" fill="#eff6ff" stroke="#93c5fd"/>
        <text x="48" y="110" font-size="13" font-weight="750" fill="#0f172a">订单服务</text>
        <text x="48" y="128" font-size="11" fill="#475569">POST /cancel → 202</text>
        <text x="48" y="146" class="m" font-size="10" fill="#1d4ed8">探针: HTTP / trace_id</text>
        <text x="36" y="190" font-size="10.5" fill="#64748b">仅表示受理，切入中间态</text>
        <text x="36" y="208" class="m" font-size="10.5" font-weight="700" fill="#b45309">CANCEL_PENDING</text>

        <rect x="236" y="52" width="424" height="178" rx="9" fill="#f0fdfa" stroke="#5eead4" stroke-dasharray="5 4"/>
        <text x="250" y="72" font-size="11.5" font-weight="700" fill="#0f766e">异步执行与失败恢复区（幂等 · 重试 · 死信）</text>
        <rect x="250" y="88" width="176" height="72" rx="7" fill="#ffffff" stroke="#cbd5e1"/>
        <text x="262" y="110" font-size="13" font-weight="750" fill="#0f172a">投递层 · MQ</text>
        <text x="262" y="128" font-size="11" fill="#475569">至少一次投递 · 携带 K</text>
        <text x="262" y="146" class="m" font-size="10" fill="#7c3aed">探针: 退避 / ACK / DLQ</text>

        <rect x="466" y="88" width="180" height="72" rx="7" fill="#ffffff" stroke="#0f766e" stroke-width="1.4"/>
        <text x="478" y="110" font-size="13" font-weight="750" fill="#0f172a">退款 Worker</text>
        <text x="478" y="128" font-size="11" fill="#475569">写前查键 K 命中则跳过</text>
        <text x="478" y="146" class="m" font-size="10" fill="#0f766e">探针: 幂等表 / Span</text>

        <rect x="250" y="174" width="176" height="44" rx="6" fill="#fef2f2" stroke="#fca5a5"/>
        <text x="338" y="193" font-size="11" font-weight="700" fill="#b91c1c" text-anchor="middle">死信队列 (DLQ)</text>
        <text x="338" y="209" font-size="10" fill="#7f1d1d" text-anchor="middle">缺 safe terminal → BLOCKED</text>

        <rect x="466" y="174" width="180" height="44" rx="6" fill="#ecfdf5" stroke="#6ee7b7"/>
        <text x="556" y="193" font-size="11" font-weight="700" fill="#065f46" text-anchor="middle">ACK 丢失重投保护</text>
        <text x="556" y="209" font-size="10" fill="#047857" text-anchor="middle">命中已成功记录 → 跳过支付端</text>

        <rect x="676" y="52" width="220" height="178" rx="9" fill="#fffbeb" stroke="#fde68a"/>
        <text x="690" y="72" font-size="11.5" font-weight="700" fill="#b45309">外部资金与独立核验层</text>
        <rect x="690" y="84" width="192" height="62" rx="7" fill="#ffffff" stroke="#fcd34d"/>
        <text x="702" y="104" font-size="12.5" font-weight="750" fill="#0f172a">支付网关（资金副作用）</text>
        <text x="702" y="122" font-size="10.5" fill="#b91c1c">超时结果未知 → 先对账禁盲重试</text>

        <rect x="690" y="156" width="192" height="62" rx="7" fill="#ecfdf5" stroke="#059669"/>
        <text x="702" y="176" font-size="12.5" font-weight="750" fill="#065f46">独立业务账本 &amp; 审计</text>
        <text x="702" y="194" class="m" font-size="10.5" font-weight="700" fill="#047857">refund_count &lt;= 1</text>
        <text x="702" y="209" font-size="10" fill="#334155">不轻信接口 200/202，独立读回</text>

        <!-- Arrows -->
        <line x1="208" y1="124" x2="246" y2="124" stroke="#475569" stroke-width="1.8" marker-end="url(#p03s-slate)"/>
        <line x1="426" y1="124" x2="462" y2="124" stroke="#0f766e" stroke-width="1.8" marker-end="url(#p03s-teal)"/>
        <line x1="646" y1="114" x2="686" y2="114" stroke="#d97706" stroke-width="1.8" marker-end="url(#p03s-amber)"/>
        <path d="M646 138 C666 138 666 186 686 186" fill="none" stroke="#059669" stroke-width="1.8" stroke-dasharray="4 3" marker-end="url(#p03s-green)"/>

        <!-- Bottom State Machine -->
        <rect x="24" y="246" width="872" height="94" rx="9" fill="#ffffff" stroke="#e2e8f0"/>
        <text x="40" y="268" font-size="12" font-weight="750" fill="#0f172a">订单状态机与非法转换拦截（必须落入契约测试）</text>
        <rect x="40" y="284" width="110" height="36" rx="18" fill="#eff6ff" stroke="#3b82f6" stroke-width="1.5"/>
        <text x="95" y="306" font-size="12" font-weight="700" fill="#1d4ed8" text-anchor="middle">PAID</text>
        <line x1="150" y1="302" x2="238" y2="302" stroke="#0f766e" stroke-width="2" marker-end="url(#p03s-teal)"/>
        <text x="194" y="294" font-size="10.5" fill="#0f766e" text-anchor="middle">202 受理</text>

        <rect x="242" y="284" width="160" height="36" rx="18" fill="#fef3c7" stroke="#f59e0b" stroke-width="1.5"/>
        <text x="322" y="306" font-size="12" font-weight="700" fill="#b45309" text-anchor="middle">CANCEL_PENDING</text>
        <line x1="402" y1="302" x2="490" y2="302" stroke="#059669" stroke-width="2" marker-end="url(#p03s-green)"/>
        <text x="446" y="294" font-size="10.5" fill="#059669" text-anchor="middle">落库+对账</text>

        <rect x="494" y="284" width="130" height="36" rx="18" fill="#ecfdf5" stroke="#059669" stroke-width="2"/>
        <text x="559" y="306" font-size="12" font-weight="700" fill="#065f46" text-anchor="middle">CANCELLED</text>

        <rect x="658" y="276" width="222" height="50" rx="8" fill="#fef2f2" stroke="#fca5a5" stroke-dasharray="4 3"/>
        <text x="769" y="297" font-size="11.5" font-weight="750" fill="#dc2626" text-anchor="middle">✕ SHIPPED ↛ CANCEL</text>
        <text x="769" y="315" font-size="10.5" fill="#991b1b" text-anchor="middle">PRD 禁止，返回 409 且零副作用</text>
      </g>`
    ),
  },
  {
    id: "TD-P04",
    stageCode: "S3",
    name: "风险分层策略",
    pageId: "TD-P04",
    title: "风险驱动的测试分层路由架构",
    question: "排期有限时，如何按失败代价把不同风险精准分配到最低且最有效的测试层？",
    input: "Requirement Contract、Technical Contract 与历史缺陷分布",
    output: "《风险驱动测试策略表（Risk Test Plan）》与残余风险签收单",
    gate: "高损失风险缺少对应测试层、线上监控或残余风险 owner 时，策略准出 BLOCKED。",
    aiRole: "根据契约与历史缺陷生成候选风险清单和分层建议",
    humanRole: "合并定级、决定测试取舍、记录拒绝 E2E 的理由并锁定残余风险负责人",
    svg: wrapSvg(
      "p04",
      920,
      366,
      "TD-P04 风险驱动测试分层路由架构图",
      `
      <g class="t">
        <text x="24" y="34" font-size="16" font-weight="750" fill="#0f172a">风险驱动测试分层：按失败机制精准路由，拒绝把所有风险硬堆进 E2E</text>

        <!-- Left: 4 Risk Buckets -->
        <rect x="24" y="54" width="246" height="288" rx="10" fill="#ffffff" stroke="#cbd5e1"/>
        <text x="38" y="78" font-size="12.5" font-weight="750" fill="#dc2626">1. 按失败代价定级风险</text>
        ${[
          { t: "资金与重复退款", d: "并发/重投产生双倍扣款", c: "#dc2626", bg: "#fef2f2" },
          { t: "权限与非法状态", d: "已发货或非本人越权取消", c: "#d97706", bg: "#fffbeb" },
          { t: "接口与事件兼容", d: "409/422 字段变更破坏调用方", c: "#2563eb", bg: "#eff6ff" },
          { t: "核心用户主旅程", d: "买家从取消到账务可见闭环", c: "#0f766e", bg: "#f0fdfa" },
        ]
          .map(
            (r, i) => `
          <rect x="38" y="${92 + i * 60}" width="218" height="50" rx="7" fill="${r.bg}" stroke="${r.c}" stroke-opacity="0.45"/>
          <text x="50" y="${113 + i * 60}" font-size="12" font-weight="750" fill="${r.c}">${r.t}</text>
          <text x="50" y="${131 + i * 60}" font-size="10.5" fill="#334155">${r.d}</text>`
          )
          .join("")}

        <!-- Middle: Test Layer Routing -->
        <rect x="304" y="54" width="356" height="288" rx="10" fill="#ffffff" stroke="#0f766e" stroke-width="1.4"/>
        <text x="320" y="78" font-size="12.5" font-weight="750" fill="#0f766e">2. 精准路由到最低有效验证层</text>
        ${[
          { y: 92, layer: "单元 / 属性层", what: "状态机、权限矩阵、金额边界与不变量", why: "毫秒级反馈" },
          { y: 152, layer: "契约测试层", what: "OpenAPI 错误码、事件 Schema 与版本兼容", why: "隔离上下游" },
          { y: 212, layer: "服务集成 / 故障注入", what: "数据库事务、MQ 重投、支付超时与对账", why: "覆盖真实副作用" },
          { y: 272, layer: "少量 E2E 冒烟", what: "仅覆盖端到端关键旅程，不穷举异常组合", why: "避免慢且脆" },
        ]
          .map(
            (l) => `
          <rect x="320" y="${l.y}" width="324" height="50" rx="7" fill="#f8fafc" stroke="#cbd5e1"/>
          <text x="332" y="${l.y + 20}" font-size="12" font-weight="750" fill="#0f172a">${l.layer}</text>
          <rect x="546" y="${l.y + 7}" width="86" height="18" rx="9" fill="#ccfbf1"/>
          <text x="589" y="${l.y + 19}" font-size="10" font-weight="700" fill="#0f766e" text-anchor="middle">${l.why}</text>
          <text x="332" y="${l.y + 39}" font-size="10.5" fill="#475569">${l.what}</text>`
          )
          .join("")}

        <!-- Routing Arrows -->
        <line x1="270" y1="117" x2="300" y2="236" stroke="#dc2626" stroke-width="1.7" marker-end="url(#p04-red)"/>
        <line x1="270" y1="177" x2="300" y2="117" stroke="#d97706" stroke-width="1.7" marker-end="url(#p04-amber)"/>
        <line x1="270" y1="237" x2="300" y2="177" stroke="#2563eb" stroke-width="1.7" marker-end="url(#p04-blue)"/>
        <line x1="270" y1="297" x2="300" y2="297" stroke="#0f766e" stroke-width="1.7" marker-end="url(#p04-teal)"/>

        <line x1="660" y1="198" x2="692" y2="198" stroke="#059669" stroke-width="2" marker-end="url(#p04-green)"/>

        <!-- Right: Monitoring & Residual Risk Owner -->
        <rect x="696" y="54" width="200" height="288" rx="10" fill="#0f172a"/>
        <text x="712" y="80" font-size="12.5" font-weight="750" fill="#5eead4">3. 兜底防线与策略准出</text>

        <rect x="712" y="98" width="168" height="72" rx="7" fill="#1e293b" stroke="#334155"/>
        <text x="724" y="119" font-size="12" font-weight="700" fill="#ffffff">生产监控兜底</text>
        <text x="724" y="138" font-size="10.5" fill="#cbd5e1">重复退款拦截告警</text>
        <text x="724" y="155" font-size="10.5" fill="#cbd5e1">CANCEL_PENDING 超时</text>

        <rect x="712" y="184" width="168" height="68" rx="7" fill="#1e293b" stroke="#334155"/>
        <text x="724" y="205" font-size="12" font-weight="700" fill="#fde68a">明确记录“拒绝了什么”</text>
        <text x="724" y="224" font-size="10.5" fill="#cbd5e1">写清为何不堆 E2E 与</text>
        <text x="724" y="240" font-size="10.5" fill="#cbd5e1">未覆盖组合的依据</text>

        <rect x="712" y="266" width="168" height="60" rx="7" fill="#7f1d1d" stroke="#ef4444"/>
        <text x="724" y="287" font-size="11.5" font-weight="750" fill="#fecaca">残余风险具名签收</text>
        <text x="724" y="307" font-size="10.5" fill="#fee2e2">无人认领残余风险 → 阻断</text>
      </g>`
    ),
  },
  {
    id: "TD-P05",
    stageCode: "S4",
    name: "固定独立判据",
    pageId: "TD-P05",
    title: "独立 Oracle 与四面断言用例架构（彻底告别自证假绿）",
    question: "预期结果从哪来？如何防止实现或 AI 自己判自己对，并证明断言真能抓出 Bug？",
    input: "Risk Test Plan、获批业务规则与独立账本计算公式",
    output: "《独立判据注册表（Oracle Registry）》与《可执行测试包（Test Package）》",
    gate: "禁止从实现当前响应反写 Expected；必须用 Mutation（变异反转）证明断言能打红故障。",
    aiRole: "按冻结好的 Oracle 批量起草边界用例与数据夹具",
    humanRole: "冻结独立 Oracle 来源、审查四面断言完整性、验证 Mutation 击杀率",
    svg: wrapSvg(
      "p05",
      920,
      366,
      "TD-P05 独立 Oracle 与自证假绿对比架构图",
      `
      <g class="t">
        <text x="24" y="34" font-size="16" font-weight="750" fill="#0f172a">测试用例的灵魂：独立判据（Oracle）架构 vs 自证假绿反模式</text>

        <!-- Top Anti-Pattern: Self-proving loop -->
        <rect x="24" y="52" width="872" height="84" rx="10" fill="#fef2f2" stroke="#fca5a5" stroke-width="1.3" stroke-dasharray="5 4"/>
        <rect x="38" y="62" width="142" height="20" rx="10" fill="#dc2626"/>
        <text x="109" y="76" font-size="10.5" font-weight="700" fill="#ffffff" text-anchor="middle">✕ 反模式：自证假绿环</text>
        <text x="194" y="76" font-size="12" font-weight="700" fill="#991b1b">先跑代码得到 98 元 → 照抄成 Expected（或同一模型既生成又当 Judge）</text>
        <text x="38" y="106" font-size="11.5" fill="#7f1d1d">被测实现（少退 1 分钱） ──▶ 复制实际输出当预期值 ──▶ 测试永远全绿 ──▶ 资金缺陷被测试永久锁死，逃逸到生产！</text>
        <text x="38" y="124" font-size="10.5" fill="#b91c1c">审查红线：一旦发现 expected_source 来自被测实现，直接退回 BLOCKED_TEST</text>

        <!-- Bottom Proper Architecture -->
        <rect x="24" y="152" width="872" height="194" rx="10" fill="#ffffff" stroke="#059669" stroke-width="1.5"/>
        <rect x="38" y="162" width="194" height="20" rx="10" fill="#059669"/>
        <text x="135" y="176" font-size="10.5" font-weight="700" fill="#ffffff" text-anchor="middle">✓ 正道：独立 Oracle 四面断言架构</text>

        <!-- Col 1: Independent Sources -->
        <rect x="38" y="194" width="214" height="136" rx="8" fill="#f0fdf9" stroke="#6ee7b7"/>
        <text x="50" y="214" font-size="12" font-weight="750" fill="#065f46">1. 独立判据源（冻结版本）</text>
        <text x="50" y="236" font-size="11" fill="#334155">• 获批业务规则（SHIPPED 禁退）</text>
        <text x="50" y="256" font-size="11" fill="#334155">• 独立账本金额公式（不调实现）</text>
        <text x="50" y="276" font-size="11" fill="#334155">• 不变量：refund_count &lt;= 1</text>
        <text x="50" y="296" font-size="11" fill="#334155">• 独立金标 / 校准后人工复核</text>
        <text x="50" y="318" class="m" font-size="10" font-weight="700" fill="#059669">→ 登记入 Oracle Registry</text>

        <line x1="252" y1="262" x2="286" y2="262" stroke="#059669" stroke-width="2" marker-end="url(#p05-green)"/>

        <!-- Col 2: 4-Surface Assertions -->
        <rect x="290" y="194" width="332" height="136" rx="8" fill="#f8fafc" stroke="#cbd5e1"/>
        <text x="304" y="214" font-size="12" font-weight="750" fill="#0f172a">2. Test Package 四面断言（不只看 200）</text>
        ${[
          { x: 304, y: 226, t: "Transport 接口面", s: "202 / 409 / Schema" },
          { x: 466, y: 226, t: "State 状态面", s: "终态 CANCELLED" },
          { x: 304, y: 276, t: "Side Effect 副作用", s: "仅 1 次退款账本" },
          { x: 466, y: 276, t: "Audit 审计面", s: "cancel_id + trace" },
        ]
          .map(
            (b) => `
          <rect x="${b.x}" y="${b.y}" width="146" height="42" rx="6" fill="#ffffff" stroke="#e2e8f0"/>
          <text x="${b.x + 10}" y="${b.y + 18}" font-size="11" font-weight="700" fill="#0f766e">${b.t}</text>
          <text x="${b.x + 10}" y="${b.y + 34}" font-size="10.5" fill="#475569">${b.s}</text>`
          )
          .join("")}

        <line x1="622" y1="262" x2="656" y2="262" stroke="#0f766e" stroke-width="2" marker-end="url(#p05-teal)"/>

        <!-- Col 3: Mutation Kill Verification -->
        <rect x="660" y="194" width="222" height="136" rx="8" fill="#0f172a"/>
        <text x="674" y="216" font-size="12" font-weight="750" fill="#5eead4">3. Mutation 变异击杀验证</text>
        <text x="674" y="238" font-size="11" fill="#e2e8f0">故意反转核心守卫或金额公式</text>
        <rect x="674" y="252" width="194" height="30" rx="5" fill="#065f46"/>
        <text x="771" y="271" font-size="11" font-weight="700" fill="#d1fae5" text-anchor="middle">断言变红 (KILLED) → 有效</text>
        <rect x="674" y="290" width="194" height="28" rx="5" fill="#7f1d1d"/>
        <text x="771" y="308" font-size="11" font-weight="700" fill="#fecaca" text-anchor="middle">仍旧全绿 (SURVIVED) → 假绿</text>
      </g>`
    ),
  },
  {
    id: "TD-P06",
    stageCode: "S5",
    name: "安全接入自动化",
    pageId: "TD-P06",
    title: "Test Package 与执行适配器解耦架构（防假绿脚本）",
    question: "AI 生成自动化测试代码时，如何隔离业务规则与执行器，防止吞异常和改期望求绿？",
    input: "冻结的 Test Package 与 Oracle Registry（只读）",
    output: "《自动化测试骨架》《执行适配器契约》与《需求—代码双向追溯索引》",
    gate: "CR 与变异检查拦截 4 类假绿代码：吞异常、静默 skip、无限重试掩盖首败、按当前响应改 Expected。",
    aiRole: "生成 API/Playwright 适配器样板代码与追溯注解",
    humanRole: "审查适配器只读边界、验证首败留痕与变异检测力",
    svg: wrapSvg(
      "p06",
      920,
      360,
      "TD-P06 Test Package 与自动化执行适配器解耦架构图",
      `
      <g class="t">
        <text x="24" y="34" font-size="16" font-weight="750" fill="#0f172a">自动化执行架构：规则只读、适配器只翻译、执行器原样交回失败证据</text>

        <!-- Layer 1: Frozen Contract -->
        <rect x="24" y="56" width="210" height="214" rx="10" fill="#f0fdf9" stroke="#059669" stroke-width="1.4"/>
        <text x="38" y="80" font-size="12.5" font-weight="750" fill="#065f46">1. 业务真值层（只读）</text>
        <rect x="38" y="96" width="182" height="58" rx="7" fill="#ffffff" stroke="#a7f3d0"/>
        <text x="48" y="116" font-size="12" font-weight="700" fill="#0f172a">Test Package</text>
        <text x="48" y="136" font-size="10.5" fill="#475569">req_id / risk_id / case_id</text>
        <rect x="38" y="166" width="182" height="58" rx="7" fill="#ffffff" stroke="#a7f3d0"/>
        <text x="48" y="186" font-size="12" font-weight="700" fill="#0f172a">Oracle Registry</text>
        <text x="48" y="206" font-size="10.5" fill="#475569">锁定预期，严禁脚本篡改</text>
        <text x="38" y="252" font-size="10.5" font-weight="700" fill="#047857">↕ 双向追溯索引绑定</text>

        <line x1="234" y1="163" x2="268" y2="163" stroke="#0f766e" stroke-width="2" marker-end="url(#p06-teal)"/>

        <!-- Layer 2: Adapter -->
        <rect x="272" y="56" width="206" height="214" rx="10" fill="#ffffff" stroke="#2563eb" stroke-width="1.4"/>
        <text x="286" y="80" font-size="12.5" font-weight="750" fill="#1d4ed8">2. Adapter 适配层</text>
        <text x="286" y="102" font-size="11" fill="#334155">✓ 映射 HTTP / Playwright</text>
        <text x="286" y="122" font-size="11" fill="#334155">✓ 准备夹具与数据复位</text>
        <text x="286" y="142" font-size="11" fill="#334155">✓ 采集响应/事件/Trace</text>
        <rect x="286" y="164" width="178" height="90" rx="7" fill="#fef2f2" stroke="#fca5a5"/>
        <text x="296" y="185" font-size="11.5" font-weight="750" fill="#b91c1c">✕ 严格禁止动作</text>
        <text x="296" y="205" font-size="10.5" fill="#7f1d1d">• 禁止按实际返回改 Expected</text>
        <text x="296" y="223" font-size="10.5" fill="#7f1d1d">• 禁止 try/except 吞断言异常</text>
        <text x="296" y="241" font-size="10.5" fill="#7f1d1d">• 禁止硬等待掩盖竞态缺陷</text>

        <line x1="478" y1="163" x2="512" y2="163" stroke="#2563eb" stroke-width="2" marker-end="url(#p06-blue)"/>

        <!-- Layer 3: Runner -->
        <rect x="516" y="56" width="186" height="214" rx="10" fill="#ffffff" stroke="#cbd5e1"/>
        <text x="530" y="80" font-size="12.5" font-weight="750" fill="#0f172a">3. Runner 执行器</text>
        <text x="530" y="104" font-size="11" fill="#334155">• 显式记录 selected /</text>
        <text x="538" y="120" font-size="11" fill="#334155">skipped 用例及原因</text>
        <text x="530" y="144" font-size="11" fill="#334155">• 有界重试并保留</text>
        <text x="538" y="160" font-size="11" fill="#b91c1c" font-weight="700">首败原始日志</text>
        <text x="530" y="186" font-size="11" fill="#334155">• 异常原样向上传播</text>
        <text x="530" y="210" font-size="11" fill="#334155">• 凭据最小权限隔离</text>

        <line x1="702" y1="163" x2="736" y2="163" stroke="#059669" stroke-width="2" marker-end="url(#p06-green)"/>

        <!-- Layer 4: Raw Evidence -->
        <rect x="740" y="56" width="156" height="214" rx="10" fill="#0f172a"/>
        <text x="754" y="80" font-size="12.5" font-weight="750" fill="#5eead4">4. 原始证据产线</text>
        <text x="754" y="108" font-size="11" fill="#e2e8f0">• Exit Code 退出码</text>
        <text x="754" y="132" font-size="11" fill="#e2e8f0">• Expected vs Actual</text>
        <text x="754" y="156" font-size="11" fill="#e2e8f0">• 每次重试轨迹</text>
        <text x="754" y="180" font-size="11" fill="#e2e8f0">• Trace &amp; 审计文件</text>
        <text x="754" y="204" font-size="11" fill="#e2e8f0">• Artifact SHA-256</text>
        <text x="754" y="246" font-size="10.5" font-weight="700" fill="#fde68a">→ 交付 TD-P07 归因</text>

        <!-- Bottom Gate -->
        <rect x="24" y="286" width="872" height="54" rx="9" fill="#fffbeb" stroke="#fde68a"/>
        <text x="40" y="309" font-size="12" font-weight="750" fill="#92400e">自动化代码准出门禁（防止 AI 生成“永远全绿的空壳脚本”）</text>
        <text x="40" y="328" font-size="11" fill="#78350f">合并前必须通过：静态检查（无裸 try/except、无无理由 skip） + 双向追溯完整 + 至少跑通一次故障注入/变异打红验证。</text>
      </g>`
    ),
  },
  {
    id: "TD-P07",
    stageCode: "S6",
    name: "执行留证与五层归因",
    pageId: "TD-P07",
    title: "Run Manifest 冻结与五层故障归因架构",
    question: "测试跑红后，如何不靠拍脑袋甩锅“环境抖动”，而是按证据精准定位根因？",
    input: "自动化执行结果、原始日志、Trace 与每次重试记录",
    output: "《版本化执行清单（Run Manifest）》《原始证据包》与《五层故障归因单》",
    gate: "缺少版本摘要、原始 Actual 或依赖日志时，强制标记 UNKNOWN 补证，严禁臆测根因。",
    aiRole: "聚合原始日志与版本差异，提出可证伪的排查假设",
    humanRole: "按五层顺序核查原始证据、裁定故障归属并决定修产品/修测试/修环境",
    svg: wrapSvg(
      "p07",
      920,
      366,
      "TD-P07 Run Manifest 冻结与五层故障归因架构图",
      `
      <g class="t">
        <text x="24" y="34" font-size="16" font-weight="750" fill="#0f172a">失败归因架构：先冻结 Run Manifest 运行事实，再走五层排查漏斗</text>

        <!-- Left: Run Manifest Freeze -->
        <rect x="24" y="54" width="236" height="288" rx="10" fill="#0f172a"/>
        <text x="40" y="80" font-size="12.5" font-weight="750" fill="#5eead4">1. 冻结运行事实快照</text>
        <text x="40" y="99" class="m" font-size="10.5" fill="#94a3b8">run-manifest.json</text>
        ${[
          "• Basis / 代码 / 配置 Hash",
          "• 数据集 &amp; Prompt/模型版本",
          "• 执行命令、cwd 与环境标识",
          "• Selected / Skipped 用例清单",
          "• 首败 + 全部 Retry 记录",
          "• 原始 Actual / Trace / 账本",
        ]
          .map((t, i) => `<text x="40" y="${130 + i * 31}" font-size="11.5" fill="#e2e8f0">${t}</text>`)
          .join("")}
        <rect x="38" y="302" width="208" height="26" rx="5" fill="#7f1d1d"/>
        <text x="142" y="319" font-size="10.5" font-weight="700" fill="#fecaca" text-anchor="middle">禁止只截最后一次重试 PASS 图</text>

        <line x1="260" y1="198" x2="294" y2="198" stroke="#0f766e" stroke-width="2" marker-end="url(#p07-teal)"/>

        <!-- Middle: 5-Layer Triage Funnel -->
        <rect x="298" y="54" width="332" height="288" rx="10" fill="#ffffff" stroke="#cbd5e1"/>
        <text x="314" y="78" font-size="12.5" font-weight="750" fill="#0f172a">2. 五层归因排查顺序（由外向内）</text>
        ${[
          { n: "L1", t: "输入与版本选择", s: "基线、代码、数据或用例集是否对得上？", c: "#475569" },
          { n: "L2", t: "环境与外部依赖", s: "网络、凭据、网关超时或测试环境异常？", c: "#d97706" },
          { n: "L3", t: "测试脚本与断言", s: "定位器失效、夹具脏数据还是断言写错？", c: "#2563eb" },
          { n: "L4", t: "产品真实行为", s: "独立 Oracle 与原始 Actual/Trace 确认违约？", c: "#dc2626" },
          { n: "L5", t: "证据不足停下来", s: "缺版本/缺日志 → 诚实标 UNKNOWN 补证", c: "#0f766e" },
        ]
          .map(
            (l, i) => `
          <rect x="314" y="${92 + i * 48}" width="300" height="40" rx="7" fill="#f8fafc" stroke="#e2e8f0"/>
          <rect x="314" y="${92 + i * 48}" width="32" height="40" rx="7" fill="${l.c}"/>
          <text x="330" y="${116 + i * 48}" class="m" font-size="11" font-weight="700" fill="#ffffff" text-anchor="middle">${l.n}</text>
          <text x="356" y="${108 + i * 48}" font-size="11.5" font-weight="750" fill="#0f172a">${l.t}</text>
          <text x="356" y="${124 + i * 48}" font-size="10.5" fill="#475569">${l.s}</text>`
          )
          .join("")}

        <line x1="630" y1="198" x2="664" y2="198" stroke="#059669" stroke-width="2" marker-end="url(#p07-green)"/>

        <!-- Right: 4 Actionable Verdicts -->
        <rect x="668" y="54" width="228" height="288" rx="10" fill="#ffffff" stroke="#0f766e" stroke-width="1.4"/>
        <text x="682" y="78" font-size="12.5" font-weight="750" fill="#0f766e">3. 归因终态与行动出口</text>
        ${[
          { k: "PRODUCT_FAIL", d: "提缺陷单 + 固化回归样例", c: "#dc2626", bg: "#fef2f2" },
          { k: "TEST_FAIL", d: "修脚本/夹具，严禁改规则", c: "#2563eb", bg: "#eff6ff" },
          { k: "ENV_BLOCKED", d: "修环境/依赖后按同基线重跑", c: "#d97706", bg: "#fffbeb" },
          { k: "UNKNOWN", d: "列缺口补证，拒绝猜根因", c: "#0f766e", bg: "#f0fdfa" },
        ]
          .map(
            (v, i) => `
          <rect x="682" y="${94 + i * 60}" width="200" height="50" rx="7" fill="${v.bg}" stroke="${v.c}" stroke-opacity="0.45"/>
          <text x="694" y="${115 + i * 60}" class="m" font-size="11.5" font-weight="800" fill="${v.c}">${v.k}</text>
          <text x="694" y="${133 + i * 60}" font-size="10.5" fill="#334155">${v.d}</text>`
          )
          .join("")}
      </g>`
    ),
  },
  {
    id: "TD-P08",
    stageCode: "S7",
    name: "变更回归与具名发布",
    pageId: "TD-P08",
    title: "变更影响传播（Impact Set）与具名发布治理架构",
    question: "需求、接口或模型变更后，该重跑哪些测试？旧 PASS 何时必须废止？谁来签字放行？",
    input: "Change Set Diff（代码/接口/Prompt/模型变更）与全链路追溯图",
    output: "《变更影响回归清单》《发布就绪证据包》与具名发布决策单",
    gate: "变更影响集内旧 PASS 一律标 STALE 废止；AI/测开只输出 RELEASE_CANDIDATE，具名发布人签字前保持 BLOCKED。",
    aiRole: "沿血缘图计算候选影响集并聚合回归报告与未知项摘要",
    humanRole: "复核未选回归理由、评估残余风险与 Waiver、具名签字放行或触发回滚",
    svg: wrapSvg(
      "p08",
      920,
      366,
      "TD-P08 变更影响传播与具名发布治理架构图",
      `
      <g class="t">
        <text x="24" y="34" font-size="16" font-weight="750" fill="#0f172a">发布治理架构：变更沿血缘传播 → 废止旧 PASS → 证据包交付具名发布人</text>

        <!-- Step 1: Change Set -->
        <rect x="24" y="56" width="184" height="196" rx="10" fill="#fffbeb" stroke="#f59e0b" stroke-width="1.4"/>
        <text x="38" y="80" font-size="12.5" font-weight="750" fill="#b45309">1. 变更输入 Diff</text>
        <text x="38" y="106" font-size="11" fill="#334155">• 接口 409 → 422</text>
        <text x="38" y="128" font-size="11" fill="#334155">• Prompt / 模型更新</text>
        <text x="38" y="150" font-size="11" fill="#334155">• RAG 索引或切片变更</text>
        <text x="38" y="172" font-size="11" fill="#334155">• Agent 工具权限变更</text>
        <rect x="38" y="196" width="156" height="40" rx="6" fill="#fef3c7"/>
        <text x="48" y="213" font-size="10.5" font-weight="700" fill="#92400e">冻结新版本 Hash</text>
        <text x="48" y="229" font-size="10" fill="#78350f">禁止沿用旧模型评测分</text>

        <line x1="208" y1="154" x2="240" y2="154" stroke="#d97706" stroke-width="2" marker-end="url(#p08-amber)"/>

        <!-- Step 2: Lineage Impact Propagation -->
        <rect x="244" y="56" width="278" height="196" rx="10" fill="#ffffff" stroke="#dc2626" stroke-width="1.4"/>
        <text x="258" y="80" font-size="12.5" font-weight="750" fill="#dc2626">2. 沿血缘图传播 + 废止旧绿</text>
        <rect x="258" y="94" width="250" height="36" rx="6" fill="#f8fafc" stroke="#cbd5e1"/>
        <text x="383" y="116" class="m" font-size="10.5" font-weight="700" fill="#0f172a" text-anchor="middle">Source → Req → Risk → Oracle → Case</text>

        <rect x="258" y="142" width="250" height="44" rx="6" fill="#fef2f2" stroke="#fca5a5"/>
        <text x="270" y="160" font-size="11.5" font-weight="750" fill="#b91c1c">受影响旧收据强制标 STALE</text>
        <text x="270" y="177" font-size="10.5" fill="#7f1d1d">杜绝“只重跑 happy path 继承旧 PASS”</text>

        <rect x="258" y="196" width="250" height="42" rx="6" fill="#f0fdfa" stroke="#99f6e4"/>
        <text x="270" y="214" font-size="11.5" font-weight="700" fill="#0f766e">生成精准回归集 (Impact Set)</text>
        <text x="270" y="231" font-size="10.5" fill="#334155">同时显式说明未选用例的理由</text>

        <line x1="522" y1="154" x2="554" y2="154" stroke="#0f766e" stroke-width="2" marker-end="url(#p08-teal)"/>

        <!-- Step 3: Release Evidence Pack -->
        <rect x="558" y="56" width="166" height="196" rx="10" fill="#ffffff" stroke="#0f766e" stroke-width="1.4"/>
        <text x="570" y="80" font-size="12" font-weight="750" fill="#0f766e">3. 发布证据包</text>
        <text x="570" y="104" font-size="11" fill="#334155">• 回归 PASS / FAIL</text>
        <text x="570" y="126" font-size="11" fill="#334155">• UNKNOWN 清单</text>
        <text x="570" y="148" font-size="11" fill="#334155">• 残余风险与监控</text>
        <text x="570" y="170" font-size="11" fill="#334155">• 带到期日 Waiver</text>
        <text x="570" y="192" font-size="11" fill="#334155">• 回滚预案与负责人</text>
        <rect x="568" y="210" width="146" height="28" rx="5" fill="#ccfbf1"/>
        <text x="641" y="228" class="m" font-size="10" font-weight="750" fill="#0f766e" text-anchor="middle">RELEASE_CANDIDATE</text>

        <line x1="724" y1="154" x2="754" y2="154" stroke="#059669" stroke-width="2" marker-end="url(#p08-green)"/>

        <!-- Step 4: Named Release Decision -->
        <rect x="758" y="56" width="138" height="196" rx="10" fill="#0f172a"/>
        <text x="770" y="80" font-size="12" font-weight="750" fill="#5eead4">4. 具名发布决定</text>
        <rect x="770" y="98" width="114" height="36" rx="6" fill="#065f46"/>
        <text x="827" y="120" font-size="11.5" font-weight="750" fill="#d1fae5" text-anchor="middle">✓ 签字放行</text>
        <rect x="770" y="144" width="114" height="36" rx="6" fill="#92400e"/>
        <text x="827" y="166" font-size="11" font-weight="750" fill="#fef3c7" text-anchor="middle">有限豁免观察</text>
        <rect x="770" y="190" width="114" height="36" rx="6" fill="#991b1b"/>
        <text x="827" y="212" font-size="11.5" font-weight="750" fill="#fecaca" text-anchor="middle">✕ 阻断 / 回滚</text>

        <!-- Bottom Boundary -->
        <rect x="24" y="272" width="872" height="70" rx="9" fill="#f0fdfa" stroke="#5eead4"/>
        <text x="40" y="296" font-size="12" font-weight="750" fill="#0f766e">发布建议 ≠ 发布决定（整条生命周期的最后一道责任闸门）</text>
        <text x="40" y="317" font-size="11" fill="#334155">测试开发与 AI 只负责呈交透明、可复现的证据包；是否接受残余风险并放行上线，必须由具名发布负责人签字确认。线上事故复盘反向检验血缘图是否漏节点。</text>
      </g>`
    ),
  },
];

export const LIFECYCLE_STAGE_BY_PAGE_ID: Record<string, LifecycleStageMeta> = Object.fromEntries(
  LIFECYCLE_STAGE_ARCHITECTURES.map((item) => [item.pageId, item])
);
