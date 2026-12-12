"""在内存数据库中比对迁移决策与已经提交的状态历史。"""

import sqlite3

TITLE = "被拒绝的状态迁移，为什么还会留下两条提交记录"

GUIDE = [
    ("用能独立改变的前提建立决策表",
     "选择只能由获授权主体从就绪态启动的动作。授权和原状态可以独立变化，先构造两者都满足的正向输入，再逐一撤去条件，最后令两者同时不满足。四格中只有一格允许写入。若某一格在实际系统中不可达，保留上游约束与隔离依据，不用随意修改生产记录来凑齐组合。"),
    ("把拒绝响应和受保护状态分开取证",
     "程序为四个组合分别创建独立对象，写入路径用内存数据库实现。状态表的更新触发器保留变更前后的值，提交后才由复核路径查询。触发器和写入共用事务，因此回滚会同时消除它们。这个设计适合核对已提交的变化，不能证明从未尝试过写入。\n\n"
     "现场用已有变更流或事务历史，按对象唯一标识和操作号取该轮提交。若查询来自异步副本，先用正向控制确认记录已追平。拒绝日志可以按规程保留，不能把它与受保护字段的修改混为一谈。"),
    ("零条历史能说明多少",
     "先提交一次获准的 ready 到 running 变化，用触发器留下的 OLD.state 和 NEW.state 核对观察列。再在事务内更新并回滚，确认状态与历史都未留下新提交。最后提交一次把字段赋回同值的更新。这个触发器会记录一次更新语句命中的行，即使新旧值相同。\n\n"
     "若现场只禁止状态迁移，要从记录里区分同值写入。若拒绝后连更新语句和版本推进都禁止，还需核查这些同值记录以及更新时间。两项规则的证据范围不同。"),
    ("两个错误留下不同的形状",
     "把授权与原状态的联合约束改成任一满足即可。四格中会有三格获准，只有两项条件都不满足的拒绝样本仍会通过。只测正常操作和双重拒绝，恰好会漏掉两处错误。\n\n"
     "另一条路径先提交，再发现无权，随后提交一次纠正并返回拒绝。无权且就绪的对象先变成运行中，又被改回就绪。调用方和终态都符合预期，历史却多出两条记录。已被订阅方看见的变化不能靠恢复字段自动撤销。"),
    ("竞争窗口要延伸到最后一次提交",
     "若资格可能变化，在授权检查结束后暂停执行，另一个会话撤销资格或先完成迁移，再释放原操作。核对比较的是读取时还是提交时的资格，竞争失败方是否产生通知。项目必须先约定生效时点和允许的并发结果，本机的四格单进程实验无法替代这一步。"),
    ("发现中间越界后的处置顺序",
     "停止相关任务和自动补偿，先保全提交序列与已送达的外部记录，再由资源负责人判断纠正范围。修复后重新构造四个对象，复查正常写入仍可被记录、三个拒绝组合没有受保护变化。缺少历史记录时只确认终态，不能签认整个观察期间从未改过。"),
]

ROUTE = [
    ("规则端", "冻结身份与原状态四格及唯一允许项"),
    ("动作入口", "逐格核对拒绝与受理"),
    ("提交历史", "从目标库查变更前后值，零条须有采集对照"),
    ("终态", "回到初值仍要追查中间提交"),
    ("复验", "处理已外发影响，再重建四格"),
]

CASES = [
    ("允许路径", "身份获准且对象已就绪", "调用一次迁移动作", "资格快照、目标版本与历史记录", "进入指定状态且只产生获准变化", "重建原状态并验证历史采集仍可见"),
    ("只移除权限", "原状态仍可迁移", "换成无权测试身份执行相同动作", "身份决策及目标提交历史", "拒绝并保持受保护字段不变", "切回有权身份确认对照"),
    ("只改变原状态", "主体保留资格，对象已关闭", "重放原本允许的动作", "拒绝分类与历史变更流", "状态限制仍有效，不得重开", "从批准入口恢复状态后复试"),
    ("双重限制", "身份与原状态均不满足", "提交合法格式输入", "返回细节与目标审计", "执行已批准的优先级，不泄露受限状态", "逐个恢复条件复查短路顺序"),
    ("已写再撤", "隔离接收端保留每次提交", "在副本使校验晚于写入，再执行纠正", "目标历史与各订阅方接收轨迹", "两次相反提交不能抵消禁止写入", "核清订阅方后恢复校验顺序"),
    ("状态同值写入", "审计能保留新旧值，规则已明确拒绝后的允许副作用", "在隔离库执行一次同值更新，再以拒绝输入走受测路径", "触发行、版本、更新时间和外部通知", "同值不误算迁移，禁止更新时仍须识别命中和副作用", "撤去控制写入，重新校验允许路径"),
    ("事务撤销", "变更记录与状态共用事务", "在更新后提交前主动撤销", "独立会话的状态、历史与外部通知", "撤销后无提交和违规外发", "重新提交对照动作验证观测仍有效"),
    ("资格失效", "约定提交时重新核验资格", "校验通过后暂停，撤权再继续", "撤权生效点、提交时身份与动作", "旧许可不能支撑新提交", "恢复身份并从新请求复测"),
    ("竞争进入", "同一初态只允许一次进入", "两个会话读到相同版本后先后释放", "条件写影响行数、冲突响应与通知", "仅一方生效，失败方无额外动作", "重建对象并交换释放顺序"),
    ("审计滞后", "已记录正向控制动作", "暂停审计消费后查询拒绝路径", "源端位置与审计可见进度", "尚未追平时不能用零条证据判定", "恢复消费，覆盖到窗口末尾再核实"),
]

SOURCES = [
    ("SQLite · 触发器与新旧值", "https://sqlite.org/lang_createtrigger.html", "在更新后独立记录 OLD 与 NEW，防止终态快照遮住中间变化。"),
    ("SQLite · 提交和回滚", "https://sqlite.org/lang_transaction.html", "区分同一事务中的回滚与两次独立提交，确定历史能证明的范围。"),
    ("SQLite · 触发程序实现", "https://github.com/sqlite/sqlite/blob/master/src/trigger.c", "对照更新触发的时点与列范围，实验只跟踪受保护状态字段。"),
    ("XState · 迁移条件", "https://stately.ai/docs/xstate/v5/guards", "分别改变每个前提，并保留多个条件同时失效时的处理。"),
]

FAULTS = {
    "either": ("任一前提满足就允许迁移", "无权但就绪、有权但关闭两格发生意外写入。"),
    "undo_late": ("对无权且就绪的对象先提交再纠正", "拒绝与终态均正确，历史仍出现两次提交。"),
}


def _rules():
    return [
        {"id": "双满足", "can": True, "start": "ready", "allow": True},
        {"id": "无权", "can": False, "start": "ready", "allow": False},
        {"id": "已关闭", "can": True, "start": "closed", "allow": False},
        {"id": "双限制", "can": False, "start": "closed", "allow": False},
    ]


def simulate(fault):
    db = sqlite3.connect(":memory:", isolation_level=None)
    try:
        db.executescript("""
            CREATE TABLE item(id TEXT PRIMARY KEY, state TEXT);
            CREATE TABLE changes(id TEXT, prior TEXT, current TEXT);
            CREATE TRIGGER save_change AFTER UPDATE OF state ON item
            BEGIN
              INSERT INTO changes VALUES (NEW.id, OLD.state, NEW.state);
            END;
        """)
        plan, responses = _rules(), []
        for item in plan:
            key, start = item["id"], item["start"]
            db.execute("INSERT INTO item VALUES (?, ?)", (key, start))
            checks = [item["can"], start == "ready"]
            allow = any(checks) if fault == "either" else all(checks)
            late = fault == "undo_late" and not item["can"] and start == "ready"
            if allow or late:
                db.execute("UPDATE item SET state = 'running' WHERE id = ?", (key,))
            if late:
                db.execute("UPDATE item SET state = ? WHERE id = ?", (start, key))
            end = db.execute("SELECT state FROM item WHERE id = ?", (key,)).fetchone()[0]
            responses.append({"id": key, "accepted": allow, "end": end})
        history = [list(x) for x in db.execute("SELECT * FROM changes ORDER BY rowid")]
        return {"rules": plan, "responses": responses, "commits": history, "history_count": len(history)}
    finally:
        db.close()


def assess(raw):
    plan, rows, history = raw["rules"], raw["responses"], raw["commits"]
    if plan != _rules() or [r["id"] for r in rows] != [p["id"] for p in plan]:
        raise ValueError("权限和状态四格对照不完整")
    if len(history) != raw["history_count"] or not all(len(x) == 3 for x in history):
        raise ValueError("提交历史与窗口计数不符")
    if any(x[0] not in {p["id"] for p in plan} for x in history):
        raise ValueError("无法定位历史所属对象")
    issues = []
    for rule, row in zip(plan, rows):
        key, start = rule["id"], rule["start"]
        expected = [[key, start, "running"]] if rule["allow"] else []
        if row["accepted"] is not rule["allow"]:
            issues.append(f"{key} 的准入决定违反决策表")
        actual = [x for x in history if x[0] == key]
        if actual != expected:
            issues.append(f"{key} 应有 {len(expected)} 次提交，实际 {actual}")
        if row["end"] != ("running" if rule["allow"] else start):
            issues.append(f"{key} 终态不符")
    return issues


STUDY = (
    "谁读到就绪，谁就一定能成功启动吗",
    "甲乙各做一次读取和一次启动，两人都有资格。穷举各自先读后写的六种次序，把每步作为单独提交的语句在内存库中运行。比较仅依据早先读值更新、在更新时再次匹配就绪状态两种写法，按实际受影响行数记录获准次数。现场用两个连接和可控暂停点复现交错，另查失败方是否错误发起后续动作。",
    ["读写次序", "只查读值获准（次）", "更新带条件获准（次）"],
    "两种串行次序里，两种写法都只成功一次。两人都先读到就绪的四种交错里，单靠读值会让两次更新都匹配，贴在更新语句上的状态条件只放过第一笔。六种次序没有等概率假设。若状态能从运行中回到就绪，还需匹配版本号以区分前后两轮。顺序枚举无法模拟真实锁等待和数据库隔离级别。",
)


def measure():
    from itertools import permutations

    db = sqlite3.connect(":memory:", isolation_level=None)
    try:
        db.execute("CREATE TABLE slot(state TEXT)")
        rows = []
        for order in permutations(("甲读", "甲写", "乙读", "乙写")):
            if any(order.index(k + "写") < order.index(k + "读") for k in "甲乙"):
                continue
            counts = []
            for conditional in (False, True):
                db.execute("DELETE FROM slot")
                db.execute("INSERT INTO slot VALUES ('ready')")
                reads, count = {}, 0
                for who, step in order:
                    if step == "读":
                        reads[who] = db.execute("SELECT state FROM slot").fetchone()[0]
                    elif reads[who] == "ready":
                        query = "UPDATE slot SET state='running'"
                        if conditional:
                            query += " WHERE state='ready'"
                        count += db.execute(query).rowcount
                counts.append(count)
            rows.append([" → ".join(order)] + counts)
        return rows
    finally:
        db.close()


CASES.extend([
    ("双方都读完再写", "两名获准身份能读取同一就绪对象", "阻塞双方写入直至都完成读取，依次交换先提交者", "每次读到的版本、更新匹配行数和下游启动记录", "一次就绪仅授权一个启动，冲突方不得继续派发", "解除阻塞，串行启动作对照"),
    ("表面状态回到原值", "操作必须针对发起时那一轮就绪状态", "暂停甲，乙完成一次启动和复位，再释放甲的旧请求", "前后两次就绪的版本号、甲的条件及提交历史", "旧版本不得借同名状态跨轮生效", "重新读取新版本后复测授权动作"),
])
SOURCES.append(("SQLite · 条件更新", "https://www.sqlite.org/lang_update.html", "在实际更新语句中重新匹配当前状态，逐次记录命中行数。"))
