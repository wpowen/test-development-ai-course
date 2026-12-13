import { attachPlan } from "./inline-plan.ts";
import drillIndex from "../content/drill-index.json" with { type: "json" };
import { PlanCommand } from "./plan-command.ts";
import { checks } from "../content/fieldwork/index.ts";
import { fieldCommand, fieldExit, fieldFormat, fieldIntro, fieldRun, fieldUsage, planBase, psTitle } from "../content/fieldwork/program.ts";
import { PlanFigure } from "./plan-figure.ts";
import { createElement as h } from "react";
import { methods } from "../content/test-methods/index.ts";
import { buildTopicMarkdown, methodSections } from "../content/test-methods/markdown.ts";
import { applicationFor } from "../content/rfc-blueprints/comparison.ts";
import { methodsFor } from "../content/rfc-blueprints/methods.ts";

export const topicSections = [...methodSections.slice(0, 3), ["inline-plan", "实施与现场用例"], ...methodSections.slice(3)];

export function TopicBody({ id, moduleId, folder }: { id: string; moduleId: string; folder?: string }) {
  const t = methods[id];
  const pair = applicationFor(moduleId, id);
  const field = checks[id];
  const drill = drillIndex[id as keyof typeof drillIndex];
  const base = folder ? folder.replace(/topics\/$/, "") : planBase;
  const script = id + ".py";
  const href = folder ? folder + id + ".md"
    : "data:text/markdown;charset=utf-8," + encodeURIComponent(buildTopicMarkdown(id, moduleId));
  const heading = (i: number) => h("h2", { id: methodSections[i][0] }, methodSections[i][1]);
  return h("div", { className: "design-article topic-article", "data-topic": id },
    h("h1", null, t.title),
    h("p", { className: "design-abstract" }, t.scope),
    h("div", { className: "topic-files plan-actions" },
      h("button", { type: "button", "data-jump": "topic-script",
        onClick: () => {
          const details = document.getElementById("topic-script") as HTMLDetailsElement;
          details.open = true;
          details.scrollIntoView({ block: "start" });
        } }, "查看复算脚本 ↓"),
      h("a", { download: script, href: base + "checks/" + script }, "下载 " + script)),
    id === "TD-PS10" && h("aside", { className: "special-plan", "aria-label": psTitle },
      h("strong", null, "带压恢复演练与现场用例"),
      h("p", null, "沿着同一条时间线核对超时、限流、降级与回流。完整方案附本地演练、24 条现场用例和原始记录。"),
      h("div", { className: "topic-files plan-actions" },
        h("button", { type: "button", "data-detail": "s05", disabled: true }, "超时规则 ↓"),
        h("button", { type: "button", "data-detail": "s15", disabled: true }, "压测与恢复 ↓"),
        h("button", { type: "button", "data-detail": "s22", disabled: true }, "现场用例 ↓"),
        h("a", { href: base + "TD-PS10.zip", download: "TD-PS10.zip" }, "下载执行与证据包"))),
    drill && h("aside", { className: "special-plan", "aria-label": "专项演练与现场用例" },
      h("strong", null, drill.title),
      h("p", null, drill.faults.length + " 组故障对照 · " + drill.cases + " 条现场用例 · 含原始记录和复算工具"),
      h("div", { className: "topic-files plan-actions" },
        h("button", { type: "button", "data-detail": "replay", disabled: true }, "复现实验 ↓"),
        h("button", { type: "button", "data-detail": "cases", disabled: true }, "现场用例 ↓"),
        h("a", { href: base + id + ".zip", download: id + ".zip" }, "下载执行与证据包"))),
    h(PlanFigure, { id }),
    heading(0), h("p", null, t.setup),
    heading(1), h("ol", { className: "method-steps" }, ...t.steps.map((step, i) => h("li", { key: i }, step))),
    heading(2), h("p", null, t.criteria),
    h("div", { id: "inline-plan", "data-plan": base + id + ".html", ref: attachPlan }, "正在加载实施方案…"),
    h("section", { className: "field-run" },
      h("h2", { id: "topic-field" }, field.title),
      h("p", null, field.capture),
      h("p", null, field.interpret),
      h("details", { className: "field-panel", id: "topic-script" },
        h("summary", null, "复制脚本，在本机对比两组记录"),
        h("p", null, fieldIntro),
        h(PlanCommand, { code: fieldCommand(field), label: "复制脚本" })),
      h("details", { className: "field-panel" },
        h("summary", null, "用项目记录复核"),
        h("p", null, h("a", { download: script, href: base + "checks/" + script }, "下载 " + script), " · ", fieldUsage),
        h(PlanCommand, { code: fieldRun(id) }),
        h("p", null, fieldFormat),
        h("p", null, fieldExit)),
      h("ul", { className: "field-sources" },
        ...field.sources.map(([label, url, use]) => h("li", { key: url },
          h("a", { href: url, target: "_blank", rel: "noreferrer" }, label), " ", use)))),
    heading(4), h("p", null, t.delivery),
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
