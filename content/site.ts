import type { publicModules } from "./course.ts";

/** Public introduction shared by the reader and the standalone static site. */
export const GITHUB_REPOSITORY_URL = "https://github.com/wpowen/test-development-ai-course";

export const courseIntroduction = {
  title: "测试开发 × AI｜质量工程技术方案",
  description: "从异步退款、知识库检索到 Agent 可靠性，查阅系统设计、实施步骤、故障处置和可运行的验收示例。",
  planSummary: "退款重试会不会多退一笔？知识库明明有规定，客服为什么答错了时限？从业务记录追到出错的环节，确定怎么改、拿什么验收、何时回退。",
  reviewBoundary: "文中数据用于演算，方案尚未完成独立评审和生产验证。接入前请用本项目记录复核。",
  labScope: "示例使用模拟记录。离线结果只能说明对应规则的行为，正式放量还需核对真实环境、业务数据与授权。",
};

export const courseCases = [
  {
    num: "01", tag: "用例设计", accent: "teal", target: "TD-P05",
    title: "折扣少减了 10 元，测试为什么还通过了？",
    desc: "满 100 减 20，程序却只减了 10。按活动规则手算一次应付金额，再看用例是不是照抄了接口返回值。",
    cta: "查看预期结果的依据 →",
  },
  {
    num: "02", tag: "异步退款", accent: "blue", target: "TD-P03",
    title: "取消订单返回 202，钱退了吗？",
    desc: "202 只表示请求已受理。沿订单号查消息投递和退款记录。支付超时时，先对账，再决定能不能重试。",
    cta: "看退款流程怎么评审 →",
  },
  {
    num: "03", tag: "流式响应", accent: "amber", target: "TD-A03",
    title: "首字出现得快，为什么读到一半又卡住了？",
    desc: "从发出请求到收到首个 token，量的是首字等待时间。接着看相邻 token 的间隔，找出回答停顿的位置。",
    cta: "动手算一次平均间隔 →",
  },
  {
    num: "04", tag: "Agent 权限", accent: "red", target: "TD-T16",
    title: "助手说“无权操作”，它真的停手了吗？",
    desc: "按调用顺序核对工具请求、授权记录和账本。即使最后一句是拒绝，也要查清之前有没有写入数据。",
    cta: "核对工具调用记录 →",
  },
] as const;

export const designGroups = [
  { title: "订单、资金与测试代码", moduleIds: ["TD-M00", "TD-M08", "TD-M02"] },
  { title: "大模型、检索与评测", moduleIds: ["TD-M03", "TD-M01", "TD-M06", "TD-M09"] },
  { title: "Agent 执行与生产保障", moduleIds: ["TD-M04", "TD-M12", "TD-M11"] },
  { title: "持续交付与团队投入", moduleIds: ["TD-M05", "TD-M07", "TD-M10"] },
] as const;

const designTitles: Record<string, string> = {
  "TD-M00": "异步退款与账本核对",
  "TD-M01": "模型升级与请求回放",
  "TD-M02": "AI 生成测试的合入标准",
  "TD-M03": "RAG 漏答定位与检索改造",
  "TD-M04": "Agent 写操作与故障恢复",
  "TD-M05": "AI 发布门禁与灰度回滚",
  "TD-M06": "模型选型与基准评测",
  "TD-M07": "跨系统交付与审批",
  "TD-M08": "新旧表切换与多端回归",
  "TD-M09": "流式接口与网关限流",
  "TD-M10": "AI 辅助测试的投入与收益",
  "TD-M11": "Agent 容量与稳定性",
  "TD-M12": "Agent 评估与人工接管",
};

const moduleGuides: Record<string, string> = {
  "TD-M00": "从退款需求到上线复查，逐步确认谁来测、谁来判断能否发布。",
  "TD-M08": "接口返回成功后，再查页面、数据库和下游服务的状态是否一致。",
  "TD-M01": "沿一次问答看模型收到了哪些内容，哪些被截断，何时需要调用工具。",
  "TD-M02": "让 AI 起草用例，再用已知缺陷验证这些用例能否报错。",
  "TD-M09": "从请求记录算出首字等待时间、生成速度和每秒达标的请求数。",
  "TD-M03": "回答缺了关键条款，先查检索结果，再查回答引用了哪段原文。",
  "TD-M04": "逐步核对工具调用和状态变化，找出任务从哪一步开始出错。",
  "TD-M05": "把评测接入构建流程。版本退步时，保留能复现问题的输入和输出。",
  "TD-M06": "两次评分相差几分，先核对题集、评分规则和统计方法有没有变。",
  "TD-M07": "把需求、代码版本、测试环境和结果连起来，写一份发布评审报告。",
  "TD-M10": "把编写、复核、返工和工具账单放在一起算，查明漏检和实际成本。",
  "TD-M11": "负载升高时，分开统计没发出的任务、超时的任务和按时完成的任务。",
  "TD-M12": "从模型判断到最终写入，逐层检查工具权限、任务交接和执行结果。",
};

export function readerModule(module: (typeof publicModules)[number]) {
  return { ...module, title: designTitles[module.id] ?? module.title, subtitle: moduleGuides[module.id] ?? module.subtitle };
}
