import type { TopicReview } from "./types.ts";

export default {
  "TD-T05": {
    title: "退款规则和代码一起改，怎么找出漏写的审计分支？",
    situation: "评审记录里有三项风险。激活后转人工能找到条款和代码，审计事件只能找到条款，所谓“人工审核必须在两小时内完成”连出处都没有。直接把三项都变成测试，会漏掉审计缺口，还会引入一条未经批准的时限。",
    analysis: "评审人先从已批条款独立列出两个必查项，R12 对应退款分流，R14 对应审计事件。再拿这两项去查候选清单和代码。三条提案中只有退款分流可复核。即使把审计提案整行删掉，仍然只查到两项要求中的一项。",
    action: "开发补上自动退款与人工复核两条路径的审计写入，测开独立读事件表，逐单查是否恰好一条。无依据的时限交产品确认，批准前不进断言。复审按独立高危清单计覆盖率，试点要求至少 95%，最高风险逐条检查。",
    check: {
      scope: "只核对两项必查风险和提案引用。approved 为冻结条款号，locations 为可查代码位置，proposals 每行是风险、条款、位置。空清单表示已查无记录，省略字段表示未采集。风险与条款的对应关系由评审人预先固定，代码语义仍须人工核对。",
      good: { approved: ["R12", "R14"], locations: ["refund:32", "audit:17"], proposals: [["R-ROUTE","R12","refund:32"], ["R-AUDIT","R14","audit:17"]] },
      bad: { approved: ["R12", "R14"], locations: ["refund:32"], proposals: [["R-ROUTE","R12","refund:32"], ["R-AUDIT","R14",""], ["R-SLA","R99","refund:32"]] },
      missing: { approved: ["R12", "R14"], locations: ["refund:32", "audit:17"] },
      python: `def evaluate(data):
    required = {"R-ROUTE": "R12", "R-AUDIT": "R14"}
    docs, code, rows = [data.get(k) for k in ("approved", "locations", "proposals")]
    if not all(isinstance(x, list) for x in (docs, code, rows)):
        return "UNKNOWN", "需批准条款、代码位置和候选明细三份清单"
    if not set(required.values()) <= set(docs):
        return "UNKNOWN", "冻结条款未覆盖签认的两项要求，先核对版本"
    issues, seen, covered = [], set(), set()
    for row in rows:
        if not isinstance(row, list) or len(row) != 3 or not all(isinstance(v, str) for v in row):
            return "UNKNOWN", "候选记录不完整"
        risk, rule, loc = row
        if not risk or risk in seen:
            return "UNKNOWN", "风险编号缺失或重复"
        seen.add(risk)
        if not rule or rule not in docs or (risk in required and required[risk] != rule):
            issues.append(risk + " 查条款")
        elif not loc or loc not in code:
            issues.append(risk + " 查实现")
        elif risk in required:
            covered.add(risk)
    for risk in sorted(required.keys() - seen):
        issues.append(risk + " 漏列")
    if issues:
        return "BLOCK", f"必查风险可复核 {len(covered)}/{len(required)} 项，{issues}"
    return "PASS", f"两项必查风险均在，{len(rows)} 条提案的条款和代码位置可查"`,
    },
  },
  "TD-T06": {
    title: "激活条件写反了，生成的测试为什么还全绿？",
    situation: "已激活的数字商品要转人工，未激活的才自动退款。开发在隔离分支反转判断后，两种响应仍是 HTTP 200。只查状态码的测试全部通过，自动退款却落在了不该放款的订单上。",
    analysis: "先用 PRD-v4 的 R12 条款独立确定 C1、C2 应走的分支。原版通过后只反转这一处条件，检查报告是否指出 decision 断言。两条用例各失败一次，检出的仍是同一个变异。若只出现网络超时，检出数暂时不能加一。",
    action: "测开将处理决定、账本笔数和审计事件分别写成断言，恢复原提交并重跑。按有效变异计数，检出 7/10 达到一般业务的 70%，低于退款主链的 75%。还要单独确认重复放款等关键缺陷均被发现。",
    check: {
      scope: "仅检验激活条件反转。base、inverted、restored 按 C1、C2 顺序记录真实响应字段，failed 是三轮运行器捕获的失败断言名。空数组表示该轮无失败，缺记录不能当成通过。",
      good: { base: ["MANUAL_REVIEW","AUTO_REFUND"], inverted: ["AUTO_REFUND","MANUAL_REVIEW"], restored: ["MANUAL_REVIEW","AUTO_REFUND"], failed: [[],["C1.decision","C2.decision"],[]] },
      bad: { base: ["MANUAL_REVIEW","AUTO_REFUND"], inverted: ["AUTO_REFUND","MANUAL_REVIEW"], restored: ["MANUAL_REVIEW","AUTO_REFUND"], failed: [[],[],[]] },
      missing: { base: ["MANUAL_REVIEW","AUTO_REFUND"], restored: ["MANUAL_REVIEW","AUTO_REFUND"], failed: [[],[],[]] },
      python: `def evaluate(data):
    expected = ["MANUAL_REVIEW", "AUTO_REFUND"]
    if data.get("base") != expected or data.get("restored") != expected:
        return "UNKNOWN", "基线或恢复版缺失，或与独立预期不一致"
    if data.get("inverted") != expected[::-1]:
        return "UNKNOWN", "没有观测到激活条件反转后的两条响应"
    failures = data.get("failed")
    if not (isinstance(failures, list) and len(failures) == 3 and
            all(isinstance(x, list) for x in failures)):
        return "UNKNOWN", "缺少三轮断言报告"
    if failures[0] or failures[2]:
        return "UNKNOWN", "正常实现也有失败，先排查测试和环境"
    hits = set(failures[1])
    if not hits:
        return "BLOCK", "两条处理决定均被调换，测试仍未报错"
    if hits - {"C1.decision", "C2.decision"}:
        return "UNKNOWN", "有非目标断言失败，确认是否受其他故障干扰"
    return "PASS", f"{len(hits)} 条目标断言检出同一个变异"`,
    },
  },
  "TD-T07": {
    title: "把九组随机失败缩成两次重复退款申请",
    situation: "用种子 20260811 跑 25 组退款请求，9 组出现多笔写入。逐个移除优惠、商品和额外的重试，保留最小触发条件。同一笔 100 分的订单，用键 idem-a 连发两次，账本仍出现两笔各 100 分的退款。",
    analysis: "先按原支付单查全部成功流水，再核对业务键。若第二次处理时误建了 idem-b，只查 idem-a 就会漏掉另一笔钱。看到两个不同流水号要立即停发。若两行都叫 p1，可能是导出时重复读了一页，先查原账本。",
    action: "开发把业务键的唯一约束落到写入边界，重复请求返回原流水。测开清空隔离账本，先回放两次串行投递，再测并发与提交后超时。保留最小反例和原种子，两组都复测。若异步清算未结束，继续查账，暂缓关闭缺陷。",
    check: {
      scope: "只查一张已批准全额退款的隔离订单。deliveries 为各次投递的业务键，ledger 为原支付单下全部成功退款，每行是业务键、渠道流水号和金额分。closed 表示观察期结束且账本完整，未到期也要拦下已查实的多退。并发控制另验。",
      good: { deliveries: ["idem-a","idem-a"], ledger: [["idem-a","p1",100]], closed: true },
      bad: { deliveries: ["idem-a","idem-a"], ledger: [["idem-a","p1",100],["idem-b","p2",100]], closed: false },
      missing: { deliveries: ["idem-a","idem-a"], ledger: [["idem-a","p1",100]], closed: false },
      python: `def evaluate(data):
    requests, ledger = data.get("deliveries"), data.get("ledger")
    if not isinstance(ledger, list):
        return "UNKNOWN", "缺少原支付单的成功流水"
    ids = {r[1] for r in ledger if isinstance(r, list) and len(r) >= 2
           and isinstance(r[1], str) and r[1].strip()}
    if len(ids) > 1:
        return "BLOCK", f"同一原支付单对应多笔退款 {sorted(ids)}"
    for row in ledger:
        if isinstance(row, list) and len(row) == 3:
            if type(row[2]) is int and row[2] != 100:
                return "BLOCK", "单笔退款金额应为 100 分"
            if isinstance(row[0], str) and row[0].strip() and row[0] != "idem-a":
                return "BLOCK", "退款使用了未经批准的业务键"
    if data.get("closed") is not True:
        return "UNKNOWN", "观察期未结束或账本仍未收齐"
    if not ledger:
        return "BLOCK", "已确认的最终账本没有应退的 100 分"
    if len(ids) != len(ledger) or len(ledger[0]) != 3 or ledger[0][0] != "idem-a" or type(ledger[0][2]) is not int:
        return "UNKNOWN", "流水缺字段或导出重行，先核对原账本"
    if not isinstance(requests, list) or len(requests) < 2 or any(k != "idem-a" for k in requests):
        return "UNKNOWN", "未重现同键重复投递"
    return "PASS", f"{len(requests)} 次投递只产生一笔 100 分的退款"`,
    },
  },
  "TD-T08": {
    title: "十二条超时能否合并成一张故障单？",
    situation: "同一构建的十二条超时被分成两组，摘要把原因都写成连接池耗尽。值班人点开原始事件，只找到十一条。若直接合并关闭，就没人知道缺失的那条发生在建连、等待响应还是业务断言阶段。",
    analysis: "先按提交、环境和尝试序号隔开事件，再看错误码和调用位置。对照运行器发出的编号与原件清单，能回查的比例为 11/12。即使十二条都能找到，症状相同也只能支持分组，不能证明同一处代码出了错。",
    action: "示例班组约定同一构建失败达十条就触发收集，60 秒内固定索引，三分钟内给初分组。服务负责人固定负载和版本，只调连接池上限，比较等待时间与超时位置。缺原件的事件单列，复跑另编号，保留第一次失败记录。",
    check: {
      scope: "expected 为运行器登记的失败事件号，saved 为可回读的原件号，groups 为拟提交的分组。只核对每条事件是否恰好归属一组且有原件，不能依据这项检查自动合并故障。",
      good: { expected: ["e1","e2","e3"], saved: ["e1","e2","e3"], groups: [["e1","e2"],["e3"]] },
      bad: { expected: ["e1","e2","e3"], saved: ["e1","e2","e3"], groups: [["e1","e2"],["e2","e3"]] },
      missing: { expected: ["e1","e2","e3"], saved: ["e1","e3"], groups: [["e1","e2"],["e3"]] },
      python: `from collections import Counter

def evaluate(data):
    ids, saved, groups = [data.get(k) for k in ("expected", "saved", "groups")]
    if not isinstance(ids, list) or not ids or len(ids) != len(set(ids)):
        return "UNKNOWN", "需一份编号唯一的原始事件清单"
    if not isinstance(groups, list) or not all(isinstance(g, list) for g in groups):
        return "UNKNOWN", "没有完整的分组明细"
    counts = Counter(i for group in groups for i in group)
    wrong = sorted(k for k in set(ids) | set(counts) if k not in ids or counts[k] != 1)
    if wrong:
        return "BLOCK", f"分组有遗漏、重复或外来事件 {wrong}"
    if not isinstance(saved, list):
        return "UNKNOWN", "没有原件回读清单"
    lost = set(ids) - set(saved)
    if lost:
        return "UNKNOWN", f"可回查 {len(ids)-len(lost)}/{len(ids)}，缺少 {sorted(lost)}"
    return "PASS", f"{len(ids)} 个事件分组完整，根因仍需单独验证"`,
    },
  },
} satisfies Record<string, TopicReview>;
