import type { FieldCheck } from "./types.ts";

export const planBase = "https://wpowen.github.io/test-development-ai-course/technical-plans/";
export const fieldIntro = "在 macOS 或 Linux 终端粘贴下方命令。只用 Python 3.9 或更高版本的标准库，在内存里复算一组对照和一组反例。正常记录应返回空列表，反例应指出具体偏差。";
export const fieldUsage = "在方案包根目录执行第一行，检查对照、反例、缺字段和修复后复测。第二行用于现场记录，先准备两个文件。单独下载脚本时，在下载目录运行并去掉 checks/。";
export const fieldFormat = "expected.json 由复核人从获批清单导出，version 是待测版本，ids 是本次应查的记录编号数组。observed.jsonl 每行一个对象，包含 id、实际读回的 version、原始证据位置 evidence 和按本节字段采集的 data。运行脚本时加上 --format 可打印两行合成数据，分别展示这两个文件的格式。两份文件都用 UTF-8，不从实跑结果倒推应测范围。";
export const fieldExit = "退出码 1 表示查到偏差，2 表示只有缺证或格式问题。两者并存时同时列出，返回 1。返回 0 仅说明所列记录满足这条检查。仍需核对原件、实测版本和本节其余判据。";
export const psTitle = "超时、限流、降级与故障恢复完整方案";

function literal(value: unknown): string {
  if (Array.isArray(value)) return "[" + value.map(literal).join(", ") + "]";
  if (value && typeof value === "object")
    return "{" + Object.entries(value).map(([k, v]) => JSON.stringify(k) + ": " + literal(v)).join(", ") + "}";
  if (typeof value === "boolean") return value ? "True" : "False";
  if (value === null) return "None";
  return JSON.stringify(value);
}

function fields(record: Record<string, unknown>) {
  return "{\n" + Object.entries(record).map(([k, v]) => "    " + JSON.stringify(k) + ": " + literal(v) + ",").join("\n") + "\n}";
}

export function checkDefinition(field: FieldCheck) {
  return [
    "def check(r):", ...field.code.trim().split("\n").map(s => s ? "    " + s : ""),
    "", "good = " + fields(field.good), "change = " + fields(field.bad), "",
  ].join("\n");
}

export function fieldCommand(field: FieldCheck) {
  return [
    "python3 - <<'PY'", checkDefinition(field),
    'print("对照", check(good))', 'print("反例", check({**good, **change}))', "PY",
  ].join("\n");
}

export function fieldRun(id: string) {
  const script = "python3 checks/" + id + ".py";
  return script + "\n" + script + " --check expected.json observed.jsonl";
}

export function fieldProgram(id: string, field: FieldCheck, runner: string) {
  return ["# " + id + " · " + field.title, "# " + field.capture, "# " + field.interpret,
    "# " + planBase + "topics/" + id + ".md", "", checkDefinition(field), runner].join("\n");
}

export function fieldMarkdown(id: string, field: FieldCheck, heading: string) {
  const extra = id === "TD-PS10" ? [
    "[" + psTitle + "](" + planBase + "TD-PS10.html) · [下载执行与证据包](" + planBase + "TD-PS10.zip)", "",
  ] : [
    "[完整方案与现场用例](" + planBase + id + ".html) · [实验程序和原始记录](" + planBase + id + ".zip)", "",
  ];
  const full = heading === "##";
  return [
    heading + " " + field.title, "", ...extra, field.capture, "", field.interpret, "",
    ...(full ? [fieldIntro, ""] : []), "~~~sh", fieldCommand(field), "~~~", "",
    "[下载 " + id + ".py](" + planBase + "checks/" + id + ".py)", "",
    ...(full ? [fieldUsage, "", "~~~sh", fieldRun(id), "~~~", "", fieldFormat, "", fieldExit, ""] : []),
    ...field.sources.map(([title, link, use]) => "- [" + title + "](" + link + ") " + use), "",
  ].join("\n");
}
