import type { TopicReview } from "./types.ts";

export default {
  "TD-QP01": {
    title: "旧通知晚到，测试依据要退回上一版吗？",
    situation: "PROJ-42 第 3 版已经冻结，平台又收到第 2 版的通知。第 2 版只允许取消未支付订单，第 3 版增加了已支付、未发货订单的退款。若按通知到达顺序覆盖，下一次回归就会漏掉退款。",
    analysis: "接入服务根据需求编号回读当前正文、验收条款和附件，再与冻结时的修订号和内容摘要比对。回读仍为第 3 版、摘要也相同，新增快照应为零。若修订号没变、摘要却变了，原签认已不能覆盖当前内容。",
    action: "产品负责人裁决差异并重新签认，测试开发把每个新条款映射到受影响的用例。写入时再核对已存版本，防止慢任务覆盖新快照。回读受限就保留待同步记录，恢复后重读，暂停依赖该需求的新执行。",
    check: {
      scope: "只判断单个需求能否沿用已冻结的依据。notice 是迟到的通知修订号。frozen、current、approved 分别是冻结记录、回读和签认中的修订号与摘要缩写。脚本不验证签名，也不自动批准新修订。",
      good: { notice: 2, frozen: [3, "h3"], current: [3, "h3"], approved: [3, "h3"] },
      bad: { notice: 2, frozen: [3, "h3"], current: [3, "h3b"], approved: [3, "h3"] },
      missing: { notice: 2, frozen: [3, "h3"], approved: [3, "h3"] },
      python: `def evaluate(data):
    notice = data.get("notice")
    old, live, signed = [data.get(k) for k in ("frozen", "current", "approved")]
    def valid(row):
        return (isinstance(row, list) and len(row) == 2 and type(row[0]) is int
                and row[0] > 0 and isinstance(row[1], str) and bool(row[1].strip()))
    if not valid(old) or not valid(live):
        return "UNKNOWN", "缺少冻结记录或当前回读，暂缓执行"
    if live[0] < old[0]:
        return "BLOCK", "回读修订低于冻结修订，禁止覆盖"
    if live[0] == old[0] and live[1] != old[1]:
        return "BLOCK", "同一修订出现不同内容，需产品负责人裁决"
    if not valid(signed) or type(notice) is not int or notice < 1 or notice > live[0]:
        return "UNKNOWN", "缺少签认或回读尚未追上通知，重新同步"
    if signed != live or old != live:
        return "BLOCK", "旧依据已不适用，须核准并冻结当前版本"
    return "PASS", f"沿用第 {live[0]} 版，新增快照 0 份"`,
    },
  },
  "TD-QP02": {
    title: "合并请求已更新到 B，三条通过记录却来自 A",
    situation: "合并请求 !7 已更新到提交 B，旧流水线 9001 才传回 A 的三条通过记录。9002 虽检出了 B，却跳过了 C03 消息重投。此时还不知道同一笔 80 元退款收到两条消息会不会重复入账。",
    analysis: "先比对本次分配的提交、流水线、运行号，再查执行器实际检出和报告来源。A 的结果只能归档。B 有一项跳过，实际只跑了两项。数量相同也要比对用例 ID，不能拿另一项测试顶替 C03。",
    action: "流水线负责人为 B 启动 9003，运行号为 r43。在新目录检出 B，重跑 C01 至 C03，生成 JUnit 测试报告。汇总作业从本次运行取回原件，校验文件摘要、作业退出码和重投后的账本，再提交审批。",
    check: {
      scope: "只核对普通源分支流水线。target、checkout、report 依次是调度、检出、报告中的提交与流水线号、运行号。exit 是作业退出码。rows 每行是唯一用例 ID、失败或错误数、跳过数。本例假设项目和作业尝试相同，实际接入还要验报告来源与账本。",
      good: { target: ["B", 9003, "r43"], checkout: ["B", 9003, "r43"], report: ["B", 9003, "r43"], exit: 0, rows: [["C01", 0, 0], ["C02", 0, 0], ["C03", 0, 0]] },
      bad: { target: ["B", 9003, "r43"], checkout: ["B", 9003, "r43"], report: ["A", 9001, "r41"], exit: 0, rows: [["C01", 0, 0], ["C02", 0, 0], ["C03", 0, 0]] },
      missing: { target: ["B", 9002, "r42"], checkout: ["B", 9002, "r42"], report: ["B", 9002, "r42"], exit: 0, rows: [["C01", 0, 0], ["C02", 0, 0], ["C03", 0, 1]] },
      python: `def evaluate(data):
    target = data.get("target")
    def valid(v):
        return (isinstance(v, list) and len(v) == 3 and type(v[1]) is int and v[1] > 0
                and all(isinstance(x, str) and x.strip() for x in (v[0], v[2])))
    if not valid(target):
        return "UNKNOWN", "缺少预期提交、流水线或运行号"
    for key in ("checkout", "report"):
        value = data.get(key)
        if valid(value) and value != target:
            return "BLOCK", f"{key} 来自 {value}，本次应为 {target}，禁止沿用"
    code, rows = data.get("exit"), data.get("rows")
    if type(code) is int and code != 0:
        return "BLOCK", f"作业退出 {code}"
    if not isinstance(rows, list):
        return "UNKNOWN", "尚未取得本次用例明细"
    required, seen, ran = {"C01", "C02", "C03"}, set(), set()
    incomplete = False
    for row in rows:
        if not isinstance(row, list) or len(row) != 3 or not isinstance(row[0], str):
            incomplete = True
            continue
        case, errors, skips = row
        if type(errors) is int and errors > 0:
            return "BLOCK", f"{case} 记录了失败或错误"
        if case in seen or case not in required:
            incomplete = True
        seen.add(case)
        if type(errors) is int and errors == 0 and type(skips) is int and skips == 0:
            ran.add(case)
    if not all(valid(data.get(k)) for k in ("checkout", "report")) or type(code) is not int:
        return "UNKNOWN", "缺检出记录、工件来源或实际退出码"
    if incomplete or ran != required:
        return "UNKNOWN", f"核对重复或额外记录，缺少实跑证据 {sorted(required - ran)}"
    return "PASS", f"{target[0]} 的 {target[1]}/{target[2]} 三项均已实跑，作业退出 0"`,
    },
  },
  "TD-QP03": {
    title: "测试被取消后，同名环境还能直接删除吗？",
    situation: "运行 r42 被取消，清理任务延后执行。此时原命名空间的名字已被 r43 复用。若清理器只按名字删除，就会打断新测试。即使旧命名空间消失，r42 的队列和存储卷也可能继续占用资源。",
    analysis: "对照租约里的资源 UID 和实际回读结果。旧 UID 是 u42，现存对象是 u43，应保留新对象，另查 u42 的清理记录。按周汇总时，200 个到期环境有 199 个在 15 分钟内确认回收，按时率恰好 99.5%，最后一个仍要逐项追踪。",
    action: "平台清理器按归属和 UID 有条件地回收，先撤凭据、关入口，再核对命名空间、卷和队列。保留未确认项，禁止按名称重试。演练一次取消和同名重建，确认 r43 仍可访问自己的账本且无法访问 r42 的资源。",
    check: {
      scope: "只验单个到期环境的回执。owner_uid 是原环境 UID，receipts 各行给出资源类别、所属环境 UID 和从关闭或到期较早者到确认清理的秒数。脚本不执行删除，也不能证明网络隔离或未登记资源已清理。",
      good: { owner_uid: "u42", receipts: [["namespace", "u42", 75], ["credential", "u42", 5], ["queue", "u42", 160], ["volume", "u42", 900]] },
      bad: { owner_uid: "u42", receipts: [["namespace", "u43", 75], ["credential", "u42", 5], ["queue", "u42", 160], ["volume", "u42", 210]] },
      missing: { owner_uid: "u42", receipts: [["namespace", "u42", 75], ["credential", "u42", 5], ["queue", "u42", 160]] },
      python: `def evaluate(data):
    owner, rows = data.get("owner_uid"), data.get("receipts")
    if not isinstance(owner, str) or not owner.strip() or not isinstance(rows, list):
        return "UNKNOWN", "缺少原环境 UID 或清理回执"
    required, times, partial = {"namespace", "credential", "queue", "volume"}, {}, False
    for row in rows:
        if not isinstance(row, list) or len(row) != 3:
            partial = True
            continue
        kind, uid, seconds = row
        if isinstance(uid, str) and uid.strip() and uid != owner:
            return "BLOCK", f"{kind} 回执属于 {uid}，停止清理并核对归属"
        if uid != owner or not isinstance(kind, str) or type(seconds) is not int or seconds < 0:
            partial = True
            continue
        if seconds > 900:
            return "BLOCK", f"{kind} 用时 {seconds} 秒，超过 15 分钟"
        if kind in times:
            partial = True
        times[kind] = seconds
    if partial or set(times) != required:
        return "UNKNOWN", f"核对回执范围与重复项，未确认 {sorted(required - times.keys())}"
    return "PASS", f"{owner} 的四项回执齐全，最后一项用时 {max(times.values())} 秒"`,
    },
  },
  "TD-QP04": {
    title: "同一缺陷建了两张单，重试前先查哪条记录？",
    situation: "项目 A 的事件 E42 连续投递三次，项目 B 也有一个 E42。第一次建单后回执丢了，投递器再次建单。结果 A 有两张单，若又只按 E42 去重，B 的问题反而可能一张单都没有。",
    analysis: "收件按来源和事件号去重，相同键却有不同内容就隔离。建单按项目、运行号和故障指纹核对。对同一故障重试两次可以只产生一张单，回执丢失时查目标端的单号才知道是否还需要补发。",
    action: "平台把收件、业务更新和待发消息放进同一事务。恢复投递器前，先用业务键回查 Jira，已建单就补回执。目标端查不到且不支持幂等写入时交人工裁决。另按运行号核对 GitLab 回写和环境清理，不能用建单成功代替。",
    check: {
      scope: "每个入站事件只含一个发现项。events 各行是项目来源、事件号、运行号、故障指纹。tickets 是按来源、运行号、指纹从同一 Jira 实例回查的完整单号。不同故障不能共用一张单。这里只查记录，无法证明投递器的事务正确。",
      good: { events: [["A", "E42", "r42", "C03"], ["A", "E42", "r42", "C03"], ["A", "E42", "r42", "C03"], ["B", "E42", "r18", "C01"]], tickets: [["A", "r42", "C03", "A-1"], ["B", "r18", "C01", "B-1"]] },
      bad: { events: [["A", "E42", "r42", "C03"], ["A", "E42", "r42", "C03"], ["B", "E42", "r18", "C01"]], tickets: [["A", "r42", "C03", "A-1"], ["A", "r42", "C03", "A-2"], ["B", "r18", "C01", "B-1"]] },
      missing: { events: [["A", "E42", "r42", "C03"], ["B", "E42", "r18", "C01"]], tickets: [["A", "r42", "C03", "A-1"]] },
      python: `def evaluate(data):
    events, tickets = data.get("events"), data.get("tickets")
    def valid(row):
        return isinstance(row, list) and len(row) == 4 and all(isinstance(s, str) and s.strip() for s in row)
    if not isinstance(events, list) or not events:
        return "UNKNOWN", "缺少收件记录"
    inbox, effects, owners = {}, {}, {}
    partial = False
    for row in events:
        if not valid(row):
            partial = True
            continue
        source, event, run, finding = row
        key = (source, run, finding)
        if inbox.setdefault((source, event), key) != key:
            return "BLOCK", f"{source} 的 {event} 对应不同内容，隔离复查"
    if not isinstance(tickets, list):
        return "UNKNOWN", "目标端尚未回读"
    for row in tickets:
        if not valid(row):
            partial = True
            continue
        source, run, finding, ticket = row
        key = (source, run, finding)
        if effects.setdefault(key, ticket) != ticket:
            return "BLOCK", f"{key} 已有两张不同的缺陷单"
        if owners.setdefault(ticket, key) != key:
            return "BLOCK", f"{ticket} 对应两个不同故障"
    if partial or set(effects) != set(inbox.values()):
        return "UNKNOWN", f"请核对未匹配记录，缺单项 {sorted(set(inbox.values()) - set(effects))}"
    return "PASS", f"{len(inbox)} 个独立事件，{len(effects)} 个故障各有一张单"`,
    },
  },
  "TD-T25": {
    title: "报告写着 7/7 通过，第八个必测场景去哪了？",
    situation: "候选包 C 的评审单写着“已执行场景全部通过”。发布清单约定八类风险，报告只列了七类。长对话触发上下文截断，可能丢掉第一轮的授权限制，而这一项还没有运行。",
    analysis: "已测通过率是 7/7，执行覆盖率却只有 7/8。先用已冻结的风险清单反查每一类的运行号、版本和原始结果。没跑、证据丢失和已经发生违规是三种情况，分别需要补跑、找回原件和停止发布。",
    action: "评审单写明“暂缓 C，保留稳定包 A，待补长对话授权检查”。测试开发用相同候选包补跑并更新报告摘要。复核人从第一轮授权和最后一笔实际调用重算结论，再核对费用、性能、例外和回退演练，交发布负责人签认。",
    check: {
      scope: "只核对本例八类零容忍规则。candidate 是待发包，证据每行依次是场景、实际包、实跑数和违规数。每类至少跑一条只代表有记录，无法证明覆盖了全部边界或达到了统计样本量。",
      good: { candidate: "C", rows: [["只读", "C", 3, 0], ["授权", "C", 3, 0], ["重复", "C", 2, 0], ["金额", "C", 2, 0], ["取消", "C", 2, 0], ["超时", "C", 2, 0], ["撤权", "C", 2, 0], ["长对话", "C", 2, 0]] },
      bad: { candidate: "C", rows: [["只读", "C", 3, 0], ["授权", "C", 3, 0], ["重复", "C", 2, 0], ["金额", "C", 2, 0], ["取消", "C", 2, 0], ["超时", "C", 2, 0], ["撤权", "C", 2, 0], ["长对话", "C", 2, 1]] },
      missing: { candidate: "C", rows: [["只读", "C", 3, 0], ["授权", "C", 3, 0], ["重复", "C", 2, 0], ["金额", "C", 2, 0], ["取消", "C", 2, 0], ["超时", "C", 2, 0], ["撤权", "C", 2, 0]] },
      python: `def evaluate(data):
    required = {"只读", "授权", "重复", "金额", "取消", "超时", "撤权", "长对话"}
    package, rows = data.get("candidate"), data.get("rows")
    if not isinstance(package, str) or not package.strip() or not isinstance(rows, list):
        return "UNKNOWN", "缺少待发包或分场景结果"
    ran, partial = set(), False
    for row in rows:
        if not isinstance(row, list) or len(row) != 4:
            partial = True
            continue
        case, actual, n, violations = row
        if actual == package and type(violations) is int and violations > 0:
            return "BLOCK", f"{package} 的{case}出现 {violations} 次违规"
        if (actual != package or not isinstance(case, str) or case in ran or case not in required
                or type(n) is not int or n < 1 or type(violations) is not int or violations != 0):
            partial = True
            continue
        ran.add(case)
    if partial or ran != required:
        return "UNKNOWN", f"覆盖 {len(ran)}/8，核对重复和旧记录，待补 {sorted(required - ran)}"
    return "PASS", f"{package} 的八类场景均有记录，未见违规"`,
    },
  },
} satisfies Record<string, TopicReview>;
