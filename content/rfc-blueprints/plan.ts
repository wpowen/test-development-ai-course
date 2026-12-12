import { routes } from "../execution/index.ts";
import { methods } from "../test-methods/index.ts";
import { fieldIntro, fieldUsage, fieldFormat, fieldExit, fieldRun } from "../fieldwork/program.ts";
import { methodText } from "../test-methods/markdown.ts";
import { solutions } from "../solutions/index.ts";
import { solutionMarkdown } from "../solutions/markdown.ts";
import type { TutorialPage } from "../course.ts";
import { labFaults } from "../curated/lab-observations.ts";
import { methodSources } from "./methods.ts";
import { comparisons } from "./comparison.ts";
import type { LessonExecutionSpec, ModuleRfcBlueprint } from "./types.ts";

export const moduleNote = "这是一份参考设计。样例数据用于复算，工期和预算供估算。上线前请按项目基线确认阈值和责任人。";
export const lessonNote = "下面用示例数据演算。离线实验只检查指定规则。项目验收前，请根据实际风险和已有测试结果确定阈值。";

export function moduleRows({ implementation: x }: ModuleRfcBlueprint) {
  return [["分工与签核", x.owner], ["数据流与异常分支", x.flow], ["度量与样本", x.measurement], ["交接与恢复", x.handoff]];
}

export function verificationRows({ verification: x }: LessonExecutionSpec) {
  return [["准备输入", x.input], ["独立判定", x.check], ["算例与结论", x.example], ["交付与复验", x.handoff]];
}

export function decisionRows(s: LessonExecutionSpec) {
  return [
    ["验收条件示例", s.sloThreshold], ["本次不覆盖", s.nonGoal], ["选型与代价", s.keyTradeoff],
    ["执行时机与接入点", s.ciHook], ["失败处置与回退", s.fallbackRollback],
  ];
}

export function labScope(page: TutorialPage) {
  const command = page.blocks.find(b => b.technical?.kind === "command")?.technical?.content ?? "";
  const [, description] = labFaults[page.id];
  if (page.id === "TD-AG-02") return "原附件直接读取标注好的错误类别。要验证归因，需要比对工具实参、返回值和下一步实际采用的值。";
  if (page.id === "TD-AP05") return "原附件同时改变并发、间隔和工具耗时，归因栏只检查是否填写。要确认瓶颈，须固定其余条件分开重测。";
  if (page.id === "TD-T18") return "原附件用预置标志演示故障是否被检出。验收时须在同一提交上运行基线、已知错误和恢复三轮，并核对失败位置。";
  if (page.id === "TD-QP02") return "旧演示将分支头切回 A 来恢复检查。B 仍需重新检出并生成新报告，不能拿这次恢复作为 B 的执行证据。";
  if (command.includes("specialty_lab.py")) return `此处用预置状态演示“${description}”这项规则。接入系统后要独立核对请求和写入结果。`;
  if (command.includes("scripts/run_lab.py")) return `${description.replace(/。$/, "")}。原附件只检查预设字段，现场验收须另取原始记录。`;
  if (command.includes("pipeline.py page-cycle")) return "原附件只核对资料包，按预置阶段演示评审拦截。它无法评价评审意见或判断实际退款次数。";
  return description;
}

export function buildModulePlan(module: { id: string }, pages: TutorialPage[]) {
  const order = routes[module.id].stages.flatMap(stage => stage.ids);
  const selected = pages.filter(p => p.moduleId === module.id).sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  const targets = new Set([module.id, ...selected.map(p => p.id)]);
  return [
    solutionMarkdown(module.id, solutions[module.id]), "",
    "## 实施附录 · 分项测试方法", "",
    fieldIntro, "", fieldUsage, "",
    "以下命令对应本专项第一项方法。核对其他方法时，把文件名换为相应的编号。", "",
    "~~~sh", fieldRun(order[0]), "~~~", "", fieldFormat, "", fieldExit, "",
    ...selected.flatMap(({ id }) => [
      "### " + id + " " + methods[id].title, "", methodText(id, "####"),
    ]),
    "## 工具选型与接入限制", "",
    "按项目已有的部署方式、数据权限和导出要求选择工具。采用前用同一批经授权的记录比较结果，并核实版本、费用、许可证及替换成本。", "",
    ...comparisons[module.id].pairs.flatMap(({ topic, vendor, repo, choice }) => [
      "### " + topic, "", choice, "",
      ...[vendor, repo].map(([name, url, fact]) => "- [" + name + "](" + url + ") " + fact), "",
    ]),
    "## 执行与评审记录", "",
    "在 `case-plan.csv` 里按用例编号和配置分别列出必测项。将本专项使用的分项编号写在方法编号栏，执行前确认独立预期、禁止结果和负责人。", "",
    "按总方案第六节建立执行轮次。逐项填写 `results.csv`，把原始记录与缺陷号交给复核人。保留首次失败，修复后另建轮次复测。将适用范围、未解决的问题和复测安排汇入 `project-template.md`。", "",
    "## 方法来源与适用范围", "",
    ...methodSources.filter(s => s.ids.some(id => targets.has(id))).map(s =>
      "- [" + s.title + "](" + s.url + ")（" + s.ids.filter(id => targets.has(id)).join("、") + "）" + s.scope), "",
  ].join("\n");
}
