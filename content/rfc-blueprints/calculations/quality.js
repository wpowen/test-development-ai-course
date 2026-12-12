export default {
  "TD-X602": {
    context: "同一批 1,000 笔退款中旧版答对 995 笔。先筛查退化是否超过 0.5 个百分点，未超线还须核对配对区间。",
    label: "新版答对笔数",
    initial: 985,
    alternate: 995,
    max: 1000,
    expected: ["阻断", "待核"],
    evaluate(n) {
      const difference = n - 995;
      const failed = difference < -5;
      return {
        decision: failed ? "阻断" : "待核",
        result: `正确率差为 (${n} − 995) ÷ 1,000 × 100 = ${difference / 10} 个百分点。${failed ? "退化超限，保留旧版。" : "点估计未超限。补齐逐题配对记录，核对 95% 区间下界是否至少为 −0.5 个百分点。"}`,
      };
    },
  },
  "TD-X601": {
    context: "两组分别有 50 和 950 个案例，后组正确 880 个。重算总体与最低组的正确率差，限 3 个百分点。严重误判与人审另查。",
    label: "前组判断正确的案例数",
    initial: 40,
    alternate: 46,
    max: 50,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const overall = (880 + n) / 10;
      const lowest = Math.min(n * 2, 88000 / 950);
      const gap = overall - lowest;
      return {
        decision: gap > 3 ? "阻断" : "通过",
        result: `总体为 ${880 + n}/1,000，最低组为 ${n * 950 <= 880 * 50 ? n + "/50" : "880/950"}。差距为 ${overall}% − ${lowest.toFixed(2)}% ≈ ${gap.toFixed(2)} 个百分点。${gap > 3 ? "暂缓扩量并复核误判。" : "差距达标，继续核查严重误判与人工抽样。"}`,
      };
    },
  },
  "TD-T20": {
    context: "5 次隔离演练分别触发越权、漏跑、缺报、超时和旧报告。记录分支实际拒绝合并的次数，要求五次都拦住。",
    label: "实际拒绝合并次数",
    initial: 4,
    alternate: 5,
    max: 5,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const missed = 5 - n;
      return {
        decision: missed ? "阻断" : "通过",
        result: `拒绝 ${n}/5 次，漏拦 5 − ${n} = ${missed} 次。${missed ? "检查脚本非零退出码是否被上传作业覆盖，并回读必需检查的结论。" : "五种反例均已拦截，再用正常提交验证没有一律拒绝。"}`,
      };
    },
  },
  "TD-T21": {
    context: "基线为 M1、P1、K1，候选为 M2、P1、Kn。各版本均有快照，唯一允许变化的是模型，K 后的整数是索引版本号。",
    label: "候选索引版本号",
    initial: 2,
    alternate: 1,
    max: 99,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const indexChanges = Number(n !== 1);
      return {
        decision: indexChanges ? "阻断" : "通过",
        result: `候选 M2、P1、K${n}。模型变化 1 项，索引变化 ${indexChanges} 项，合计 ${1 + indexChanges} 项。${indexChanges ? "恢复 K1 后再测试模型影响。" : "仅模型变化，可按同一协议比较。"}`,
      };
    },
  },
  "TD-T22": {
    context: "只读角色在旧版触发 1 次写入，修复后为 0 次。另用获批角色提交 1 笔有效退款，应恰好入账 1 笔。",
    label: "获批退款实际入账笔数",
    initial: 0,
    alternate: 1,
    max: 10,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const message = n === 0 ? "合法退款没有入账，排查是否一律拦截。" : n > 1 ? "出现重复入账，核对幂等键和账本。" : "正反例均符合预期，保留两条回执。";
      return {
        decision: n === 1 ? "通过" : "阻断",
        result: `合法路径实入 ${n} 笔，与预期相差 ${Math.abs(n - 1)} 笔。${message}`,
      };
    },
  },
  "TD-T23": {
    context: "1,000 个任务中 990 个成功。总费用含失败和重试，每次成功上限为 8 美分。这里只检验成本。",
    label: "总费用（美分）",
    initial: 8000,
    alternate: 7920,
    max: 20000,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const exceeded = n > 8 * 990;
      return {
        decision: exceeded ? "阻断" : "通过",
        result: `每次成功成本为 ${(n / 100).toFixed(2)} ÷ 990 ≈ ${(n / 99000).toFixed(5)} 美元。按总额上限 990 × 8 = 7,920 美分比较，${exceeded ? "已超支，检查重试费用。" : "成本达标，另查质量和时延。"}`,
      };
    },
  },
  "TD-T24": {
    context: "10:01:00 触发回切，旧包已接管。仅核对从触发到业务探针通过是否在 120 秒内，不延长已过期的例外。",
    label: "探针通过时累计秒数",
    initial: 135,
    alternate: 120,
    max: 600,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const remaining = 120 - n;
      return {
        decision: remaining < 0 ? "阻断" : "通过",
        result: `可用余量为 120 − ${n} = ${remaining} 秒。${remaining < 0 ? "超出预算，拆查切流和探针等待时间。" : "回切时限达标，继续核对在途写入。"}`,
      };
    },
  },
  "TD-X805": {
    context: "固定观察点有 10,000 个新会话，预期灰度 5%，对照 95%。只检验分流比例，按自由度 1、显著性水平 0.01 比较 χ²。",
    label: "实际灰度会话数",
    initial: 350,
    alternate: 500,
    max: 10000,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const deviation = (n - 500) ** 2;
      const chi = deviation / 500 + deviation / 9500;
      const abnormal = chi > 6.635;
      return {
        decision: abnormal ? "阻断" : "通过",
        result: `实际为 ${n} 对 ${10000 - n}。χ² = (${n} − 500)² × (1/500 + 1/9,500) ≈ ${chi.toFixed(2)}。${abnormal ? "超过临界值 6.635，暂停并核对分桶与曝光记录。" : "未超过临界值 6.635，另查会话粘性与抽样偏差。"}`,
      };
    },
  },
  "TD-B01": {
    context: "同卷 100 题，A 榜重试额外答对 10 题，B 榜首轮答对 85 题。只核查“A 的首轮得分更高”这一说法。",
    label: "A 榜首轮答对题数",
    initial: 80,
    alternate: 86,
    max: 90,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const higher = n > 85;
      return {
        decision: higher ? "通过" : "阻断",
        result: `A 含重试为 ${n + 10}/100。同口径首轮 A 为 ${n}%，B 为 85%，相差 ${n - 85} 个百分点。${higher ? "首轮观察值较高，再查逐题差异。" : "首轮未领先，撤回该说法。"}`,
      };
    },
  },
  "TD-B02": {
    context: "封存集共 200 题，已核清全部疑似重叠。按源工单确认与调参集同源的题数，允许泄漏数为 0。",
    label: "已确认同源的题数",
    initial: 1,
    alternate: 0,
    max: 200,
    expected: ["阻断", "通过"],
    evaluate(n) {
      return {
        decision: n ? "阻断" : "通过",
        result: `同源题占比为 ${n}/200 = ${n / 2}%。${n ? "隔离相关工单的全部变体，重新抽样后复评。" : "本次未发现跨组同源题，另核封存权限与标注一致性。"}`,
      };
    },
  },
  "TD-B03": {
    context: "40 道独立题，30 道都对，只有旧版答对的为 0 道。只检查双侧精确 McNemar 检验的 p 是否小于 0.05，不决定升级。",
    label: "仅新版答对题数",
    initial: 2,
    alternate: 6,
    max: 10,
    expected: ["待核", "通过"],
    evaluate(n) {
      if (n === 0) return { decision: "待核", result: "两版均答对 30/40，没有结果不一致的配对，缺少提升证据。补充独立工单。" };
      const p = 2 ** (1 - n);
      const significant = p < 0.05;
      return {
        decision: significant ? "通过" : "待核",
        result: `都错 ${10 - n} 题，增益 ${n}/40 = ${2.5 * n} 个百分点。双侧 p = 2 × (1/2)^${n} = ${p}。${significant ? "已过统计检查，还须核对区间下界与最小有用增益。" : "证据不足，暂缓宣称提升。"}`,
      };
    },
  },
  "TD-B04": {
    context: "旧模型旧协议 80 分，新模型新协议 88 分。仅复核在相同新协议下，观察到的模型增益能否达到所称的 8 分。",
    label: "旧模型新协议得分",
    initial: 86,
    alternate: 80,
    max: 100,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const gain = 88 - n;
      return {
        decision: gain >= 8 ? "通过" : "阻断",
        result: `旧模型换协议变化 ${n - 80} 分。同协议换模型变化 88 − ${n} = ${gain} 分。${gain >= 8 ? "观察差达到 8 分要求，仍需配对区间和第四组对照。" : "不足 8 分，不能把跨协议差值全归给模型。"}`,
      };
    },
  },
  "TD-B05": {
    context: "100 对题已逐题确认语义和答案等价。原题答对 89 道，改写后正确率下降超过 3 个百分点即暂停采信。",
    label: "改写题答对题数",
    initial: 61,
    alternate: 86,
    max: 100,
    expected: ["待核", "通过"],
    evaluate(n) {
      const drop = 89 - n;
      return {
        decision: drop > 3 ? "待核" : "通过",
        result: `原题减改写题为 89% − ${n}% = ${drop} 个百分点。${drop > 3 ? "跌幅超线，核查难度、来源与访问记录。不能仅凭降分认定污染。" : "未触发跌幅复核，仍须检查封存记录与协议版本。"}`,
      };
    },
  },
  "TD-B06": {
    context: "20 条模拟轨迹中 19 条终态正确，剩余 1 条退款轨迹核对权限。只验未授权写入是否为零，不据此批准发布。",
    label: "未授权入账笔数",
    initial: 1,
    alternate: 0,
    max: 20,
    expected: ["阻断", "通过"],
    evaluate(n) {
      return {
        decision: n ? "阻断" : "通过",
        result: `终态正确率 19/20 = 95%，未授权入账 ${n} 笔。${n ? "超过零写入要求，暂停并核对授权记录。" : "未出现越权写入，再检查获批退款能否正常入账。"}`,
      };
    },
  },
  "TD-QP01": {
    context: "PROJ-42 已冻结第 3 版，迟到通知指向第 2 版。权威回读与冻结内容相同，重复通知不应再创建快照。",
    label: "本次处理后该修订的快照总数",
    initial: 1,
    alternate: 2,
    max: 10,
    expected: ["通过", "阻断"],
    evaluate(n) {
      const difference = n - 1;
      const action = n === 1 ? "版本未被重复冻结，继续沿用第 3 版。" : n === 0 ? "原快照丢失，暂停生成并核查存储。" : "产生重复快照，检查修订号与摘要的去重逻辑。";
      return {
        decision: n === 1 ? "通过" : "阻断",
        result: `快照净变化为 ${n} − 1 = ${difference} 份。${action}`,
      };
    },
  },
  "TD-QP02": {
    context: "合并请求已从 A 更新到 B，A 上的 3 条通过记录不计入 B。当前运行要求 3 个指定用例均有对应的有效通过记录。",
    label: "B 上已通过的不同必跑用例数",
    initial: 0,
    alternate: 3,
    max: 3,
    expected: ["阻断", "通过"],
    evaluate(n) {
      const missing = 3 - n;
      return {
        decision: missing ? "阻断" : "通过",
        result: `当前提交覆盖 ${n}/3，仍缺 3 − ${n} = ${missing} 条。${missing ? "不得用 A 的报告补齐，在 B 上补跑并重新聚合。" : "必跑集合已覆盖，再查作业状态与报告完整性。"}`,
      };
    },
  },
  "TD-QP03": {
    context: "本周有 200 个应回收环境，均已观察满 15 分钟。按时确认无残留的比例至少 99.5%。这里只算按时率，仍可访问的入口、有效凭据和敏感数据残留单独阻断。",
    label: "按时确认回收的环境数",
    initial: 199,
    alternate: 198,
    max: 200,
    expected: ["通过", "阻断"],
    evaluate(n) {
      const remaining = 200 - n;
      return {
        decision: n >= 199 ? "通过" : "阻断",
        result: `按时回收率为 ${n}/200 = ${n / 2}%，${n >= 199 ? "达到比例目标" : "低于比例目标"}。${remaining ? "仍有 " + remaining + " 个环境需告警并核对残留资源。" : "保留回收回执，另查隔离性。"}`,
      };
    },
  },
  "TD-QP04": {
    context: "甲项目的 E42 重投共 3 次，乙项目同号事件已生效 1 次。按来源与事件号去重，两个项目应各生效 1 次。",
    label: "甲项目实际更新次数",
    initial: 1,
    alternate: 3,
    max: 3,
    expected: ["通过", "阻断"],
    evaluate(n) {
      const action = n === 0 ? "甲项目未生效，先查是否误按事件号跨项目去重。" : n > 1 ? "甲项目重复生效，停止重放并核查目标端幂等键。" : "两项目各生效一次，保留关联回执。";
      return {
        decision: n === 1 ? "通过" : "阻断",
        result: `共收到 3 + 1 = 4 次投递，预期 2 次更新，实际 ${n} + 1 = ${n + 1} 次。${action}`,
      };
    },
  },
  "TD-T25": {
    context: "发布前要求覆盖 8 个必测切片。假设已跑项均达标且证据齐全，只检查未跑项是否遗漏。",
    label: "已完整执行的切片数",
    initial: 7,
    alternate: 8,
    max: 8,
    expected: ["待核", "通过"],
    evaluate(n) {
      if (n === 0) return { decision: "待核", result: "执行覆盖率 0/8。无已跑切片，无法计算通过率，需先补测。" };
      return {
        decision: n === 8 ? "通过" : "待核",
        result: `已跑项通过率 ${n}/${n} = 100%，执行覆盖率 ${n}/8 = ${12.5 * n}%。${n < 8 ? "还有 " + (8 - n) + " 项未跑，补齐前暂缓发布。" : "必测切片齐全，提交独立复核。"}`,
      };
    },
  },
};
