import { createElement as h } from "react";
import { topics } from "../content/topic-reviews/index.ts";
import { buildTopicMarkdown } from "../content/topic-reviews/markdown.ts";
import { cases, commands, topicScript } from "../content/topic-reviews/script.ts";
import { applicationFor } from "../content/rfc-blueprints/comparison.ts";

export const topicSections = [
  ["topic-evidence", "判断依据"], ["topic-action", "处理与复核"], ["topic-check", "用一份记录复算"],
] as const;

function pre(value: string) {
  return h("pre", { tabIndex: 0 }, h("code", null, value));
}

export function TopicBody({ id, moduleId, folder }: { id: string; moduleId: string; folder?: string }) {
  const t = topics[id];
  const pair = applicationFor(moduleId, id);
  const link = (suffix: string, label: string, source: () => string) =>
    h("a", { download: id + suffix, href: folder ? folder + id + suffix
      : "data:text/plain;charset=utf-8," + encodeURIComponent(source()) }, label);
  const heading = (i: number) => h("h2", { id: topicSections[i][0] }, topicSections[i][1]);
  return h("div", { className: "design-article topic-article", "data-topic": id },
    h("h1", null, ...t.title.split("，").map((phrase, key, all) => h("span", { key }, phrase + (key + 1 < all.length ? "，" : "")))),
    h("p", { className: "design-abstract" }, t.situation),
    heading(0), h("p", null, t.analysis),
    heading(1), h("p", null, t.action),
    heading(2), h("p", null, t.check.scope),
    h("div", { className: "topic-files" },
      link(".py", "下载 " + id + ".py", () => topicScript(id, t)),
      link(".md", "下载专题与代码（Markdown）", () => buildTopicMarkdown(id, moduleId))),
    h("p", { className: "topic-help" }, "在空目录用 Python 3.9 或更高版本运行。第一行自检三组模拟数据，第二行导出反例，第三行读取该文件，预期输出 BLOCK 和具体原因。"),
    pre(commands(id)),
    h("p", { className: "topic-help" }, "把 bad 换成 good 或 missing，再执行后两行。也可以直接修改 case.json。单份记录通过返回 0，违反规则返回 1，证据不足返回 2。"),
    h("details", { className: "design-script" }, h("summary", null, "对照三份输入和判定代码"),
      ...cases.map(([key, label, expected]) => h("div", { key },
        h("p", null, label + " · " + key + " → " + expected), pre(JSON.stringify(t.check[key], null, 2)))),
      h("p", null, "判定函数"), pre(t.check.python)),
    h("p", { className: "topic-method" }, h("strong", null, "接入现有系统　"), pair.application, " ",
      h("a", { href: pair.vendor[1], target: "_blank", rel: "noreferrer" }, pair.vendor[0]), " · ",
      h("a", { href: pair.repo[1], target: "_blank", rel: "noreferrer" }, pair.repo[0])));
}
