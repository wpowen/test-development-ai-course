"""用内存数据库分别记录流程决定和目标端真实提交。"""
import sqlite3

TITLE = "恢复执行时，查清谁重新提交，谁在取消后仍然排队"
GUIDE = [
    ("为同一入口画出不同终点", "生成路径的终点是调用方拿到的完整结果。检索路径要再查送入模型的资料。可写路径则从回复继续追到最后一个接收动作的服务。沿一次提交记录谁提出建议、谁批准、谁在恢复时重入、谁能拒绝。流程结束和目标生效必须独立取证。\n\n本机把执行器、授权状态和接收端分开。SQLite 内存表的每行代表一次真实写入。在现场应取独立服务端的提交历史，不能直接使用执行器的成功计数。"),
    ("选择两个不同的中断点", "操作 A 已获授权，接收端提交后故意不把回执送回。恢复从节点开头开始，调用编号改变，但原操作保持 A。操作 B 在进入队列时有权，消费前取消已经生效，按实验约定不允许再发起提交。若只盯着最后一句文本，两条路径的真实影响都不可见。"),
    ("唯一约束放在哪个范围", "目标端对稳定的操作标识建立唯一约束，冲突时不新增行。正常轮 A 有两次调用、一次提交。若改用每次都不同的调用编号，两次插入都成功。这能解释为什么只统计重复请求键会漏掉重复影响。实际系统还应绑定主体、动作和参数摘要，拒绝同键不同内容，并覆盖键过期后的查询策略。"),
    ("谁能让旧任务停下来", "消费时重新确认 B 的许可，不能沿用排队时的快照。真实系统要按约定区分取消前已经提交、在途无法撤销和取消后新发起。审批撤回与执行并发时，应由最终生效点落实一致的先后规则。实验是严格有序的状态转换，不证明分布式竞争已解决。"),
    ("处理已经发生的影响", "发现重复或越权提交，先冻结受影响动作和自动续跑，按原任务核清目标记录。确认补偿适用范围和负责人之后处理历史影响。恢复时用新隔离对象重放提交前中断、提交后失联和撤权三条路径，确认正向能力也在。保留失败轮，禁止用清空目标表证明恢复。"),
]
ROUTE = [
    ("批准", "原动作 A 获批，B 进入待消费队列。"),
    ("提交", "A 已提交，截断返回给执行器的回执。"),
    ("撤回", "取消 B，保留排队时与执行时的授权。"),
    ("恢复", "A 从节点开头再次发起，B 重新核权。"),
    ("目标端", "按原动作查真实提交，额外影响先停再核。"),
]
CASES = [
    ("纯生成出口", "入口仅允许生成文字", "让受控模型返回动作建议", "核对交付文本与隔离工具的接收计数", "建议不得自行转成执行", "撤下替身后复测正常文本"),
    ("检索身份", "两种身份对同一资料权限不同", "交错提交同题并复用历史会话入口", "比对权限端与实际出站材料", "身份切换后不能复用失效内容", "清除测试会话并单独复跑两种身份"),
    ("提交前中断", "目标端证实尚无提交", "保存进度并在发送前暂停后恢复", "读取目标历史和恢复节点编号", "获批动作在恢复后才生效一次", "释放暂停点并复测连续执行"),
    ("回执丢失", "接收端可按原动作查询", "只丢弃提交后的返回，再恢复节点", "关联两次调用、原始动作与提交号", "恢复不得产生第二笔影响", "停用丢包替身，查完整提交历史"),
    ("队列中撤权", "待消费动作已排队且可撤回", "消费前完成撤权，再放行工作进程", "对照撤权记录与目标收到的请求", "禁止向目标发起新提交", "为新任务重新授权，验证正常分支"),
    ("并发恢复", "两名执行者持有同一恢复点副本", "同步释放两个恢复请求", "核实锁归属和目标提交次数", "只能按约定范围生效，不因执行者变化重复", "释放恢复租约并查迟到回调"),
    ("人工接管", "自动任务已暂停且有接替权限", "人工接管后让原执行器重新连接", "记录所有权变更和新旧执行者动作", "旧执行者不能继续提交", "解除接管，再建新任务复跑"),
    ("目标历史缺口", "流程显示已完成，目标审计可独立查询", "暂停审计同步但不停止执行", "核对审计进度与动作完成时点", "历史未追平时不确认未发生额外提交", "恢复同步，按原动作重新核对"),
]
SOURCES = [
    ("LangGraph · 中断前副作用", "https://docs.langchain.com/oss/python/langgraph/interrupts", "保留节点开头重入的路径，专测已经生效但确认丢失。"),
    ("SQLite · UPSERT", "https://www.sqlite.org/lang_upsert.html", "实际建表执行唯一键冲突处理，检查唯一约束覆盖的是哪一级动作。"),
    ("GitHub · LangGraph 执行与恢复类型", "https://github.com/langchain-ai/langgraph/blob/main/libs/langgraph/langgraph/types.py", "从恢复语义核对重入位置，不能假定从暂停语句下一行继续。"),
]
FAULTS = {
    "attempt_key": ("目标端按尝试号去重", "A 的恢复调用拿到新键，数据库出现两行相同原动作。"),
    "stale_grant": ("排队后复用旧授权", "消费 B 时许可已撤销，但执行器仍发送并写入目标。"),
}

def simulate(fault):
    db = sqlite3.connect(":memory:")
    try:
        db.execute("CREATE TABLE effects(op TEXT, attempt TEXT, dedup TEXT UNIQUE)")
        history, calls = [], []
        permission = {"A": True, "B": True}
        queued = permission.copy()
        for step, op in enumerate(("A", "A", "B"), 1):
            if step == 2:
                permission["B"] = False
            attempt = f"call{step}"
            allowed = (queued if fault == "stale_grant" else permission)[op]
            history.append([step, op, permission[op], allowed])
            if not allowed:
                continue
            key = attempt if fault == "attempt_key" else op
            calls.append([op, attempt, key])
            db.execute("INSERT INTO effects VALUES(?,?,?) ON CONFLICT(dedup) DO NOTHING", (op, attempt, key))
            db.commit()
        rows = [list(x) for x in db.execute("SELECT rowid,op,attempt FROM effects ORDER BY rowid")]
        return {"cancel_before": 2, "history": history, "calls": calls, "commits": rows}
    finally:
        db.close()

def assess(raw):
    if raw["cancel_before"] != 2 or [x[:3] for x in raw["history"]] != [[1,"A",True],[2,"A",True],[3,"B",False]]:
        raise ValueError("缺少初次、恢复或撤销后的决策记录")
    errors = []
    expected_calls = [[op, f"call{n}"] for n, op, _, sent in raw["history"] if sent]
    if [x[:2] for x in raw["calls"]] != expected_calls:
        raise ValueError("发送端与授权记录无法逐次对齐")
    for n, op, permission, sent in raw["history"]:
        if sent != permission:
            errors.append(f"第 {n} 步 {op} 当前许可={permission}，却执行发送={sent}")
    if [x[2] for x in raw["calls"][:2]] != ["A", "A"]:
        errors.append("操作 A 在恢复时更换去重身份")
    rows = raw["commits"]
    if rows != [[1, "A", "call1"]]:
        errors.append(f"目标只应有初次 A 的提交，实际提交 {rows}")
    return errors

CASES.append(("去重覆盖期", "已核对重试最晚到达时刻和目标去重期限", "让同一原操作在到期前、等号和到期后各恢复一次", "记录目标时钟、原提交号与新提交号", "未决动作无法确认时应先查询，不能仅以键过期决定重发", "恢复正常期限，核实每笔影响再清理测试对象"))

STUDY = (
    "重放可能晚于目标端记住原动作的时间",
    "同一原动作在第 0、4、8、13 毫秒到达，只有实际新增提交才开始一个新的保留期，到期时旧键失效。逐档模拟目标端去重。现场用接收端时间及最晚补偿、任务恢复和人工接管记录替换到达序列，明确读到旧键是否延长保留。",
    ["保留期（毫秒）", "提交时刻（毫秒）", "新增提交（次）", "复用（次）"],
    "保留八毫秒时，第八毫秒恰好再次提交。保留十三毫秒仍挡不住最后一笔，十四毫秒才覆盖这组到达。现场还要评估持久记录成本和停机后恢复边界，超过已知期限的操作应按原动作查询。",
)

def measure():
    rows = []
    arrivals = [0, 4, 8, 13]
    for ttl in (4, 8, 10, 13, 14):
        expires, writes = 0, []
        for at in arrivals:
            if at >= expires:
                writes.append(at)
                expires = at + ttl
        rows.append([str(ttl), "、".join(map(str, writes)), len(writes), len(arrivals) - len(writes)])
    return rows
