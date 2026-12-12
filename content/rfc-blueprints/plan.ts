import type { TutorialPage } from "../course.ts";
import { labFaults } from "../curated/lab-observations.ts";
import { LESSON_EXEC_SPEC_BY_PAGE_ID, MODULE_RFC_BY_ID } from "./index.ts";
import { methodSources, methodsFor, reviewedOn } from "./methods.ts";
import { applicationFor, comparisons } from "./comparison.ts";
import { exercises } from "./calculation.ts";
import type { LessonExecutionSpec, ModuleRfcBlueprint } from "./types.ts";

export const moduleNote = "教学案例 · 背景数字、工期、预算和目标均为示例。立项前先测基线，确认样本、资源与签核人。";
export const lessonNote = "下列数据用于演算。项目阈值须按实际风险和基线确认，离线实验只验证指定规则。";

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

function textRows(rows: string[][]) {
  return rows.map(([label, value]) => `- **${label}** ${value}`).join("\n");
}

function lessonText(page: TutorialPage) {
  const spec = LESSON_EXEC_SPEC_BY_PAGE_ID[page.id];
  const pair = applicationFor(page.moduleId, page.id);
  const exercise = exercises[page.id];
  const [signal, description] = labFaults[page.id];
  const commands = page.blocks.flatMap((b) => b.technical?.kind === "command" ? [b.technical] : []);
  const dir = commands[0].workingDirectory.replace(/^materials\//, "");
  const archive = dir.split("/")[0];
  const command = commands[0].content;
  const detail = command.includes("specialty_lab.py") ? `只切换预置规则“${description}”的状态。真实行为与副作用须另测。`
    : command.includes("scripts/run_lab.py") ? `${description}。本包只检查预设字段，项目结论需要独立采集原始数据。`
    : description;
  const lines = [
    `### ${page.id} ${page.title}`, "", `**交付物** ${page.artifact}`, "",
    textRows(verificationRows(spec)), "", textRows(decisionRows(spec)), "",
    `**工具接入** [${pair.vendor[0]}](${pair.vendor[1]}) 与 [${pair.repo[0]}](${pair.repo[1]})。 ${pair.application}`, "",
    `**单项复算** ${exercise.context}`, "",
    ...[exercise.initial, exercise.alternate].map((value) => {
      const { decision, result } = exercise.evaluate(value);
      return `- ${exercise.label} = ${value}，${decision}。 ${result}`;
    }), "",
    `**离线复验** 解压 [${archive}.zip](../materials/${archive}.zip)，进入 \`${dir}/\`。核对 \`${signal}\`。${detail}`, "",
  ];
  for (const cmd of commands) {
    const multiple = cmd.content.includes("\n");
    const codes = multiple ? "逐行 0 → 1 → 0，第二行须命中清单指定的失败规则" : String(cmd.expectedExitCode);
    const files = cmd.expectedArtifacts.map((file) => `\`${file}\``).join("、") || "保留三次标准输出";
    const reports = cmd.stepId === "cycle" && cmd.expectedArtifacts.length === 1 ? " 逐轮报告见汇总中的 phases[].report。" : "";
    lines.push("~~~sh", cmd.content, "~~~", "", `预期退出码 ${codes}。证据 ${files}。${reports}`, "");
  }
  lines.push(`**方法依据** ${methodsFor(page.id).map((s) => `[${s.title}](${s.url})`).join("、")}`, "");
  return lines.join("\n");
}

export function buildModulePlan(module: { id: string; title: string }, lessons: TutorialPage[]) {
  const rfc = MODULE_RFC_BY_ID[module.id];
  const selected = lessons.filter((p) => p.moduleId === module.id);
  const targets = new Set([module.id, ...selected.map((p) => p.id)]);
  const list = (values: string[]) => values.map((v) => "- " + v).join("\n");
  return [
    `# ${rfc.rfcCode} ${module.title}`, "",
    `> ${moduleNote} 资料核查于 ${reviewedOn}。\n> 项目 ______ 候选版本 ______ 对照版本 ______ 责任人 ______ 复核人 ______ 日期 ______`, "",
    "## 1. 评审范围", "", rfc.problemContext, "", "### 目标与验收", "", list(rfc.goals), "",
    "### 范围外", "", list(rfc.nonGoals), "", "## 2. 实施设计", "", textRows(moduleRows(rfc)), "",
    ...rfc.tradeoffs.flatMap((t) => [`### ${t.decision}`, "", textRows([["采用", t.chosen], ["备选", t.rejected], ["取舍", t.rationale]]), ""]),
    "### 市场方案与开源实现", "",
    "下列能力来自产品文档与公开仓库。取舍和接入步骤是课程建议。采购或部署前，先在获准的环境中用同一批样本核对导出结果、版本、费用、许可与数据去向。", "",
    ...comparisons[module.id].pairs.flatMap(({ topic, vendor, repo, choice }) => [
      `#### ${topic}`, "",
      `- [${vendor[0]}](${vendor[1]}) ${vendor[2]}`,
      `- [${repo[0]}](${repo[1]}) ${repo[2]}`,
      `- **怎么选** ${choice}`, "",
    ]),
    "## 3. 排期与资源", "", ...rfc.rolloutPhases.flatMap((p) => [`### ${p.phase}（${p.window}）`, "", textRows([["交付物", p.deliverable], ["进入下一阶段的条件", p.exitGate]]), ""]),
    rfc.costBudget, "", "## 4. 风险与恢复", "",
    ...rfc.risksAndRunbook.flatMap((risk) => [`### ${risk.risk}`, "", textRows([["预防", risk.mitigation], ["处置", risk.rollback]]), ""]),
    `## 5. 逐课实施与验收（${selected.length} 项）`, "",
    "文档中的本地链接按整套方案包的目录组织。单独下载本文件时，可在对应课页末尾的随课物料中取得实验 ZIP。", "",
    "用 Python 3 在各自的干净解压目录中运行。若 ZIP 顶层直接是 README 和脚本，先将它们解压到与压缩包同名的目录。逐条运行，故障轮的非零码是预期结果。整组 cycle 命令应返回 0，且报告内部的基线、故障、修复依次为 0、1、0。旧报告、脚本异常或缺少预期失败项均不能作为本次证据。", "",
    "以下实验使用合成输入。模拟规则、字段检查和性能序列都不能证明实际系统达标。接入项目时替换环境与数据来源，保留独立判据，重新采集实测结果。禁止向外部工具提交密钥、生产身份或未脱敏记录。", "",
    ...(["TD-M00", "TD-M03", "TD-M04", "TD-M07"].includes(module.id) ? [
      "### 跨模块演练 · 退款记录核对", "",
      "将 [gate.py](../examples/refund-review/gate.py)、[plan.json](../examples/refund-review/plan.json) 和 [observed.json](../examples/refund-review/observed.json) 放在同一目录。运行 `python3 gate.py plan.json observed.json`，先确认退出码为 0。复制实测记录，把 retry 的入账项再添一笔，运行时改用副本，应得 1 和 retry/LEDGER。另取原记录副本，仅改 run_id，应得 2 和 STALE_OR_MISSING_RUN。不得更改独立预期迎合结果。", "",
    ] : []),
    ...selected.map(lessonText),
    "## 6. 项目复核记录", "",
    "按风险项复制一行。写明数据来源、样本范围与排除规则。缺证据或样本不足时保留待核状态，不计作通过。", "",
    "| 课号 / 风险 | 版本和环境 | 窗口及样本 | 预期 / 实测 | 原始记录 | 结论及理由 | 责任人与期限 |",
    "| --- | --- | --- | --- | --- | --- | --- |",
    ...selected.map((p) => `| ${p.id} | | | | | 待核 | |`), "",
    "- [ ] 逐项核对依据版本、数据授权、失败样本和独立复核结果。",
    "- [ ] 写明未测范围、阻断项及剩余风险。例外须有范围、授权人、到期时间和撤回条件。",
    "- [ ] 记录处置动作、恢复后复测窗口及结果。已产生的外部副作用需另行对账。",
    "- [ ] 结论 ______ 批准人 ______ 生效范围 ______ 复查日期 ______", "",
    "## 7. 方法来源与适用范围", "",
    ...methodSources.filter((s) => s.ids.some((id) => targets.has(id))).map((s) =>
      `- [${s.title}](${s.url})（${s.ids.filter((id) => targets.has(id)).join("、")}） ${s.scope}`), "",
  ].join("\n");
}
