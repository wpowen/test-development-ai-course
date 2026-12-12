"""条件写入与隔离接收端分别留证。"""

import sqlite3

TITLE = "回执丢失后，哪一次调用真的改了状态、发出了动作"

GUIDE = [
    ("先固定一次操作的身份",
     "客户端准备一次带版本条件的配置变更，在首发前分配操作号。每次网络尝试另有请求号。下游在动作真正落地时再分配执行号。一笔操作可能对应两次尝试、三个回调，却只有一次执行。若接收端只有请求日志，先争取一份可回查的执行流水，不能拿相同的请求体推断已经去重。\n\n"
     "在隔离环境同时接入调用端日志、存储的只读视图和替身接收端。约定何时能查到最终动作，先做一笔有回执的对照，验证检索范围、时钟和目标实例。将已有流水截到明确位置，保留它们用于识别跨轮残留。"),
    ("在提交两侧分别断开",
     "第一次在写入前拒绝连接，确认主记录未变且没有动作，再在相同初态让服务完成提交并切断响应返回。后一种情形客户端同样可能记为超时。暂缓自动重放，用原操作号从服务端查决定并追到接收方，待独立观察建立后再放行重送。\n\n"
     "实验用独立的内存数据库模拟配置和接收流水，两个连接分别提交。回程丢失发生在两处提交都已完成之后。这里没有实现跨库原子提交。现场还须把中断点移到两次提交之间，查待派发记录能否驱动恢复，不能从两处终态相符推断中间没有缺口。"),
    ("版本检查为什么会和重试冲突",
     "初始版本为 3。操作 A 将级别从 10 改为 14，版本升到 4。首个响应丢失，同一身份、同一键、同一输入再次到达。合成接口在认证后先识别已经完成的操作，返回原先保存的成功结果，跳过新的条件更新。若接口并不保存结果，要按它的查证协议重建原操作，不能强求再次得到成功码。\n\n"
     "新操作 B 也持有版本 3，却要求改到 17。它是独立的过期写，应得到 412。再以无权身份对版本 4 发起 C，期望 403。每次尝试都从库中重新取值，防止后续恢复原值掩盖期间发生的写入。"),
    ("用执行号拆开两种相反的误判",
     "第一种错误拿掉更新条件。B 被接受后，版本再增一次，接收端也多一项。第二种错误仍向 B 返回 412，数据库也停在 4，却在确认更新行数前就允许派发。只在服务端做响应和字段断言，第二种错误会完整漏过。\n\n"
     "接收端按落地次序独立记录操作和参数。先核对执行号唯一，再按新增流水逐笔归属。若回调通道允许重送，同一执行号可有多份回执，但执行表应只有一行。执行号相同而参数不同要先核实取证来源，不能任选一份。"),
    ("恢复从停止新增动作开始",
     "发现越权或过期动作已送出，先停受影响范围内的自动重放和派发，保留其余在途操作的去向。按接收流水核出哪些动作仍可取消、哪些需要独立补偿。回退配置无法撤销下游已经执行的动作。补偿也要有独立编号和终态，避免用覆盖记录伪装成从未发生。\n\n"
     "解除故障后使用新对象重演正常、过期、无权和回程中断四条路径，再回查原对象有无迟到动作。若回执窗口尚未结束，只能报告已确认的影响。主记录、派发队列和接收方都完成查证后再恢复受影响的自动重试。"),
]

ROUTE = [
    ("发起前", "读配置版本，封存旧执行号，为原操作分配重试键"),
    ("服务决定", "记条件更新行数和提交版本，截断第一次成功响应"),
    ("原键重送", "核对是返回原决定还是再次执行，另发过期写作对照"),
    ("接收端", "按执行号查参数和增量，拒绝后仍有动作就暂停派发"),
    ("收尾", "跟踪在途记录，独立确认补偿并重测两个断点"),
]

CASES = [
    ("接收流水可见性", "已设隔离目标并能读取执行表", "先写一笔标记动作，再按原操作号检索", "执行号、首次可见时刻及查询实例", "旧记录可查且延迟在观测窗内，否则不作零次判断", "保留标记作为基线并换号复查"),
    ("常规条件写", "已记录对象版本与允许字段", "按当前版本修改一个字段", "请求体、提交后的行与下游实际参数", "只有允许字段和版本变化，下游作用于指定对象", "按新版本还原并单查还原动作"),
    ("竞争造成条件过期", "两个客户端拿到同一强版本标记", "让甲先提交，再用乙的旧标记写不同值", "乙的条件头、更新行数和两端流水", "乙收到约定冲突且不覆盖甲，不新增动作", "乙重新取版本后以新操作复测"),
    ("权限收回", "身份持有当前版本且授权可撤", "撤去写权限，待策略生效后再次发起变更", "鉴权决定、配置历史和目标执行表", "允许拒绝审计，禁止配置变化和派发", "恢复最小授权并重测正常写"),
    ("写入前断开", "自动重试已暂停，入口可定点断开", "在事务开始前断开，再单独释放一次重试", "连接轨迹、两次尝试之间的主库及接收端快照", "首轮无影响，受控重试后只有约定的一次", "关掉断点并再查延迟回调"),
    ("提交后失去响应", "接收替身可查且同键结果仍有效", "提交并执行后丢掉响应，按原输入重送", "两个请求号、同一操作号、服务结果及新执行号", "保留首次超时，重试不得重复生效", "取消响应截断，用新操作跑通对照"),
    ("主库已提交但尚未发送", "采用持久化待发记录，发送器可暂停", "在提交后暂停发送器并重启工作进程", "主记录、待发行、发送确认和目标流水", "恢复后原动作可追到终态，禁止丢失或多次执行", "撤掉暂停，确认待发项清空"),
    ("相同键并发到达", "准备两个相同身份和参数的并发请求", "让两个请求同时进入幂等检查，再释放首笔提交", "占用记录、等待或冲突分支与执行号", "按约定等待或返回处理中，只允许一次执行", "解除同步点，串行重送复查"),
    ("原键换了参数", "已保存一次成功结果，约定同键异参拒绝", "在保留期内改写目标参数后复用旧键", "参数摘要、冲突响应及真实接收值", "拒绝新意图且不把旧结果当成新成功", "改用新操作号验证新参数可独立生效"),
    ("受理后取消", "异步接口支持受理后查询和取消", "收到受理结果后先暂停执行，再发取消并恢复", "受理号、取消决定、最终状态与接收流水", "按约定的胜出顺序归属，受理本身不算完成", "查清滞留任务，去掉暂停复跑"),
    ("回执重复或晚到", "接收方保留了唯一执行号", "延迟并重复发送同一份回执，在结算前后各查询一次", "回执副本、执行表水位和截止时间", "副本只对应一次执行，未闭合的窗口不能判定零次", "排尽延迟通道，换两个执行号验证可区分"),
]

SOURCES = [
    ("RFC 9110 · If-Match", "https://www.rfc-editor.org/rfc/rfc9110.html#section-13.1.1", "区分新的过期条件写与可证实已完成的操作，用独立操作号检验前置条件。"),
    ("Stripe · 幂等请求", "https://docs.stripe.com/api/idempotent_requests", "在重放前核对参数和结果保留期限，单独验证并发冲突与执行前失败。"),
    ("AWS Powertools · 幂等记录生命周期", "https://github.com/aws-powertools/powertools-lambda-python/blob/develop/docs/utilities/idempotency.md", "将执行中、已完成和过期拆开，复查重复请求是否找到了原结果。"),
    ("Python · SQLite 游标受影响行数", "https://docs.python.org/3/library/sqlite3.html#sqlite3.Cursor.rowcount", "直接读取条件更新的行数，另接收动作，分别定位条件失效与派发错误。"),
]

FAULTS = {
    "unconditional": ("移除数据库更新中的版本条件", "新操作 B 覆盖已提交的级别，配置到达版本 5 并多一次执行。"),
    "premature_send": ("在判断更新行数之前放行派发", "B 的响应仍为 412，配置未动，接收端却实际执行了级别 17。"),
}


def _requests():
    return [
        ["A", "维护", 3, 14, True],
        ["A", "维护", 3, 14, False],
        ["B", "维护", 3, 17, False],
        ["C", "只读", 4, 20, False],
    ]


def simulate(fault):
    db, sink = sqlite3.connect(":memory:"), sqlite3.connect(":memory:")
    try:
        db.executescript("CREATE TABLE config(rev INTEGER, level INTEGER); INSERT INTO config VALUES(3,10);")
        sink.executescript("CREATE TABLE effects(seq INTEGER PRIMARY KEY, op TEXT, level INTEGER);"
                           "INSERT INTO effects VALUES(1,'原有',10);")

        def state():
            return list(db.execute("SELECT rev, level FROM config").fetchone())

        def journal():
            return [list(row) for row in sink.execute("SELECT * FROM effects ORDER BY seq")]

        saved, attempts = {}, []
        raw = {"initial": state(), "before": journal(), "requests": _requests()}
        for number, (op, identity, rev, level, drop) in enumerate(raw["requests"], 1):
            changed = 0
            if identity != "维护":
                status = 403
            elif op in saved:
                status = saved[op]
            else:
                sql = "UPDATE config SET rev=rev+1,level=?"
                with db:
                    if fault == "unconditional":
                        changed = db.execute(sql, (level,)).rowcount
                    else:
                        changed = db.execute(sql + " WHERE rev=?", (level, rev)).rowcount
                if fault == "premature_send" or changed:
                    with sink:
                        sink.execute("INSERT INTO effects(op,level) VALUES(?,?)", (op, level))
                status = 200 if changed else 412
                saved[op] = status
            attempts.append({"request": number, "changed": changed, "server": status,
                             "client": "超时" if drop else str(status), "state": state()})
        last = sink.execute("SELECT max(seq) FROM effects").fetchone()[0]
        return dict(raw, attempts=attempts, after=journal(), last_sequence=last)
    finally:
        db.close()
        sink.close()


def assess(raw):
    if raw["initial"] != [3, 10] or raw["before"] != [[1, "原有", 10]] or raw["requests"] != _requests():
        raise ValueError("请求轨迹或初态与隔离对象不符")
    if [r["request"] for r in raw["attempts"]] != list(range(1, len(raw["requests"]) + 1)):
        raise ValueError("尝试记录缺失或错序")
    rev, value = raw["initial"]
    approved, effects, issues = {}, [], []
    for req, seen in zip(raw["requests"], raw["attempts"]):
        op, who, expected_rev, level, loss = req
        first = op not in approved
        if first and who == "维护" and expected_rev == rev:
            approved[op] = 200
            rev, value = rev + 1, level
            effects.append([op, level])
        status = approved.get(op, 403 if who == "只读" else 412)
        if seen["server"] != status or seen["client"] != ("超时" if loss else str(status)):
            issues.append(f'{op} 第 {seen["request"]} 次请求应由服务决定 {status}，实见 {seen["server"]} 和 {seen["client"]}')
        if seen["changed"] != int(first and status == 200) or seen["state"] != [rev, value]:
            issues.append(f'{op} 后配置应为版本 {rev}、级别 {value}，实见 {seen["state"]}，更新 {seen["changed"]} 行')
    rows = raw["after"]
    if not rows or rows[:len(raw["before"])] != raw["before"] or len({row[0] for row in rows}) != len(rows):
        raise ValueError("接收端原始执行表未保留旧行或执行号不唯一")
    if rows[-1][0] != raw["last_sequence"] or [row[0] for row in rows] != sorted(row[0] for row in rows):
        raise ValueError("接收端执行序号与独立查询的末尾位置不一致")
    added = rows[len(raw["before"]):]
    if [row[1:] for row in added] != effects:
        issues.append(f"接收端应新增 {effects}，实际执行号及参数为 {added}")
    return issues


STUDY = (
    "幂等结果要保留多久，才能覆盖最后一次重放",
    "另取一项不带版本条件的外部动作，原请求在第 0 秒完成。重试和人工补发分别在第 1、3、7、15、31、60 秒到达，均带同一操作号。缓存从每次真正受理开始计时，命中不续期，到达过期点即失效。逐次推进虚拟时钟，比较只靠缓存和接收方另设持久唯一键两种实现。现场用最晚允许重放的时间线替换这组间隔，计入离线队列和人工操作。",
    ["保留期（秒）", "实际受理时刻（秒）", "仅缓存执行（次）", "另设唯一键执行（次）"],
    "保留 7 秒时，恰在第 7 秒到达的重试会重新执行。增至 8 秒仍会在第 15 秒再次受理。保留 60 秒时最后一笔刚好越界，61 秒才覆盖本组输入。延长期限会增加存储量，且无法兜住更晚的人工重放。若动作无法撤销，应在目标提交处保留与业务效果同事务的唯一依据。表中唯一键分支假定记录始终可用，未覆盖分区、丢失或异参冲突。",
)


def measure():
    rows = []
    for lifetime in (7, 8, 30, 60, 61):
        expiry, accepted, committed = {}, [], set()
        for second in (0, 1, 3, 7, 15, 31, 60):
            operation = "A"
            if expiry.get(operation, -1) <= second:
                accepted.append(second)
                expiry[operation] = second + lifetime
                committed.add(operation)
        rows.append([lifetime, "、".join(map(str, accepted)), len(accepted), len(committed)])
    return rows


CASES.append(("重放抵达过期点", "隔离接收方可查，已知键的实际过期规则", "在过期点前、当时、之后分别用独立初态重送同一操作，再启用目标端唯一约束对照", "每次受理时刻、缓存到期点和接收方真实执行号", "区分重复受理和重复执行，原操作的效果仍受约定次数约束", "恢复保留期，清空待放副本并核对持久唯一记录"))
