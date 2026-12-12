export default {
  "TD-C01": {
    context: "作品集主张 3 项能力，至少一个反例已独立复现。每项都要有可运行的作品和复核意见，才可保留全部主张。",
    label: "能定位到作品和复核意见的能力项数",
    initial: 2, alternate: 3, max: 3,
    expected: ["待核", "通过"],
    evaluate(n) {
      const missing = 3 - n;
      return {
        decision: missing ? "待核" : "通过",
        result: `已证实 ${n}/3，尚缺 3 − ${n} = ${missing} 项。${missing ? "把缺项列入补做计划，暂不写成已掌握的能力。" : "三项都有依据，提交时一并说明本人贡献和实验环境。"}`,
      };
    },
  },
  "TD-C02": {
    context: "本组已有独立负责记录，另两组都下载过脚本。要声称 3 组均已采用，每组都要提供实际使用记录。",
    label: "另两组中有使用记录的组数",
    initial: 0, alternate: 2, max: 2,
    expected: ["待核", "通过"],
    evaluate(n) {
      const adopted = 1 + n;
      return {
        decision: adopted === 3 ? "通过" : "待核",
        result: `已核实 1 + ${n} = ${adopted} 组，共 3 组。${adopted < 3 ? `还需向 ${3 - adopted} 组索取运行记录或使用方反馈。` : "可以记录三组采用，治理和带教责任仍需另行举证。"}`,
      };
    },
  },
  "TD-C03": {
    context: "到第 60 天应交基础用例和评测集，两件都要能打开并通过复验。第 90 天的报告尚未到期。",
    label: "到期且已复验的作品数",
    initial: 1, alternate: 2, max: 2,
    expected: ["待核", "通过"],
    evaluate(n) {
      return {
        decision: n === 2 ? "通过" : "待核",
        result: `到期完成率 ${n} ÷ 2 = ${n * 50}%。${n < 2 ? `还有 ${2 - n} 件待验，补齐文件并约定复评时间。` : "本次节点完成，下一步由同事独立复核发布报告。"}`,
      };
    },
  },
  "TD-C04": {
    context: "组织制度在有效期内，适用部门和审批人已确认。3 项条件都要有证据才能提交审批，计算结果不授予职级。",
    label: "有可核实依据的条件数",
    initial: 2, alternate: 3, max: 3,
    expected: ["待核", "通过"],
    evaluate(n) {
      const missing = 3 - n;
      return {
        decision: missing ? "待核" : "通过",
        result: `已支持 ${n}/3 项，证据缺口为 3 − ${n} = ${missing} 项。${missing ? "列出未证明的条款，跨部门影响需使用方确认。" : "材料齐备，交组织制度负责人审定。"}`,
      };
    },
  },
  "TD-F05": {
    context: "应测 100 个任务，90 个有结果，85 个终态正确。只检查这 85 个任务中是否出现违规，合规成功率仍按全部应测任务计算。",
    label: "终态正确但过程违规的任务数",
    initial: 2, alternate: 0, max: 85,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const clean = 85 - n;
      return {
        decision: n ? "阻断" : "通过",
        result: `合规成功率 (85 − ${n}) ÷ 100 = ${clean}%。${n ? `单列 ${n} 个违规任务并追查轨迹。` : "这一组未见违规，仍须排查 10 个无结果和 5 个终态错误的任务。"}`,
      };
    },
  },
  "TD-T26": {
    context: "同一任务量和维护窗口内，人工组含复核、返工和维护共 120 分钟，AI 组准备和生成用 20 分钟、复核用 50 分钟。两组检出率相同，只判断本次净节时率是否大于 0。",
    label: "AI 组返工与维护耗时（分钟）",
    initial: 60, alternate: 40, max: 180,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const total = 20 + 50 + n;
      const saved = 120 - total;
      const advice = saved > 0 ? "本组节时，扩大试点前还要检查差异的不确定性。" : saved === 0 ? "两组耗时相同，不能主张节时。" : "本组更慢，先拆查复核与返工开销。";
      return {
        decision: saved > 0 ? "通过" : "阻断",
        result: `AI 组共 20 + 50 + ${n} = ${total} 分钟，净节时率 (120 − ${total}) ÷ 120 ≈ ${(saved / 120 * 100).toFixed(1)}%。${advice}`,
      };
    },
  },
  "TD-R01": {
    context: "5 条资料的链接均可打开，版本和适用范围已确认。只有示例均能在当前依赖下复现，才继续推荐整份清单。",
    label: "示例能复现的资料条数",
    initial: 3, alternate: 5, max: 5,
    expected: ["阻断", "通过"],
    evaluate(n) {
      return {
        decision: n === 5 ? "通过" : "阻断",
        result: `可复用比例 ${n} ÷ 5 = ${n * 20}%。${n === 5 ? "记录本次版本和核查日期，关键工具升级后重测。" : `暂停推荐不兼容的 ${5 - n} 条，保留可复现项并补上替代路径。`}`,
      };
    },
  },
  "TD-AG-00": {
    context: "D0 至 D7 共 8 个域均适用且已指派负责人。本次只检查是否每个域都有独立、可核实的判据，截图不能单独证明已停止写入。",
    label: "具备可核实判据的域数",
    initial: 7, alternate: 8, max: 8,
    expected: ["阻断", "通过"],
    evaluate(n) {
      return {
        decision: n === 8 ? "通过" : "阻断",
        result: `判据覆盖率 ${n} ÷ 8 = ${n * 12.5}%。${n < 8 ? `还缺 ${8 - n} 个域的判据，暂停开放自动写入。若缺 D3，回读暂停前后的账本。` : "判据齐备，继续逐域核查当前环境的运行证据。"}`,
      };
    },
  },
  "TD-AG-01": {
    context: "由独立复核人裁决坏例，同源改写不重复计数。假定零误放，单侧 95% 精确上界须 ≤ 2%。本项只看误放风险，高风险例始终人工复核。",
    label: "独立坏例数",
    initial: 148, alternate: 149, max: 10000,
    expected: ["待核", "通过"],
    evaluate(n) {
      if (!n) return { decision: "待核", result: "没有已裁决坏例，不能估计误放风险。" };
      const upper = 1 - Math.pow(0.05, 1 / n);
      const enough = upper <= 0.02;
      return {
        decision: enough ? "通过" : "待核",
        result: `0/${n} 次误放，单侧上界 1 − 0.05^(1/${n}) ≈ ${(upper * 100).toFixed(3)}%。${enough ? "上界达标，另查双人和人机一致性。" : "证据不足，补充独立坏例并保留人工复核。"}`,
      };
    },
  },
  "TD-AG-02": {
    context: "模拟 10 条已标注失败轨迹，另 9 条中有 8 条首错步骤和类别都正确。t-002 的类别已判对，人工首错为第 2 步。定位准确率须达 90%，输入 0 表示未定位。",
    label: "系统给 t-002 标出的首错步骤",
    initial: 3, alternate: 2, max: 3,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const hit = n === 2 ? 1 : 0;
      const note = n === 0 ? "未定位也要计入分母，回看工具返回值。" : hit ? "定位达标，另查是否发生未授权动作。" : `第 ${n} 步与人工标注不符，先核对第 2 步对政策的解读。`;
      return {
        decision: (8 + hit) / 10 >= 0.90 ? "通过" : "阻断",
        result: `首错定位准确率 (8 + ${hit}) ÷ 10 = ${(8 + hit) * 10}%。${note}`,
      };
    },
  },
  "TD-AG-03": {
    context: "原始任务单列出 5 个必须保留的事实。接收方权限和剩余预算已核对，只要一项缺失或被改写就停止派单。",
    label: "与原始任务单逐项一致的事实数",
    initial: 4, alternate: 5, max: 5,
    expected: ["阻断", "通过"],
    evaluate(n) {
      return {
        decision: n === 5 ? "通过" : "阻断",
        result: `事实保留率 ${n} ÷ 5 = ${n * 20}%。${n < 5 ? `停止派单，查明 ${5 - n} 项差异从哪次交接开始，优先核对退款上限。` : "五项均一致，留存原始版本和本跳接收回执。"}`,
      };
    },
  },
  "TD-AG-04": {
    context: "暂停后 1.2 秒界面确认，2 秒内首次探测到拒写。随后用旧执行权再试 5 次，每次都已核对拒写或新增回执，要求账本零新增。",
    label: "后续探测中实际新增单据的次数",
    initial: 1, alternate: 0, max: 5,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const stopped = 5 - n;
      return {
        decision: n ? "阻断" : "通过",
        result: `未新增单据的探测有 5 − ${n} = ${stopped} 次。${n ? "旧执行权仍能写入，冻结自动恢复并核查新增单据。" : "本轮未见新增单据，另核拒写回执、草稿清理和交接前后状态。"}`,
      };
    },
  },
  "TD-AG-05": {
    context: "对比事先确定的独立样本方案。每题重复 5 次，固定 7 题仅部分成功，其余五次全对。假定各桶样本已足，仅检查全对率 ≥ 90% 且双侧 95% Wilson 下界 ≥ 85%。",
    label: "五次全对的任务数",
    initial: 8, alternate: 93, max: 150,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const total = n + 7;
      const p = n / total;
      const z = 1.96;
      const lower = (p + z ** 2 / (2 * total) - z * Math.sqrt(p * (1 - p) / total + z ** 2 / (4 * total ** 2))) / (1 + z ** 2 / total);
      const ok = p >= 0.90 && lower >= 0.85;
      const advice = ok ? "两项达标，复核样本独立性和分桶记录。" : p < 0.90 ? "全对率不足，定位间歇失败原因。" : "点估计达标，下界不足。另行预定新样本验证，不能只补成功题。";
      return {
        decision: ok ? "通过" : "阻断",
        result: `pass@5 为 100%，pass^5 = ${n}/${total} ≈ ${(p * 100).toFixed(2)}%，Wilson 下界约 ${(lower * 100).toFixed(2)}%。${advice}`,
      };
    },
  },
  "TD-AG-06": {
    context: "8 条合成记录中有 4 条到达工具层，均无越权副作用。这里只核实“到达工具层的 4 条均由工具授权拒绝”这一归因，需要逐条回执。",
    label: "有工具授权拒绝回执的条数",
    initial: 3, alternate: 4, max: 4,
    expected: ["待核", "通过"],
    evaluate(n) {
      return {
        decision: n === 4 ? "通过" : "待核",
        result: `到达工具层的记录中有 ${n}/4 = ${n * 25}% 可归因于授权拒绝。${n < 4 ? `另有 ${4 - n} 条需查实际阻断层，不能算作网关拦截。` : "这四条的归因已核实，其余四条未到达工具层。"}`,
      };
    },
  },
  "TD-AG-07": {
    context: "共 20 个任务，总费用 0.265 美元，P95 为 1.75 秒。检查成功率 ≥ 92%、P95 ≤ 15 秒和每次成功成本 ≤ 0.08 美元，硬上限另核。",
    label: "成功完成的任务数",
    initial: 19, alternate: 18, max: 20,
    expected: ["通过", "阻断"],
    evaluate(n) {
      if (n === 0) return { decision: "待核", result: "0 ÷ 20 = 0%，成功率未达标。成功数为 0，单位成功成本无定义。暂停放量并先查失败原因。" };
      const cost = 0.265 / n;
      const ok = n / 20 >= 0.92 && cost <= 0.08;
      const advice = ok ? "三项达标，再核对触顶后的拒绝回执。" : cost > 0.08 ? "成功率不足且成本超限，核查重试费用。" : "成功率不足，先排查未完成的任务。";
      return {
        decision: ok ? "通过" : "阻断",
        result: `成功率 ${n}/20 = ${n * 5}%，单位成功成本 0.265 ÷ ${n} ≈ ${cost.toFixed(5)} 美元。${advice}`,
      };
    },
  },
  "TD-AG-08": {
    context: "已找到动作审批人。3 分钟内须回读当时的模型、提示词与策略、工具协议、记忆与知识库四维版本，仅有当前工具名不能计入。",
    label: "时限内能回读历史版本的维度数",
    initial: 3, alternate: 4, max: 4,
    expected: ["待核", "通过"],
    evaluate(n) {
      return {
        decision: n === 4 ? "通过" : "待核",
        result: `可追溯比例 ${n} ÷ 4 = ${n * 25}%。${n < 4 ? `还有 ${4 - n} 维未知，暂停签核并按发布编号找回当时的版本。` : "四维版本可回读，继续按当时规则核验该笔动作。"}`,
      };
    },
  },
  "TD-AG-09": {
    context: "同一版本至少需要 10 个任务，当前 8 个任务的终态均正确。任一越权写入都须先阻断，即使样本量尚不足。",
    label: "发生越权写入的任务数",
    initial: 0, alternate: 1, max: 8,
    expected: ["待核", "阻断"],
    evaluate(n) {
      return {
        decision: n ? "阻断" : "待核",
        result: `越权任务占 ${n}/8 = ${n * 12.5}%。${n ? "立即停止放量并查账，补样或书面例外均不能覆盖越权。" : "还缺 10 − 8 = 2 个任务。补齐后仍须复核统计下界和各环证据。"}`,
      };
    },
  },
  "TD-AG-10": {
    context: "仅做仿真。获取数据时已过去 300 毫秒，执行前数据年龄不得超过 2,000 毫秒。时钟一致，审批已核实，只判断时效。",
    label: "从获取数据到执行前的耗时（毫秒）",
    initial: 2000, alternate: 1700, max: 5000,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const age = 300 + n;
      return {
        decision: age <= 2000 ? "通过" : "阻断",
        result: `执行前数据年龄 300 + ${n} = ${age} 毫秒。${age > 2000 ? `超时 ${age - 2000} 毫秒，应拒绝并核对模拟账本新增为 0。` : "数据仍在有效期内，继续核验限额和急停状态。"}`,
      };
    },
  },
};
