TITLE = "复现迟到写入，再排除把所有重试都关掉的修复"
GUIDE = [
    ("把事故缩到一个时间间隙", "先从目标流水找出实际多生效的操作，倒查调用端最后一次接收确认的时间。保留初态、原操作号、各次尝试号、目标提交号和回程中断点。将外部接收方替换为隔离目标，使用合成数据。禁止把真实历史请求直接送回原系统。"),
    ("两个超时，恢复动作相反", "实验在内存数据库中分别建立旧版与候选版的目标表。操作 a 第一次已经提交但确认丢失，第二次见到同一原操作应返回已完成。操作 b 第一次在提交前中断，第二次须完成首次实际写入。调用方都看到超时，只靠错误文本无法区分。\n\n旧实现以尝试号去重，a 会留下两条记录，b 一条。候选按原操作去重，a、b 各一条。再加一项直接成功的 c，确认基础路径没有受影响。"),
    ("让原缺陷和过度修复分别失败", "将去重键退回尝试号，观察同一操作的两份提交。再换成一律拒绝第二次尝试的策略，a 恰好只提交一次，b 却完全消失。只核对禁止重复那一条，后者会错误通过。复核程序从目标内容和提交次数判断，同时校验每次操作确实到达预定中断点。"),
    ("多久以后才允许关闭", "现场通过目标独立查询确认实际提交与主键，不以本地缓存命中作凭据。覆盖重试保留期内的迟到、重复投递和服务重启，查清查询暂不可用时的未决状态。无法证实首笔是否已写入时保持待核。"),
    ("把检查放回发布流程", "把脱敏初态和三条操作路径交给独立维护人，在旧制品上确认是预期断言失败，再用候选重跑。若故障不能稳定复现，保存触发频率和未覆盖的时序。关闭前让已知坏实现进入隔离门禁，查它确实阻断。内存库只复现顺序与去重语义，不证明跨节点并发安全。"),
]
ROUTE = [
    ("目标流水", "找出重复提交，反查原操作和确认丢失时点"),
    ("旧版复现", "分别切断提交前与提交后，保留首次偏差"),
    ("候选重跑", "重复已提交动作，同时补齐未提交动作"),
    ("独立复核", "检查内容与次数，正常任务消失同样退回"),
    ("持续回归", "确认旧版会被拦截，复位后检查目标无遗留"),
]
CASES = [
    ("提交后断回执", "隔离目标为空且可独立查询", "提交成功后仅丢弃调用回执，再送同一原操作", "取两次尝试及目标提交号", "两次调用只形成一项有效变化", "撤销中断，换原操作号复测"),
    ("提交前中断", "目标未见首笔，调用端已超时", "确认未生效后按规则再执行", "查目标内容与原操作关联", "合法动作恰好生效一次", "清理副本，复查正常调用"),
    ("相似操作", "两个独立操作内容相同", "分别送到同一资源", "核对独立操作号和两份目标回执", "不能因内容相同误吞第二项", "换内容再次对照"),
    ("同号异参", "已提交原操作，规则禁止更换参数", "沿用原编号但修改目标字段", "读取冲突处置及原状态", "拒绝冲突且不改写原结果", "恢复原参复验重复请求"),
    ("重启后再送", "目标已提交，执行端未记完成", "重建工作进程并恢复待处理项", "从恢复位置追到目标提交", "不能因本机缓存丢失再次写入", "排空队列，再验进程重建"),
    ("并行触发", "同一原操作的两条投递均已准备", "让两个消费者同时进入处理", "核对唯一约束、提交冲突及目标次数", "只允许一个生效，其余有明确去向", "恢复单路，保留竞争顺序再测"),
    ("查询不可用", "首笔效果未知且查询依赖可控", "在确认丢失后暂停查询", "取未决队列和写入流水", "不得盲发，待查询恢复才裁决", "恢复只读核对后清理未决"),
    ("断言误命中", "失效版可重复检出", "先在更早步骤制造无关环境错误", "对照首个失败位置和触发记录", "未到目标断言不能登记为检出", "恢复环境分别跑旧版与修复版"),
    ("门禁复发", "原故障已纳入必测清单", "在隔离候选中恢复旧去重方式", "取门禁结论与真实合并回执", "已知失效应阻止该候选继续", "重新构建修复版并全程回归"),
    ("去重记录过期", "隔离时钟可单步前进，目标流水独立长期保留", "同一操作在首次提交后第 4 和第 9 秒重送，改变去重保留期", "查缓存有效区间、每次命中与目标提交号", "恰好到期按合同处理，超过记忆范围不能默认为未提交", "恢复原时钟与配置，核实查询后再试首次未写入的路径"),
]
SOURCES = [
    ("AWS Builders’ Library · 迟到请求与幂等", "https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/", "区分调用意图与单次尝试，复核去重记忆的有效期。"),
    ("Hypothesis · 失败输入的固定回放", "https://hypothesis.readthedocs.io/en/latest/tutorial/replaying-failures.html", "长期回归保留明确的触发材料和相邻合法输入。"),
    ("GitHub · Hypothesis 失败重放实现", "https://github.com/HypothesisWorks/hypothesis/blob/master/hypothesis/src/hypothesis/core.py", "复现串有版本约束，另存可由他人理解的事件次序。"),
]
FAULTS = {
    "attempt_key": ("用每次尝试的编号识别重复", "a 的第二次执行重新写入，与旧版同样失效。"),
    "deny_all": ("拒绝所有第二次尝试", "b 在首次未提交后失去合法恢复机会，目标缺一项。"),
}


def schedule():
    return [["a", 1, "after"], ["a", 2, "normal"], ["b", 1, "before"],
            ["b", 2, "normal"], ["c", 1, "normal"]]


def simulate(fault):
    import sqlite3
    from contextlib import closing
    attempts, history = [], []
    for release in ("old", "new"):
        with closing(sqlite3.connect(":memory:")) as db:
            db.execute("CREATE TABLE changes (token TEXT UNIQUE, op TEXT, payload TEXT)")
            for op, seq, cut in schedule():
                token = op + str(seq) if release == "old" or fault == "attempt_key" else op
                if cut == "before":
                    response = "timeout"
                elif release == "new" and fault == "deny_all" and seq > 1:
                    response = "denied"
                else:
                    with db:
                        db.execute("INSERT OR IGNORE INTO changes VALUES (?,?,?)", (token, op, op.upper()))
                    response = "timeout" if cut == "after" else "ack"
                attempts.append([release, op, seq, cut, response])
            for row in db.execute("SELECT rowid, op, payload FROM changes ORDER BY rowid"):
                history.append([release, *row])
    return {"version": "replay-v1", "attempts": attempts, "history": history,
            "sizes": [sum(x[0] == v for x in history) for v in ("old", "new")]}


def assess(raw):
    from collections import Counter
    if raw["version"] != "replay-v1" or [x[:-1] for x in raw["attempts"]] != [
            [v, *s] for v in ("old", "new") for s in schedule()]:
        raise ValueError("未完整复现两版的中断次序")
    errors = []
    rows = raw["history"]
    if len(raw["sizes"]) != 2 or sum(raw["sizes"]) != len(rows):
        raise ValueError("目标读回数量与流水不符")
    for i, v in enumerate(("old", "new")):
        trace = [x for x in rows if x[0] == v]
        if [x[1] for x in trace] != list(range(1, raw["sizes"][i] + 1)):
            raise ValueError(f"{v} 提交序号缺失")
        counts = Counter((op, value) for _, _, op, value in trace)
        need = Counter({("a", "A"): 2 if v == "old" else 1, ("b", "B"): 1, ("c", "C"): 1})
        for key in sorted(set(counts) | set(need)):
            if counts[key] != need[key]:
                errors.append(f"{v} 原操作与内容 {key} 应有 {need[key]} 次，实际 {counts[key]} 次")
    for v, op, seq, cut, outcome in raw["attempts"]:
        if outcome != ("ack" if cut == "normal" else "timeout"):
            errors.append(f"{v} 操作 {op} 尝试 {seq} 实收 {outcome}")
    return errors


STUDY = (
    "最晚重送恰好碰到过期点",
    "同一操作在虚拟时间 0、4、9 秒到达。目标长期留存，去重记录从每次实际提交起计时，命中不续期，到截止点即失效。改变保留秒数，逐次查询再决定是否写入。现场从原操作与所有队列的时间线找最晚合法重送，还要核实清理粒度和重启后的保留行为。",
    ["保留期（秒）", "实际提交时点（秒）", "拦下重送（次）", "额外提交（次）"],
    "保留 3 秒导致三次写入，5 秒和 9 秒都会在第 9 秒再次写入。10 秒只覆盖了这组已知重送，不能推断更久的积压也安全。若队列允许无限期补送，要另设持久操作账或到期后先查目标，不能只调大缓存。命中续期的实现应按其规则复验。",
)


def measure():
    rows = []
    for ttl in (3, 5, 9, 10):
        expiry, commits, hits = None, [], 0
        for at in (0, 4, 9):
            if expiry is not None and at < expiry:
                hits += 1
                continue
            commits.append(at)
            expiry = at + ttl
        rows.append([str(ttl), "、".join(map(str, commits)), hits, len(commits)-1])
    return rows
