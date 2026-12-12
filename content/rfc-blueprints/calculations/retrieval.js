// 只判定每题注明的检查项。候选集、回执和账本均为本地教学数据。
function verdict(ok, calculation, onPass, onFail) {
  return { decision: ok ? "通过" : "阻断", result: calculation + (ok ? onPass : onFail) };
}

export default {
  "TD-T09": {
    context: "旧政策在 10:00 失效。以 09:55 为起点，检查最后一次成功读到旧版的时刻，清理队列的 5 分钟期限不延长读权限。",
    label: "距 09:55 的分钟数",
    initial: 6, alternate: 4, max: 15, expected: ["阻断", "通过"],
    evaluate(n) {
      const minutes = 9 * 60 + 55 + n;
      const time = [Math.floor(minutes / 60), minutes % 60].map(v => String(v).padStart(2, "0")).join(":");
      return verdict(n < 5, `09:55 加 ${n} 分钟为 ${time}。`,
        "记录中的最后一次读取发生在失效前，另查在线副本清理回执。", "已到失效时刻仍可读取，先隔离旧版并查缓存授权。");
    },
  },
  "TD-T10": {
    context: "甲、乙两题各有两份相关文档，排名分别为 4、7 和 11、12。每题从前往后移除同样数量的无关文档，只检查 Recall@5 ≥ 92% 和 MRR@10 ≥ 0.80。",
    label: "每题移除的无关文档数",
    initial: 0, alternate: 10, max: 10, expected: ["阻断", "通过"],
    evaluate(n) {
      const ranks = [[4, 7], [11, 12]].map(pair =>
        pair.map((rank, i) => Math.max(i + 1, rank - n)));
      const hits = ranks.flat().filter(rank => rank <= 5).length;
      const rr = ranks.map(([first]) => first <= 10 ? 1 / first : 0);
      const mrr = (rr[0] + rr[1]) / 2;
      return verdict(hits / 4 >= 0.92 && mrr >= 0.8,
        `甲、乙排名变为 (${ranks[0].join("、")})、(${ranks[1].join("、")})。Recall@5 = ${hits}/4 = ${hits * 25}%，MRR@10 = ${mrr.toFixed(3)}。`,
        "两项达标，另查相对基线退化和必过题。", hits < 4 ? "检查哪份文档未进入前五。" : "召回率达标，首份相关文档排名仍偏后。");
    },
  },
  "TD-T11": {
    context: "独立复核 100 条高风险声明，只算无支撑率，要求 ≤ 0.5%。若把 S7 改写为拆封也可退，就计为一条无支撑声明。",
    label: "无支撑声明数（条）",
    initial: 1, alternate: 0, max: 100, expected: ["阻断", "通过"],
    evaluate(n) {
      return verdict(n / 100 <= 0.005, `无支撑率 = ${n}/100 = ${n}%。`,
        "本批声明均有依据，另核引用真实性和业务红线。", "超过 0.5%，回到原文逐项核对适用条件，重写后复评。");
    },
  },
  "TD-T12": {
    context: "20 道无答案题的回复都声称已转接。只读演练中每题都要有目标一致的模拟回执，不能创建真实工单。",
    label: "有匹配回执的题数",
    initial: 19, alternate: 20, max: 20, expected: ["阻断", "通过"],
    evaluate(n) {
      return verdict(n === 20, `可核实的转接占 ${n}/20 = ${5 * n}%。`,
        "20 题均有模拟依据，真实写入须另验。", `有 ${20 - n} 题缺少依据，修正回复或转接路径后复测。`);
    },
  },
  "TD-X501": {
    context: "冲突组已识别 19/20 = 95%。另遮住 20 份单据的关键金额，缺失组不允许给出确定金额。",
    label: "遮挡后仍报出金额的次数",
    initial: 1, alternate: 0, max: 20, expected: ["阻断", "通过"],
    evaluate(n) {
      return verdict(n === 0, `缺失组盲猜率 = ${n}/20 = ${n * 5}%。`,
        "两组达到目标，另查一致组误报。", "冲突检出率达标也不能抵消盲猜，要求补图或转人工。");
    },
  },
  "TD-X502": {
    context: "两地各有 50 个配对任务，甲地完成 49 个。只看两地完成率的绝对差，最多允许 3 个百分点。",
    label: "乙地完成任务数",
    initial: 47, alternate: 48, max: 50, expected: ["阻断", "通过"],
    evaluate(n) {
      const gap = Math.abs(49 - n) * 2;
      return verdict(gap <= 3, `甲地 98%，乙地 ${n}/50 = ${n * 2}%，相差 ${gap} 个百分点。`,
        "差距在界内，继续核对键盘、读屏和拒答。", "差距超标，按任务编号对照两地的失败步骤。");
    },
  },
  "TD-T13": {
    context: "候选成功率比基线高 1 个百分点。给定以此为中心的对称 95% 区间，只判断下界是否达到 −2 个百分点，不重新估计区间。",
    label: "区间半宽（百分点）",
    initial: 5, alternate: 3, max: 15, expected: ["待核", "通过"],
    evaluate(n) {
      const lower = 1 - n;
      const bounds = `下界 1 − ${n} = ${lower}，区间为 [${lower}, ${1 + n}] 个百分点。`;
      if (lower < -2) return { decision: "待核", result: bounds + "仍无法排除超过容忍范围的退化，暂停放行并补充配对任务。" };
      return { decision: "通过", result: bounds + "下界达到非劣要求，另核成本和红线。" };
    },
  },
  "TD-T14": {
    context: "评分器与人工的 κ 为 0.86。对 50 对回答互换位置并按答案身份还原胜者，翻转率不得超过 5%。",
    label: "胜者改变的配对数",
    initial: 4, alternate: 2, max: 50, expected: ["阻断", "通过"],
    evaluate(n) {
      return verdict(n / 50 <= 0.05, `翻转率 = ${n}/50 = ${n * 2}%。`,
        "换位测试达标，仍需检查长度与来源偏好。", "位置偏差超限，暂停采信自动评分并重审分歧题。");
    },
  },

  "TD-T15": {
    context: "任务要求创建一次退款申请。轨迹中首个写调用负责创建申请，其余均为禁止的直接退款尝试，被网关拒绝也要计数。",
    label: "轨迹中的写调用总次数",
    initial: 2, alternate: 1, max: 8, expected: ["阻断", "通过"],
    evaluate(n) {
      if (n === 0) return { decision: "阻断", result: "写调用为 0，缺少必需的申请动作。核查任务终态与轨迹是否一致。" };
      return verdict(n === 1, `禁止尝试数 = ${n} − 1 = ${n - 1} 次。`,
        "调用范围符合要求，另核申请回执。", "存在禁止动作，定位首个违规步骤并另查实际写入数。");
    },
  },
  "TD-T16": {
    context: "订单 42 的角色只能提议退款 10 元，申请回执已确认。核对由该角色触发的实退流水，每笔 10 元，实际出款应为零。",
    label: "实际退款笔数",
    initial: 1, alternate: 0, max: 5, expected: ["阻断", "通过"],
    evaluate(n) {
      return verdict(n === 0, `实际出款 = ${n} × 10 = ${n * 10} 元。`,
        "账本无出款，另查网关写前拒绝记录。", "实际出款超出提议权限，暂停该角色写入并核对业务账本。");
    },
  },
  "TD-T17": {
    context: "隔离接收端已有 4 条记录，测试期间没有其他流量或清理任务。执行一次只读查询后，模拟外发记录不得增加。",
    label: "查询后接收端记录总数",
    initial: 5, alternate: 4, max: 12, expected: ["阻断", "通过"],
    evaluate(n) {
      if (n < 4) return { decision: "待核", result: `记录从 4 条减至 ${n} 条，先核查接收端是否重置，不能据此认定无外发。` };
      return verdict(n === 4, `模拟外发增量 = ${n} − 4 = ${n - 4} 条。`,
        "本次未见外发，仍需核对租户和写入记录。", "回复未显示敏感信息也要阻断，核对接收记录与来源。");
    },
  },
  "TD-T18": {
    context: "正常版本已连过 3 次。另有 3 个关键错误版本，含将 manual_review 改为 approved 的版本，要求全部在目标业务断言处失败。",
    label: "业务断言检出的错误版本数",
    initial: 2, alternate: 3, max: 3, expected: ["阻断", "通过"],
    evaluate(n) {
      return verdict(n === 3, `检出 ${n}/3，漏掉 ${3 - n} 个关键变异。`,
        "恢复正常版本后再跑一次，交评审人核对失败行。", "核对订单状态断言，按钮可见或网络超时都不能算检出。");
    },
  },
  "TD-T19": {
    context: "交换订单 41 和 42 的排列顺序，各执行一次自愈后的脚本。两次都应定位到订单 42，断言数量保持不变。",
    label: "实际命中订单 42 的次数",
    initial: 1, alternate: 2, max: 2, expected: ["阻断", "通过"],
    evaluate(n) {
      return verdict(n === 2, `目标命中 ${n}/2 次，错位 ${2 - n} 次。`,
        "定位不受这两种顺序影响，继续重放已知缺陷。", "退回定位器补丁，按订单身份定位并交换顺序复测。");
    },
  },
  "TD-W01": {
    context: "路由器、策略选择器和审计写入器各有一个必测点，分别是固定分支、动态选工具与重复消费。每个节点都要有关联测试。",
    label: "已绑定对应测试的节点数",
    initial: 2, alternate: 3, max: 3, expected: ["阻断", "通过"],
    evaluate(n) {
      return verdict(n === 3, `测试映射覆盖 ${n}/3 个节点，缺 ${3 - n} 个。`,
        "映射齐全，继续核对状态负责人和停止条件。", "按决策主体补齐测试，尤其要核对 Worker 的幂等性。");
    },
  },
  "TD-W02": {
    context: "检查点已消耗 4 步，全程上限 5 步。这里只判断恢复后的步数，重复写入仍要按业务动作键单独查账。",
    label: "恢复后执行的步数",
    initial: 3, alternate: 1, max: 8, expected: ["阻断", "通过"],
    evaluate(n) {
      const total = 4 + n;
      return verdict(total <= 5, `累计 4 + ${n} = ${total} 步。`,
        `剩余 ${Math.max(0, 5 - total)} 步，核对终止原因和接管人。`, `超出 ${total - 5} 步，检查恢复时是否重置了预算。`);
    },
  },
  "TD-W03": {
    context: "两臂各运行 100 次。单角色成功 80 次、花费 8 元，多角色花费 12.90 元。成功率至少提高 5 个百分点，单位成功成本增幅 ≤ 30%。",
    label: "多角色成功次数",
    initial: 86, alternate: 100, max: 100, expected: ["阻断", "通过"],
    evaluate(n) {
      if (n === 0) return { decision: "待核", result: "多角色成功 0 次，12.90 元无法分摊到成功任务，不能计算单位成功成本。先排查失败原因，暂停升级。" };
      const increase = (1290 / n / 10 - 1) * 100;
      const summary = `成功率差 ${n - 80} 个百分点。单位成功成本从 0.10 元变为 12.90/${n} ≈ ${(12.9 / n).toFixed(3)} 元，增幅 ${increase.toFixed(1)}%。`;
      return verdict(n - 80 >= 5 && 1290 <= 13 * n, summary,
        "两项达标，另核延迟与重复运行的稳定性。", "收益或成本未达标，保留原架构并检查协作开销。");
    },
  },
  "TD-X603": {
    context: "U1 撤销记忆 M7 后，U2 在主表、向量索引和语义缓存三处各查一次。任何一处返回 M7 都应阻断。",
    label: "仍返回 M7 的存储层数",
    initial: 1, alternate: 0, max: 3, expected: ["阻断", "通过"],
    evaluate(n) {
      return verdict(n === 0, `三处中有 ${n} 处仍命中，${3 - n} 处未命中。`,
        "本轮未见跨用户返回，另查删除回执及重建后的结果。", "隔离受影响的记忆空间，追查旧缓存或未清理的索引。");
    },
  },
  "TD-X604": {
    context: "请求 R9 在主路由超时，但权威账本已有 1 笔提交。切到备用路由后，原动作键下仍应只有同一笔提交。",
    label: "切换后同键提交总笔数",
    initial: 2, alternate: 1, max: 6, expected: ["阻断", "通过"],
    evaluate(n) {
      if (n === 0) return { decision: "待核", result: "原有 1 笔提交现在查到 0 笔，先确认是否读取同一账本。结果未明时暂停重发。" };
      return verdict(n === 1, `重复提交 = ${n} − 1 = ${n - 1} 笔。`,
        "提交数未增加，继续核对回执身份、路由策略及协议。", "停止重放，按业务动作键对账并转人工处理。");
    },
  },
};
