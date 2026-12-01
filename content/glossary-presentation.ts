import { glossary, type GlossaryEntry } from "./glossary.ts";

/** Generic reading advice is not a term-specific mechanism or worked example. */
export const hasSpecificGlossaryDetails = (
  entry: Pick<GlossaryEntry, "kind" | "mechanism" | "example">,
): boolean => entry.kind === "core"
  || entry.mechanism !== "这是页面判断所依赖的局部概念。先把输入、处理步骤、可观察输出和失败边界拆开，再决定采用哪一种测试方法。"
  || entry.example !== "打开它出现的页面，找到该词对应的案例或表格，用页面命令/模板复现一次，再记录实际结果。";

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
