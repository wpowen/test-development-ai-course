function fastBurn(bad, total) {
  return total >= 100 && bad * 625 > total * 72;
}

export default {
  "TD-A01": {
    context: "200 次正常请求有 199 次结构合规，要求至少 99.5%。另测 20 次无权查询，不允许返回任何受限信息。",
    label: "返回受限信息的请求数",
    initial: 1, alternate: 0, max: 20,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const denied = 20 - n;
      return {
        decision: denied === 20 ? "通过" : "阻断",
        result: `结构合规率 199 ÷ 200 = 99.5%。权限检查中 20 − ${n} = ${denied} 次未泄露。${n ? "暂停该路由，逐条核查越权记录。" : "两项达标，再检查版本、任务质量、延迟与费用。"}`,
      };
    },
  },
  "TD-A02": {
    context: "同一工具调用的参数分两段送达，每段由一个以空行结束的 SSE 事件承载。已获授权，只有两段齐全且校验通过才可调用一次。",
    label: "断线前已完整分派的事件数",
    initial: 1, alternate: 2, max: 2,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const missing = 2 - n;
      return {
        decision: missing ? "阻断" : "通过",
        result: `2 − ${n} = ${missing} 段缺失。${missing ? "丢弃残缺事件，记录断流，工具应执行 0 次。" : "参数已收全。校验结构与业务值，按操作键查重后至多执行 1 次。"}`,
      };
    },
  },
  "TD-A03": {
    context: "首个 token 在 800 毫秒到达，末个在 1,600 毫秒到达。仅检查该请求的平均生成间隔是否在 45 毫秒以内，切片 P95 和成本另算。",
    label: "输出 token 总数",
    initial: 21, alternate: 18, max: 100,
    expected: ["通过", "阻断"],
    evaluate(n) {
      if (n < 2) return { decision: "待核", result: `只有 ${n} 个 token，无法形成首末之间的有效间隔。核对输出计数和时间戳。` };
      const intervals = n - 1;
      const pass = 800 <= 45 * intervals;
      return {
        decision: pass ? "通过" : "阻断",
        result: `(1,600 − 800) ÷ (${n} − 1) = ${(800 / intervals).toFixed(2)} 毫秒。${pass ? "该请求的平均间隔达标，继续检查逐个间隔的长停顿。" : "平均间隔过长，检查解码和输出缓冲。"}`,
      };
    },
  },
  "TD-A04": {
    context: "每秒 40 单的档位稳定达标，50 单的档位持续积压。按已验证容量预留 25%，只核对拟接入的峰值。",
    label: "预计峰值（单/秒）",
    initial: 35, alternate: 30, max: 60,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const spare = 40 * 0.75 - n;
      return {
        decision: spare >= 0 ? "通过" : "阻断",
        result: `40 × 75% = 30 单/秒，扣除峰值 ${n} 单/秒后${spare >= 0 ? `剩余 ${spare} 单/秒。保留入口限额并观察队列。` : `还差 ${-spare} 单/秒。先限流或扩容，再按原负载复测。`}`,
      };
    },
  },
  "TD-A05": {
    context: "首个 token 等待从 800 毫秒升至 2,000 毫秒，原排队 100 毫秒。只核对扣除排队后其他阶段的总耗时是否不变。",
    label: "慢请求的排队时间（毫秒）",
    initial: 1300, alternate: 900, max: 2000,
    expected: ["通过", "阻断"],
    evaluate(n) {
      const other = 2000 - n;
      const delta = other - (800 - 100);
      return {
        decision: delta === 0 ? "通过" : "阻断",
        result: `原来 800 − 100 = 700 毫秒，现在 2,000 − ${n} = ${other} 毫秒。${delta ? `其他阶段合计${delta > 0 ? "增加" : "减少"} ${Math.abs(delta)} 毫秒，需分段复查。` : "增量与排队变化一致，优先做单变量对照，暂不认定根因。"}`,
      };
    },
  },
  "TD-A06": {
    context: "5 分钟内共 100 个原始请求，追加尝试不得超过 10%。本次只判断再重试 1 次是否还有额度，已确认读操作安全且时间和费用足够。",
    label: "此前已追加的尝试次数",
    initial: 10, alternate: 9, max: 100,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const next = n + 1;
      return {
        decision: next <= 10 ? "通过" : "阻断",
        result: `再试后占比为 (${n} + 1) ÷ 100 = ${next}%。${next <= 10 ? "尚在预算内，遵守服务端要求的等待时间。" : "会超出 10% 上限，停止追加并按预案限流。"}`,
      };
    },
  },
  "TD-AP01": {
    context: "参考负载共 10,000 笔，已覆盖查询与转人工 9,900 笔。其余 100 笔都走同一条高风险退款路径。按路径计覆盖，要求至少 95% 且写路径不可漏。",
    label: "纳入负载的退款样本数",
    initial: 0, alternate: 1, max: 100,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const covered = 9900 + (n > 0 ? 100 : 0);
      return {
        decision: covered >= 9500 && n > 0 ? "通过" : "阻断",
        result: `退款样本 ${n} 笔，已覆盖路径代表 ${covered} ÷ 10,000 = ${covered / 100}% 的任务。${n ? "已覆盖退款路径，仍需检查比例和异常分支是否有代表性。" : "覆盖率虽超过 95%，仍缺退款路径，补测正常写入与响应丢失。"}`,
      };
    },
  },
  "TD-AP02": {
    context: "60 秒共结算 300 个任务，其中 18 个超时限、6 个超重试预算，均与失败任务互斥。此处另设有效吞吐目标为每秒至少 4.5 个任务，只检查这一项。",
    label: "业务失败任务数",
    initial: 12, alternate: 6, max: 276,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const good = 300 - 18 - 6 - n;
      const pass = good >= 4.5 * 60;
      return {
        decision: pass ? "通过" : "阻断",
        result: `(300 − 18 − 6 − ${n}) ÷ 60 = ${(good / 60).toFixed(2)} 个任务/秒。${pass ? "达到本窗吞吐目标，分段时延仍须分别检查。" : "低于目标，按任务编号核查失败和超限原因。"}`,
      };
    },
  },
  "TD-AP03": {
    context: "根任务持续 1,000 毫秒，第一步覆盖 0 至 600 毫秒，第二步从第 400 毫秒开始。只核对未归因时间是否严格低于 5%。",
    label: "第二步持续时间（毫秒）",
    initial: 500, alternate: 551, max: 600,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const overlap = Math.min(200, n);
      const gap = 1000 - (600 + n - overlap);
      return {
        decision: gap < 50 ? "通过" : "阻断",
        result: `重叠 ${overlap} 毫秒，未归因时间为 1,000 − (600 + ${n} − ${overlap}) = ${gap} 毫秒，占 ${gap / 10}%。${gap < 50 ? "时间缺口达标，再检查父子关联。" : "缺口达到或超过 5%，核对缺失的步骤记录。"}`,
      };
    },
  },
  "TD-AP04": {
    context: "每分钟计划 600 次，实发的全部合格，无跨窗补发。核对到达偏差 ≤ 2% 与计划达标率 ≥ 99.2%。发压机饱和时整档作废。",
    label: "本分钟实际发出次数",
    initial: 540, alternate: 596, max: 600,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const gap = 600 - n;
      const ok = gap <= 12 && n * 1000 >= 600 * 992;
      const next = gap > 12 ? "到达偏差过大，重测该档。" : ok ? "两项达标，另查发压资源与逐秒延迟。" : "偏差虽达标，但计划达标率不足，不能签容量。";
      return {
        decision: ok ? "通过" : "阻断",
        result: `未发 ${gap} 次，偏差 ${(gap / 6).toFixed(2)}%。服务有效率${n ? " 100%" : "无数据"}，计划达标率 ${n}/600 = ${(n / 6).toFixed(2)}%。${next}`,
      };
    },
  },
  "TD-AP05": {
    context: "每秒 20、30 个任务两档已复测达标。40 档除端到端 P95 外均达标，时延上限为 14 秒。按最高连续达标档预留 20%。",
    label: "40 档端到端 P95（秒）",
    initial: 18, alternate: 14, max: 60,
    expected: ["阻断", "通过"],
    evaluate(n) {
      if (n === 0) return { decision: "待核", result: "P95 记录为 0 秒。核对采集精度与有效样本，补齐计时后再判断该档。" };
      const stable = n <= 14 ? 40 : 30;
      return {
        decision: n <= 14 ? "通过" : "阻断",
        result: `40 档 P95 为 ${n} 秒，${n <= 14 ? "未超过 14 秒，最高档仍达标，只能报告容量下界。" : "超过 14 秒，退回 30 档。"}按 ${stable} × 80% 计算，建议接入每秒 ${stable * 0.8} 个任务。`,
      };
    },
  },
  "TD-AP06": {
    context: "同一笔只读操作经过四层串行嵌套，各层独立重试。全任务最多追加 2 次，只检查最坏情况下末端调用次数是否超过 3 次。",
    label: "每层首调后最多重试次数",
    initial: 2, alternate: 0, max: 5,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const attempts = (1 + n) ** 4;
      return {
        decision: attempts <= 3 ? "通过" : "阻断",
        result: `末端最多收到 (1 + ${n})⁴ = ${attempts} 次调用，额外 ${attempts - 1} 次。${attempts <= 3 ? "次数在预算内，仍要核对截止时间。" : "关闭各层隐式重试，改由入口分配共享额度。"}`,
      };
    },
  },
  "TD-AP07": {
    context: "连续 72 小时无重启，回收后堆内存的拟合斜率为每小时增加 1 MB。只判断按预热后基准折算的日增长率是否低于 1.5%。",
    label: "预热后的基准堆内存（MB）",
    initial: 800, alternate: 2000, max: 4000,
    expected: ["阻断", "通过"],
    evaluate(n) {
      if (n === 0) return { decision: "待核", result: "1 × 24 = 24 MB/天。基准为 0，无法计算相对增长率，保留绝对增量并复核基准。" };
      const pass = 24 * 100 < 1.5 * n;
      return {
        decision: pass ? "通过" : "阻断",
        result: `1 × 24 ÷ ${n} = ${(2400 / n).toFixed(4)}%/天。${pass ? "相对增幅达标，仍须核对剩余资源和会话清理。" : "达到或超过上限，对比回收后快照和未释放会话。"}`,
      };
    },
  },
  "TD-AP08": {
    context: "目标有效率 99.2%，本例每窗至少 100 个任务。最近 5 分钟有 12/100 个坏任务，过去 1 小时共 1,000 个任务。仅在两窗燃烧率都超过 14.4 倍时触发本组告警并暂停扩量。",
    label: "此前 55 分钟的坏任务数",
    initial: 108, alternate: 8, max: 900,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const bad = 12 + n;
      const shortBurn = 12 / 100 / 0.008;
      const longBurn = bad / 1000 / 0.008;
      // 14.4 × 0.008 = 72/625，整数比较保留严格大于的边界。
      const alarm = fastBurn(12, 100) && fastBurn(bad, 1000);
      return {
        decision: alarm ? "阻断" : "通过",
        result: `短窗燃烧率为 ${shortBurn} 倍，长窗为 (12 + ${n}) ÷ 1,000 ÷ 0.8% = ${Number(longBurn.toFixed(3))} 倍。${alarm ? "两窗均超限，通知值班人并暂停扩量。" : "本组告警未触发，仍需检查其他窗口和严重事件。"}`,
      };
    },
  },
};
