import { PlanFigure } from "./plan-figure.ts";
import { createElement as h } from "react";
import { methods } from "../content/test-methods/index.ts";
import { buildTopicMarkdown, methodSections } from "../content/test-methods/markdown.ts";
import { applicationFor } from "../content/rfc-blueprints/comparison.ts";
import { methodsFor } from "../content/rfc-blueprints/methods.ts";

export const topicSections = methodSections;

export function TopicBody({ id, moduleId, folder }: { id: string; moduleId: string; folder?: string }) {
  const t = methods[id];
  const pair = applicationFor(moduleId, id);
  const href = folder ? folder + id + ".md"
    : "data:text/markdown;charset=utf-8," + encodeURIComponent(buildTopicMarkdown(id, moduleId));
  const heading = (i: number) => h("h2", { id: topicSections[i][0] }, topicSections[i][1]);
  return h("div", { className: "design-article topic-article", "data-topic": id },
    h("h1", null, t.title),
    h("p", { className: "design-abstract" }, t.scope),
    h(PlanFigure, { id }),
    heading(0), h("p", null, t.setup),
    heading(1), h("ol", { className: "method-steps" }, ...t.steps.map((step, i) => h("li", { key: i }, step))),
    heading(2), h("p", null, t.criteria),
    heading(3), h("p", null, t.delivery),
    h("div", { className: "topic-files" },
      h("a", { download: id + ".md", href }, "下载测试方法（Markdown）"),
      h("a", { href: "#plan" }, "查看测试总方案")),
    h("details", { className: "design-extra" },
      h("summary", null, "工具选择与方法依据"),
      h("p", null, pair.choice),
      h("ul", null, ...[pair.vendor, pair.repo].map(([label, url, fact]) =>
        h("li", { key: url }, h("a", { href: url, target: "_blank", rel: "noreferrer" }, label), " ", fact)),
        ...methodsFor(id).map(s => h("li", { key: s.url }, h("a", { href: s.url, target: "_blank", rel: "noreferrer" }, s.title), " ", s.scope)))));
}
