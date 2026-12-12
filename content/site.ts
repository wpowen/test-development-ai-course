import type { publicModules } from "./course.ts";

/** Public introduction shared by the reader and the standalone static site. */
export const GITHUB_REPOSITORY_URL = "https://github.com/wpowen/test-development-ai-course";

export const courseIntroduction = {
  title: "测试开发 × AI｜从传统测试到 AI 质量工程",
  description: "用订单退款、知识库问答和 Agent 工具调用练习测试设计。每个模块附技术方案、实验命令和验收记录表。",
  planSummary: "退款消息发了两次，怎么确认只退了一笔钱？模型答错了，是没找到资料，还是读错了条款？从账本和检索记录里找出原因，再把问题写成回归用例。",
  reviewBoundary: "每个模块附技术方案和离线实验。部分细节仍需深入调研，方案尚未完成独立评审和生产验证。",
  lab: "打开第一课，找到实验命令，点「在页面运行」。对照三次结果，看看哪条检查发现了故障。浏览器首次运行时需要联网加载 Python。",
  labScope: "实验用的是模拟数据。把测试用到自己的项目时，先确认业务规则和数据权限，再用实际记录核对结果。",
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

export const learningStages = [
  {
    phase: "第一阶段", title: "从一笔退款学测试设计",
    desc: "先问清哪些订单能退，再画出状态变化。把每个分支写成用例，说明检查什么、凭什么判定。",
    moduleIds: ["TD-M00", "TD-M08"],
  },
  {
    phase: "第二阶段", title: "用 AI 写用例，测一测模型服务",
    desc: "在被测程序中引入一个已知错误，看 AI 写的用例能否发现它。再用一次流式请求，分别计算等待时间和生成速度。",
    moduleIds: ["TD-M01", "TD-M02", "TD-M09"],
  },
  {
    phase: "第三阶段", title: "查清模型答错或执行出错的原因",
    desc: "回答缺少依据时，先看检索结果。Agent 做错事时，沿工具调用记录找到最早出错的那一步。",
    moduleIds: ["TD-M03", "TD-M04", "TD-M12", "TD-M11"],
  },
  {
    phase: "第四阶段", title: "用测试结果决定能否发布",
    desc: "用同一批样本比较新旧版本，列出仍未解决的风险。在发布报告里说明哪些问题必须修复、哪些可以继续观察。",
    moduleIds: ["TD-M05", "TD-M06", "TD-M07", "TD-M10"],
  },
] as const;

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
  "TD-M10": "用做过的项目评估自己的能力，安排接下来 90 天要补的练习。",
  "TD-M11": "负载升高时，分开统计没发出的任务、超时的任务和按时完成的任务。",
  "TD-M12": "从模型判断到最终写入，逐层检查工具权限、任务交接和执行结果。",
};

export function readerModule(module: (typeof publicModules)[number]) {
  return { ...module, subtitle: moduleGuides[module.id] ?? module.subtitle };
}
