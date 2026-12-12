import type { publicModules } from "./course.ts";

/** Public introduction shared by the reader and the standalone static site. */
export const GITHUB_REPOSITORY_URL = "https://github.com/wpowen/test-development-ai-course";

export const courseIntroduction = {
  title: "软件与 AI 系统测试方案｜测试开发 × AI",
  description: "通用测试总方案、专项测试设计和执行矩阵，涵盖软件质量、模型评测、检索、智能体和持续交付。",
  planSummary: "先确定变更会影响哪些功能和数据，再按风险选择必测项。总方案说明如何设计测试、安排执行、处理缺陷和评审发布。专项方案列出具体步骤与判定条件。",
  reviewBoundary: "按系统能力选择专项。测试前确认版本、验证范围、通过条件和责任人。",
  labScope: "矩阵列出可选的测试方法。按项目风险裁剪，并在执行前确认排除理由。留空的结果不能作为通过记录。",
};

export const designGroups = [
  { title: "测试策略、软件质量与自动化", moduleIds: ["TD-M00", "TD-M08", "TD-M02"] },
  { title: "大模型、检索与评测", moduleIds: ["TD-M03", "TD-M01", "TD-M06", "TD-M09"] },
  { title: "Agent 执行与生产保障", moduleIds: ["TD-M04", "TD-M12", "TD-M11"] },
  { title: "持续交付与团队投入", moduleIds: ["TD-M05", "TD-M07", "TD-M10"] },
] as const;

const designTitles: Record<string, string> = {
  "TD-M00": "测试策略与变更回归",
  "TD-M01": "模型与提示词回归",
  "TD-M02": "AI 辅助测试与代码验收",
  "TD-M03": "检索增强与多模态测试",
  "TD-M04": "Agent 工具与工作流测试",
  "TD-M05": "发布门禁与灰度回退",
  "TD-M06": "基准评测与模型选型",
  "TD-M07": "测试平台与持续交付",
  "TD-M08": "接口、数据与多端测试",
  "TD-M09": "AI 接口与服务性能",
  "TD-M10": "工程效能与团队能力",
  "TD-M11": "Agent 容量与稳定性",
  "TD-M12": "Agent 分层评估与人工干预",
};

const moduleGuides: Record<string, string> = {
  "TD-M00": "从需求与变更影响出发，确定测试层次、覆盖范围及发布责任。",
  "TD-M08": "接口返回成功后，再查页面、数据库和下游服务的状态是否一致。",
  "TD-M01": "固定调用配置与评测集，对比输出正确性、稳定性和工具选择。",
  "TD-M02": "让 AI 起草用例，再用已知缺陷验证这些用例能否报错。",
  "TD-M09": "从请求记录算出首字等待时间、生成速度和每秒达标的请求数。",
  "TD-M03": "分开评估知识质量、召回、排序、引用依据及跨模态理解。",
  "TD-M04": "逐步核对工具调用和状态变化，找出任务从哪一步开始出错。",
  "TD-M05": "把评测接入构建流程。版本退步时，保留能复现问题的输入和输出。",
  "TD-M06": "核对任务来源、评分规则、统计方法与候选版本的可比性。",
  "TD-M07": "把需求、代码版本、测试环境和结果连起来，写一份发布评审报告。",
  "TD-M10": "把编写、复核、返工和工具账单放在一起算，查明漏检和实际成本。",
  "TD-M11": "负载升高时，分开统计没发出的任务、超时的任务和按时完成的任务。",
  "TD-M12": "从模型判断到最终写入，逐层检查工具权限、任务交接和执行结果。",
};

export function readerModule(module: (typeof publicModules)[number]) {
  return { ...module, title: designTitles[module.id] ?? module.title, subtitle: moduleGuides[module.id] ?? module.subtitle };
}
