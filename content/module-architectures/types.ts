/**
 * 全站 13 个模块通用工程架构 SVG 引擎与数据契约（供 React 站与 GitHub Pages 静态导出双端同构复用）。
 * 提供经过严格几何校准的冷镜台出版级 SVG 构图原语，确保所有模块总架构与阶段架构图零重叠、零裁剪。
 */

export type ModuleStageArch = {
  stageCode: string;
  name: string;
  pageId: string;
  title: string;
  input: string;
  output: string;
  gate: string;
  aiRole: string;
  humanRole: string;
  svg: string;
};

export type ModuleArchitecturePack = {
  moduleId: string;
  moduleName: string;
  badge: string;
  masterTitle: string;
  masterSubtitle: string;
  masterSvg: string;
  stages: ModuleStageArch[];
};

const esc = (v: string) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);

const TONE_MAP = {
  teal: { stroke: "#0f766e", soft: "#f0fdfa", pill: "#ccfbf1", text: "#0f766e" },
  blue: { stroke: "#2563eb", soft: "#eff6ff", pill: "#dbeafe", text: "#1d4ed8" },
  green: { stroke: "#059669", soft: "#ecfdf5", pill: "#d1fae5", text: "#065f46" },
  amber: { stroke: "#d97706", soft: "#fffbeb", pill: "#fef3c7", text: "#b45309" },
  red: { stroke: "#dc2626", soft: "#fef2f2", pill: "#fee2e2", text: "#b91c1c" },
  slate: { stroke: "#475569", soft: "#f8fafc", pill: "#f1f5f9", text: "#334155" },
} as const;

export type ArchTone = keyof typeof TONE_MAP;

export function wrapArchSvg(prefix: string, w: number, h: number, label: string, body: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="${esc(label)}">
<defs>
  <style>.t{font-family:"IBM Plex Sans","PingFang SC","Microsoft YaHei","Noto Sans CJK SC",system-ui,sans-serif}.m{font-family:ui-monospace,"SFMono-Regular",Menlo,Consolas,monospace}</style>
  <pattern id="${prefix}-grid" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#e2e8f0" opacity="0.72"/></pattern>
  <marker id="${prefix}-arr" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse"><path d="M1 1.5 L8.8 5 L1 8.5 Z" fill="#0f766e"/></marker>
  <marker id="${prefix}-blue" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse"><path d="M1 1.5 L8.8 5 L1 8.5 Z" fill="#2563eb"/></marker>
  <marker id="${prefix}-green" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse"><path d="M1 1.5 L8.8 5 L1 8.5 Z" fill="#059669"/></marker>
  <marker id="${prefix}-red" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse"><path d="M1 1.5 L8.8 5 L1 8.5 Z" fill="#dc2626"/></marker>
</defs>
<rect width="${w}" height="${h}" rx="12" fill="#f8fafc"/>
<rect width="${w}" height="${h}" rx="12" fill="url(#${prefix}-grid)"/>
${body}
</svg>`;
}

export type MasterNodeSpec = {
  code: string;
  pageId: string;
  title: string;
  desc: string;
  artifact: string;
  tone: ArchTone;
};

/**
 * 出版级模块端到端总架构 SVG 生成器：
 * 顶层（人类责任治理 vs AI 边界） + 双排主干流（每排 3–5 节点自动均分） + 底层 3 条阻断/回归回流。
 */
export function buildMasterArchSvg(spec: {
  prefix: string;
  badge: string;
  title: string;
  subtitle: string;
  humanLayer: string;
  aiLayer: string;
  row1Title: string;
  row1Nodes: MasterNodeSpec[];
  row2Title: string;
  row2Nodes: MasterNodeSpec[];
  connectorLabel: string;
  loops: { title: string; desc: string; tone: "red" | "amber" | "teal" }[];
}): string {
  const W = 960;
  const drawRow = (yBase: number, rowTitle: string, rowBg: string, rowColor: string, nodes: MasterNodeSpec[], arrowId: string) => {
    const n = nodes.length;
    const innerLeft = 36;
    const innerW = 888;
    const gap = 22;
    const cardW = (innerW - gap * (n - 1)) / n;
    const cards = nodes
      .map((nd, i) => {
        const x = innerLeft + i * (cardW + gap);
        const t = TONE_MAP[nd.tone];
        const arrow =
          i < n - 1
            ? `<line x1="${x + cardW}" y1="${yBase + 84}" x2="${x + cardW + gap - 3}" y2="${yBase + 84}" stroke="${rowColor}" stroke-width="1.9" marker-end="url(#${spec.prefix}-${arrowId})"/>`
            : "";
        return `
        <g>
          <rect x="${x.toFixed(1)}" y="${yBase + 38}" width="${cardW.toFixed(1)}" height="92" rx="8" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.2"/>
          <rect x="${x.toFixed(1)}" y="${yBase + 38}" width="${cardW.toFixed(1)}" height="4.5" rx="2" fill="${t.stroke}"/>
          <text x="${(x + 10).toFixed(1)}" y="${yBase + 57}" class="m" font-size="10" font-weight="700" fill="${t.text}">${esc(nd.code)} · ${esc(nd.pageId)}</text>
          <text x="${(x + 10).toFixed(1)}" y="${yBase + 76}" font-size="12.5" font-weight="750" fill="#0f172a">${esc(nd.title)}</text>
          <text x="${(x + 10).toFixed(1)}" y="${yBase + 94}" font-size="10.5" fill="#475569">${esc(nd.desc)}</text>
          <rect x="${(x + 8).toFixed(1)}" y="${yBase + 104}" width="${(cardW - 16).toFixed(1)}" height="19" rx="4" fill="${t.soft}"/>
          <text x="${(x + 14).toFixed(1)}" y="${yBase + 117}" font-size="10" font-weight="650" fill="${t.text}">${esc(nd.artifact)}</text>
        </g>${arrow}`;
      })
      .join("");
    return `
    <g class="t">
      <rect x="24" y="${yBase}" width="912" height="144" rx="10" fill="#ffffff" stroke="#e2e8f0" stroke-width="1.2"/>
      <rect x="36" y="${yBase + 10}" width="290" height="21" rx="6" fill="${rowBg}"/>
      <text x="46" y="${yBase + 24}" font-size="11" font-weight="700" fill="${rowColor}">${esc(rowTitle)}</text>
      ${cards}
    </g>`;
  };

  const r1LastX = 36 + ((888 - 22 * (spec.row1Nodes.length - 1)) / spec.row1Nodes.length) * (spec.row1Nodes.length - 0.5) + 22 * (spec.row1Nodes.length - 1);
  const r2FirstX = 36 + (888 - 22 * (spec.row2Nodes.length - 1)) / spec.row2Nodes.length / 2;

  const loopsHtml = spec.loops
    .slice(0, 3)
    .map((lp, idx) => {
      const x = 24 + idx * 309;
      const t = TONE_MAP[lp.tone];
      return `
      <rect x="${x}" y="492" width="294" height="48" rx="8" fill="${t.soft}" stroke="${t.stroke}" stroke-opacity="0.45" stroke-width="1.2"/>
      <text x="${x + 14}" y="512" font-size="11" font-weight="700" fill="${t.text}">↺ ${esc(lp.title)}</text>
      <text x="${x + 14}" y="530" font-size="10.2" fill="#334155">${esc(lp.desc)}</text>`;
    })
    .join("");

  const connTextW = [...spec.connectorLabel].reduce((acc, ch) => acc + (ch.charCodeAt(0) > 255 ? 11.5 : 6.6), 0);
  const connPillW = Math.min(580, Math.max(216, Math.ceil(connTextW + 32)));
  const connPillX = Math.round(480 - connPillW / 2);

  return wrapArchSvg(
    spec.prefix,
    W,
    556,
    `${spec.badge} ${spec.title}`,
    `
    <g class="t">
      <rect x="24" y="18" width="186" height="22" rx="11" fill="#ccfbf1"/>
      <text x="117" y="33" font-size="11" font-weight="700" fill="#0f766e" text-anchor="middle">${esc(spec.badge)}</text>
      <text x="24" y="66" font-size="19.5" font-weight="750" fill="#0f172a">${esc(spec.title)}</text>
      <text x="936" y="64" font-size="11.5" fill="#64748b" text-anchor="end">${esc(spec.subtitle)}</text>

      <rect x="24" y="82" width="584" height="56" rx="9" fill="#0f172a"/>
      <text x="40" y="103" font-size="11" font-weight="700" fill="#5eead4">人类把关与质量治理层</text>
      <text x="40" y="124" font-size="11" fill="#e2e8f0">${esc(spec.humanLayer)}</text>

      <rect x="620" y="82" width="316" height="56" rx="9" fill="#f0fdfa" stroke="#5eead4" stroke-width="1.2" stroke-dasharray="4 3"/>
      <text x="636" y="103" font-size="11" font-weight="700" fill="#0f766e">AI 辅助能力边界</text>
      <text x="636" y="124" font-size="11" fill="#334155">${esc(spec.aiLayer)}</text>
    </g>
    ${drawRow(154, spec.row1Title, "#eff6ff", "#1d4ed8", spec.row1Nodes, "blue")}
    <path d="M${r1LastX.toFixed(1)} 284 V308 H${r2FirstX.toFixed(1)} V326" fill="none" stroke="#0f766e" stroke-width="2" marker-end="url(#${spec.prefix}-arr)"/>
    <rect x="${connPillX}" y="298" width="${connPillW}" height="19" rx="9" fill="#ccfbf1"/>
    <text x="480" y="311" class="t" font-size="10.5" font-weight="700" fill="#0f766e" text-anchor="middle">${esc(spec.connectorLabel)}</text>
    ${drawRow(330, spec.row2Title, "#ecfdf5", "#065f46", spec.row2Nodes, "green")}
    <g class="t">${loopsHtml}</g>`
  );
}

/**
 * 出版级单阶段 3-柱工程架构 SVG 生成器（920 × 356）：
 * 左柱（输入与风险面）→ 中柱（核心校验/护栏/执行架构）→ 右柱（独立证据与准出裁决）+ 底部红线警示条。
 */
export function buildStageArchSvg(spec: {
  prefix: string;
  headline: string;
  col1: { title: string; tone: ArchTone; items: [string, string][] };
  col2: { title: string; tone: ArchTone; items: [string, string][] };
  col3: { title: string; tone: ArchTone; items: [string, string][] };
  footerTitle: string;
  footerDesc: string;
}): string {
  const renderCol = (x: number, w: number, col: { title: string; tone: ArchTone; items: [string, string][] }, isDark = false) => {
    const t = TONE_MAP[col.tone];
    const items = col.items.slice(0, 4);
    const itemH = items.length <= 3 ? 54 : 42;
    const gap = items.length <= 3 ? 10 : 7;
    return `
    <g>
      <rect x="${x}" y="52" width="${w}" height="222" rx="10" fill="${isDark ? "#0f172a" : "#ffffff"}" stroke="${isDark ? "#0f172a" : t.stroke}" stroke-width="${isDark ? 1 : 1.35}"/>
      ${isDark ? "" : `<rect x="${x}" y="52" width="${w}" height="4.5" rx="2" fill="${t.stroke}"/>`}
      <text x="${x + 14}" y="76" font-size="12.5" font-weight="750" fill="${isDark ? "#5eead4" : t.text}">${esc(col.title)}</text>
      ${items
        .map(([k, v], i) => {
          const y = 88 + i * (itemH + gap);
          return `
          <rect x="${x + 12}" y="${y}" width="${w - 24}" height="${itemH}" rx="7" fill="${isDark ? "#1e293b" : t.soft}" stroke="${isDark ? "#334155" : "#e2e8f0"}"/>
          <text x="${x + 22}" y="${y + (itemH > 46 ? 21 : 17)}" font-size="11.5" font-weight="700" fill="${isDark ? "#ffffff" : "#0f172a"}">${esc(k)}</text>
          <text x="${x + 22}" y="${y + (itemH > 46 ? 39 : 33)}" font-size="10.5" fill="${isDark ? "#cbd5e1" : "#475569"}">${esc(v)}</text>`;
        })
        .join("")}
    </g>`;
  };

  return wrapArchSvg(
    spec.prefix,
    920,
    356,
    spec.headline,
    `
    <g class="t">
      <text x="24" y="34" font-size="16" font-weight="750" fill="#0f172a">${esc(spec.headline)}</text>
      ${renderCol(24, 266, spec.col1, false)}
      <line x1="290" y1="162" x2="322" y2="162" stroke="#0f766e" stroke-width="2" marker-end="url(#${spec.prefix}-arr)"/>
      ${renderCol(326, 280, spec.col2, false)}
      <line x1="606" y1="162" x2="638" y2="162" stroke="#059669" stroke-width="2" marker-end="url(#${spec.prefix}-green)"/>
      ${renderCol(642, 254, spec.col3, true)}
      <rect x="24" y="288" width="872" height="52" rx="9" fill="#fef2f2" stroke="#fca5a5"/>
      <text x="40" y="310" font-size="11.5" font-weight="750" fill="#b91c1c">✕ 阶段门禁红线：${esc(spec.footerTitle)}</text>
      <text x="40" y="328" font-size="10.8" fill="#7f1d1d">${esc(spec.footerDesc)}</text>
    </g>`
  );
}
