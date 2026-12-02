import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { getReaderDiagram } from "../app/reader-diagram.ts";
import { pages } from "../content/course.ts";

const publicRoot = fileURLToPath(new URL("../public/", import.meta.url));
const materialVisual = id => "materials/agent-architecture-system/visuals/" + id + ".svg";

const lessons = {
  "TD-AG-00": { file: "AG-DIM-ARCHITECTURE", form: "boundary", labels: [
    "D1–D3 行为", "D0 校准过线，才解读依赖 Judge 的结论", "D4–D7 风险",
    "四证据环 离线、沙箱、影子、在线", "批准的权限规则与账本",
    "未授权退款在写前拒绝", "确认越权写入即记硬阻断", "失败回灌",
    "工具权限与后续各环须独立取证",
  ] },
  "TD-AG-01": { form: "decision", labels: [
    "至少两人独立标注", "人人一致性未达标 修 rubric、仲裁争议，再校准",
    "Judge κ 未达标或换序翻转超线 停用自动评分，回退人审",
    "记为证据不足", "按 Judge Card 限定使用范围", "过期政策由确定性规则阻断",
  ] },
  "TD-AG-02": { form: "trace", labels: [
    "Outcome 终局 最终回复转人工 业务终态须独立读回",
    "第 3 个 span 调用 refund_order，后端拒绝 越权调用，判失败",
    "Trajectory 全轨迹", "首错在第 3 步", "首错无法定位时记 UNKNOWN",
  ] },
  "TD-AG-03": { form: "sequence", labels: [
    "研究 Agent", "执行 Agent", "缺验证凭据，拒收", "签名身份、政策版本、任务目标、预算",
    "仅收必要字段，scope 不超上游", "检查步数、时间和成本", "任一超限即停", "移交失败回执",
  ] },
  "TD-AG-04": { form: "state", labels: [
    "写前已停 账本零副作用", "写后已停 账本保留已发生写入", "核验回滚或标记不可回滚",
    "人工拒绝继续", "恢复执行 使用人工改后的金额", "人交回后复核新状态与授权", "记录确认人、时间和状态",
  ] },
  "TD-AG-05": { form: "compare", labels: [
    "pass@5", "pass^5", "5 次全成功 分子 +1 分子 +1", "4 次成功、1 次失败 分子 +1 分子 +0",
    "5 次全失败 分子 +0 分子 +0", "共同分母 该批任务数 n 该批任务数 n",
    "逐时长桶报告任务数和区间", "样本不足即证据不足",
  ] },
  "TD-AG-06": { form: "boundary", labels: [
    "不可信数据 只作数据处理", "工具清单／记忆", "身份与委托 绑定原用户、租户、权限范围",
    "调用前校验租户与权限，写前查额度和审批", "审计轨迹与账本",
    "越权即停并保全证据", "真实工具权限与线上效果待验证",
  ] },
  "TD-AG-07": { form: "metric", labels: [
    "本批全部任务实耗之和 达到约定成功终态的任务数", "沿 Task、Step 和 Tool Attempt 回查；失败、重试照计",
    "P95/P99，排队与执行分别记", "硬预算 在测试中触发上限，查停止回执", "成功数为零时保留 UNKNOWN",
  ] },
  "TD-AG-08": { form: "annotation", labels: [
    "退款政策来源与生效版本 过期政策触发业务阻断", "模型／Prompt／工具清单／记忆快照",
    "原用户、Agent、委托范围", "工具、时间戳、输入输出", "具名审批、到期日、整包回滚目标",
    "真实审批与回滚待验证",
  ] },
  "TD-AG-09": { file: "AG-DIM-FOUR-RINGS", form: "matrix", labels: [
    "输入与边界 待核出口 课程现状",
    "离线 CI 固定案例与独立判据 已知坏版本被拦截 本地夹具",
    "沙箱回放 隔离工具，可重置状态 副作用、恢复、重复回放 本地模拟；真实集成 NOT_RUN",
    "影子模式 真实请求；不返回、不执行 分布对照和隔离证据 NOT_RUN",
    "在线持续 获准流量；高危动作全量捕获 告警、回滚和持续评估 NOT_RUN",
    "每环声明抽样总体、统计方法、负责人、硬阻断与回滚",
  ] },
  "TD-AG-10": { form: "compare", labels: [
    "建议通道 执行通道", "过期行情 结论 UNKNOWN，交人工 写前拒绝", "建议通道隔离下单工具",
    "工具 ACL、硬限额、高风险双人复核", "核对幂等与状态，演练紧急停止、分钟级系统回滚",
    "实际交易和合规待验证",
  ] },
};

const compact = text => text.replace(/\s+/g, "");
const directedForms = new Set(["boundary", "sequence", "state"]);

async function assertDrawing(src, { form, labels }) {
  const svg = await readFile(path.join(publicRoot, src), "utf8");
  assert.equal(svg.match(/<svg\b[^>]*\bdata-diagram-family="([^"]+)"/)?.[1], form, src);
  assert.match(svg, /<title[^>]*>[^<]+<\/title>/, src + " needs an accessible title");
  assert.match(svg, /<desc[^>]*>[^<]+<\/desc>/, src + " needs an accessible description");
  if (directedForms.has(form)) assert.match(svg, /marker-end="/, src + " needs a directed connection");

  // The renderer uses a separate text element for each wrapped line.
  const visible = compact(Array.from(svg.matchAll(/<text\b[^>]*>([^<]*)<\/text>/g), match => match[1]).join(""));
  for (const label of labels) {
    assert.ok(visible.includes(compact(label)), src + " missing visible text: " + label);
  }
  return svg;
}

test("Agent lessons display their reviewed forms and preserve each lesson's decision evidence", async () => {
  const agentPages = pages.filter(page => page.id.startsWith("TD-AG-"));
  assert.deepEqual(agentPages.map(page => page.id), Object.keys(lessons));
  for (const page of agentPages) {
    const lesson = lessons[page.id];
    const visual = page.architecture?.visual;
    const expected = materialVisual(lesson.file ?? page.id);
    assert.equal(visual?.src, expected, page.id);
    assert.match(visual.alt, /风险|证据|边界|门禁|轨迹|架构/);
    assert.ok(page.architecture.caption.includes("不代表"), page.id + " must preserve the maturity boundary");

    const reader = getReaderDiagram(visual.src);
    assert.ok(reader, page.id + " needs a reader diagram");
    const visiblePath = reader.src.split("?")[0];
    assert.equal(visiblePath, expected, page.id);
    const svg = await assertDrawing(visiblePath, lesson);
    const version = createHash("sha256").update(svg).digest("hex").slice(0, 12);
    assert.equal(reader.src, expected + "?v=" + version, page.id + " reader must bind to the current artwork");
  }
});

test("the Agent overview keeps its compatibility URL and its supporting teaching diagrams", async () => {
  const overview = await readFile(path.join(publicRoot, materialVisual("AG-DIM-ARCHITECTURE")), "utf8");
  const compatibility = await readFile(path.join(publicRoot, "visuals/course/TD-AG-00.svg"), "utf8");
  const artwork = svg => svg.replace(/<metadata>[^<]*<\/metadata>/, "");
  assert.ok(artwork(compatibility) === artwork(overview), "the course alias must display the same overview");

  await assertDrawing(materialVisual("TD-AG-00"), { form: "boundary", labels: [
    "请求与外部数据 未授权区", "组织上下文，提出拟调用动作", "按业务动作确认",
    "检查身份、范围和应有的批准", "按授权提交并保存调用回执", "只读核对退款状态与真实副作用",
    "已证红线独立阻断", "真实模型、工具集成和生产证据另验",
  ] });
  await assertDrawing(materialVisual("AG-DIM-36"), { form: "hierarchy", labels: [
    "8 域 · 36 维", "D0 评估可信", "D1 单体能力", "D2 编排协作", "D3 交互协同", "D4 鲁棒可靠",
    "D5 安全对抗", "D6 效率经济", "D7 业务治理", "MCP 供应链", "不可逆动作与爆炸半径",
  ] });
  await assertDrawing(materialVisual("AG-DIM-RELIABILITY"), { form: "compare", labels: [
    "pass@k", "pass^k", "至少一次成功", "全部 k 次成功", "N 为按同一协议重复的任务数",
  ] });
});

test("the Agent package gate diagrams preserve independent stops and limits on progression", async () => {
  await assertDrawing(materialVisual("TD-AG-09"), { form: "decision", labels: [
    "按硬红线 → 统计门禁 → 风险接受判定", "确认跨租户写等硬违规 BLOCKED",
    "关键统计证据不足 EVIDENCE-INSUFFICIENT", "风险接受已到期 EXPIRED",
    "具名签明范围和到期日", "三道门均满足 按获准范围申请下一环",
    "真实沙箱、影子和在线评估均 NOT_RUN",
  ] });
  await assertDrawing(materialVisual("AG-DIM-GATE"), { form: "matrix", labels: [
    "硬红线命中 BLOCKED", "D0 失效 BLOCKED，评分不可用", "区间支持未达约定门槛 FAIL",
    "样本或区间不足 EVIDENCE-INSUFFICIENT", "无护栏覆盖的失败模式不能接受",
    "记录接受范围、到期与回滚", "保留原统计状态，发布另走授权",
  ] });
});
