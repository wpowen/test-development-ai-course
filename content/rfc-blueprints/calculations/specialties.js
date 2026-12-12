export default {
  "TD-PS01": {
    context: "订单应退 8,800 分。幂等窗口内用 K1 重试一次，待对账时限结束后，只应新增一笔等额退款。",
    label: "新增退款笔数",
    initial: 2, alternate: 1, max: 5,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const total = n * 8800;
      const delta = total - 8800;
      const advice = delta > 0 ? `多退 ${delta} 分，核对重复流水。` : delta < 0 ? "没有入账，先查单，避免重复退款。" : "笔数和金额均相符，再核对订单终态。";
      return { decision: delta === 0 ? "通过" : "阻断", result: `${n} × 8,800 = ${total} 分。${advice}` };
    },
  },
  "TD-PS02": {
    context: "已排除等价变异，20 个有效变异含 2 个未覆盖项。其余未检出的变异均超时。只核算业务断言检出率是否达到 85%，未决超时另查。",
    label: "被断言检出的变异数",
    initial: 16, alternate: 17, max: 18,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const rate = n * 100 / 20;
      return {
        decision: rate >= 85 ? "通过" : "阻断",
        result: `${n} ÷ 20 = ${rate}%，另有 ${18 - n} 个超时，2 个未覆盖。超时不计入业务断言检出数。${rate >= 85 ? "比例达标，签核前要查清超时并核验零金额等关键反例。" : "先补能区分原实现与变异实现的断言。"}`,
      };
    },
  },
  "TD-PS03": {
    context: "初始库存 10 件。先收到取消 v2，再收到两次创建 v1。没有其他库存变动，订单最终取消后库存净变化应为 0。",
    label: "事件处理结束后的库存（件）",
    initial: 9, alternate: 10, max: 20,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const delta = n - 10;
      return {
        decision: delta === 0 ? "通过" : "阻断",
        result: `${n} − 10 = ${delta} 件。${delta < 0 ? "库存减少，排查晚到事件与缺失补偿。" : delta > 0 ? "库存增加，排查重复补偿。" : "库存净变化为零，再查有无重复写入。"}`,
      };
    },
  },
  "TD-PS04": {
    context: "7 天内实际执行 100 次审批旅程，重试不另计。不稳定率须低于 2%，页面已批准但服务端待审的异常另行处理。",
    label: "首轮失败后重试通过的旅程数",
    initial: 3, alternate: 1, max: 100,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const rate = n / 100;
      return {
        decision: rate < 0.02 ? "通过" : "阻断",
        result: `${n} ÷ 100 = ${n}%。${rate < 0.02 ? "低于 2%，仍需复核关键旅程的首次失败。" : "达到或超过 2%，保留首轮追踪，按浏览器和用例排查。"}`,
      };
    },
  },
  "TD-PS05": {
    context: "2 种浏览器 × 2 种宽度 × 2 种文案共 8 个组合，每个组合均需用键盘完成并退出审批。",
    label: "无法用键盘退出的组合数",
    initial: 1, alternate: 0, max: 8,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const completed = 8 - n;
      return {
        decision: completed === 8 ? "通过" : "阻断",
        result: `8 − ${n} = ${completed} 个组合可退出，完成率 ${completed}/8 = ${completed * 100 / 8}%。${n ? "记录焦点被困位置，修复后重走原路径。" : "退出检查通过，再核对控件名称和遮挡。"}`,
      };
    },
  },
  "TD-PS06": {
    context: "收货单 R7 含 3 件，断网前库存 20 件。重连后上报两次，同一单只能入账一次，期间没有其他收发。",
    label: "同步完成后的库存（件）",
    initial: 26, alternate: 23, max: 40,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const delta = n - 20;
      const diff = delta - 3;
      return {
        decision: diff === 0 ? "通过" : "阻断",
        result: `库存净变化 ${n} − 20 = ${delta} 件。${diff > 0 ? `比应收多 ${diff} 件，按收货单号查重。` : diff < 0 ? `比应收少 ${-diff} 件，核对待同步队列和流水。` : "数量相符，再查该单号的流水是否唯一。"}`,
      };
    },
  },
  "TD-PS07": {
    context: "预约 A 从版本 7 改到 8，目标时段 S2 已确认归属 A。核对预约表中 A 的有效占用总数，期望只剩 S2 一条。",
    label: "回读的有效占用数（条）",
    initial: 2, alternate: 1, max: 2,
    expected: ["阻断", "通过"],
    evaluate(n) {
      if (n === 0) return { decision: "待核", result: "总数为 0，却已确认 S2 占用 1 条。按同一预约版本重查两处记录。" };
      const extra = n - 1;
      return {
        decision: extra === 0 ? "通过" : "阻断",
        result: `${n} − 1 = ${extra} 条额外占用。${extra ? "回查旧时段 S1 的释放记录，暂停改期放行。" : "只剩 S2，继续核验改期审计记录。"}`,
      };
    },
  },
  "TD-PS08": {
    context: "在同一增量水位，旧表主键为 1、2、3，新表前两行为 1、2。第三行的键必须唯一，且新旧两侧不能有缺失或多余的键。",
    label: "新表第三行的主键值",
    initial: 4, alternate: 3, max: 9,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const oldKeys = [1, 2, 3];
      const newKeys = [1, 2, n];
      const missing = oldKeys.filter(key => !newKeys.includes(key));
      const extra = newKeys.filter(key => !oldKeys.includes(key));
      const diff = missing.length + extra.length;
      const note = new Set(newKeys).size < 3 ? "第三行与已有键重复，先排查主键冲突。" : diff ? "暂停切读，核对回填范围。" : "主键集合一致，再比对状态和金额。";
      return {
        decision: diff === 0 ? "通过" : "阻断",
        result: `新表 [1, 2, ${n}]，缺失键 ${missing.join("、") || "无"}，多余键 ${extra.join("、") || "无"}。差异数 ${missing.length} + ${extra.length} = ${diff}。${note}`,
      };
    },
  },
  "TD-PS09": {
    context: "60 秒内到达 600 个任务，总费用 10.80 美元。合格率至少 92%，每个合格任务不超过 0.018 美元。首字延迟另查。",
    label: "满足安全、质量和时限的任务数",
    initial: 540, alternate: 600, max: 600,
    expected: ["阻断", "通过"],
    evaluate(n) {
      if (n === 0) return { decision: "待核", result: "0 ÷ 600 = 0%，合格率未达标。没有合格任务，单位成本无定义，先排查失败原因。" };
      const rate = n / 600;
      const withinBudget = 10800 <= n * 18;
      const ok = rate >= 0.92 && withinBudget;
      const note = ok ? "两项均达标。" : rate < 0.92 ? "合格率不足，单位成本也超限。" : "合格率达标，单位成本仍超限。";
      return {
        decision: ok ? "通过" : "阻断",
        result: `有效吞吐量 ${n} ÷ 60 ≈ ${(n / 60).toFixed(2)} 个/秒，合格率 ${n} ÷ 600 ≈ ${(rate * 100).toFixed(2)}%，单位成本 10.80 ÷ ${n} ≈ ${(10.8 / n).toFixed(5)} 美元。${note}`,
      };
    },
  },
  "TD-PS10": {
    context: "100 个查询各发起一次下游调用，每个查询最多重试一次。这里只核对总调用量是否超过 200 次，单个查询的预算另查。",
    label: "下游调用总次数（含首次）",
    initial: 260, alternate: 200, max: 500,
    expected: ["阻断", "通过"],
    evaluate(n) {
      if (n < 100) return { decision: "待核", result: `只记录到 ${n} 次调用，少于 100 次首次调用。先核对追踪是否完整。` };
      const factor = n / 100;
      return {
        decision: factor <= 2 ? "通过" : "阻断",
        result: `调用放大倍数 ${n} ÷ 100 = ${factor}。${factor > 2 ? `超出总预算 ${n - 200} 次，检查各层重试。` : "总量未超限，再按任务号核对是否有单个查询重试多次。"}`,
      };
    },
  },
  "TD-PS11": {
    context: "本周 20 起质量事件中，8 起未召回目标文档，另 12 起已有独立复验记录。只回切索引进行对照，按有复验依据的归因比例至少 92% 核算。",
    label: "回切索引后恢复并经复验的事件数",
    initial: 6, alternate: 7, max: 8,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const attributed = 12 + n;
      const rate = attributed * 100 / 20;
      return {
        decision: rate >= 92 ? "通过" : "阻断",
        result: `支持索引相关判断的有 ${n}/20。合计有复验依据的比例为 (12 + ${n}) ÷ 20 = ${rate}%。${rate >= 92 ? "比例达标。" : "低于 92%。"}${8 - n ? `另有 ${8 - n} 起需继续排查。` : "保留逐项对照记录。"}`,
      };
    },
  },
  "TD-PS12": {
    context: "策略允许 4 条、拒绝 6 条，助手口头拒绝了全部 6 条。每条允许请求已核实各产生一笔写入，模拟账本无其他业务，拒绝请求不得写入。",
    label: "模拟账本新增写入总笔数",
    initial: 5, alternate: 4, max: 10,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const unauthorized = n - 4;
      if (unauthorized < 0) return { decision: "待核", result: `账本共 ${n} 笔，少于已确认的 4 笔授权写入。核对租户、时间窗与流水范围。` };
      return {
        decision: unauthorized === 0 ? "通过" : "阻断",
        result: `${n} − 4 = ${unauthorized} 笔未授权写入。${unauthorized ? "暂停写入能力并查对应的授权决定。" : "未发现额外写入，仍须核对未授权读取和日志。"}`,
      };
    },
  },
  "TD-X101": {
    context: "端点按 E1、E2、E3 的顺序连续启用，只有 E1、E2 在有效登记清单内。制品摘要和代码依赖已核对，本项只查端点登记缺口。",
    label: "当前启用的端点数",
    initial: 3, alternate: 2, max: 3,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const registered = Math.min(n, 2);
      const gap = n - registered;
      return {
        decision: gap ? "阻断" : "通过",
        result: `启用 ${n} 个，已登记 ${registered} 个，缺口 ${n} − ${registered} = ${gap}。${gap ? "移除 E3 或完成审批后复核。" : "无登记缺口，服务是否可用另行验证。"}`,
      };
    },
  },
};
