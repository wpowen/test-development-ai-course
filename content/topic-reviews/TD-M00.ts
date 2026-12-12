import type { TopicReview } from "./types.ts";

export default {
  "TD-F01": {
    title: "退款发布单里，谁签了最后一条变更？",
    situation: "待发布的四条变更都附了报告。前三条有测试和技术负责人签名，退款变更 C4 只在 AI 摘要里写着“建议通过”。这时把报告数填成 4/4，发布人会误以为资金风险已有人复核。",
    analysis: "沿变更号查原始记录，先把候选提交与被测版本对齐，再确认实付额来自支付流水。最后查审批日志里是谁、何时、对哪个提交作了决定。即使四份报告都能打开，签核齐全的也只有 3/4。",
    action: "测试开发把 C4 的核账结果和运行号交给两位负责人。两人复核后在发布系统签名，系统只采信授权账号的本版记录。候选提交改变就重新取证，原签名随原报告存档。AI 只接收脱敏副本。",
    check: {
      scope: "只核对四条变更在候选版本上的双签。qa 和 tech 是审批系统按权限过滤后的签署清单，空数组表示已查无签名，缺字段表示日志未取回。签名真伪和报告内容另验。",
      good: { commit: "b7", signedCommit: "b7", qa: ["C1", "C2", "C3", "C4"], tech: ["C1", "C2", "C3", "C4"] },
      bad: { commit: "b7", signedCommit: "b7", qa: ["C1", "C2", "C3"], tech: ["C1", "C2", "C3"] },
      missing: { commit: "b7", signedCommit: "b7", qa: ["C1", "C2", "C3", "C4"] },
      python: `def evaluate(data):
    commit, signed = data.get("commit"), data.get("signedCommit")
    if not all(isinstance(s, str) and s.strip() for s in (commit, signed)):
        return "UNKNOWN", "缺候选版本或签名对应版本"
    if commit != signed:
        return "BLOCK", "签名来自其他版本，需对候选版本重新签核"
    required = {"C1", "C2", "C3", "C4"}
    incomplete = []
    for role in ("qa", "tech"):
        ids = data.get(role)
        if not isinstance(ids, list) or not all(isinstance(s, str) and s for s in ids):
            incomplete.append(role)
        elif required.difference(ids):
            return "BLOCK", f"{role} 尚未签署 {sorted(required.difference(ids))}"
    if incomplete:
        return "UNKNOWN", f"缺少 {incomplete} 的审批日志"
    return "PASS", "本版四条变更均有测试与技术签名"`,
    },
  },
  "TD-P01": {
    title: "已付未发货能否取消，先对齐生效条款",
    situation: "客服按已批需求 PRD-v2#S03 承诺可以取消，旧接口却只接受未支付订单。两份文件都有效，若直接沿用接口测试，拒绝取消反而会被记成成功。",
    analysis: "把同一租户、同一生效窗口和订单本人固定下来，再比允许取消的状态。未支付和已发货两行没有争议，差集落在已支付未发货这一行。若接口还在服务旧客户端，先拆分版本，再判断差异是否属于本次发布。",
    action: "产品与订单负责人共同签认生效版本、客户端范围和退款方式。接口负责人更新状态约束，测试开发按新规则重放一次受理和一次已发货拒绝。裁决前冻结争议用例，继续验证双方认同的路径。",
    check: {
      scope: "核对同一范围内已签认的两份允许状态清单。scope 与 apiScope 记录租户和生效版本，PAID 表示已付未发货。只找条款差异，不能代替负责人裁决或接口实测。",
      good: { scope: "A/v2", apiScope: "A/v2", prd: ["UNPAID", "PAID"], api: ["UNPAID", "PAID"] },
      bad: { scope: "A/v2", apiScope: "A/v2", prd: ["UNPAID", "PAID"], api: ["UNPAID"] },
      missing: { scope: "A/v2", apiScope: "A/v1", prd: ["UNPAID", "PAID"], api: ["UNPAID"] },
      python: `def evaluate(data):
    scope = data.get("scope")
    if not isinstance(scope, str) or not scope.strip() or scope != data.get("apiScope"):
        return "UNKNOWN", "请先确定两份文件面向同一人群和版本"
    rules = [data.get(k) for k in ("prd", "api")]
    states = ("UNPAID", "PAID", "SHIPPED")
    if any(not isinstance(r, list) or not all(s in states for s in r) for r in rules):
        return "UNKNOWN", "缺少条款或状态未完成映射"
    prd, api = map(set, rules)
    if prd != api:
        return "BLOCK", f"接口遗漏 {sorted(prd-api)}，额外允许 {sorted(api-prd)}"
    if not prd:
        return "UNKNOWN", "两份清单都为空，先核实取消范围"
    return "PASS", f"已比对同范围下的三种状态，双方均允许 {sorted(prd)}"`,
    },
  },
  "TD-P02": {
    title: "五条取消用例全过，还缺哪种身份？",
    situation: "本人可以取消未付款订单，也能在发货前申请退款。非本人取消已发货订单会被拒绝。评审时最容易漏掉的组合，是非本人能否趁订单已付款、尚未发货时取消。",
    analysis: "用本人和非本人分别与未付、已付未发货、已发货交叉，共有六种可达组合。逐行填入处理动作和条款出处。少一行，即使五条用例全过，需求表也只覆盖 5/6。拒绝路径还要约束订单与账本都不变。",
    action: "产品负责人补签非本人规则，订单服务在变更订单前校验归属。测试开发用两个隔离账号交叉提交，比较操作前后的订单版本和退款流水。若出现他人订单变动，立即关闭受影响入口并核查同批记录。",
    check: {
      scope: "检查决策表与本例六项已批规则，owner、other 分别表示本人和非本人，三列依次为未付、已付未发货、已发货。null 表示尚未裁决。服务端实际权限和资金变动需另测。",
      good: { owner: ["cancel", "refund", "deny"], other: ["deny", "deny", "deny"] },
      bad: { owner: ["cancel", "refund", "deny"], other: ["deny", "refund", "deny"] },
      missing: { owner: ["cancel", "refund", "deny"], other: ["deny", null, "deny"] },
      python: `def evaluate(data):
    rules = {"owner": ["cancel", "refund", "deny"], "other": ["deny"] * 3}
    gaps = []
    for role, actions in rules.items():
        row = data.get(role)
        if not isinstance(row, list) or len(row) != 3:
            gaps.append(role)
            continue
        for state, got, expected in zip(("未付", "已付未发货", "已发货"), row, actions):
            if got not in ("cancel", "refund", "deny"):
                gaps.append(role + "/" + state)
            elif got != expected:
                return "BLOCK", f"{role} 在{state}时应为 {expected}，表中却是 {got}"
    if gaps:
        return "UNKNOWN", f"待补齐规则 {gaps}"
    return "PASS", "两种身份、三种状态的六项动作均与签认规则相符"`,
    },
  },
  "TD-P03": {
    title: "收到两条退款消息，怎样确认钱只退了一次？",
    situation: "订单 O17 实付 80 元。取消接口返回 202 和操作号 K17，队列先后送来两条消息。202 表示已受理。即使两条消息都已确认收件，仍得查原支付单下有几笔退款。",
    analysis: "回执丢失后，第二条消息沿用 K17。若支付侧出现 L1、L2 两个流水号，各退 8000 分，就已多退 80 元。若两行都叫 L1，先查导出是否重行。还要查其他操作号，避免把误建的 K18 排除在外。",
    action: "订单服务按原支付单限制全额退款次数。查到多退，值班人先暂停退款队列，支付组逐笔对账。测开重现断连和并发重投，确认订单状态正确、账本只有一笔退款，再附上告警记录交给评审人结案。",
    check: {
      scope: "只核对 O17 的成功入账。rows 每行是流水号、操作号、币种、金额分。watermark 是连续账本已覆盖的受理后秒数，数据截到第 60 秒，pending 为在途数。消息交接和订单终态另验。",
      good: { rows: [["L1", "K17", "CNY", 8000]], watermark: 60, pending: 0 },
      bad: { rows: [["L1", "K17", "CNY", 8000], ["L2", "K17", "CNY", 8000]], watermark: 10, pending: 1 },
      missing: { rows: [], watermark: 35, pending: 1 },
      python: `def evaluate(data):
    rows, w, pending = data.get("rows"), data.get("watermark"), data.get("pending")
    if not isinstance(rows, list):
        return "UNKNOWN", "尚未取得原支付单下的流水"
    refs = set()
    for row in rows:
        if not isinstance(row, list) or not row:
            continue
        if isinstance(row[0], str) and row[0].strip():
            refs.add(row[0])
        if len(row) == 4 and all(isinstance(v, str) and v for v in row[1:3]) and type(row[3]) is int:
            if row[1:] != ["K17", "CNY", 8000]:
                return "BLOCK", "发现错误的退款操作号、币种或金额"
    if len(refs) > 1:
        return "BLOCK", f"已查到 {len(refs)} 笔不同退款，立即暂停消费"
    if type(w) is not int or w < 60 or type(pending) is not int or pending != 0:
        return "UNKNOWN", "观察期未覆盖或在途未核清，禁止补退"
    if not rows:
        return "BLOCK", "第 60 秒仍无入账，已超过约定时限"
    if len(rows) != len(refs) or rows[0][1:] != ["K17", "CNY", 8000] or type(rows[0][-1]) is not int:
        return "UNKNOWN", "流水缺字段或导出重行，需核对原单"
    return "PASS", "观察期内只有一笔 K17 退款，金额 8000 分"`,
    },
  },
  "TD-P04": {
    title: "八分钟提交检查，哪些用例可以后移？",
    situation: "一名执行器串行跑退款回归。准备数据用 1 分钟，身份与状态规则用 2 分钟，消息重放和独立查账用 4 分钟，合计 7 分钟。再跑一组 5 分钟的界面样式检查就要 12 分钟。",
    analysis: "权限错误在规则层就能发现。重复扣退要让消息走到支付沙箱，查独立流水才能确定。界面样式不影响这两项判断，本次可以后移。若改动涉及确认按钮会否二次提交，端到端路径就得留在必跑集里。",
    action: "测开把低风险样式检查移到合并后，登记补跑人和发版前截止时间。连续记录 14 天从入队到结束的总耗时，复查第 95 百分位。高危检查仍超时就拆分提交或增加隔离资源，保留查账步骤。",
    check: {
      scope: "仅估算本例单执行器的一轮提交耗时。queue 是排队分钟数，jobs 按任务给出分钟数。身份规则与支付查账必须执行。结果不含并发收益，也无法替代 14 天的耗时分布。",
      good: { queue: 0, jobs: { setup: 1, rules: 2, ledger: 4 } },
      bad: { queue: 0, jobs: { setup: 1, rules: 2, ledger: 4, visual: 5 } },
      missing: { jobs: { setup: 1, rules: 2, ledger: 4 } },
      python: `def evaluate(data):
    jobs, queue = data.get("jobs"), data.get("queue")
    if not isinstance(jobs, dict):
        return "UNKNOWN", "未取得本次执行计划"
    lost = {"setup", "rules", "ledger"} - jobs.keys()
    if lost:
        return "BLOCK", f"计划缺少必跑项 {sorted(lost)}"
    if any(type(n) is not int or n <= 0 for n in jobs.values()):
        return "UNKNOWN", "请提供各任务的正整数分钟数"
    if sum(jobs.values()) > 8:
        return "BLOCK", f"仅任务就需 {sum(jobs.values())} 分钟，已超预算"
    if type(queue) is not int or queue < 0:
        return "UNKNOWN", "缺少有效排队时间"
    minutes = queue + sum(jobs.values())
    if minutes > 8:
        return "BLOCK", f"含排队共 {minutes} 分钟，超出 {minutes-8} 分钟"
    return "PASS", f"必跑项已安排，含排队共 {minutes} 分钟"`,
    },
  },
  "TD-P05": {
    title: "满百减二十，顾客多付了十元，测试为何通过？",
    situation: "原价 100 元，活动规则满百减 20 元。开发把优惠错配成 10 元，订单收了 90 元，测试仍然通过。沿断言回查，测试和结算服务调用了同一个计价函数。",
    analysis: "把独立签认的优惠表放到测试侧。无叠加优惠时，9999 分原价应照付，10000 分应付 8000 分，10001 分应付 8001 分。正好达到门槛的一单多收 1000 分，能区分折扣金额错误与门槛条件错误。",
    action: "业务评审人确认活动日期、币种和样本范围。测开从支付记录读取实付额，分别在正确配置、故意少减 10 元、恢复配置后核对同一组边界。若中间一轮未报错，撤回这条断言的覆盖记录。",
    check: {
      scope: "orders 每行给出人民币原价分和实付分。脚本按本例单一优惠的手算表核对三笔边界订单，不处理叠加、换汇或活动日期。实际取数须与被测计价逻辑独立。",
      good: { orders: [[9999, 9999], [10000, 8000], [10001, 8001]] },
      bad: { orders: [[9999, 9999], [10000, 9000], [10001, 9001]] },
      missing: { orders: [[9999, 9999], [10001, 8001]] },
      python: `def evaluate(data):
    expected = {9999: 9999, 10000: 8000, 10001: 8001}
    orders = data.get("orders")
    if not isinstance(orders, list):
        return "UNKNOWN", "缺少实付记录"
    seen = set()
    for row in orders:
        if not isinstance(row, list) or len(row) != 2 or any(type(n) is not int for n in row):
            continue
        price, paid = row
        if price in expected:
            if paid != expected[price]:
                return "BLOCK", f"原价 {price} 分，实付与应付相差 {paid-expected[price]:+d} 分"
            seen.add(price)
    if len(orders) != 3 or seen != expected.keys():
        return "UNKNOWN", "需三笔不同边界订单的原价、实付分"
    return "PASS", "门槛前、门槛处和门槛后的三笔实付均正确"`,
    },
  },
  "TD-P06": {
    title: "测试函数已收集，错误响应为何仍能合入？",
    situation: "取消规则 R8 对应用例 C8，生成的测试函数 test_cancel 也进入了执行清单。把应返回 202 的响应换成 500 后，日志里出现断言失败，流水线却以退出码 0 结束。",
    analysis: "单独执行 C8，检查实际响应、失败的断言名和测试进程退出码。若断言已报错而进程依旧成功，先查捕获异常后只写日志的适配器。若进程异常退出却没触发目标断言，可能是环境中断，同样不能计入覆盖。",
    action: "代码作者让断言异常传回测试框架，测开在同一提交上分别注入 500 并恢复 202。保留收集清单与两次退出码，确认错误在指定断言处暴露，恢复后用例能通过，再把 R8 计入追踪表。",
    check: {
      scope: "只核对独立运行的 C8。collected 为收集到的函数名，runs 依次记录 HTTP 状态、失败断言名和进程退出码。示例约定断言失败退出 1。需求版本和其他规则的覆盖率另查。",
      good: { collected: ["test_cancel"], runs: [[500, "assert_status", 1], [202, "", 0]] },
      bad: { collected: ["test_cancel"], runs: [[500, "assert_status", 0], [202, "", 0]] },
      missing: { collected: ["test_cancel"], runs: [[500, "assert_status", 1]] },
      python: `def evaluate(data):
    names, runs = data.get("collected"), data.get("runs")
    if isinstance(names, list) and "test_cancel" not in names:
        return "BLOCK", "收集清单遗漏 R8 对应的 test_cancel"
    if not isinstance(runs, list):
        return "UNKNOWN", "缺少单用例运行记录"
    for row in runs:
        if not isinstance(row, list) or len(row) != 3 or type(row[2]) is not int:
            continue
        if row[0] == 500 and row[2] == 0:
            return "BLOCK", "500 响应未传递为测试进程失败"
        if row[0] == 202 and row[1:] == ["assert_status", 1]:
            return "BLOCK", "恢复 202 后目标断言仍失败"
    if names != ["test_cancel"] or runs != [[500, "assert_status", 1], [202, "", 0]]:
        return "UNKNOWN", "需隔离 C8 并补齐注入、恢复两轮的目标断言与退出码"
    if any(type(row[2]) is not int for row in runs):
        return "UNKNOWN", "退出码必须为整数"
    return "PASS", "500 触发指定断言并退出 1，恢复 202 后退出 0"`,
    },
  },
  "TD-P07": {
    title: "两次超时都指向同一个测试依赖",
    situation: "退款用例首轮超时，重试仍然超时。值班人准备给脚本加等待，回看两次追踪却发现支付沙箱的健康探针也同时超时。此时延长等待会把依赖异常掩盖得更久。",
    analysis: "冻结产品提交、测试镜像和数据快照，再恢复沙箱。相同请求从超时变成 202，才有依据把这次故障先交给环境负责人。若恢复时顺便换了代码或测试数据，这一轮就无法分清到底哪个变化起了作用。",
    action: "值班测开在首错后 15 分钟内登记运行号、依赖时序、责任人和下一次检查时间。保留首轮记录，依赖恢复后以相同输入再跑真实链路。若探针正常仍超时，继续查服务调用和脚本等待条件。",
    check: {
      scope: "核查一组单因素复验。每行依次为提交、测试镜像、数据快照、依赖探针响应和取消请求响应，timeout 表示超时。通过仅支持优先排查依赖，不能证明根因唯一或退款已到账。",
      good: { runs: [["b1", "i1", "d1", "timeout", "timeout"], ["b1", "i1", "d1", 200, 202]] },
      bad: { runs: [["b1", "i1", "d1", "timeout", "timeout"], ["b1", "i1", "d1", 200, "timeout"]] },
      missing: { runs: [["b1", "i1", "d1", "timeout", "timeout"], ["b2", "i1", "d1", 200, 202]] },
      python: `def evaluate(data):
    runs = data.get("runs")
    if not isinstance(runs, list) or len(runs) != 2:
        return "UNKNOWN", "需要失败与恢复后各一条记录"
    for row in runs:
        if not isinstance(row, list) or len(row) != 5 or not all(isinstance(v, str) and v for v in row[:3]):
            return "UNKNOWN", "缺少版本或探针记录"
    first, replay = runs
    if first[:3] != replay[:3]:
        return "UNKNOWN", "提交、镜像或数据同时变化，不能单独归因"
    if first[3:] != ["timeout", "timeout"] or replay[3] != 200:
        return "UNKNOWN", "未观察到依赖从超时到恢复的过程"
    if replay[4] == 202:
        return "PASS", "仅恢复依赖后重新受理，优先登记环境事件"
    if replay[4] == "timeout" or type(replay[4]) is int:
        return "BLOCK", "探针恢复后仍未受理，继续排查调用链"
    return "UNKNOWN", "缺少恢复后的请求响应"`,
    },
  },
  "TD-P08": {
    title: "回归召回率达到 98%，仍漏了重复退款",
    situation: "本例的 14 天回放里，独立评审确认应跑 50 条，选择器命中 49 条。唯一漏掉的是消息重投造成重复退款。若只看整体召回率，恰好达到 98% 的目标。",
    analysis: "把两条资金与权限用例单独列出来，仅一条入选，高危召回率只有 1/2。再查变更依赖图，若支付消费方通过共享事件间接受影响，只遍历代码调用就会漏掉它。选择器需要加入事件生产者与消费者之间的关联。",
    action: "测开恢复全量回归，补录漏选的事件依赖。用未参与调整的历史变更重放，确认整体至少 98%、高危全部入选。发布负责人仍需核实本版的执行结果，未运行或沿用旧提交的报告都不能签核。",
    check: {
      scope: "required 为评审独立圈定的应跑集，critical 是其中的高危项，selected 是实际选择结果。用缩小后的四条样本检查集合差异，重复编号不重复计数。用例是否运行成功另查。",
      good: { required: ["login", "ship", "owner", "replay"], critical: ["owner", "replay"], selected: ["login", "ship", "owner", "replay"] },
      bad: { required: ["login", "ship", "owner", "replay"], critical: ["owner", "replay"], selected: ["login", "ship", "owner", "owner"] },
      missing: { required: ["login", "ship", "owner", "replay"], critical: [], selected: ["login", "ship", "owner", "replay"] },
      python: `def evaluate(data):
    groups = [data.get(k) for k in ("required", "critical", "selected")]
    for group in groups:
        if not isinstance(group, list) or any(not isinstance(v, str) or not v.strip() for v in group):
            return "UNKNOWN", "缺少可比对的用例编号清单"
    required, critical, selected = map(set, groups)
    if not critical or not critical <= required:
        return "UNKNOWN", "高危参照集缺失或超出应跑范围，恢复全量回归"
    if critical - selected:
        return "BLOCK", f"高危漏选 {sorted(critical-selected)}，立即补跑"
    hits = len(required & selected)
    if 100 * hits < 98 * len(required):
        return "BLOCK", f"整体只命中 {hits}/{len(required)}，低于 98%"
    return "PASS", f"整体命中 {hits}/{len(required)}，高危 {len(critical)} 项全部入选"`,
    },
  },
} satisfies Record<string, TopicReview>;
