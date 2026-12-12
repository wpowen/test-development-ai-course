import { glossary, type GlossaryEntry } from "./glossary.ts";

// The generated glossary also feeds the archived material. Only present definitions
// and checks that apply independently of its demonstration data.
export const hasSpecificGlossaryDetails = (
  entry: Pick<GlossaryEntry, "kind" | "mechanism">,
): boolean => entry.kind === "core"
  || entry.mechanism !== "这是页面判断所依赖的局部概念。先把输入、处理步骤、可观察输出和失败边界拆开，再决定采用哪一种测试方法。";

function source(id: string, title: string, url: string) {
  return { id, title, url, kind: "方法依据", accessed: "2026-12-12" };
}
const edits: Record<string, Partial<GlossaryEntry>> = {
  "Oracle（判据）": { why: "对开放式输出也要事先写明可接受的差异、禁止结果与裁决方法。不能直接把被测系统的输出当作预期。" },
  "pass@1 与 pass^k": {
    plain: "pass@1 衡量单次尝试的成功概率。pass^k 衡量同一任务独立运行 k 次全部成功的概率。pass@k 则要求 k 次中至少一次成功。",
    mechanism: "先按任务恢复相同的初始条件，再记录每次尝试的成败。分别估计各任务的单次成功、至少一次成功和全部成功概率，再按任务约定的权重汇总。",
    why: "允许多次尝试时要报告重试预算。要求稳定执行时要检查重复运行能否持续满足全部约束。",
    sources: [source("TAU", "τ-bench · 重复运行可靠性", "https://arxiv.org/abs/2406.12045"),
      source("HUMANEVAL", "HumanEval · pass@k", "https://github.com/openai/human-eval")],
  },
  "置信区间（CI）": {
    plain: "按预定的抽样和估计方法给出的参数区间。置信水平描述同一方法在重复抽样下覆盖真实参数的长期比例。",
    why: "比较两个版本应直接估计差值及其区间。使用相同任务的结果需要配对分析，不能只依据两组区间是否重叠作出判断。",
    sources: [source("CI_OVERLAP", "A brief note on overlapping confidence intervals", "https://pubmed.ncbi.nlm.nih.gov/12096281/")],
  },
  "Cohen's κ（kappa）": {
    plain: "扣除随机一致影响后，衡量两名评判者对同一批对象分类的一致程度。取值可为负，零表示与随机期望一致，最大值为 1。",
    why: "同时报告混淆矩阵和各类误判。若两人的标签都集中于同一类别，随机一致率为 1，此时 κ 无定义。",
    sources: [source("KAPPA", "scikit-learn · Cohen’s kappa", "https://scikit-learn.org/stable/modules/generated/sklearn.metrics.cohen_kappa_score.html")],
  },
  "分位数（p50 / p95 / p99）": { why: "均值容易掩盖少量长时间等待。对比尾延迟时要同时报告样本数、分位算法、失败和超时的处理方式。" },
  "幂等（idempotent）与幂等键": { why: "超时后原请求可能已经生效。应按同一操作标识检查并发重试和重复投递是否产生额外的状态变化。" },
  "变异测试（mutation testing）": { why: "测试通过只能说明当前断言未发现差异。人为改变受测逻辑并检查哪些断言会失败，可以发现覆盖盲区。" },
  "证据成熟度与 NOT_RUN": { why: "区分未运行、隔离验证、真实系统联调和实际运行观察。每项结论应能追溯到对应的环境和执行记录。" },
  "Fixture（夹具）": { why: "固定输入和初始状态有利于复现。替代依赖的行为仍需在真实联调中核对。" },
  "Metric Card（指标卡）": {
    plain: "记录指标目的、计算方法、数据来源、适用窗口和触发条件的文档。",
    pitfalls: ["只记录百分比而未注明分母", "缺少指标负责人和更新周期", "沿用不适用于当前项目的阈值"],
  },
  "替代路径": { plain: "主路径不可用时允许切换的处理方式。需单独验证切换条件、行为差异与恢复步骤。" },
  "业务不变量": { plain: "系统执行操作、重试和恢复后都必须保持成立的约束。测试时核对最终状态和外部影响。" },
};

export const readerGlossary: GlossaryEntry[] = glossary.map(original => {
  const entry = { ...original, ...edits[original.term] };
  return {
    ...entry, example: "",
    staticExplanation: hasSpecificGlossaryDetails(entry)
      ? [entry.plain, "机制：" + entry.mechanism, "测试开发看什么：" + entry.testFocus.join("、"),
        "延伸来源：" + entry.sources.map(s => s.title).join("、")].join(" ")
      : entry.plain,
  };
});

const pageEntries = glossary.filter((entry) => entry.kind === "page");

export const sharedPageGlossarySources = (pageEntries[0]?.sources ?? []).filter((source) =>
  pageEntries.every((entry) => entry.sources.some(
    (candidate) => candidate.id === source.id && candidate.url === source.url,
  )),
);

export const specificGlossarySources = (entry: Pick<GlossaryEntry, "kind" | "sources">) =>
  entry.kind === "core"
    ? entry.sources
    : entry.sources.filter((source) => !sharedPageGlossarySources.some(
      (shared) => shared.id === source.id && shared.url === source.url,
    ));
