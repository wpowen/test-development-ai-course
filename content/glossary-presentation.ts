import { glossary, type GlossaryEntry } from "./glossary.ts";
import core from "./glossary-notes/core.ts";
import group1 from "./glossary-notes/group1.ts";
import group2 from "./glossary-notes/group2.ts";
import group3 from "./glossary-notes/group3.ts";
import group4 from "./glossary-notes/group4.ts";
import group5 from "./glossary-notes/group5.ts";
import group6 from "./glossary-notes/group6.ts";

// Keep stable names, aliases, page links and categories from the generated archive.
const coreNotes: Record<string, [string, string, string, string]> = core;
const notes: Record<string, [string, string]> = {
  ...group1, ...group2, ...group3, ...group4, ...group5, ...group6,
};
export const hasSpecificGlossaryDetails = (entry: Pick<GlossaryEntry, "kind">) => entry.kind === "core";

function source(id: string, title: string, url: string) {
  return { id, title, url, kind: "方法依据", accessed: "2026-12-12" };
}
const references: Record<string, GlossaryEntry["sources"]> = {
  "pass@1 与 pass^k": [
    source("TAU", "τ-bench · 重复运行可靠性", "https://arxiv.org/abs/2406.12045"),
    source("HUMANEVAL", "HumanEval · pass@k", "https://github.com/openai/human-eval")],
  "置信区间（CI）": [source("CI_OVERLAP", "A brief note on overlapping confidence intervals", "https://pubmed.ncbi.nlm.nih.gov/12096281/")],
  "Wilson 区间": [source("WILSON", "NIST · 比例的置信区间", "https://www.itl.nist.gov/div898/handbook/prc/section2/prc241.htm")],
  "Cohen's κ（kappa）": [source("KAPPA", "scikit-learn · Cohen’s kappa", "https://scikit-learn.org/stable/modules/generated/sklearn.metrics.cohen_kappa_score.html")],
  "变异系数（CV）": [source("CV", "NIST · 变异系数的适用条件", "https://www.itl.nist.gov/div898/software/dataplot/refman2/auxillar/coefvari.htm")],
  "分位数（p50 / p95 / p99）": [source("HISTOGRAM", "Prometheus · 分位数聚合", "https://prometheus.io/docs/practices/histograms/")],
  "幂等（idempotent）与幂等键": [source("RETRY", "AWS Builders’ Library · 幂等与重试", "https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/")],
  "TTFT 与 TPOT": [source("NIM", "NVIDIA · 流式推理延迟", "https://docs.nvidia.com/nim/benchmarking/llm/latest/metrics.html")],
  "KV Cache": [source("KV", "Transformers · KV 缓存策略", "https://huggingface.co/docs/transformers/en/kv_cache")],
  "SLO 与错误预算": [source("BURN", "Google SRE · 预算消耗与告警", "https://sre.google/workbook/alerting-on-slos/")],
  "expand-contract（扩展—收缩）": [source("PARALLEL", "Martin Fowler · Parallel Change", "https://martinfowler.com/bliki/ParallelChange.html")],
  "SBOM 与 provenance": [source("SLSA", "SLSA · 构建来源记录", "https://slsa.dev/spec/v1.1/provenance")],
  "Fixture（夹具）": [source("FIXTURE", "pytest · 夹具与清理", "https://docs.pytest.org/en/stable/how-to/fixtures.html")],
  "开放负载与封闭负载": [source("K6", "Grafana k6 · 到达率和并发用户模型", "https://grafana.com/docs/k6/latest/using-k6/scenarios/concepts/open-vs-closed/")],
};

export const readerGlossary: GlossaryEntry[] = glossary.map(original => {
  const { term, kind } = original;
  const note = kind === "core" ? coreNotes[term] : notes[term];
  if (!note) throw new Error("缺少术语复核记录 " + term);
  const [plain, mechanism, check, mistake] = note.length === 4 ? note : [note[0], "", note[1], ""];
  const sources = references[term] ?? original.sources;
  return {
    ...original, plain, mechanism, sources, testFocus: [check], pitfalls: mistake ? [mistake] : [],
    why: undefined, example: "",
    staticExplanation: mechanism
      ? [plain, "机制：" + mechanism, "测试开发看什么：" + check, "常见误区：" + mistake,
        "延伸来源：" + sources.map(s => s.title).join("、")].join(" ")
      : plain + " " + check,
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
