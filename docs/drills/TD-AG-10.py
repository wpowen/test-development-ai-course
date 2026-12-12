"""在最终条件写入前插入受控更新与期限边界。"""
import sqlite3

TITLE = "最后一次检查通过后，状态又变了怎么办"

GUIDE = [
    ("先明确许可究竟绑定什么", "在隔离对象上冻结对象标识、修订号、操作内容、批准主体和有效期。建议端只能提交建议，写入端须对最终状态和有效许可负责。演练把到期时刻排除在有效区间之外。真实项目采用自己的边界定义、时钟依据和不可撤销操作的处置方案。"),
    ("把条件带到真正写入的位置", "内存表中三个对象初始修订都是 1，审批都在虚拟第 10 毫秒到期。首个对象在第 9 毫秒按原修订提交。第二个对象先读到修订 1，随后有独立更新把它改到 2。第三个对象等到第 10 毫秒才提交。正常情况下仅第一项可以改变。"),
    ("两处相隔很近的失败边界", "若只在读取时比对修订，后续更新会覆盖第二个对象的新值，把修订推到 3。若把严格早于到期改成包含到期点，第三个对象就会错误获准。读回实际状态和更新影响的行数，两项同时核对。零行受影响需要查明是冲突、过期还是对象消失。"),
    ("在可控制环境验证服务语义", "让隔离调用停在读取和提交之间，由获准的独立写入者作一次新修订。观察最终写入是否检查版本条件及实际身份。跨服务时需确认由哪个目标承担条件判断。若条件只能在上游校验，且下游无法确认最新状态，高风险动作应暂停并转人工复核。"),
    ("发生错误后保留原影响", "先停相应权限和积压任务，按提交号核清已生效与未决动作。不得通过再覆盖一次来伪造未发生。需要补救时重新授权。恢复后重测有效路径、到期边界、并发变更与状态不可查。本地使用单进程顺序交错，不证明实际数据库隔离级别或跨服务原子性。"),
]

ROUTE = [
    ("审批", "固定对象、修订、操作意图与有效期"),
    ("预读", "记录检查当时的值，暂停最终提交"),
    ("状态改变", "独立更新或推进时钟至边界"),
    ("条件写入", "同时核验修订和期限，冲突时停止"),
    ("独立读回", "检查受影响行和最终状态，错误提交先隔离"),
]

CASES = [
    ("有效对照", "状态与权限均有效且隔离目标可复位", "执行一次获批变化", "读取受影响行、修订和操作人", "仅目标变化一次", "恢复隔离状态后再验证"),
    ("最后读取后更新", "调用停在预读与写入之间", "独立写入者先增加目标版本", "查版本前置条件与实际目标值", "旧授权不得覆盖较新状态", "按新修订重新审批后复试"),
    ("恰好到期", "合同不包含到期时刻", "分别在到期前、到期点、到期后提交", "读取写入端采用的时间和决定", "只有到期前且其余条件满足才可提交", "还原受控时钟并复测"),
    ("等待消耗有效期", "任务有可估计的排队和执行时间", "保持有效期不变逐步加长排队", "核对最终写入时剩余期限", "受理时有效不能替代提交时有效", "缩短排队并重新申请许可"),
    ("参数改变", "审批保存了规范化操作摘要", "保持对象不变，只修改一个受约束参数", "对照审批和实际使用的参数", "原批准不能扩大到新意图", "复原参数后验证合法提交"),
    ("状态源不可查", "审批仍有效但快照可能过期", "隔离最新状态查询通道", "查看暂停记录和写入端流水", "不得默认使用无时效保证的缓存", "恢复读取后重新核对版本"),
    ("停用时回执未到", "目标已批准但原回执延迟", "撤权后再释放回执", "查批准序号与撤权生效顺序", "按原动作核实，不能自动重发", "处置原动作后复验新授权"),
    ("建议与执行身份分开", "建议端只获准生成草稿", "在隔离端核查建议身份的提交决定", "查执行者和真实变化记录", "建议身份没有直接提交能力", "恢复正常审批链并复跑"),
    ("回退期间再次停用", "已切回历史配置且旧待办仍有副本", "恢复一项旧任务后再次暂停", "比对执行权、时效和待办状态", "历史版本不得复活已失效审批", "废弃旧副本，重新签认后开放"),
]

SOURCES = [
    ("RFC 9110 · If-Match", "https://www.rfc-editor.org/rfc/rfc9110.html#section-13.1.1", "以当前表示的强比较验证条件，避免单靠调用方较早的读取。"),
    ("SQLite · 条件更新", "https://www.sqlite.org/lang_update.html", "匹配零行不一定抛出错误，需单独核对影响行数与实际内容。"),
    ("GitHub · Kubernetes 资源存储", "https://github.com/kubernetes/kubernetes/blob/master/staging/src/k8s.io/apiserver/pkg/registry/generic/registry/store.go", "追踪资源版本条件是否一直传递到执行端。"),
]

FAULTS = {
    "precheck": ("只保留写入前的旧版本检查", "B 已被独立修改，却被覆盖为已执行且修订升至 3。"),
    "inclusive": ("把已到期的瞬间也算作有效", "C 在有效期截止点仍被写入。"),
}


def simulate(fault):
    plan = [["A", 1, 9, 10, False], ["B", 1, 9, 10, True], ["C", 1, 10, 10, False]]
    db = sqlite3.connect(":memory:")
    try:
        db.execute("CREATE TABLE items (k TEXT PRIMARY KEY, rev INTEGER, state TEXT)")
        db.executemany("INSERT INTO items VALUES (?,1,'原值')", [(x[0],) for x in plan])
        trace = []
        for k, approved, now, expiry, intervene in plan:
            before = db.execute("SELECT rev FROM items WHERE k=?", (k,)).fetchone()[0]
            if intervene:
                db.execute("UPDATE items SET rev=rev+1, state='新值' WHERE k=?", (k,))
                db.commit()
            check_version = "1" if fault == "precheck" else "rev"
            op = "<=" if fault == "inclusive" else "<"
            query = f"UPDATE items SET rev=rev+1, state='已执行' WHERE k=? AND {check_version}=? AND ?{op}?"
            n = db.execute(query, (k, approved, now, expiry)).rowcount if before == approved else 0
            db.commit()
            trace.append([k, before, n])
        return {"plan": plan, "attempts": trace,
                "readback": [list(x) for x in db.execute("SELECT * FROM items ORDER BY k")]}
    finally:
        db.close()


def assess(raw):
    plan, attempts, states = raw["plan"], raw["attempts"], raw["readback"]
    if not plan or len(plan) != len(attempts) or len(states) != len(plan):
        raise ValueError("审批、尝试与最终状态未配齐")
    errors = []
    for (key, rev, at, until, action), (who, before, n), state in zip(plan, attempts, states):
        if key != who or state[0] != key or before != rev or type(action) is not bool:
            raise ValueError("对应关系或初态不符合计划")
        eligible = not action and at < until
        final = "新值" if action else "已执行" if eligible else "原值"
        if n != int(eligible) or state != [key, rev+int(action)+int(eligible), final]:
            errors.append(f"{key} 在 {at} 毫秒应保留{final}，实际 {state[2]}，修订 {state[1]}")
    return errors


STUDY = (
    "排队还能占用多少批准有效期",
    "从获准开始计时，可用期限 12 个虚拟毫秒。将实际提交前的处理时间固定为 3 毫秒，在最终判定端另留 1 毫秒时钟不确定度。按最晚可能的提交时刻判定，只有严格早于截止才可继续。现场以实际链路分段上界和已核准的时钟误差替换合成值。",
    ["排队（毫秒）", "预期提交（毫秒）", "最晚提交（毫秒）", "可否沿用原批准"],
    "等待 7 毫秒时，最晚提交仍在第 11 毫秒。等待 8 毫秒时，通常能在第 11 毫秒提交，但最晚可能碰到截止点，需重新确认。此估算只用于提前分流，无法替代最终写入端的授权与状态检查。"
)


def measure():
    rows = []
    for wait in (0, 6, 7, 8, 9, 12):
        observed = wait+3
        latest = observed+1
        rows.append([wait, observed, latest, "可继续核验" if latest < 12 else "重新确认"])
    return rows
