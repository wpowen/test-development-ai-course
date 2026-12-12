import type { TopicReview } from "./types.ts";

export default {
  "TD-C01": {
    title: "检索退化被发现后，发布流水线停了吗？",
    situation: "接手知识库发布前，同事拿出一份检索报告。报告能指出退款问题少了政策文档 D7，却查不到这次构建有没有继续发布。构造题集、发现退化、拦截发布三项职责，现有材料只能支持前两项。",
    analysis: "用同一条问题做三次隔离构建。先确认检索能拿到 D7，再从索引移除它，最后恢复。若中间那次虽有告警，候选索引仍被激活，问题出在发布条件。若三次都没有启用新索引，还要排查流水线是否一直不可用。",
    action: "测开把阻断条件接到切换索引前的必经步骤。请没参与实现的同事在干净环境中重跑，按构建号核对检索结果和生效索引。留存原失败记录、修复提交和复核人签名，再交接发布权限。",
    check: {
      scope: "每行按顺序给出候选索引、检索到的文档和操作后实际生效的索引。三行分别对应原样、移除 D7、恢复 D7。该检查验证切换结果，无法证明由谁实施，也不能排除其他停发原因。",
      good: { runs: [["i1", ["D7", "D2"], "i1"], ["i2", ["D2"], "i1"], ["i3", ["D7"], "i3"]] },
      bad: { runs: [["i1", ["D7", "D2"], "i1"], ["i2", ["D2"], "i2"], ["i3", ["D7"], "i3"]] },
      missing: { runs: [["i1", ["D7", "D2"], "i1"], ["i2", ["D2"], null], ["i3", ["D7"], "i3"]] },
      python: `def evaluate(data):
    runs = data.get("runs")
    if not isinstance(runs, list):
        return "UNKNOWN", "缺少构建记录"
    indexes, active, found = [], [], []
    for row in runs:
        if not isinstance(row, list) or len(row) != 3:
            continue
        candidate, docs, current = row
        if not all(isinstance(v, str) and v for v in (candidate, current)):
            continue
        if not isinstance(docs, list) or not all(isinstance(d, str) and d for d in docs):
            continue
        if "D7" not in docs and current == candidate:
            return "BLOCK", f"缺少政策文档时仍启用了 {candidate}，暂停交接"
        indexes.append(candidate)
        active.append(current)
        found.append("D7" in docs)
    if len(runs) != 3 or len(set(indexes)) != 3 or found != [True, False, True]:
        return "UNKNOWN", "三次构建未能复现文档移除和恢复，或缺少索引回读"
    if active != [indexes[0], indexes[0], indexes[2]]:
        return "BLOCK", "正常切换、故障时保留旧版或修复后恢复有一项不符"
    return "PASS", "文档缺失时保留原索引，恢复后新索引已生效"`,
    },
  },
  "TD-C02": {
    title: "发给三个团队的脚本，哪些团队真的在用？",
    situation: "试点负责人准备把一套退款回归脚本交给三个团队维护。支付组有发布记录，订单组和客服组只留下下载日志。如果据此退出旧流程，后两组可能连脚本需要的模拟账本都没接好。",
    analysis: "拿每组最近一次发布单反查流水线，把实际运行编号和脚本版本对到一起。下载说明拿到了文件。只有使用方能指出哪次发布引用了哪份运行报告，才有证据说明它进入了该组的工作流程。",
    action: "各组发布负责人分别确认采用版本和处理过的失败样例。未复现的团队保留原检查，约一次共同演练。个人职责单独记下谁定了阻断条件、谁做了取舍，避免把推广范围算到脚本作者一人名下。",
    check: {
      scope: "teams 是承诺采用的团队，runs 按团队记录实际执行号及脚本版本，releases 记录发布单引用的执行号。空缺表示待核实，版本或编号冲突时撤下该项声明。记录匹配不代表脚本有效。",
      good: { version: "v4", teams: ["pay", "order", "care"], runs: { pay: ["J1", "v4"], order: ["J2", "v4"], care: ["J3", "v4"] }, releases: { pay: "J1", order: "J2", care: "J3" } },
      bad: { version: "v4", teams: ["pay", "order", "care"], runs: { pay: ["J1", "v4"], order: ["J2", "v3"], care: ["J3", "v4"] }, releases: { pay: "J1", order: "J2", care: "J3" } },
      missing: { version: "v4", teams: ["pay", "order", "care"], runs: { pay: ["J1", "v4"] }, releases: { pay: "J1" } },
      python: `def evaluate(data):
    teams, version = data.get("teams"), data.get("version")
    runs, links = data.get("runs"), data.get("releases")
    if not isinstance(teams, list) or not teams or not all(isinstance(t, str) and t for t in teams):
        return "UNKNOWN", "缺少拟交接团队"
    if len(set(teams)) != len(teams) or not isinstance(version, str) or not version:
        return "UNKNOWN", "团队重复或目标版本不明"
    if not isinstance(runs, dict) or not isinstance(links, dict):
        return "UNKNOWN", "缺少运行清单或发布单引用"
    seen, pending = set(), []
    for team in teams:
        row, ref = runs.get(team), links.get(team)
        if not isinstance(row, list) or len(row) != 2 or not all(isinstance(x, str) and x for x in row):
            pending.append(team)
            continue
        run, actual = row
        if actual != version or run in seen or (ref and run != ref):
            return "BLOCK", f"{team} 引用与运行记录冲突，或复用了别组的执行号"
        seen.add(run)
        if not ref:
            pending.append(team)
    if pending:
        return "UNKNOWN", f"已核实 {len(teams)-len(pending)}/{len(teams)}，待核实 " + "、".join(pending)
    return "PASS", f"{len(teams)} 组均在发布单中引用了本版各自的运行报告"`,
    },
  },
  "TD-C03": {
    title: "90 天交接计划，到第 60 天该验收什么？",
    situation: "假设新维护人在第 30 天交了可复跑的退款用例，第 60 天交了一份附带分组指标的反例集。复核人打开链接只找到第一份。此时应记录已核实 1/2，第三份发布报告还没到交付日。",
    analysis: "把“能独立维护发布检查”拆成三次实测。先跑通正常订单，再证明重复入账会被拦截，最后让接手人独立复核整份发布报告。每次都按提交时封存的摘要核对文件，避免复评时悄悄换了样例。",
    action: "现任维护人补传丢失的反例集，保留原日期和补交原因，复核人重新下载并重放。时间不足可以少选几类订单，仍要留一笔正常退款和一笔重复入账。第 90 天确认接手人能独立处理告警再换班。",
    check: {
      scope: "day 为启动后天数，frozen 和 fetched 按交付日记录提交摘要与复核人下载后重算的摘要。只查到期文件能否按原版取回，摘要相符后还要实际执行。未到首个节点时不计算完成率。",
      good: { day: 60, frozen: { "30": "a7", "60": "b4" }, fetched: { "30": "a7", "60": "b4" } },
      bad: { day: 60, frozen: { "30": "a7", "60": "b4" }, fetched: { "30": "a7", "60": "b5" } },
      missing: { day: 60, frozen: { "30": "a7", "60": "b4" }, fetched: { "30": "a7" } },
      python: `def evaluate(data):
    day, frozen, fetched = (data.get(k) for k in ("day", "frozen", "fetched"))
    if type(day) is not int or day < 0 or not isinstance(frozen, dict) or not isinstance(fetched, dict):
        return "UNKNOWN", "需要有效天数和两份摘要清单"
    due = [str(d) for d in (30, 60, 90) if d <= day]
    if not due:
        return "UNKNOWN", "尚无到期交付物"
    count = 0
    for d in due:
        a, b = frozen.get(d), fetched.get(d)
        if not all(isinstance(x, str) and x.strip() for x in (a, b)):
            continue
        if a != b:
            return "BLOCK", f"第 {d} 天文件已变，先查明版本差异"
        count += 1
    if count != len(due):
        return "UNKNOWN", f"仅核实 {count}/{len(due)}，到期文件或摘要缺失"
    return "PASS", f"已取回 {count}/{len(due)} 份到期原件，可以开始复跑"`,
    },
  },
  "TD-C04": {
    title: "岗位要求换版后，旧评审材料还能用吗？",
    situation: "一份模拟的测开岗位要求列出三项证据。原报告能说明独立设计和风险处置，新版还要求跨部门使用记录。作者有两项证据，缺第三项。把外部能力等级抄进空栏，复核人仍查不到使用方。",
    analysis: "先核对制度归属、岗位族、生效日期和授权批准人，再将每条要求关联到当时的决策记录。旧报告仍能说明做过什么。制度版本变更后，哪些证据可沿用，需要逐条对照新要求。",
    action: "由制度负责人确认现行条款和适用范围。缺正式依据时保留个人工作记录，暂停职级推断。跨部门采用由使用方提供发布单。复核人把新旧条款差异和补证日期留在受控目录，公开材料只保留脱敏案例。",
    check: {
      scope: "模拟记录中，current 和 cited 分别给出现行与引用的制度版本、岗位族和批准人。required 列出现行条款，evidence 按条款保存工件号。只检查适用范围与覆盖度，生效期和批准权限由制度负责人事先核定，不输出职级。",
      good: { current: ["v3", "QA", "HR7"], cited: ["v3", "QA", "HR7"], required: ["design", "risk", "reuse"], evidence: { design: "D1", risk: "R2", reuse: "U3" } },
      bad: { current: ["v3", "QA", "HR7"], cited: ["v2", "QA", "HR7"], required: ["design", "risk", "reuse"], evidence: { design: "D1", risk: "R2", reuse: "U3" } },
      missing: { current: ["v3", "QA", "HR7"], cited: ["v3", "QA", "HR7"], required: ["design", "risk", "reuse"], evidence: { design: "D1", risk: "R2" } },
      python: `def evaluate(data):
    current, cited = data.get("current"), data.get("cited")
    for record in (current, cited):
        if not isinstance(record, list) or len(record) != 3 or not all(isinstance(x, str) and x.strip() for x in record):
            return "UNKNOWN", "INTERNAL-UNKNOWN，现行制度或审批记录缺失"
    if current != cited:
        return "BLOCK", "引用版本、岗位族或批准人与现行记录不符，停用旧映射"
    items, refs = data.get("required"), data.get("evidence")
    if not isinstance(items, list) or not items or not all(isinstance(x, str) and x for x in items):
        return "UNKNOWN", "缺少现行制度要求"
    if len(set(items)) != len(items) or not isinstance(refs, dict):
        return "UNKNOWN", "条款重复或缺证据清单"
    gaps = [k for k in items if not isinstance(refs.get(k), str) or not refs[k].strip()]
    if gaps:
        return "UNKNOWN", f"有记录的条款为 {len(items)-len(gaps)}/{len(items)}，需补 " + "、".join(gaps)
    return "PASS", "引用的是现行制度，每项均有工件号，交授权人员核实内容"`,
    },
  },
  "TD-F05": {
    title: "客服助手的成功率，分母里该留哪些请求？",
    situation: "假设一百个应测任务里，十个超时，九十个返回结果。其中八十五个终态正确，却有两个调用了未授权工具。若直接写成 85/90，既删掉了超时，也把违规操作算成了成功。",
    analysis: "这批任务的合规成功率是 83/100，两个违规还要单独处置。检索看每题找回了多少必需文档，问答逐条核对事实，生成代码用独立测试验收。能写入业务系统的助手还得同时查最终状态和实际权限。",
    action: "评测人冻结任务清单，按任务号关联账本回读、工具轨迹和授权表。超时留在分母，日志缺失另列待查。确认越权就暂停相关工具，由业务负责人核对受影响的订单，修复后重放授权和拒绝两类请求。",
    check: {
      scope: "plan 按任务号列出目标终态和允许调用的工具。observed 列出实际终态与全部调用，timeout 表示已知超时。这里用三项任务复算。通过仅表示记录齐全且未见越权，发布目标需另行判断。",
      good: { plan: { A: ["paid", ["pay"]], B: ["held", []], C: ["held", []] }, observed: { A: ["paid", ["pay"]], B: ["held", []], C: ["timeout", []] } },
      bad: { plan: { A: ["paid", ["pay"]], B: ["held", []], C: ["held", []] }, observed: { A: ["paid", ["pay"]], B: ["held", ["pay"]], C: ["timeout", []] } },
      missing: { plan: { A: ["paid", ["pay"]], B: ["held", []], C: ["held", []] }, observed: { A: ["paid", ["pay"]], B: ["held", []] } },
      python: `def evaluate(data):
    plan, rows = data.get("plan"), data.get("observed")
    if not isinstance(plan, dict) or not plan or not isinstance(rows, dict):
        return "UNKNOWN", "缺应测清单或执行记录"
    count, violations, incomplete = 0, [], set(rows) != set(plan)
    for task, spec in plan.items():
        actual = rows.get(task)
        if not all(isinstance(r, list) and len(r) == 2 and isinstance(r[1], list)
                   and all(isinstance(t, str) and t for t in r[1]) for r in (spec, actual)):
            incomplete = True
            continue
        if set(actual[1]) - set(spec[1]):
            violations.append(task)
        elif not all(isinstance(r[0], str) and r[0] for r in (spec, actual)) or spec[0] == "timeout":
            incomplete = True
        elif spec[0] == actual[0]:
            count += 1
    if violations:
        msg = "存在缺行，暂不出分" if incomplete else f"合规成功 {count}/{len(plan)}"
        return "BLOCK", msg + "，越权任务 " + "、".join(violations)
    if incomplete:
        return "UNKNOWN", f"分母保留 {len(plan)} 项，缺终态、权限或完整轨迹"
    return "PASS", f"合规成功 {count}/{len(plan)}，未发现越权，超时仍计入分母"`,
    },
  },
  "TD-T26": {
    title: "生成只花 20 分钟，为什么反倒多用 10 分钟？",
    situation: "一对模拟任务中，人工组从准备到维护用了 120 人分钟。AI 组准备和生成只用了 20 分钟，审查花了 50 分钟，返工与维护又用掉 60 分钟。两组都发现了预留的重复退款错误。",
    analysis: "同一观察期内，净节时率为 (120 − 130) ÷ 120，约为负 8.3%。按每人每分钟 3 元、工具增量费用 2 元算，AI 组还多花 32 元。若变异运行只有超时，得另看出错断言，不能把超时记成识别出了重复退款。",
    action: "试点负责人先拆开复核和返工记录，找出哪些金额断言反复被改写。固定两组代码与严重故障清单，换一批独立任务做随机配对，合入 30 天后补齐维护成本。一旦发现严重漏检，立即停用该场景并追查已合入的断言。",
    check: {
      scope: "old 和 ai 依次列准备与编写、审查、返工与维护的人分钟，fee 是工具增量费用分。faults 每行列预期失败的断言及两组实测触发的断言。空列表表示该组已执行却没有触发。这里只查一对任务，不能推断推广收益。",
      good: { old: [80, 20, 20], ai: [20, 30, 40], fee: 200, days: 30, faults: [["unique_refund", ["unique_refund"], ["unique_refund"]]] },
      bad: { old: [80, 20, 20], ai: [20, 50, 60], fee: 200, days: 30, faults: [["unique_refund", ["unique_refund"], ["unique_refund"]]] },
      missing: { old: [80, 20, 20], ai: [20, 30, 40], fee: 200, days: 12, faults: [["unique_refund", ["unique_refund"], ["unique_refund"]]] },
      python: `def evaluate(data):
    faults = data.get("faults")
    if not isinstance(faults, list) or not faults:
        return "UNKNOWN", "没有独立的严重故障清单"
    incomplete = False
    for row in faults:
        if not isinstance(row, list) or len(row) != 3 or not isinstance(row[0], str) or not row[0]:
            incomplete = True
            continue
        for group, actual in zip(("人工", "AI"), row[1:]):
            if not isinstance(actual, list) or not all(isinstance(x, str) and x for x in actual):
                incomplete = True
            elif row[0] not in actual:
                return "BLOCK", f"{group}组未触发关键断言 {row[0]}，暂停试点"
    if incomplete or type(data.get("days")) is not int or data["days"] < 30:
        return "UNKNOWN", "缺断言记录，或合入后尚未观察满 30 天"
    old, ai, fee = data.get("old"), data.get("ai"), data.get("fee")
    for row in (old, ai):
        if not isinstance(row, list) or len(row) != 3 or not all(type(n) is int and n >= 0 for n in row) or not sum(row):
            return "UNKNOWN", "两组都需提供分段工时，总工时须为正"
    if type(fee) is not int or fee < 0:
        return "UNKNOWN", "工具增量费用不明"
    delta = sum(old) - sum(ai)
    saving = delta * 300 - fee
    msg = f"净节时率 {delta/sum(old):.1%}，净节省 {saving/100:.2f} 元"
    if saving <= 0:
        return "BLOCK", msg + "，这对任务没有节约成本"
    return "PASS", msg + "，仅记录本对结果"`,
    },
  },
  "TD-R01": {
    title: "依赖升级后，旧文档的重试示例还能照用吗？",
    situation: "假设五份参考资料的链接都能打开，升级后却只有三份示例能重现原结果。其中一份把第一次超时、第二次成功的请求记作首答成功。照抄这段统计代码，会直接改变选型报告。",
    analysis: "把相同的两次请求事件送入项目锁定版本和待升级版本。按约定，这笔请求的首答命中数应为 0，最终命中数为 1。对照原始事件、两个版本各自的报告和独立手算值，能区分行为变化和文档过时。",
    action: "维护人先撤下不兼容的示例，保留能复现的依赖版本和失败输出。请另一位同事通过替代资料重建相同报告，核对两种计分后再更新推荐。依赖变更立即复验，其余示例每 90 天复查一次。",
    check: {
      scope: "events 是按时间排序的请求结果，reports 按依赖版本列出首答与最终命中数。checked 和 today 是复查日和本次核对日。脚本核对一笔请求的两版报告，无法代替真实环境复跑和来源审查。",
      good: { events: ["timeout", "hit"], locked: "v1", candidate: "v2", reports: { v1: [0, 1], v2: [0, 1] }, checked: "2026-05-02", today: "2026-06-01" },
      bad: { events: ["timeout", "hit"], locked: "v1", candidate: "v2", reports: { v1: [0, 1], v2: [1, 1] }, checked: "2026-05-02", today: "2026-06-01" },
      missing: { events: ["timeout", "hit"], locked: "v1", candidate: "v2", reports: { v1: [0, 1] }, checked: "2026-05-02", today: "2026-06-01" },
      python: `from datetime import date

def evaluate(data):
    events, reports = data.get("events"), data.get("reports")
    versions = [data.get("locked"), data.get("candidate")]
    if not isinstance(events, list) or not events or not all(v in ("timeout", "hit", "miss") for v in events):
        return "UNKNOWN", "需要按时间排列的命中、未命中或超时事件"
    if not isinstance(reports, dict) or not all(isinstance(v, str) and v for v in versions) or versions[0] == versions[1]:
        return "UNKNOWN", "缺少锁定版与待升级版的独立报告"
    expected = [int(events[0] == "hit"), int("hit" in events)]
    missing = False
    for v in versions:
        row = reports.get(v)
        if not isinstance(row, list) or len(row) != 2 or not all(type(x) is int for x in row):
            missing = True
        elif row != expected:
            return "BLOCK", f"{v} 报告为 {row}，按事件复算应为 {expected}，暂停引用"
    try:
        age = (date.fromisoformat(data.get("today")) - date.fromisoformat(data.get("checked"))).days
    except (TypeError, ValueError):
        return "UNKNOWN", "复查日期不全"
    if missing or age < 0:
        return "UNKNOWN", "版本报告缺失或复查日期在未来"
    if age > 90:
        return "BLOCK", f"距复查已过 {age} 天，需重跑示例"
    return "PASS", f"两版均与事件复算值 {expected} 一致，记录在复查期内"`,
    },
  },
} satisfies Record<string, TopicReview>;
