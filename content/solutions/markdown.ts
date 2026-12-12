import type { Solution, SolutionBlock } from "./types.ts";

function markdownBlock(block: SolutionBlock) {
  if (typeof block === "string") return block;
  if ("code" in block && block.language === "python") return [
    "用 Python 3 标准库复算。文件名 `" + block.filename + "`，运行 `python3 " + block.filename + "`。", "",
    "~~~python", block.code, "~~~",
  ].join("\n");
  if ("code" in block) return ["~~~" + block.language, block.code, "~~~"].join("\n");
  const row = (fields: string[]) => "| " + fields.map((field) => field.replaceAll("|", "\\|").replaceAll("\n", "<br>")).join(" | ") + " |";
  return [row(block.headers), row(block.headers.map(() => "---")), ...block.rows.map(row)].join("\n");
}

export function solutionMarkdown(id: string, solution: Solution) {
  return [
    "# " + solution.title, solution.summary,
    "> " + id + " · 参考设计。文中数据用于复算，部署前需用本项目已获授权的记录确认阈值。Python 代码只依赖标准库。",
    ...solution.sections.flatMap(({title, blocks}) => ["## " + title, ...blocks.map(markdownBlock)]),
    "## 设计依据",
    solution.sources.map(({label, url, use}) => "- [" + label + "](" + url + ")　" + use).join("\n"),
  ].join("\n\n");
}
