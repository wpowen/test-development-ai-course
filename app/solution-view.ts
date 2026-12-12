import { topics } from "../content/topic-reviews/index.ts";
import { pages } from "../content/course.ts";
import { createElement as h } from "react";
import { solutions } from "../content/solutions/index.ts";
import type { SolutionBlock } from "../content/solutions/types.ts";
import { courseCases, courseIntroduction, designGroups, GITHUB_REPOSITORY_URL } from "../content/site.ts";

// The GitHub Pages exporter renders these same elements to static HTML.
export function SolutionDirectory({ moduleCount, topicCount, commandCount, archive = "https://wpowen.github.io/test-development-ai-course/technical-plans.zip" }: {
  moduleCount: number; topicCount: number; commandCount: number; archive?: string;
}) {
  return h("div", { className: "solution-directory" },
    h("header", { className: "design-intro" },
      h("div", { className: "design-line" }, "测试开发 × AI", h("span", null, moduleCount + " 份技术方案")),
      h("h1", null, "质量工程技术方案"),
      h("p", null, courseIntroduction.planSummary),
      h("div", { className: "design-links" },
        h("a", { href: GITHUB_REPOSITORY_URL + "/blob/main/docs/TECHNICAL-PLAN.md" }, "读项目总方案 ↗"),
        h("a", { href: archive, download: "technical-plans.zip" }, "下载全部方案 ↓"))),
    ...designGroups.map(({title, moduleIds}) => h("section", { key: title, className: "design-group" },
      h("h2", null, title),
      ...moduleIds.map((id) => h("a", { key: id, className: "design-row", href: "#" + id },
        h("span", null, id), h("b", null, solutions[id].title), h("span", { "aria-hidden": true }, "↗"))))),
    h("section", { className: "design-group" },
      h("h2", null, "相关案例与核对资料"),
      h("p", { className: "design-note" }, "各方案可下载 Markdown。另有 ", topicCount, " 个专题，每个都附有可替换输入的核对脚本。原资料中的 ",
        h("strong", null, commandCount), h("span", null, " 个实验步骤"), "供查阅。 ",
        h("a", { href: archive.replace(/\.zip$/, "/RESULTS.md"), download: "RESULTS.md" }, "下载专题索引与复跑结果 ↓")),
      ...courseCases.map((item) => h("a", { key: item.target, className: "design-row", href: "#" + item.target },
        h("span", null, item.tag), h("b", null, item.title), h("span", { "aria-hidden": true }, "↗")))),
    h("p", { className: "design-note" }, courseIntroduction.labScope));
}

function inline(text: string) {
  return text.split(/`([^`]+)`/g).map((part, i) => i % 2 ? h("code", { key: i }, part) : part);
}

function renderBlock(block: SolutionBlock, key: number, scriptDir?: string) {
  if (typeof block === "string") return h("p", { key }, inline(block));
  if ("code" in block) {
    const code = h("pre", { tabIndex: 0 }, h("code", null, block.code));
    if (block.language !== "python") return h("div", { key }, code);
    return h("details", { key, className: "design-script" },
      h("summary", null, "查看 Python 核对脚本"),
      h("p", null, h("a", { download: block.filename, href: scriptDir ? scriptDir + block.filename : "data:text/plain;charset=utf-8," + encodeURIComponent(block.code) }, "下载 " + block.filename),
        "，在文件所在目录执行 ", h("code", null, "python3 " + block.filename), "。仅用标准库，含模拟输入和断言。"),
      code);
  }
  return h("div", { key, className: "design-table" },
    h("table", null,
      h("thead", null, h("tr", null, ...block.headers.map((value, i) => h("th", { key: i, scope: "col" }, inline(value))))),
      h("tbody", null, ...block.rows.map((row, i) => h("tr", { key: i },
        ...row.map((value, j) => h("td", { key: j },
          h("span", { className: "design-label", "aria-hidden": true }, block.headers[j]), inline(value))))))));
}

export function SolutionBody({ id, scriptDir }: { id: string; scriptDir?: string }) {
  const solution = solutions[id];
  const related = pages.filter(p => p.moduleId === id);
  return h("div", { className: "design-article" },
    h("h1", null, solution.title),
    h("p", { className: "design-abstract" }, inline(solution.summary)),
    h("details", { className: "topic-nav" },
      h("summary", null, "按问题查阅 · " + related.length + " 个专题与核对脚本"),
      ...related.map(({ id }) => h("a", { key: id, className: "design-row", href: "#" + id },
        h("span", null, id), h("b", null, topics[id].title), h("span", { "aria-hidden": true }, "↗")))),
    ...solution.sections.map(({ title, blocks }, i) => h("section", { key: title },
      h("h2", { id: "design-" + (i + 1) }, title), ...blocks.map((block, j) => renderBlock(block, j, scriptDir)))),
    h("section", { className: "design-sources" },
      h("h2", null, "设计依据"),
      h("ul", null, ...solution.sources.map(({ label, url, use }) => h("li", { key: url },
        h("a", { href: url, target: "_blank", rel: "noreferrer" }, label), "　", inline(use))))));
}
