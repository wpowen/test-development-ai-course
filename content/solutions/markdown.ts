import { markdownFigure, sectionFigures } from "../plan-diagrams/index.ts";
import type { Solution, SolutionBlock } from "./types.ts";

function markdownBlock(block: SolutionBlock) {
  if (typeof block === "string") return block;
  if ("code" in block) return ["~~~" + block.language, block.code, "~~~"].join("\n");
  const row = (fields: string[]) => "| " + fields.map((field) => field.replaceAll("|", "\\|").replaceAll("\n", "<br>")).join(" | ") + " |";
  return [row(block.headers), row(block.headers.map(() => "---")), ...block.rows.map(row)].join("\n");
}

export function solutionMarkdown(id: string, solution: Solution) {
  const key = id === "总方案" ? "plan" : id;
  return [
    "# " + solution.title, solution.summary,
    markdownFigure(key),
    "> " + id + " · 在执行前确认适用范围、版本、判据和负责人。",
    ...solution.sections.flatMap(({title, blocks}) => [
      "## " + title,
      ...(sectionFigures[key]?.[title] ? [markdownFigure(sectionFigures[key][title])] : []),
      ...blocks.map(markdownBlock),
    ]),
    "## 设计依据",
    solution.sources.map(({label, url, use}) => "- [" + label + "](" + url + ")　" + use).join("\n"),
  ].join("\n\n");
}
