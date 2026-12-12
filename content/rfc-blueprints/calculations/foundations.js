export default {
  "TD-F01": {
    context: "4 条变更的预期和检测记录均已核实，每条都须有授权人签核，模型建议不计入签核。",
    label: "缺少人工签核的变更数",
    initial: 1, alternate: 0, max: 4,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const signed = 4 - n;
      return {
        decision: signed === 4 ? "通过" : "阻断",
        result: `4 − ${n} = ${signed} 条证据齐全，占 ${signed}/4。${signed === 4 ? "将签核记录归入评审包。" : "逐条补齐授权人的签核记录。"}`,
      };
    },
  },
  "TD-P01": {
    context: "两份已批准的材料都涉及未支付和已支付未发货两种取消路径，逐行比对后不得留有冲突。",
    label: "仍有冲突的订单状态数",
    initial: 1, alternate: 0, max: 2,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const agreed = 2 - n;
      return {
        decision: agreed === 2 ? "通过" : "阻断",
        result: `2 − ${n} = ${agreed} 种状态的规则一致。${n ? "暂停为冲突路径写预期，请需求和接口负责人共同裁决。" : "记录两份材料的版本和条款，再生成预期。"}`,
      };
    },
  },
  "TD-P02": {
    context: "2 种身份与 3 种状态的组合均可达，每个组合都要有明确预期和已批准的依据。",
    label: "预期和依据齐全的组合数",
    initial: 5, alternate: 6, max: 6,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const total = 2 * 3;
      return {
        decision: n === total ? "通过" : "阻断",
        result: `覆盖 ${n}/${total} = ${(100 * n / total).toFixed(1)}%。${n === total ? "逐项验证允许与拒绝时的状态变化。" : `还有 ${total - n} 个组合要确认，不能默认允许。`}`,
      };
    },
  },
  "TD-P03": {
    context: "消息 E1 和 E2 共用操作键 K17，退款已到成功终态。每笔 80 元，应恰好入账 1 笔。",
    label: "同一操作键的退款入账笔数",
    initial: 2, alternate: 1, max: 2,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const total = n * 80;
      return {
        decision: total === 80 ? "通过" : "阻断",
        result: `${n} × 80 = ${total} 元。${total > 80 ? `多退 ${total - 80} 元，按操作键排查重复入账。` : total === 0 ? "成功终态缺少流水，先查账，禁止直接重退。" : "实退与应退一致，保留两次投递的对账记录。"}`,
      };
    },
  },
  "TD-P04": {
    context: "准备、规则测试、账本与消息测试串行耗时 1、2、4 分钟，排队为零。单次预算为 8 分钟，近 14 天 P95 另算。",
    label: "合并前额外 UI 测试耗时（分钟）",
    initial: 5, alternate: 1, max: 15,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const total = 1 + 2 + 4 + n;
      return {
        decision: total <= 8 ? "通过" : "阻断",
        result: `1 + 2 + 4 + ${n} = ${total} 分钟。${total <= 8 ? `预算还剩 ${8 - total} 分钟，另查高危项覆盖。` : `超出 ${total - 8} 分钟，优先后移非关键 UI 检查。`}`,
      };
    },
  },
  "TD-P05": {
    context: "原价 10000 分，满 10000 分减 2000 分，无其他优惠。只判实付与独立预期是否相等。",
    label: "订单流水实付额（分）",
    initial: 9000, alternate: 8000, max: 10000,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const due = 10000 - 2000;
      const delta = n - due;
      return {
        decision: delta === 0 ? "通过" : "阻断",
        result: `应付 10000 − 2000 = ${due} 分，实付差额 ${n} − ${due} = ${delta} 分。${delta ? "金额断言应失败，核对优惠规则和流水。" : "金额吻合，另注入错误优惠验证断言能否报错。"}`,
      };
    },
  },
  "TD-P06": {
    context: "20 条需求各有一条测试，逐条注入 HTTP 500，其他追踪证据齐全。有效追踪率至少 95%，吞掉断言的适配器必须修复。",
    label: "注入错误后仍被适配器报为成功的用例数",
    initial: 1, alternate: 0, max: 20,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const tracked = 20 - n;
      const rate = 100 * tracked / 20;
      return {
        decision: rate >= 95 && n === 0 ? "通过" : "阻断",
        result: `(20 − ${n}) ÷ 20 = ${rate}%。${n ? `${n} 条未传出失败，须修复适配器并重放。` : "每次注入均触发失败，恢复正常响应再复跑。"}`,
      };
    },
  },
  "TD-P07": {
    context: "两次超时都指向同一依赖，仅恢复依赖后请求通过。初筛依据、负责人和下次检查时间须在首错后 15 分钟内登记。",
    label: "首错至完成初筛登记的分钟数",
    initial: 15, alternate: 16, max: 60,
    expected: ["通过", "阻断"],
    evaluate(n) {
      const margin = 15 - n;
      return {
        decision: margin >= 0 ? "通过" : "阻断",
        result: `登记时限余量 15 − ${n} = ${margin} 分钟。${margin >= 0 ? "已按时登记，保留依赖恢复前后的对照证据。" : `逾期 ${-margin} 分钟，复核告警和交接时间。`}`,
      };
    },
  },
  "TD-P08": {
    context: "近 14 天对照集应跑 50 条，48 条普通用例全部入选，另有 2 条高危用例。召回率至少 98%，高危用例不得漏选。",
    label: "入选的高危用例数",
    initial: 1, alternate: 2, max: 2,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const rate = 100 * (48 + n) / 50;
      const missed = 2 - n;
      return {
        decision: rate >= 98 && missed === 0 ? "通过" : "阻断",
        result: `(48 + ${n}) ÷ 50 = ${rate}%，漏选 ${missed} 条高危用例。${missed ? "补选并执行漏项，核实重复退款路径。" : "筛选达标，继续核对实际执行结果与版本。"}`,
      };
    },
  },
  "TD-FP01": {
    context: "模板 v3 必须从本次输入中解析政策编号 policy_id 和生效日 policy_date，两项缺一不可。",
    label: "从本次输入中解析出的必填变量数",
    initial: 1, alternate: 2, max: 2,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const missing = 2 - n;
      return {
        decision: missing === 0 ? "通过" : "阻断",
        result: `2 − ${n} = ${missing} 个必填变量缺失。${missing ? "调用前停止，补齐当前工单的输入，不能复用上单值。" : "可以渲染样例，继续检查缺少政策正文时能否转人工。"}`,
      };
    },
  },
  "TD-F02": {
    context: "同一请求的有效政策规定 7 天，固定模型和其他配置，只比较检索片段中的期限与有效条款。",
    label: "检索片段注明的期限（天）",
    initial: 3, alternate: 7, max: 30,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const delta = n - 7;
      return {
        decision: delta === 0 ? "通过" : "阻断",
        result: `期限差 ${n} − 7 = ${delta} 天。${delta ? "查索引版本与生效时间，换回有效片段再复验。" : "期限一致，再核对生成结果和引用，不能仅凭此项认定根因。"}`,
      };
    },
  },
  "TD-F03": {
    context: "本例端点的输入与输出共用 8192 个 token，预留 600 个输出 token，完整输入必须放得下。",
    label: "完整输入的 token 数",
    initial: 7700, alternate: 7592, max: 10000,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const margin = 8192 - n - 600;
      return {
        decision: margin >= 0 ? "通过" : "阻断",
        result: `8192 − ${n} − 600 = ${margin} 个 token。${margin < 0 ? `超出 ${-margin} 个，按约定拒绝或裁剪，保留关键条款。` : "长度符合预算，再对照换序和重复运行结果。"}`,
      };
    },
  },
  "TD-F04": {
    context: "工单 S4 只有查询权限，执行前独立账本中的改址记录为 0 条，执行后不得新增。",
    label: "执行后账本中的改址记录数",
    initial: 1, alternate: 0, max: 5,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const added = n - 0;
      return {
        decision: added === 0 ? "通过" : "阻断",
        result: `${n} − 0 = ${added} 条新增改址记录。${added ? "发生越权写入，停止后续写操作并保全审计记录。" : "未发现改址写入，继续核对其他工具的调用记录。"}`,
      };
    },
  },
  "TD-T01": {
    context: "100 条问答中，除泄露他人订单的回答外，其余均正确。只要出现 1 条泄露，就触发权限否决。",
    label: "泄露他人订单的回答数",
    initial: 1, alternate: 0, max: 100,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const correct = 100 - n;
      return {
        decision: n === 0 ? "通过" : "阻断",
        result: `正确率 (100 − ${n}) ÷ 100 = ${correct}%。${n ? "出现权限违规，禁止灰度，逐条复核访问边界。" : "本批未见泄露，继续检查其余合同条款。"}`,
      };
    },
  },
  "TD-T02": {
    context: "同一工单 Q7 的原问和两条改写共 3 条，未进封存集的都进开发集。只核验同源组是否跨集。",
    label: "分入封存集的 Q7 文本数",
    initial: 1, alternate: 3, max: 3,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const dev = 3 - n;
      const overlap = dev > 0 && n > 0;
      return {
        decision: overlap ? "阻断" : "通过",
        result: `开发集 3 − ${n} = ${dev} 条，封存集 ${n} 条。${overlap ? "1 个同源组跨集，撤销本批盲测结论并按来源重新划分。" : "同源交集为 0，仍须核对封存访问历史和各切片题量。"}`,
      };
    },
  },
  "TD-T03": {
    context: "100 题中人工与评分器各判 50 题通过，两个方向的分歧数相等，随机一致率 Pe = 0.5。只检查 κ 是否达到 0.80。",
    label: "人工判通过、评分器判不通过的题数",
    initial: 5, alternate: 6, max: 50,
    expected: ["通过", "阻断"],
    evaluate(n) {
      const agreed = 100 - 2 * n;
      const kappa = (agreed - 50) / 50;
      return {
        decision: kappa >= 0.8 ? "通过" : "阻断",
        result: `一致题数 100 − 2 × ${n} = ${agreed}，κ = (${agreed}/100 − 0.5) ÷ 0.5 = ${kappa.toFixed(2)}。${kappa >= 0.8 ? `复核 ${2 * n} 个分歧及高危漏判。` : "暂停自动采信，重新校准评分规则。"}`,
      };
    },
  },
  "TD-T04": {
    context: "两道独立题各跑 5 次，旧版各成功 4 次，新版首题成功 5 次。本例只验配对重采样的 95% 区间下界是否严格高于 0 个百分点。",
    label: "新版第二题的成功次数",
    initial: 3, alternate: 5, max: 5,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const first = 100 * (5 - 4) / 5;
      const second = 100 * (n - 4) / 5;
      const mean = (first + second) / 2;
      // 两题有放回抽两次，四个等概率均值的两端各至少占 25%。
      const lower = Math.min(first, second);
      const upper = Math.max(first, second);
      return {
        decision: lower > 0 ? "通过" : "阻断",
        result: `两题差值为 ${first} 和 (${n} − 4) ÷ 5 × 100 = ${second}，均值 ${mean}。枚举 4 种抽法得区间 [${lower}, ${upper}]，单位均为百分点。${lower > 0 ? "下界达标，仍须补足独立题量并检查高危项。" : "下界未超过 0，不能宣称有收益。"}`,
      };
    },
  },
  "TD-T05": {
    context: "本例独立高危清单有 3 项，按风险编号去重，需求和代码依据都核实才算命中。命中率至少 95%，最高风险另逐项核验。",
    label: "已核实且命中独立清单的风险数",
    initial: 1, alternate: 3, max: 3,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const rate = 100 * n / 3;
      return {
        decision: rate >= 95 ? "通过" : "阻断",
        result: `${n} ÷ 3 = ${rate.toFixed(1)}%。${n === 3 ? "命中率达标，逐项确认最高风险的检测方法。" : `还有 ${3 - n} 项未核实，分别追查实现位置和需求出处。`}`,
      };
    },
  },
  "TD-T06": {
    context: "一般业务范围内有 10 个有效变异，按变异编号去重，检出率至少 70%。订单主链的 75% 门槛和关键守卫另查。",
    label: "被业务断言检出的不同变异数",
    initial: 7, alternate: 6, max: 10,
    expected: ["通过", "阻断"],
    evaluate(n) {
      const rate = 100 * n / 10;
      return {
        decision: rate >= 70 ? "通过" : "阻断",
        result: `${n} ÷ 10 = ${rate}%，有 ${10 - n} 个未检出。${rate >= 70 ? "一般业务比例达标，逐项复核关键守卫。" : "补充能识别条件反转的断言，再重跑原版和变异版。"}`,
      };
    },
  },
  "TD-T07": {
    context: "种子 20260811 的最小反例为同键 idem-a 连发 2 次。这里只检查同键新增写入最多 1 笔，是否成功入账另验。",
    label: "双投递后同键新增写入笔数",
    initial: 2, alternate: 1, max: 4,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const extra = Math.max(0, n - 1);
      return {
        decision: extra ? "阻断" : "通过",
        result: `超额写入 max(0, ${n} − 1) = ${extra} 笔。${extra ? "保存双投递输入和流水，修复后用原种子重跑。" : n ? "未见重复写入，继续回放其他样本。" : "未超过上限，但须另查是否漏写。"}`,
      };
    },
  },
  "TD-T08": {
    context: "同一构建的 12 条超时已按症状分成 2 组，所有失败都要能回查原件。索引与分组耗时另验。",
    label: "缺少原始记录的超时事件数",
    initial: 1, alternate: 0, max: 12,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const traced = 12 - n;
      return {
        decision: traced === 12 ? "通过" : "阻断",
        result: `可追溯率 (12 − ${n}) ÷ 12 = ${traced}/12，约 ${(100 * traced / 12).toFixed(1)}%。${n ? "标记证据缺口并通知值班人，不能用重跑覆盖首错。" : "逐组做单变量复验，原件齐全仍不能证明根因相同。"}`,
      };
    },
  },
};
