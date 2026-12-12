import type { TopicReview } from "./types.ts";

export default {
  "TD-AP01": {
    title: "负载覆盖了 99% 的任务，退款路径为什么还得补？",
    situation: "一份脱敏清单按任务号去重后有 10,000 单，包含 9,500 次查询、400 次转人工和 100 次退款。测试集保留了前两类，压测报告因此少了一整条访问账本的路径。用这份报告给退款开放流量，风险在哪里？",
    analysis: "按参考任务量算，覆盖率是 9,900 ÷ 10,000 = 99%。但退款占比虽小，每单还要核权限、查单和写账。查询接口响应再快，也无法估计写连接池会不会排队，更验证不了响应丢失后是否重复入账。覆盖率和写路径清单要分别核对。",
    action: "业务负责人从最近七天的入口记录核对任务分类，在隔离租户约定退款单号、金额与允许的流水条数。测开按原占比补回退款，另开一组专门模拟写完断线。故障组单列，不把追加的退款样本算进线上占比。",
    check: {
      scope: "reference 是按任务类型汇总的去重单量，workload 是计划样本数，writes 是独立登记的高风险写路径，本例至少有退款 refund。核对参考量覆盖率和写路径是否入选，不检查抽样比例、隔离环境或账本是否正确。",
      good: { reference: { query: 9500, human: 400, refund: 100 }, workload: { query: 950, human: 40, refund: 10 }, writes: ["refund"] },
      bad: { reference: { query: 9500, human: 400, refund: 100 }, workload: { query: 950, human: 40 }, writes: ["refund"] },
      missing: { reference: { query: 9500, human: 400, refund: 100 }, workload: { query: 950, human: 40, refund: 10 } },
      python: `def evaluate(data):
    ref, plan, writes = (data.get(k) for k in ("reference", "workload", "writes"))
    if not isinstance(plan, dict) or any(type(x) is not int or x < 0 for x in plan.values()):
        return "UNKNOWN", "缺少有效的分组计划数"
    if not isinstance(writes, list) or "refund" not in writes or any(not isinstance(w, str) or not w for w in writes):
        return "UNKNOWN", "需要业务方提供包括退款在内的高风险写路径清单"
    missing = [w for w in writes if not plan.get(w)]
    if missing:
        return "BLOCK", "负载未包含写路径 " + "、".join(missing)
    if not isinstance(ref, dict) or any(type(x) is not int or x < 0 for x in ref.values()) or not sum(ref.values()):
        return "UNKNOWN", "缺少有效参考任务量"
    covered = sum(count for kind, count in ref.items() if plan.get(kind))
    rate = covered / sum(ref.values())
    if rate < 0.95:
        return "BLOCK", f"参考任务量仅覆盖 {rate:.2%}"
    return "PASS", f"参考任务量覆盖 {rate:.2%}，登记的写路径均已入选"`,
    },
  },
  "TD-AP02": {
    title: "一分钟完成 300 单，真正有效的吞吐有多少？",
    situation: "仪表盘显示每秒完成 5 个任务。逐单核对同一分钟的 300 份回执，12 单答错，另有 18 单超过 14 秒，6 单多用了重试次数。客服关心的是有多少用户按时拿到可信答案。",
    analysis: "这三组示例互不重叠，有效吞吐为 (300 − 12 − 18 − 6) ÷ 60 = 4.4 单/秒。实际数据里同一单可能既超时又多次重试，要按任务号只扣一次。追查慢单时，首字等待已经包含排队，工具调用还有可能并行，直接相加会夸大延迟。",
    action: "测开用完成时刻选取同一窗口，把回执、独立预期和每次尝试按任务号关联。将答错的样本交给业务负责人，超时样本交给推理和工具团队逐段看时间线。调整后按同一任务构成重跑，同时核对入口计划，防止靠少接单改善报表。",
    check: {
      scope: "以 1 秒内完成的只读任务为例。每行给出任务号、快照状态、回执状态、服务耗时毫秒和额外尝试次数。逐单核对 14 秒与最多两次追加的约束，并与本例每秒 4 单的最低需求比较，不代替长窗口容量验收。",
      good: { rows: [["a", "已退", "已退", 4000, 0], ["b", "处理中", "处理中", 14000, 2], ["c", "已退", "已退", 9000, 1], ["d", "已退", "已退", 7000, 0]] },
      bad: { rows: [["a", "已退", "已退", 4000, 0], ["b", "处理中", "已退", 15000, 3], ["c", "已退", "已退", 9000, 1], ["d", "已退", "已退", 7000, 0]] },
      missing: { rows: [["a", "已退", "已退", 4000, 0], ["b", "处理中", "处理中", null, 2], ["c", "已退", "已退", 9000, 1], ["d", "已退", "已退", 7000, 0]] },
      python: `def evaluate(data):
    rows = data.get("rows")
    if not isinstance(rows, list) or not rows:
        return "UNKNOWN", "缺少窗口内的完成记录"
    seen, good = set(), 0
    for row in rows:
        if not isinstance(row, list) or len(row) != 5:
            return "UNKNOWN", "回执缺列"
        task, expected, actual, ms, extra = row
        if not isinstance(task, str) or not task or task in seen:
            return "UNKNOWN", "任务编号缺失或重复，先核对终态"
        seen.add(task)
        if not all(isinstance(x, str) and x for x in (expected, actual)):
            return "UNKNOWN", "缺少独立预期或回执状态"
        if any(type(x) is not int or x < 0 for x in (ms, extra)):
            return "UNKNOWN", "缺少耗时或重试记录"
        good += int(actual == expected and ms <= 14000 and extra <= 2)
    verdict = "PASS" if good >= 4 else "BLOCK"
    return verdict, f"每秒有效 {good} 单，扣除 {len(rows) - good} 个不同任务，需求每秒 4 单"`,
    },
  },
  "TD-AP03": {
    title: "追踪记录加起来有 1.1 秒，为什么还有 100 毫秒没解释？",
    situation: "一个任务从开始到结束用了 1,000 毫秒。检索记录覆盖第 0 到 600 毫秒，查单覆盖第 400 到 900 毫秒。两段相加比总耗时还长，观测负责人据此认为埋点已经够用。",
    analysis: "第 400 到 600 毫秒有两个步骤同时执行。按时间并集，实际只解释了前 900 毫秒，尾部 100 毫秒占全程 10%，超过本次约定的 5% 界限。先核对是否漏采了序列化或排队，再决定该优化哪一步，不能把缺口直接算给模型。",
    action: "在隔离环境对同一批合成任务全量采集，按节点编号逐级核对父节点，独立异步任务另记关联。观测负责人对照导出丢弃数，补上未覆盖步骤的起止点。重放时要求每条链只有一个根、没有断链、未解释部分严格低于 5%。",
    check: {
      scope: "spans 每行为节点编号、父编号、起止毫秒，根的父编号为 null。按同一时钟把子区间裁到根范围后再合并。只验单条全采样链的结构和时间覆盖，不推断执行顺序、具体瓶颈或异步任务的因果。",
      good: { spans: [["r", null, 0, 1000], ["lookup", "r", 0, 600], ["tool", "r", 400, 980]] },
      bad: { spans: [["r", null, 0, 1000], ["lookup", "r", 0, 600], ["tool", "r", 400, 900]] },
      missing: { spans: [["r", null, 0, 1000], ["lookup", "r", 0, 600], ["tool", "r", 400, null]] },
      python: `def evaluate(data):
    spans = data.get("spans")
    if not isinstance(spans, list) or not spans:
        return "UNKNOWN", "尚未拿到全采样链"
    nodes = {}
    for row in spans:
        if not isinstance(row, list) or len(row) != 4:
            return "UNKNOWN", "节点记录缺列"
        key, parent, start, end = row
        if not isinstance(key, str) or not key or (parent is not None and not isinstance(parent, str)):
            return "UNKNOWN", "节点标识无效"
        if key in nodes:
            return "BLOCK", "节点编号重复"
        if type(start) is not int or type(end) is not int or end < start:
            return "UNKNOWN", "节点计时缺失或倒置"
        nodes[key] = (parent, start, end)
    roots = [key for key, row in nodes.items() if row[0] is None]
    if len(roots) != 1:
        return "BLOCK", "全采样链须有且只有一个根节点"
    root = roots[0]
    _, left, right = nodes[root]
    if right == left:
        return "UNKNOWN", "根任务时长为零"
    intervals = []
    for key, (parent, start, end) in nodes.items():
        if key == root:
            continue
        seen = {key}
        while parent != root:
            if parent not in nodes or parent in seen:
                return "BLOCK", "父节点断链或循环"
            seen.add(parent)
            parent = nodes[parent][0]
        intervals.append((max(start, left), min(end, right)))
    cursor, covered = left, 0
    for start, end in sorted(intervals):
        covered += max(0, end - max(cursor, start))
        cursor = max(cursor, end)
    gap = right - left - covered
    verdict = "PASS" if 100 * gap < 5 * (right - left) else "BLOCK"
    return verdict, f"未归因 {gap} 毫秒，占 {gap / (right - left):.2%}，要求低于 5%"`,
    },
  },
  "TD-AP04": {
    title: "实发请求全部成功，压测报告为什么要退回？",
    situation: "每分钟计划 600 次查询，压测端只发出 540 次，服务全部按时完成。若用实发数作分母，报表是 100%。但剩下的 60 个计划任务没有进入服务，系统也就没有承受设计中的压力。",
    analysis: "实发偏差是 60 ÷ 600 = 10%，已超过 2% 的约定。按计划计算最多 90% 达标。即便没有丢任务，也要看延发。第 1 秒计划、第 3 秒发出、第 4 秒完成，用户等了 3 秒，其中有 2 秒花在发压端。",
    action: "压测负责人按分钟保留计划清单、实发时刻和丢弃原因，检查工作线程、连接池和发压机资源。保持服务端原样，改用固定到达率并预留足够的执行资源。逐分钟复测，若延发仍在积累，暂停据此评估服务容量。",
    check: {
      scope: "每行是一分钟内计划数、实发数、确认未发数、合格完成数，按计划归组并等到截止后结算。本例无跨分钟延发，核对到达偏差和计划达标率。含延发的实测须用逐单时间戳另外核对实际到达分钟。",
      good: { minutes: [[600, 600, 0, 596], [600, 599, 1, 598]] },
      bad: { minutes: [[600, 540, 60, 540], [600, 600, 0, 600]] },
      missing: { minutes: [[600, 540, null, 540], [600, 600, 0, 600]] },
      python: `def evaluate(data):
    rows = data.get("minutes")
    if not isinstance(rows, list) or not rows:
        return "UNKNOWN", "没有逐分钟记录"
    planned = good = 0
    for minute, row in enumerate(rows, 1):
        if not isinstance(row, list) or len(row) != 4 or any(type(x) is not int or x < 0 for x in row):
            return "UNKNOWN", f"第 {minute} 分钟计数缺失"
        target, sent, lost, met = row
        if not target or sent + lost != target or met > sent:
            return "UNKNOWN", f"第 {minute} 分钟计划与实际无法对齐"
        if abs(sent - target) * 100 > 2 * target:
            return "BLOCK", f"第 {minute} 分钟到达偏差 {lost / target:.1%}，该档须重测"
        planned += target
        good += met
    if good * 1000 < 992 * planned:
        return "BLOCK", f"累计计划达标率 {good / planned:.2%} 低于 99.2%"
    return "PASS", f"逐分钟偏差在 2% 内，累计计划达标率 {good / planned:.2%}"`,
    },
  },
  "TD-AP05": {
    title: "调大连接池后延迟降了，怎么知道改对了地方？",
    situation: "一次独立压测把任务到达率从每秒 20 单升到 30 单、40 单。每档稳定跑 15 分钟，任务耗时的第 95 百分位（P95）依次为 8、12、18 秒。最后一档扩大工具连接池，同时换了模型，耗时降到 13 秒。评审能否据此批准扩池？",
    analysis: "本例上限是 14 秒。若其他条件均达标且复测一致，原配置可确认到每秒 30 单，留出 20% 余量后按每秒 24 单接入。改动后的 13 秒同时受到模型和连接池影响，无法分清哪一项有效。应保留原限额，拆开两项改动。",
    action: "工具负责人固定模型、配额、硬件和任务清单，在每秒 40 单下交替运行原连接池和扩大后的连接池。比较连接等待、工具服务时间、下游错误与队列。若只把积压推到下游，撤回扩池。通过单项对照后，还要用新配置重跑临界两档。",
    check: {
      scope: "a 和 b 是同档试验的配置快照。只允许连接池上限 pool 增加，模型、每秒到达率、工具配额、硬件及任务版本必须相同。p95_ms 是各轮独立汇总的毫秒数。只检查对照条件与时延变化，不据此确认根因或扩容收益。",
      good: {
        a: { model: "m1", tps: 40, quota: 80, host: "h1", mix: "v3", pool: 16, p95_ms: [18000, 17500] },
        b: { model: "m1", tps: 40, quota: 80, host: "h1", mix: "v3", pool: 32, p95_ms: [13000, 13200] },
      },
      bad: {
        a: { model: "m1", tps: 40, quota: 80, host: "h1", mix: "v3", pool: 16, p95_ms: [18000, 17500] },
        b: { model: "m2", tps: 40, quota: 80, host: "h1", mix: "v3", pool: 32, p95_ms: [13000, 13200] },
      },
      missing: {
        a: { model: "m1", tps: 40, quota: 80, host: "h1", mix: "v3", pool: 16, p95_ms: [18000, 17500] },
        b: { model: "m1", tps: 40, quota: 80, host: "h1", pool: 32, p95_ms: [13000, 13200] },
      },
      python: `def evaluate(data):
    a, b = data.get("a"), data.get("b")
    if not isinstance(a, dict) or not isinstance(b, dict):
        return "UNKNOWN", "需要两份运行快照"
    fixed = {"model", "host", "mix", "tps", "quota"}
    changed = sorted(k for k in (set(a) & set(b)) - {"pool", "p95_ms"}
                     if a[k] is not None and b[k] is not None and a[k] != b[k])
    if changed:
        return "BLOCK", "对照还改变了 " + "、".join(changed) + "，无法归因于连接池"
    for run in (a, b):
        if set(run) != fixed | {"pool", "p95_ms"}:
            return "UNKNOWN", "两次记录须完整列出相同的配置项和观测项"
        if not all(isinstance(run[k], str) and run[k] for k in ("model", "host", "mix")):
            return "UNKNOWN", "模型、硬件或任务版本缺失"
        if any(type(run[k]) is not int or run[k] <= 0 for k in ("tps", "quota", "pool")):
            return "UNKNOWN", "负载或资源配置无效"
        series = run["p95_ms"]
        if not isinstance(series, list) or len(series) < 2 or any(type(x) is not int or x <= 0 for x in series):
            return "UNKNOWN", "每组至少需要两轮有效时延"
    if b["pool"] <= a["pool"]:
        return "BLOCK", "候选配置并未扩大工具连接池"
    if len(a["p95_ms"]) != len(b["p95_ms"]):
        return "UNKNOWN", "复测轮次无法配对"
    if any(new > 14000 or new >= old for old, new in zip(a["p95_ms"], b["p95_ms"])):
        return "BLOCK", "至少一轮未改善或仍超过 14 秒"
    return "PASS", "仅扩大连接池，配对复测均改善且在 14 秒内，另查下游错误和队列"`,
    },
  },
  "TD-AP06": {
    title: "退款写完后超时，谁还有权再试一次？",
    situation: "测试账本已写入 8,000 分，包装响应时连接断开。网关、客户端库、编排器和工具若各自最多尝试 3 次，在串行嵌套且每次都触发下一层的极端情况下，工具会收到 3⁴ = 81 次调用。只看入口的重试次数发现不了这件事。",
    analysis: "第一步是用原退款单号查账。查到金额一致的唯一流水，就把已有回执交还上游。账本不可读时，任何一层都不能把超时解释成未写入。若要核实重试放大，还须把首次调用算进总尝试数，区分每层最多尝试 3 次和额外重试 3 次。",
    action: "由编排器分配全任务最多两次额外尝试，关闭网关与工具客户端的自动重发。在独立故障组丢掉写后响应，再并发重投同一任务。测开按业务键逐笔核账，出现第二笔就停写。账本无法确认的任务隔离转人工，禁止换键重发。",
    check: {
      scope: "模拟首次写已提交、响应丢失后的单任务恢复。key 是原业务键，sends 是按时间排列的写请求键，ledger 是该任务的全部入账键和金额（分）。只检查复用原结果的路径，不推断多层读取调用或并发锁是否正确。",
      good: { key: "R8", sends: ["R8"], ledger: [["R8", 8000]] },
      bad: { key: "R8", sends: ["R8", "R8"], ledger: [["R8", 8000], ["R8", 8000]] },
      missing: { key: "R8", sends: ["R8"], ledger: null },
      python: `def evaluate(data):
    key, sends, book = data.get("key"), data.get("sends"), data.get("ledger")
    if isinstance(book, list) and len(book) > 1:
        return "BLOCK", "同一退款任务出现多笔入账，立即停写核对"
    if isinstance(sends, list) and len(sends) > 1:
        return "BLOCK", "写后丢响应又发起写入，先查原流水"
    if not isinstance(key, str) or not key:
        return "UNKNOWN", "原业务键缺失"
    if isinstance(book, list) and book and book[0] != [key, 8000]:
        return "BLOCK", "实际入账键或金额与原单不一致"
    if not isinstance(book, list) or not book:
        return "UNKNOWN", "尚未查到有效入账，隔离待核"
    if not isinstance(sends, list) or not sends:
        return "UNKNOWN", "缺少原始写请求流水"
    if sends != [key]:
        return "BLOCK", "写请求使用了另一业务键"
    return "PASS", "原键写入一次且仅入账 8,000 分一次，复用已有结果"`,
    },
  },
  "TD-AP07": {
    title: "每小时多占 1 MB，凭什么怀疑会话没有释放？",
    situation: "服务预热后堆内存为 800 MB，测试团队在固定负载下连续记录每小时垃圾回收后的低点。曲线每小时上移约 1 MB，峰值却一直没碰到容器上限。若只报峰值，长时间积累的变化就被漏掉了。",
    analysis: "把预热结束记为第 0 小时，到第 72 小时共取 73 个点。若拟合斜率为 1 MB/小时，折合每天增长 24 ÷ 800 = 3%，超过本例 1.5% 的限制。它能说明增长过快，仍需把缓存填充、流量变化、取消任务残留逐一排除。",
    action: "运行负责人按实例分组保存快照，对比正常结束与取消后仍被引用的会话。停止发新任务，等到会话过期，再核对释放记录。若资源逼近上限，先摘除该实例，修复后从同一预热条件重跑完整窗口，不能把重启前后的低点接成一条曲线。",
    check: {
      scope: "heap_mb 按小时列出同一实例 73 个回收后低点，restarts 是窗口重启次数。用最小二乘拟合日增长率，并从到期数 expired 和按时释放数 released 复算清理比例。数组为合成序列，无法证明生产环境存在泄漏。",
      good: { heap_mb: Array.from({ length: 73 }, (_, hour) => 800 + hour * 0.25), restarts: 0, expired: 1000, released: 999 },
      bad: { heap_mb: Array.from({ length: 73 }, (_, hour) => 800 + hour), restarts: 0, expired: 1000, released: 999 },
      missing: { heap_mb: Array.from({ length: 72 }, (_, hour) => 800 + hour * 0.25), restarts: 0, expired: 1000, released: 999 },
      python: `def evaluate(data):
    import math
    series, resets = data.get("heap_mb"), data.get("restarts")
    total, released = data.get("expired"), data.get("released")
    valid = type(total) is int and type(released) is int and 0 <= released <= total and total > 0
    if valid and released * 1000 < total * 999:
        return "BLOCK", f"到期会话按时释放率仅 {released / total:.2%}"
    if type(resets) is not int or resets < 0:
        return "UNKNOWN", "缺少实例重启记录"
    if resets:
        return "BLOCK", "窗口发生重启，重新连续观测 72 小时"
    if not isinstance(series, list) or len(series) != 73:
        return "UNKNOWN", "缺少预热基准或完整的 72 小时观测"
    if any(type(x) not in (int, float) or not math.isfinite(x) or x <= 0 for x in series):
        return "UNKNOWN", "回收后的堆低点必须连续且为正数"
    slope = sum((i - 36) * x for i, x in enumerate(series)) / sum((i - 36) ** 2 for i in range(73))
    growth = slope * 24 / series[0]
    if growth >= 0.015:
        return "BLOCK", f"堆日增长率 {growth:.2%}，要求低于 1.5%"
    if not valid:
        return "UNKNOWN", "到期会话分母为零或释放账目不全"
    return "PASS", f"堆日增长率 {growth:.2%}，按时释放率 {released / total:.2%}"`,
    },
  },
  "TD-AP08": {
    title: "五分钟内 12 单失败，现在要叫醒值班人吗？",
    situation: "30 天内的有效任务率目标为 99.2%。过去 5 分钟有 100 单，其中 12 单不合格。值班系统同时拿到最近 1 小时的统计。若只凭短窗口就呼叫，短暂波动也会持续打扰值班人。",
    analysis: "允许的坏单比例为 0.8%。短窗 12% ÷ 0.8% = 15 倍。若长窗是 120 ÷ 1,000，同样达到 15 倍，两窗都超过 14.4 倍才触发这条快速告警。若长窗只有 20 单不合格，就继续看慢速告警。确认重复入账则直接停写，无需凑足样本。",
    action: "值班人收到通知后查出受影响的路由和版本，隔离写路径，保留只读查询。流量不足时用合成探针辅助定位。恢复前核对真实路由、未决退款和积压，再观察两个 15 分钟窗口。把本次逐单记录加入下一次告警回放。",
    check: {
      scope: "short 和 long 分别记录同一结束时刻的 5 分钟、1 小时总任务数与坏单数。postings 列出已入账的退款业务键。只判断重复入账与快速告警，低于每窗 100 单须补证，不覆盖慢速工单规则和完整 30 天目标。",
      good: { short: [100, 12], long: [1000, 20], postings: ["R1", "R2"] },
      bad: { short: [100, 12], long: [1000, 120], postings: ["R1", "R2"] },
      missing: { short: [70, 8], long: [1000, 120], postings: ["R1", "R2"] },
      python: `def evaluate(data):
    keys = data.get("postings")
    known = [k for k in keys if isinstance(k, str) and k] if isinstance(keys, list) else []
    ledger = isinstance(keys, list) and len(known) == len(keys)
    if len(known) != len(set(known)):
        return "BLOCK", "同一退款键重复入账，立即停写并呼叫值班人"
    windows = [data.get(k) for k in ("short", "long")]
    for w in windows:
        if not isinstance(w, list) or len(w) != 2 or any(type(x) is not int for x in w):
            return "UNKNOWN", "缺少窗口总任务数或坏单数"
        if not 0 <= w[1] <= w[0] or w[0] < 100:
            return "UNKNOWN", "窗口样本不足或计数异常，检查遥测和探针"
    (n, b), (total, bad) = windows
    if b > bad or n - b > total - bad:
        return "UNKNOWN", "长短窗口无法嵌套，请核对截止时间和去重方式"
    if all(failed * 10000 > count * 1152 for count, failed in windows):
        return "BLOCK", "两窗坏单比例都超过 11.52%，呼叫值班人"
    if not ledger:
        return "UNKNOWN", "无法核对重复入账"
    return "PASS", "本组未命中快速告警或重复入账，慢速规则另查"`,
    },
  },
} satisfies Record<string, TopicReview>;
