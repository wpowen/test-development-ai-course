import { applicationFor } from "../rfc-blueprints/comparison.ts";
import { methodsFor } from "../rfc-blueprints/methods.ts";
import { solutions } from "../solutions/index.ts";
import { topics } from "./index.ts";
import { commands, topicScript } from "./script.ts";

const site = "https://wpowen.github.io/test-development-ai-course/";

export function buildTopicMarkdown(id: string, moduleId: string) {
  const t = topics[id];
  const pair = applicationFor(moduleId, id);
  return [
    "# " + t.title, "",
    "[" + solutions[moduleId].title + "](" + site + "#" + moduleId + ") · [" + id + " 在线资料](" + site + "#" + id + ")", "",
    t.situation, "", "## 判断依据", "", t.analysis, "", "## 处理与复核", "", t.action, "",
    "## 用一份记录复算", "", t.check.scope, "",
    "使用合成数据。[下载 " + id + ".py](" + site + "technical-plans/topics/" + id + ".py)，或将文末代码按此文件名保存。在空目录运行，第二条命令会写入 case.json。", "",
    "~~~sh", commands(id), "~~~", "",
    "第一条命令自检三组样例。第三条读取反例，应输出 BLOCK 和原因。把 bad 换成 good 或 missing，重新生成输入再核对。也可以在副本上只改动一个业务字段。", "",
    "单份记录退出码为 0（PASS）、1（BLOCK）或 2（UNKNOWN）。缺证时先补取原始记录。脚本无法核实数据来源，结果仅适用于上面声明的范围。", "",
    "## 工具接入与依据", "",
    pair.application, "", "- [" + pair.vendor[0] + "](" + pair.vendor[1] + ") " + pair.vendor[2],
    "- [" + pair.repo[0] + "](" + pair.repo[1] + ") " + pair.repo[2], "",
    pair.choice, "",
    ...methodsFor(id).map(s => "- [" + s.title + "](" + s.url + ") " + s.scope), "",
    "## 独立脚本", "", "~~~python", topicScript(id, t).trimEnd(), "~~~", "",
  ].join("\n");
}
