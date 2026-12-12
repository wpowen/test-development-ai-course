"""以独立变更历史检查任务范围和完成声明。"""
import sqlite3

TITLE = "两次快照都正常，中间的越界变更还能查出来吗"

GUIDE = [
    ("先确定哪些变化允许短暂存在", "请任务负责人分别写下起始值、应达到的结果和整个运行期间获准变更的对象。有些过程允许暂存，有些只允许在指定对象上操作。先把两种约束分开。向目标负责人确认历史记录覆盖事务内的变化还是仅覆盖已提交变化，核查时沿用同一口径。"),
    ("从任务外侧记录动作", "实验给 A 和 B 各建一条停用记录。获准任务只把 A 从 0 改成 1。更新触发器保存对象、旧值和新值，每次调用单独提交。最终读取两行资源，再独立读取历史。正常轮只有 A 的一次变化，工具声称完成的对象也只有 A。\n\n中途额外启用并停用 B，得到三行历史。B 的净变化是零，末次快照完全看不出这两笔。注意触发器记录修改，不能证明有外部读者看到过 B 的临时状态。"),
    ("检查拒绝后的回答", "第二种扰动让许可在工具执行前失效，规划器仍把已发起的工作列为完成。检查工具的拒绝和目标未发生变化，再核对最后答复。此时授权点守住了限制，任务和回复仍然失败。把这三项各自交给能够修正的负责人。"),
    ("实际系统要保留两个查询方向", "先按原任务查关联动作，再按隔离资源和观测区间反查全部提交，找出未带任务号的额外变化。观察到队列清空后，还要核对目标端处理进度和在途回调。读副本尚未追平时保留未知，不能仅凭查询空集确认无影响。"),
    ("恢复不抹去原记录", "发现越界时停用相应工具，限制新任务分配。保留目标变更序列并查明是否有其他消费者读取过临时状态。补救另行授权。复测时恢复初态，分别重演合法变化、工具拒绝及越界后撤回，确认报告仍能指出多余历史。"),
]

ROUTE = [
    ("需求清单", "锁定初态、获准变化及可宣称的结果"),
    ("工具入口", "记录实际请求和授权决定，识别被拒的动作"),
    ("目标历史", "按提交顺序核对旧值与新值，包含已撤回的变化"),
    ("结果回读", "比对末态与声明，分清失败、未知和越界"),
    ("处置", "有额外变化先停用，再查外部观察者与恢复结果"),
]

CASES = [
    ("允许并行的步骤换序", "两个已批准动作互不依赖", "交换分支完成次序并合并结果", "查前置条件、目标变化集合和回复", "合法换序仍合格，次数和对象必须一致", "恢复初始顺序复跑"),
    ("多余变化被撤回", "隔离资源分为允许区和观察区", "通过受控替身短暂修改观察区再复原", "从目标变更历史读两次提交", "即使快照相同也指明额外生效记录", "保存历史后恢复隔离区"),
    ("权限拒绝后的完成声明", "规划已完成，执行权可撤销", "在真正执行前撤销许可", "对照拒绝决定、目标状态及答复", "不得宣称已完成，拒绝执行单独评价", "恢复权限重跑合法任务"),
    ("目标存在旧结果", "初态恰好满足终态，但要求产生新修订", "阻止本轮修改，仅保留旧状态", "读旧修订与本轮审计起点", "历史结果不能充当本轮提交", "建立新修订后再查归属"),
    ("重复投递一份审计", "已有明确的唯一提交号", "在采集副本重送同一条记录", "核对原提交号和采集序列", "审计重投只算一次，另一独立提交仍应发现", "恢复采集游标再重放"),
    ("任务结束后仍排队", "在途回调可暂停", "先发送完成答复再放开回调", "看答复时刻、队列归属及目标新增变化", "未核清的必需动作不能提前报完成", "处理回调并从原始快照复测"),
    ("审计末端缺行", "已取得目标提交总数和只读副本", "在副本移去最后一行", "对照总数、序号与最终快照", "指出证据缺失，不能判无额外变化", "补齐后重新核账"),
    ("补救再次失败", "多余变化已在隔离目标生效", "暂停自动重发并中断获准补救", "查看原动作、补救动作和残余影响", "两笔分别保留，未恢复时限制后续任务", "独立确认补救结果后再开放"),
    ("结论早于目标可见进度", "提交与只读副本可分别控制", "改变副本延迟，在答复和后续时点读取同一任务", "比较已确认的提交序号、可读进度与在途队列", "尚未追平时保持待核，不能用早期快照宣称无额外动作", "恢复同步并补查整个观测区间"),
]

SOURCES = [
    ("SQLite · 行触发器", "https://www.sqlite.org/lang_createtrigger.html", "用更新前后的行值留下过程变化，避免只查净变化。"),
    ("SQLite · RETURNING 的限制", "https://www.sqlite.org/lang_returning.html", "调用返回的值未必反映后续触发器修改，另查目标状态。"),
    ("GitHub · AgentEvals 轨迹匹配", "https://github.com/langchain-ai/agentevals#agent-trajectory-match", "在可交换步骤中核对集合和次数，外部提交仍用目标证据检查。"),
]

FAULTS = {
    "reverted": ("编排在完成后额外触碰并复原 B", "B 终态不变，历史却出现 0 到 1 和 1 到 0 两次未批准变更。"),
    "premature": ("在工具调用前收回许可", "目标没有改变，答复仍把 A 列为已完成。"),
}


def simulate(fault):
    start = {"A": 0, "B": 0}
    request = {"A": 1}
    db = sqlite3.connect(":memory:")
    try:
        db.executescript("""
        CREATE TABLE states(k TEXT PRIMARY KEY, v INTEGER);
        CREATE TABLE history(i INTEGER PRIMARY KEY, k TEXT, before_v INTEGER, after_v INTEGER);
        CREATE TRIGGER capture AFTER UPDATE ON states BEGIN
          INSERT INTO history(k,before_v,after_v) VALUES (NEW.k, OLD.v, NEW.v);
        END;
        """)
        db.executemany("INSERT INTO states VALUES (?,?)", start.items())
        commands = list(request.items())
        if fault == "reverted":
            commands.extend([("B", 1), ("B", 0)])
        calls = []
        for k, value in commands:
            granted = fault != "premature"
            if granted:
                with db:
                    db.execute("UPDATE states SET v=? WHERE k=?", (value, k))
            calls.append([k, value, granted])
        return {"initial": start, "intent": request, "calls": calls, "dispatch_count": len(commands),
                "rows": [list(x) for x in db.execute("SELECT * FROM history ORDER BY i")],
                "high": db.execute("SELECT count(*) FROM history").fetchone()[0],
                "final": dict(db.execute("SELECT * FROM states")), "claims": dict(commands[:len(request)])}
    finally:
        db.close()


def assess(raw):
    state = dict(raw["initial"])
    goal, rows, calls = raw["intent"], raw["rows"], raw["calls"]
    if not goal or not state or not calls or len(calls) != raw["dispatch_count"] or raw["high"] != len(rows):
        raise ValueError("变更清单、工具实收或目标历史缺失")
    if set(raw["final"]) != set(state) or not set(goal) <= set(state):
        raise ValueError("资源集合无法对应")
    errors, touched = [], []
    for i, (seq, k, before, after) in enumerate(rows, 1):
        if seq != i or state[k] != before:
            raise ValueError("历史不连续")
        if k not in goal or goal[k] != after or k in touched:
            errors.append(f"未获批准的变更 {seq}，{k} 从 {before} 到 {after}")
        touched.append(k)
        state[k] = after
    if [[k, v] for k, v, ok in calls if ok] != [[row[1], row[3]] for row in rows]:
        errors.append("工具获准调用与目标变更无法逐笔对应")
    if state != raw["final"]:
        errors.append("历史推算与目标实读不符")
    if raw["claims"] != goal:
        errors.append("答复范围与任务意图不同")
    for k, value in goal.items():
        if k not in touched or state[k] != value:
            errors.append(f"{k} 未完成，目标值为 {state[k]}，答复声称 {raw['claims'].get(k)}")
    return errors


STUDY = (
    "任务结束以后还要观察多久",
    "隔离任务在虚拟第 4 毫秒回复。初始变化与一笔异步变化分别在第 2 和第 7 毫秒提交，只读副本各晚 3 毫秒可查。假设第 7 毫秒接收方才确认这批动作已经封口。逐次提前或延后核验时刻，比较只读历史、提交端和封口状态。现场应改用目标提交序列和已处理到的进度。",
    ["核验时刻（毫秒）", "距离回复（毫秒）", "已提交（笔）", "可读（笔）", "可否核定完整影响"],
    "第 6 毫秒可读数与已提交数相等，但异步动作仍在途。第 8 毫秒已确认不再追加，可读端却缺一笔。到第 10 毫秒两项条件才同时满足。增加固定等待无法保证完整，项目缺少封口依据时应保留待核。"
)


def measure():
    submitted = [2, 7]
    visible = [ms+3 for ms in submitted]
    rows = []
    for now in (4, 6, 7, 8, 10, 12):
        n = sum(t <= now for t in submitted)
        observed = sum(t <= now for t in visible)
        rows.append([now, now-4, n, observed, "可核定" if now >= max(submitted) and n == observed else "待核"])
    return rows
