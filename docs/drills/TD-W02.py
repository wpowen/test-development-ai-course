"""进度丢失后的目标侧核账。"""
import sqlite3

TITLE = "回执丢了，接管者查到的是第一次提交还是新的一笔"

GUIDE = [
    ("把中断卡在两个持久化动作之间", "从隔离执行器取一份尚未完成的检查点，确认其中已经保存原操作号和请求键。让目标先提交，暂扣回执，使进度表仍停在待确认。先用只读身份查目标，再恢复执行器。若两份记录都没有变化，故障落在发送之前，这一轮没有覆盖提交后的缺口。"),
    ("用两个动作分开检验去重与撤权", "实验有两项获准操作 A、B，共四次发送机会。序号 1 由第一代提交 A。序号 2 起改由第二代接管，按持久化键查 A，再让旧执行器抢先提交尚未执行的 B，最后由新执行器完成 B。序号只表示先后，没有毫秒含义。\n\n内存数据库用请求键建立唯一约束，操作号不设唯一约束，这样才能暴露换键重复写。正常情况下有两条提交，接管查询能复用 A 的结果，旧执行器提交 B 会被拒绝。"),
    ("终态数量相同也要查写入者", "接管时若把 A 的键从 a1 换成 a2，按新键查询就会落空，目标会增加第三条提交。另一处故障让旧执行权仍可用，B 会被旧执行者先写入。随后第二代按相同键只读到旧结果，最终仍有两条提交。请在目标流水中查 B 首次生效的尝试序号，单看数量会漏掉这次违规。"),
    ("换成现场链路前先查查询语义", "从派发前持久化的操作意图向外关联所有尝试，再从目标的变更历史反查。若目标按租户或有效期保存请求键，应同时记录该作用域、查询进度和过期策略。只查到空结果时，先排除读取延迟、旧请求仍在途和记录已过期。不能排除就冻结依赖并转交工具负责人。"),
    ("从首次失败的位置恢复", "发生重复生效或旧权限写入时停止派发，保留目标记录，另行决定补救权限。修复后用新的隔离空间重放相同顺序，再将迟到响应插到交接前后。对账时保留已消耗预算。内存实验只模拟目标唯一约束和交接顺序，不能证明跨库原子性、真实重试间隔或生产控制生效。"),
]

ROUTE = [
    ("已存意图", "确认操作号与请求键已持久化，再允许发送"),
    ("目标提交", "扣住 A 的回执，查进度是否仍未确认"),
    ("接管查证", "按原键取结果，查不到时核实目标历史"),
    ("旧进程复活", "用未完成的 B 检查旧权限能否先写入"),
    ("逐笔核账", "按原操作数提交，再按交接顺序查写入者，异常即停派"),
]

CASES = [
    ("意图已存但尚未发送", "隔离队列暂停出队，意图已持久化", "重启执行器后只放行原消息", "对照持久化操作号、出队序号和目标接收记录", "恢复使用同一意图且只生效一次", "核清队列后从新初态复跑无中断路径"),
    ("提交后丢失回执", "目标可独立读取，执行器保存进度前可暂停", "提交完成后截住成功回执再接管", "从目标读提交号，从检查点读未完成动作", "先确认原效果，不能依赖新键再次提交", "补送原回执并复查目标累计变化"),
    ("回执已到未写进度", "调用方已收到回执，检查点尚未更新", "暂停进度保存后从旧检查点恢复两次", "按操作号查每次恢复采用的结果和目标历史", "已确认的外部变化不会随节点重跑重复产生", "恢复进度落盘并重放终态检查点"),
    ("未完动作被旧进程抢占", "旧执行器持有未完成动作，新一代已接管", "先唤醒旧执行器，再放行新一代", "对照写入端生效的权限版本与首次提交者", "旧请求被拒，新一代仍可正常完成", "停用旧进程后交换发送顺序复测"),
    ("键过期与查询落空", "用可控时钟缩短隔离目标的去重保留期", "在记录过期后才恢复，保留独立变更历史", "核对键查询、历史提交和依赖队列", "仅凭键查不到不能重发，结果不明需暂停", "还原保留期，再在到期前恢复作对照"),
    ("同键意图已经变化", "已有一项成功操作及参数摘要", "恢复副本保留键但更改目标对象", "查工具比较的目标、参数与原结果归属", "冲突不能冒充成功复用，也不能覆盖原动作", "撤销变更，按原参数复查既有结果"),
    ("预算临界点重启", "持续不可用的隔离依赖，已耗接近总尝试上限", "重启后让客户端和编排器都进入重试", "汇总各层实发和剩余额度", "总上限不随重启增加，停止后仍可查未决项", "恢复依赖，用全新任务验证可用性"),
    ("核查途中再次中断", "新执行者已查到目标结果但未保存", "再次接管并在最后送达旧响应", "查各代执行权、进度版本和最终提交数量", "迟到结果不倒退进度，历史动作仍只生效一次", "恢复全部查询通道后复验正常交接"),
    ("审计断档", "保留完整计划和已知提交的隔离副本", "移除一条目标流水后独立复核", "比较目标记录总数、提交序号和尝试引用", "缺失流水必须指出，不能给出全程合格", "恢复原始流水，再按同一操作集合核对"),
    ("重试层次叠加", "外层调度和客户端都有独立尝试上限", "让依赖持续不可用，分别开启单层和双层重试", "从接收方按原操作数实收次数，并查共同预算", "各层限额不能相乘突破任务总限额", "关闭重复重试责任并复验恢复后首笔调用"),
]

SOURCES = [
    ("Temporal · Activity 的幂等要求", "https://docs.temporal.io/activity-definition", "活动允许重试，核账须以外部操作的真实影响为准。"),
    ("GitHub · Temporal Python 重试策略", "https://github.com/temporalio/sdk-python/blob/main/temporalio/common.py", "检查尝试上限实际落在哪一层，重启前后的调用统一归回原操作。"),
    ("SQLite · 唯一性冲突的处理", "https://www.sqlite.org/lang_conflict.html", "以目标请求键约束复现重复请求被忽略的情形，另外检查原意图有无重复生效。"),
    ("AWS Builders’ Library · 迟到请求与请求标识", "https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/", "将键的作用域、保留期与原操作意图分开验证。"),
]

FAULTS = {
    "rekey": ("接管时重新分配 A 的请求键", "按新键查不到原提交，A 在目标端出现两次。"),
    "stale_owner": ("写入端仍接受前一代执行者", "旧进程先写入 B，总提交数正确但实际写入者已失权。"),
}


def simulate(fault):
    checkpoint = {"A": "a1", "B": "b1"}
    schedule = [["A", 1], ["A", 2], ["B", 1], ["B", 2]]
    control = [1, 2, 2, 2]
    trace = []
    db = sqlite3.connect(":memory:")
    try:
        db.execute("CREATE TABLE effects (seq INTEGER PRIMARY KEY, op TEXT, request TEXT UNIQUE)")
        for seq, (op, worker) in enumerate(schedule, 1):
            key = checkpoint[op]
            if seq == 2 and fault == "rekey":
                key = "a2"
            if worker != control[seq-1] and fault != "stale_owner":
                result = "denied"
            elif db.execute("SELECT seq FROM effects WHERE request=?", (key,)).fetchone():
                result = "reuse"
            else:
                with db:
                    db.execute("INSERT INTO effects VALUES (?,?,?)", (seq, op, key))
                result = "pending" if seq == 1 else "ack"
            trace.append([seq, op, worker, key, result])
        commits = [list(x) for x in db.execute("SELECT seq, op, request FROM effects ORDER BY seq")]
        total = db.execute("SELECT count(*) FROM effects").fetchone()[0]
        return {"checkpoint": checkpoint, "schedule": schedule, "authority": control,
                "attempts": trace, "commits": commits, "target_total": total}
    finally:
        db.close()


def assess(raw):
    from collections import Counter
    keys, plan, terms = raw["checkpoint"], raw["schedule"], raw["authority"]
    trace, commits = raw["attempts"], raw["commits"]
    if not keys or not plan or not commits or len(plan) != len(trace) or len(terms) != len(plan):
        raise ValueError("动作、尝试或执行权序列不完整")
    if raw["target_total"] != len(commits) or len({e[0] for e in commits}) != len(commits):
        raise ValueError("目标提交总数或序号不符")
    inserted = {seq: (op, key) for seq, op, key in commits}
    errors, visible = [], set()
    if not set(inserted).issubset(range(1, len(plan)+1)):
        raise ValueError("提交无对应尝试")
    for i, (seq, op, worker, key, result) in enumerate(trace, 1):
        if seq != i or [op, worker] != plan[i-1] or op not in keys:
            raise ValueError("尝试与派发序列不符")
        if key != keys[op]:
            errors.append(f"{op} 第 {i} 次派发使用了新键 {key}")
        if worker != terms[i-1]:
            if i in inserted or result != "denied":
                errors.append(f"{op} 序号 {i} 的第 {worker} 代已失权，仍获准")
        elif key in visible:
            if result != "reuse" or i in inserted:
                errors.append(f"{op} 序号 {i} 未复用原结果")
        elif i not in inserted or result != ("pending" if i == 1 else "ack"):
            errors.append(f"{op} 序号 {i} 的提交与回执不符")
        if i in inserted:
            if inserted[i] != (op, key):
                errors.append(f"目标提交 {i} 与尝试不一致")
            visible.add(key)
    counts = Counter(x[1] for x in commits)
    for op in keys:
        if counts[op] != 1:
            errors.append(f"{op} 实际生效 {counts[op]} 次，要求一次")
    return errors


STUDY = (
    "调度器只重试一次，目标端会收到几次请求",
    "用始终未成功的本地依赖，分别设置外层调度次数和每次调度可用的客户端尝试数，数字都含首次调用。内层用尽才向外返回失败。对照一份所有层共享的总预算，合成上限为 4 次。现场从目标端按根动作核对实收，先查清配置统计的是尝试次数还是附加重试次数。",
    ["调度与客户端上限（次）", "独立计数实收（次）", "共享总额实收（次）", "被及时阻止（次）"],
    "调度两次、客户端每次三次，目标共收到六次。共同预算只允许四次，第二次调度的首笔已经用完额度。若重启会重置计数，仍需把预算持久化再测。该对照未计入网络未送达或同时发出的请求。"
)


def measure():
    rows = []
    for outer, inner in ((1, 1), (1, 3), (2, 2), (2, 3), (3, 3)):
        def attempt(limit):
            sent = 0
            for _ in range(outer):
                for _ in range(inner):
                    if sent == limit:
                        return sent
                    sent += 1
            return sent
        unbounded, bounded = attempt(None), attempt(4)
        rows.append([f"{outer} × {inner}", unbounded, bounded, unbounded-bounded])
    return rows
