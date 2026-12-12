import { markdownFigure } from "../plan-diagrams/index.ts";
import { checks } from "../fieldwork/index.ts";
import { fieldMarkdown } from "../fieldwork/program.ts";
import { methods } from "./index.ts";
import { solutions } from "../solutions/index.ts";
import { applicationFor } from "../rfc-blueprints/comparison.ts";
import { methodsFor } from "../rfc-blueprints/methods.ts";

export const methodSections = [
  ["topic-setup", "环境与数据准备"], ["topic-steps", "测试步骤"],
  ["topic-criteria", "判定与复测"], ["topic-field", "复算与现场核对"], ["topic-delivery", "交付记录"],
] as const;

export function methodText(id: string, heading = "##") {
  const t = methods[id];
  return [
    t.scope, "", markdownFigure(id), "",
    heading + " " + methodSections[0][1], "", t.setup, "",
    heading + " " + methodSections[1][1], "", ...t.steps.map((s, i) => (i + 1) + ". " + s), "",
    heading + " " + methodSections[2][1], "", t.criteria, "",
    fieldMarkdown(id, checks[id], heading),
    heading + " " + methodSections[4][1], "", t.delivery, "",
  ].join("\n");
}

export function buildTopicMarkdown(id: string, moduleId: string) {
  const pair = applicationFor(moduleId, id);
  return [
    "# " + methods[id].title, "",
    id + " · [" + solutions[moduleId].title + "](https://wpowen.github.io/test-development-ai-course/#" + moduleId + ")", "",
    methodText(id),
    "## 工具选择与方法依据", "",
    pair.choice, "",
    ...[pair.vendor, pair.repo].map(([name, url, fact]) => "- [" + name + "](" + url + ") " + fact),
    ...methodsFor(id).map(s => "- [" + s.title + "](" + s.url + ") " + s.scope), "",
  ].join("\n");
}
