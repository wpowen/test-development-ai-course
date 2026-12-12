import { topics } from "../topic-reviews/index.ts";
import { commands as topicCommands } from "../topic-reviews/script.ts";
import { solutions } from "../solutions/index.ts";
import { solutionMarkdown } from "../solutions/markdown.ts";
import type { TutorialPage } from "../course.ts";
import { labFaults } from "../curated/lab-observations.ts";
import { LESSON_EXEC_SPEC_BY_PAGE_ID, MODULE_RFC_BY_ID } from "./index.ts";
import { methodSources, methodsFor, reviewedOn } from "./methods.ts";
import { applicationFor, comparisons } from "./comparison.ts";
import { exercises } from "./calculation.ts";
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

function textRows(rows: string[][]) {
  return rows.map(([label, value]) => `- **${label}** ${value}`).join("\n");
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

function lessonText(page: TutorialPage) {
  const spec = LESSON_EXEC_SPEC_BY_PAGE_ID[page.id];
  const pair = applicationFor(page.moduleId, page.id);
  const exercise = exercises[page.id];
  const [signal] = labFaults[page.id];
  const commands = page.blocks.flatMap((b) => b.technical?.kind === "command" ? [b.technical] : []);
  const dir = commands[0].workingDirectory.replace(/^materials\//, "");
  const archive = dir.split("/")[0];
  const detail = labScope(page);
  const topic = topics[page.id];
  const link = "https://wpowen.github.io/test-development-ai-course/technical-plans/topics/" + page.id;
  const lines = [
    `### ${page.id} ${topic.title}`, "", topic.situation, "", topic.analysis, "", topic.action, "",
    `**复算边界** ${topic.check.scope}`, "",
    `[专题和完整代码](${link}.md) · [下载 Python 脚本](${link}.py) · 包内路径 \`topics/${page.id}.py\``, "",
    "**相关实施记录** 以下算例可单独核对。除非已核实版本和批次相同，数据不能并入上面的示例。", "",
    textRows(verificationRows(spec)), "", textRows(decisionRows(spec)), "",
    `**工具接入** [${pair.vendor[0]}](${pair.vendor[1]}) 与 [${pair.repo[0]}](${pair.repo[1]})。${pair.application}`, "",
    `**判定示例** ${exercise.context}`, "",
    ...[exercise.initial, exercise.alternate].map((value) => {
      const { decision, result } = exercise.evaluate(value);
      return `- ${exercise.label} = ${value}，${decision}。${result}`;
    }), "",
    `**离线复验** 解压 [${archive}.zip](../materials/${archive}.zip)，进入 \`${dir}/\`。核对 \`${signal}\`。${detail}`, "",
  ];
  for (const cmd of commands) {
    const multiple = cmd.content.includes("\n");
    const codes = multiple ? "逐行执行，退出码应依次为 0 → 1 → 0。第二条命令应触发清单指定的失败项" : `预期退出码为 ${cmd.expectedExitCode}`;
    const files = cmd.expectedArtifacts.map((file) => `\`${file}\``).join("、");
    const reports = cmd.stepId === "cycle" && cmd.expectedArtifacts.length === 1 ? "每轮报告的路径记在汇总文件的 `phases[].report` 中。" : "";
    lines.push("~~~sh", cmd.content, "~~~", "", `${codes}。${files ? "打开并核对 " + files : "保留三次运行的标准输出"}。${reports}`, "");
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
    solutionMarkdown(module.id, solutions[module.id]), "",
    "## 实施附录", "",
    "下表及选型资料供项目评审使用。正文和附录中的算例各自独立，不能把不同版本的记录拼成一次验收。", "",
    `[在线方案和专题目录](https://wpowen.github.io/test-development-ai-course/#${module.id}) · ${rfc.rfcCode}`, "",
    "<details>", "<summary>展开分工、选型、排期、风险与逐项复核记录</summary>", "",
    `> ${moduleNote} 资料核查于 ${reviewedOn}。\n> 项目 ______ 候选版本 ______ 对照版本 ______ 责任人 ______ 复核人 ______ 日期 ______`, "",
    "## 1. 项目边界和验收目标", "", rfc.problemContext, "", "### 目标与验收", "", list(rfc.goals), "",
    "### 范围外", "", list(rfc.nonGoals), "", "## 2. 任务分工与工具选型", "", textRows(moduleRows(rfc)), "",
    ...rfc.tradeoffs.flatMap((t) => [`### ${t.decision}`, "", textRows([["采用", t.chosen], ["备选", t.rejected], ["取舍", t.rationale]]), ""]),
    "### 市场方案与开源实现", "",
    "功能说明来自产品文档和公开仓库。选型和接入方法是参考设计。采购或部署前，先在获准的环境中用同一批样本试用两套方案，比较导出结果，再核对版本、费用、许可证和数据去向。", "",
    ...comparisons[module.id].pairs.flatMap(({ topic, vendor, repo, choice }) => [
      `#### ${topic}`, "",
      `- [${vendor[0]}](${vendor[1]}) ${vendor[2]}`,
      `- [${repo[0]}](${repo[1]}) ${repo[2]}`,
      `- **怎么选** ${choice}`, "",
    ]),
    "## 3. 排期与资源", "", ...rfc.rolloutPhases.flatMap((p) => [`### ${p.phase}（${p.window}）`, "", textRows([["交付物", p.deliverable], ["进入下一阶段的条件", p.exitGate]]), ""]),
    rfc.costBudget, "", "## 4. 风险与恢复", "",
    ...rfc.risksAndRunbook.flatMap((risk) => [`### ${risk.risk}`, "", textRows([["预防", risk.mitigation], ["处置", risk.rollback]]), ""]),
    `## 5. 专题核对与离线演示（${selected.length} 项）`, "",
    "### 如何核对实验结果", "",
    "每个专题在包内的 `technical-plans/topics/` 下配有同名 Markdown 和 Python 文件。从该目录执行下列命令，先跑三个内置样本，再把反例写到新文件单独验证。最后一行应返回 BLOCK 和退出码 1。将 bad 换为 good 或 missing 后重做后两步，分别返回 PASS（0）和 UNKNOWN（2）。", "",
    "~~~sh", topicCommands(selected[0].id), "~~~", "",
    "下文另列出原附件的流程演示。请分开核对这两类程序的退出码。", "",
    "1. 仅下载了本文时，可从[在线资料库](https://github.com/wpowen/test-development-ai-course/tree/main/public/materials)按文件名取回对应 ZIP。下文相对链接适用于整套方案包。",
    "2. 每次解压到空目录。若打开 ZIP 就能看到 README 和脚本，请把它们放进与压缩包同名的文件夹。",
    "3. 在指定目录下用 Python 3 逐条执行命令。正常、故障、修复三轮的退出码应依次为 0、1、0。如果用一条 cycle 命令运行三轮，命令本身应返回 0。",
    "4. 打开本次生成的报告，核对故障轮是否触发了指定的检查项。旧报告、路径错误或脚本异常都不能证明测试发现了故障。", "",
    "实验使用模拟数据。验收真实项目时，保留独立的判断依据，换成项目环境和获准使用的数据，重新采集结果。不要向外部工具提交密钥、生产身份信息或未脱敏记录。", "",
    ...(["TD-M00", "TD-M03", "TD-M04", "TD-M07"].includes(module.id) ? [
      "### 跨模块演练 · 退款记录核对", "",
      "将 [gate.py](../examples/refund-review/gate.py)、[plan.json](../examples/refund-review/plan.json) 和 [observed.json](../examples/refund-review/observed.json) 放在同一目录。三次检查都用原来的 `plan.json`。", "",
      "1. 运行 `python3 gate.py plan.json observed.json`，确认退出码为 0。",
      "2. 复制 `observed.json`，在副本里给 `retry` 多添一笔入账。把命令最后的文件名换成副本，预期退出码为 1，报告出现 `retry/LEDGER`。",
      "3. 再复制一份原始记录，只改 `run_id`。用新副本运行，预期退出码为 2，报告出现 `STALE_OR_MISSING_RUN`。", "",
    ] : []),
    ...selected.map(lessonText),
    "## 6. 项目复核记录", "",
    "每个风险单列一行，写清原始数据来自哪里，选了哪些样本，又排除了哪些。缺少记录或样本不足时，保留“待核”。", "",
    "| 专题 / 风险 | 版本和环境 | 窗口及样本 | 预期 / 实测 | 原始记录 | 结论及理由 | 责任人与期限 |",
    "| --- | --- | --- | --- | --- | --- | --- |",
    ...selected.map((p) => `| ${p.id} | | | | | 待核 | |`), "",
    "- [ ] 逐项核对依据版本、数据授权、失败样本和独立复核结果。",
    "- [ ] 写明未测范围、阻断项及剩余风险。例外须有范围、授权人、到期时间和撤回条件。",
    "- [ ] 记录处置动作、恢复后复测窗口及结果。已产生的外部副作用需另行对账。",
    "- [ ] 结论 ______ 批准人 ______ 生效范围 ______ 复查日期 ______", "",
    "## 7. 方法来源与适用范围", "",
    ...methodSources.filter((s) => s.ids.some((id) => targets.has(id))).map((s) =>
      `- [${s.title}](${s.url})（${s.ids.filter((id) => targets.has(id)).join("、")}） ${s.scope}`), "",
    "</details>", "",
  ].join("\n");
}
