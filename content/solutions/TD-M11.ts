import type { Solution } from "./types.ts";

export default {
  title: "客服 Agent 混合负载的容量核定与故障隔离",
  summary: "每秒接入 8 个任务，连续 15 分钟应有 7,200 个。若压测器只发出 7,140 个，即便这些任务全部成功，计划达标率也只有 99.17%。上线前要分清发压不足、服务积压和退款重复入账，这三种情况的处置完全不同。",
  sections: [
    {
      title: "先算一笔退款给系统增加多少工作",
      blocks: [
        "本次评审要决定新编排器能否承接每秒 6 个客服任务，以及工具变慢时能否单独关掉自动退款。容量单位是完整任务。一次退款可能触发两次模型调用和两次工具调用，拿模型请求量给入口设限会低估实际消耗。",
        "以下为示例负载。业务负责人从获准的脱敏日志按任务类型、输入长度和高峰时段分层，核对样本覆盖至少 95% 的参考任务量并包含所有高风险写路径。测试开发将每种路径的允许结果和账本约束冻结为独立清单。",
        {
          headers: ["任务与占比", "每秒 8 单时的 15 分钟任务数", "无重试的调用路径与验收依据"],
          rows: [
            ["政策咨询 60%", "4,320", "模型一次。核对政策版本和必答条款，账本零写入。"],
            ["订单查询 30%", "2,160", "模型两次、查单一次。核对所属账号及订单快照，账本零写入。"],
            ["确认退款 10%", "720", "模型两次、查单一次、写入一次。已授权的每个退款单号恰好入账 8,000 分一次。"],
          ],
        },
        "这一档预计发起 10,080 次模型调用、2,880 次查单、720 次退款。平台团队先核对各项配额和预算，再把测试凭据的出口限制到隔离租户。试跑一笔合成退款，直接读取测试账本确认去向。路由不明就停止，不把真实订单复制进压测环境。",
      ],
    },
    {
      title: "给未发出、排队中和已经超时的任务各留一条记录",
      blocks: [
        "调度端预生成 `run_id、task_id、kind、scheduled_ms`。每 10 单固定 6、3、1 的比例，按固定种子打乱。将清单交给 k6 恒定到达率执行器，每次迭代提交一个任务并等到终态。用运行编号和任务编号关联实发、入口、编排器、工具和最终回执。没有发出的计划也要写明原因。",
        "固定并发适合模拟有限的坐席。这里新工单会持续到达，等待上一单结束才补下一单会低估积压。设置每秒 2、4、6、8、10 单五档，各档预热后恒速 900 秒，共计划 27,000 单。固定模型、配额、缓存预热、工具延迟与重试策略。每档排空或等到截止时间再开始下一档。",
        "客户端用同一时钟记下计划、实发和完成时刻。计划至实发算发压等待，实发至完成算服务耗时。每分钟核实实发数与计划数的偏差不超过 2%，同时检查延发、丢弃和发压机余量。发压机饱和时，保持被测服务不动，扩大发压资源后重测。",
        "编排器在每个步骤记父节点、工具名、尝试编号、开始和结束时间。并行步骤只计算覆盖区间的并集。先小流量全采样，根任务中无法解释的时间占比须低于 5%。正式压测用全量计数器算有效率，用脱敏慢请求追踪定位瓶颈，避免按错误优先采样的记录推算总体比例。",
      ],
    },
    {
      title: "把成功率与退款流水放在一起复算",
      blocks: [
        "假设 7,200 单全部发出，48 单超时，其余满足业务判据、14 秒时限和每单最多两次追加尝试的约束。服务有效率与计划达标率都是 7,152 ÷ 7,200 = 99.33%。若有 60 单未发，其余全好，前者是 100%，后者却低于 99.2%。此时检查发压端，尚不能归咎于服务容量。",
        "下面只验这两项比例和独立账本。保存为 `check_capacity.py`，执行 `python3 check_capacity.py`。结果表按任务号记录核验结果、服务毫秒数和额外重试次数。流水逐笔传入，不预先去重。None 表示账本未拿到。传入列表表示已查到约定的结算截止时刻，空列表表示没有流水。本例所有实发退款都已获授权，必须各有一笔入账。若入账后响应丢失，先查明回执去向，再作放量决定。",
        {
          language: "python", filename: "check_capacity.py",
          code: `from collections import Counter

plan = set(range(7200))
refunds = {i for i in plan if i % 10 == 9}

def check(results, ledger):
    if ledger is None:
        return "UNKNOWN 缺少账本"
    counts = Counter(ledger)
    for (task, cents), n in counts.items():
        if task not in refunds or cents != 8000 or n != 1:
            return f"BLOCK 异常入账 {task}"
    if set(results) != plan:
        return "UNKNOWN 计划和结果无法对齐"
    sent = good = 0
    pending = []
    for task, (state, ms, retries) in results.items():
        posted = (task, 8000) in counts
        if state == "unsent":
            if posted:
                return f"BLOCK 未发却入账 {task}"
            continue
        if state not in {"ok", "failed", "timeout"}:
            return "UNKNOWN 缺少可核对的终态"
        sent += 1
        if task in refunds:
            if not posted:
                return f"BLOCK 实发退款到结算截止仍未入账 {task}"
            if state != "ok":
                pending.append(task)
        if state == "ok" and 0 <= ms <= 14000 and 0 <= retries <= 2:
            good += 1
    if not sent:
        return "UNKNOWN 没有实发任务"
    service, target = good / sent, good / len(plan)
    verdict = "PASS" if min(service, target) >= 0.992 else "BLOCK"
    if pending and verdict == "PASS":
        return f"UNKNOWN 已入账但未收到成功回执 {pending[0]}，按原键对账"
    return f"{verdict} 服务 {service:.2%} 计划 {target:.2%} 待对账 {len(pending)} 单"

base = dict.fromkeys(plan, ("ok", 8000, 0))
book = [(i, 8000) for i in sorted(refunds)]
slow = {**base, **dict.fromkeys(range(0, 480, 10), ("timeout", 15000, 0))}
lost = {**base, **dict.fromkeys(range(0, 7200, 120), ("unsent", 0, 0))}
for rows, ledger, expected in [
    (slow, book, "PASS"), (lost, book, "BLOCK"),
    (base, book + [book[0]], "BLOCK"), (base, None, "UNKNOWN"),
    (base, book[1:], "BLOCK"),
    ({**base, 9: ("timeout", 15000, 0)}, book, "UNKNOWN"),
]:
    result = check(rows, ledger)
    print(result)
    assert result.split()[0] == expected`,
        },
        "脚本固定每十个任务中的最后一个为退款。第一组 48 个超时和第二组 60 个未发任务都选自只读路径。第三组只多了一行同单号流水，哪怕报表显示任务全成功，也必须阻断。最后两组分别模拟截止时漏入账、已入账但回执超时。后者先核对原流水并补发回执，不能重发退款。接入真实数据时先校验来源、版本、编号唯一性和记录完整性，把退款单号映射到任务号，禁止覆盖重复记录。",
      ],
    },
    {
      title: "从相邻两档找出可承诺的接入量",
      blocks: [
        "服务有效率和计划达标率均须达到 99.2%。另看实发任务从发起到终态的 P95，超时按截止时间记入并算失败。任务 P95 不超过 14 秒，排队不超过 200 毫秒，工具调用不超过 1.8 秒。流式回答的首字及后续平均间隔 P95 分别不超过 1.2 秒和 45 毫秒。没有可计时样本就补测。",
        "假设前四档连过，每秒 10 单时连续三分钟队列增长，工具调用 P95 从 1.2 秒涨至 2.4 秒。先重跑 8 与 10 两档，再只增加工具连接池上限对照，观察连接等待、工具服务耗时和下游错误率。若只缩短连接等待却增加下游错误，撤回调参，保留原入口限额。",
        "若原配置复测仍以 8 单为最高连续稳定档，保留 20% 余量，入口上限为每秒 6.4 单。按整单限速可取 6 单，满足本例目标。若 10 单仍通过，只能报告已验证下界。更换模型、工具配额或退款占比后重测。",
      ],
    },
    {
      title: "写完账后丢掉响应，再决定能否开放写流量",
      blocks: [
        "在独立故障组，对 720 笔退款中的 108 笔在首次写入成功后丢弃响应。只允许编排器调度重试。先按原业务键查账，已有一笔就复用结果，账本暂不可读则转人工，禁止换键重发。另测并发重投和编排器重启。每种工具的总尝试数除以首次调用数不得超过 1.35，查账另计。重复入账逐笔告警并停写。",
        "按每秒 6 单连续运行 72 小时，需要 1,555,200 个任务。分开估算模型用量、工具调用和追踪存储，预算不足就停测并注明还缺多少小时。记录每小时垃圾回收后的堆低点，拟合小时斜率，乘 24 再除以预热后基准。若基准 800 MB、每小时增加 1 MB，折合每天 3%，未达到日增长率低于 1.5% 的要求。检查过期会话和对象引用，修复后重新跑满窗口，不用重启清零。",
        "分批切流时按 30 天有效率目标 99.2% 监控。5 分钟和 1 小时各至少 100 单且坏单比例都超过 0.8% × 14.4 = 11.52% 时呼叫值班人。出现重复入账无需等窗口。值班人在 5 分钟内关闭新写入，保留只读查询，按原键清点在途退款，再回退编排器与配置。",
        "对照实际路由、积压曲线和逐笔账本。旧版本在同一负载连续两个 15 分钟窗口达标、队列不再增长，业务负责人确认未决退款均有处置记录后，先恢复小比例写入。短时演练只能确认处置生效，30 天承诺仍要用完整周期数据评估。",
      ],
    },
  ],
  sources: [
    { label: "软件测试同学 · k6 场景、生命周期与阈值", url: "https://inaodeng.com/zh-cn/blog/performance-testing/k6-tutorial-common-functions-2-thresholds-test-lifecycle-and-scenarios/", use: "将准备、发压和清理分开，按场景选择执行器。一次迭代对应一个业务任务。" },
    { label: "Grafana k6 · 固定到达率执行器源码", url: "https://github.com/grafana/k6/blob/master/lib/executor/constant_arrival_rate.go", use: "核对计划时钟和丢弃迭代的实现。迭代开始与实际发往服务的时刻另行记录。" },
    { label: "AWS Builders’ Library · 超时、重试与退避", url: "https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/", use: "将重试权收敛到一层。超时后先确认副作用，避免多层重试扩大故障。" },
    { label: "Google SRE Workbook · 根据 SLO 告警", url: "https://sre.google/workbook/alerting-on-slos/", use: "用长短窗口联合判断错误预算消耗。样本下限、隔离时限和重复入账规则由本方案另定。" },
  ],
} satisfies Solution;
