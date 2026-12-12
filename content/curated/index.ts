import type { TutorialBlock, TutorialPage } from "../course.ts";
import { withLabObservations } from "./lab-observations.ts";
import { getCuratedTdP03Page } from "./td-p03.ts";
import { batch1Curators } from "./batch1-lifecycle-foundations.ts";
import { batch2Curators } from "./batch2-ai-testing-rag.ts";
import { batch3Curators } from "./batch3-agents.ts";
import { batch4Curators } from "./batch4-perf-quality-bench.ts";
import { batch5Curators } from "./batch5-specializations-career.ts";

type PageCurator = (base: TutorialPage) => TutorialPage;

/**
 * 全站 103 页资深测开精修注册表（13 个模块 100% 覆盖）。
 */
export const CURATED_PAGES: Record<string, PageCurator> = {
  "TD-P03": getCuratedTdP03Page,
  ...batch1Curators,
  ...batch2Curators,
  ...batch3Curators,
  ...batch4Curators,
  ...batch5Curators,
};

/**
 * 识别早期多轮扩写（wave2 / wave3 / supplement）产生的高度重复模板块。
 * 绝不过滤包含可执行命令（Browser Lab）或可复制 Prompt 的交互块。
 */
const REDUNDANT_WAVE_TITLE_PATTERNS: RegExp[] = [
  /工作示例[：:]/,
  /迁移工件[：:]/,
  /深入练习[：:]/,
  /案例复盘[：:]/,
  /最后练习[：:]/,
  /最终练习[：:]/,
  /交付全链路$/,
  /深度准出[：:]/,
  /个人复用记录$/,
  /迁移卡[：:]/,
  /迁移与复验[：:]/,
  /实作复盘[：:]/,
  /Project lab[：:]/i,
  /页面专属交接/,
  /项目交接与边界$/,
  /审查记录$/,
  /验收标准$/,
  /^架构节点与交付物$/,
  /^这一页的验收口径[：:]/,
  /^阶段契约[：:]/,
  /^完成标准与停止条件$/,
  /^关键术语$/,
  /^迁移与适用条件$/,
  /^把本页架构结论迁移到新的业务场景$/,
  /^系统边界与关键风险$/,
  /^执行步骤与证据记录$/,
  /^诊断与安全修复$/,
  /^先理解系统边界与假绿$/,
  /^专业工作方法$/,
  /^读结果、排错并交付$/,
  /^带走一[份张个条套]/,
  /：约\s*\d+\s*分钟$/,
  /：先用白话讲清核心概念$/,
  /：把判断过程写成可检查的模型$/,
  /：固定提示词、评测规则和缺陷注入版本$/,
  /：用基线、故障和修复三轮验证$/,
  /：迁移到新场景时重新确认责任边界$/,
  /：场景与失败代价$/,
  /：业务案例与迁移条件$/,
  /：四种责任状态与证据$/,
  /：可复用实验的输入与边界$/,
  /：协议与决策模型$/,
  /：版本化 Prompt\/Eval\/Mutation$/,
  /：重放 0 → 1 → 0$/,
  /：证据边界与迁移$/,
  /：Prompt 只提交带证据候选$/,
  /^AP\d{2}\s+/,
];

function isInteractiveBlock(block: TutorialBlock): boolean {
  const kind = "technical" in block && block.technical ? block.technical.kind : undefined;
  return kind === "command" || kind === "prompt" || /直接复制到任意 AI Agent/.test(block.title);
}

function cleanBlockTitle(title: string): string {
  return title
    .replace(/^常见失效方式[：:]\s*/, "")
    .replace(/^TD-[A-Z0-9-]+\s+/, "")
    .replace(/^[A-Z]{1,2}\d{2}\s+/, "")
    .trim();
}

function softenJargonText(text: string): string {
  return text
    .replace(/可核查的数字/g, "关键失效信号")
    .replace(/accountable owner/gi, "具名负责人")
    .replace(/close_with evidence/gi, "关闭证据")
    .replace(/close_with/g, "关闭条件");
}

function cleanBlock(block: TutorialBlock): TutorialBlock {
  return {
    ...block,
    title: cleanBlockTitle(block.title),
    body: block.body.map(softenJargonText),
    table: block.table
      ? {
          ...block.table,
          headers: block.table.headers.map(softenJargonText),
          rows: block.table.rows.map((r) => r.map(softenJargonText)),
          caption: block.table.caption ? softenJargonText(block.table.caption) : undefined,
        }
      : undefined,
    expected: block.expected ? softenJargonText(block.expected) : undefined,
    warning: block.warning ? softenJargonText(block.warning) : undefined,
  };
}

/**
 * 全站 103 页智能基准策展：
 * 1. 清除多轮重复波次模板块，保留主干原理、反例、排错、AI Prompt 与 Browser Lab；
 * 2. 去重标题高度相似的相邻小节；
 * 3. 轻量清理机械编号前缀与生硬黑话。
 */
function applyBaselineCuration(page: TutorialPage): TutorialPage {
  const kept: TutorialBlock[] = [];
  const seenTitles = new Set<string>();

  for (const block of page.blocks) {
    const interactive = isInteractiveBlock(block);
    const isRedundantWave =
      !interactive && REDUNDANT_WAVE_TITLE_PATTERNS.some((re) => re.test(block.title));
    if (isRedundantWave) continue;

    const cleaned = cleanBlock(block);
    const normKey = cleaned.title.replace(/[，。！？：:、\s]/g, "").slice(0, 14);
    if (!interactive && seenTitles.has(normKey)) continue;
    seenTitles.add(normKey);
    kept.push(cleaned);
  }

  // 安全兜底：如果过滤后少于 4 节，回退保留前 6 节 + 所有交互块
  const finalBlocks =
    kept.length >= 4
      ? kept
      : page.blocks
          .filter((b, i) => i < 6 || isInteractiveBlock(b))
          .map(cleanBlock);

  return {
    ...page,
    blocks: finalBlocks,
  };
}

export function getCuratedPage(page: TutorialPage): TutorialPage {
  const custom = CURATED_PAGES[page.id];
  return withLabObservations(custom ? custom(page) : applyBaselineCuration(page));
}
