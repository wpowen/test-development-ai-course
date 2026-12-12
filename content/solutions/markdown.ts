import { methods } from "../test-methods/index.ts";
import { routes } from "../execution/index.ts";
import { markdownFigure, sectionFigures } from "../plan-diagrams/index.ts";
import type { Solution, SolutionBlock } from "./types.ts";

function links(text: string) {
  return text.replace(/TD-[A-Z]+-?\d{2,3}/g, id => methods[id] || routes[id]
    ? "[" + id + "](https://wpowen.github.io/test-development-ai-course/#" + id + ")" : id);
}

function markdownBlock(block: SolutionBlock) {
  if (typeof block === "string") return links(block);
  if ("heading" in block) return "### " + block.heading;
  if ("code" in block) return ["~~~" + block.language, block.code, "~~~"].join("\n");
  const row = (fields: string[]) => "| " + fields.map((field) => links(field).replaceAll("|", "\\|").replaceAll("\n", "<br>")).join(" | ") + " |";
  return [row(block.headers), row(block.headers.map(() => "---")), ...block.rows.map(row)].join("\n");
}

export function solutionMarkdown(id: string, solution: Solution) {
  const key = id === "总方案" ? "plan" : id;
  const route = routes[key];
  return [
    "# " + solution.title, route?.entry ?? solution.summary,
    markdownFigure(route ? key + "-flow" : key),
    ...(route ? ["## 执行步骤与测试方法", ...route.stages.flatMap(({label, check, ids}, i) => [
      "### " + (i + 1) + ". " + label, check, "对应文末的测试方法　" + ids.join("、"),
    ])] : []),
    ...solution.sections.flatMap(({title, blocks}, i) => [
      "## " + title,
      ...(route && i === 0 ? [solution.summary, markdownFigure(key)] : []),
      ...(sectionFigures[key]?.[title] ? [markdownFigure(sectionFigures[key][title])] : []),
      ...blocks.map(markdownBlock),
    ]),
    "## 设计依据",
    solution.sources.map(({label, url, use}) => "- [" + label + "](" + url + ")　" + use).join("\n"),
  ].join("\n\n");
}
