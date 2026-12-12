import { PlanFigure } from "./plan-figure.ts";
import { DirectoryMap } from "./plan-plots.ts";
import { sectionFigures } from "../content/plan-diagrams/index.ts";
import { methods } from "../content/test-methods/index.ts";
import { overview } from "../content/solutions/overview.ts";
import { comparisons } from "../content/rfc-blueprints/comparison.ts";
import { pages } from "../content/course.ts";
import { createElement as h } from "react";
import { solutions } from "../content/solutions/index.ts";
import type { SolutionBlock } from "../content/solutions/types.ts";
import { courseIntroduction, designGroups } from "../content/site.ts";

// The GitHub Pages exporter renders these same elements to static HTML.
export function SolutionDirectory({ moduleCount, topicCount, archive = "https://wpowen.github.io/test-development-ai-course/technical-plans.zip" }: {
  moduleCount: number; topicCount: number; archive?: string;
}) {
  return h("div", { className: "solution-directory" },
    h("header", { className: "design-intro" },
      h("div", { className: "intro-copy" },
        h("div", { className: "design-line" }, "测试开发 × AI", h("span", null, moduleCount + " 份专项方案")),
        h("h1", null, "软件与 AI 系统测试方案"),
        h("p", null, courseIntroduction.planSummary),
        h("div", { className: "design-links" },
          h("a", { href: "#plan" }, "阅读测试总方案 →"),
          h("a", { href: archive, download: "technical-plans.zip" }, "下载方案与模板 ↓"))),
      h(DirectoryMap)),
    ...designGroups.map(({title, moduleIds}) => h("section", { key: title, className: "design-group" },
      h("h2", null, title),
      ...moduleIds.map((id) => h("a", { key: id, className: "design-row", href: "#" + id },
        h("span", null, id), h("b", null, solutions[id].title), h("span", { "aria-hidden": true }, "↗"))))),
    h("section", { className: "design-group" },
      h("h2", null, "项目执行材料"),
      h("p", { className: "design-note" }, "每份专项都可下载 Markdown。执行矩阵收录 ", topicCount, " 项测试方法和判定条件。", courseIntroduction.labScope),
      ...[["CSV", "test-matrix.csv", "测试范围与执行矩阵"], ["MD", "project-template.md", "项目测试计划与报告模板"]].map(([tag, file, title]) =>
        h("a", { key: file, className: "design-row", download: file, href: archive.replace(/\.zip$/, "/" + file) },
          h("span", null, tag), h("b", null, title), h("span", { "aria-hidden": true }, "↓")))));
}

function inline(text: string) {
  return text.split(/`([^`]+)`/g).map((part, i) => i % 2 ? h("code", { key: i }, part) : part);
}

function renderBlock(block: SolutionBlock, key: number) {
  if (typeof block === "string") return h("p", { key }, inline(block));
  if ("code" in block) return h("pre", { key, tabIndex: 0 }, h("code", null, block.code));
  return h("div", { key, className: "design-table" },
    h("table", null,
      h("thead", null, h("tr", null, ...block.headers.map((value, i) => h("th", { key: i, scope: "col" }, inline(value))))),
      h("tbody", null, ...block.rows.map((row, i) => h("tr", { key: i },
        ...row.map((value, j) => h("td", { key: j },
          h("span", { className: "design-label", "aria-hidden": true }, block.headers[j]), inline(value))))))));
}

export function SolutionBody({ id, folder = "technical-plans/" }: { id: string; folder?: string }) {
  const solution = id === "plan" ? overview : solutions[id];
  const related = pages.filter(p => p.moduleId === id);
  return h("div", { className: "design-article" },
    h("h1", null, solution.title),
    h("p", { className: "design-abstract" }, inline(solution.summary)),
    h(PlanFigure, { id }),
    id === "plan" && h("div", { className: "topic-files" },
      h("a", { href: folder + "test-matrix.csv", download: "test-matrix.csv" }, "下载测试矩阵"),
      h("a", { href: folder + "project-template.md", download: "project-template.md" }, "项目计划与报告模板")),
    related.length > 0 && h("details", { className: "topic-nav" },
      h("summary", null, "查看 " + related.length + " 项测试方法"),
      ...related.map(({ id }) => h("a", { key: id, className: "design-row", href: "#" + id },
        h("span", null, id), h("b", null, methods[id].title), h("span", { "aria-hidden": true }, "↗")))),
    ...solution.sections.map(({ title, blocks }, i) => h("section", { key: title },
      h("h2", { id: "design-" + (i + 1) }, title),
      sectionFigures[id]?.[title] && h(PlanFigure, { id: sectionFigures[id][title] }),
      ...blocks.map((block, j) => renderBlock(block, j)))),
    id === "plan" ? h("section", null,
      h("h2", { id: "specialties" }, "按测试范围选择专项"),
      ...designGroups.flatMap(g => g.moduleIds).map(mid =>
        h("a", { key: mid, className: "design-row", href: "#" + mid },
          h("span", null, mid), h("b", null, solutions[mid].title), h("span", { "aria-hidden": true }, "→"))))
    : h("details", { className: "design-extra" },
      h("summary", null, "工具选型与接入限制"),
      ...comparisons[id].pairs.map(({ topic, choice, vendor, repo }) =>
        h("section", { key: topic }, h("h3", null, topic), h("p", null, choice),
          ...[vendor, repo].map(([label, url, fact]) => h("p", { key: url },
            h("a", { href: url, target: "_blank", rel: "noreferrer" }, label), "　", fact))))),
    h("section", { className: "design-sources" },
      h("h2", null, "设计依据"),
      h("ul", null, ...solution.sources.map(({ label, url, use }) => h("li", { key: url },
        h("a", { href: url, target: "_blank", rel: "noreferrer" }, label), "　", inline(use))))));
}
