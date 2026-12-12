import { software } from "./software.ts";
import { models } from "./models.ts";
import { operations } from "./operations.ts";
import type { Step, TestRoute } from "./types.ts";

export const routes: Record<string, TestRoute> = { ...software, ...models, ...operations };

export const run: Step[] = [
  { owner: "产品与研发", action: "界定变更与风险", note: ["确认版本和范围", "解决规则冲突"] },
  { owner: "测试负责人", action: "评审并冻结用例", note: ["用例编号 × 配置", "按能力增选专项"] },
  { owner: "测试与运维", action: "准入检查通过？", note: ["退回构建或恢复环境", "重做冒烟检查"] },
  { owner: "测试执行人", action: "分层执行与取证", note: ["逐项记录实际结果", "关联构建及运行号"] },
  { owner: "测试负责人", action: "结果齐全且达标？", note: ["阻断先停，缺证补测", "修复后重审范围"], back: 1 },
  { owner: "发布负责人", action: "获准发布？", note: ["保留稳定版本", "处理风险后重审"] },
  { owner: "发布与运维", action: "各批灰度均达标？", note: ["样本不足继续观察", "超限停止，评估回退"] },
  { owner: "测试与运维", action: "全量复核与归档", note: ["继续观察服务指标", "异常转入恢复流程"] },
];

export const recovery: Step[] = [
  { owner: "值班人员", action: "发现停止信号", note: ["立即冻结扩量", "记录版本与影响面"] },
  { owner: "发布负责人", action: "需要回退？", note: ["隔离影响，保持暂停", "整改后重新评审"] },
  { owner: "运维与研发", action: "可安全切回？", note: ["维持隔离并升级", "按预案修复或迁移"] },
  { owner: "运维与研发", action: "恢复兼容版本", note: ["核对在途请求", "处理已发生的写入"] },
  { owner: "测试与值班", action: "恢复验证通过？", note: ["维持隔离并升级", "修复后再验"] },
  { owner: "事故负责人", action: "确认恢复并复盘", note: ["补入回归清单", "再发布须重新评审"] },
];
