from math import comb

TITLE = "四轮里至少成功过一次，为什么长任务没有一项持续达标"
GUIDE = [
    ("让计划长度先于运行结果固定", "两项短任务各两步，两项长任务各四步，每题四轮。每步基础耗时 2 个虚拟秒，整轮期限为 8 秒，恰好到期仍合格。长任务 L1 在第二轮、L2 在第一和第三轮遇到第二步额外等待 5 秒。失败时实际只到第二步，仍归入原先的长任务组。"),
    ("一份逐步记录回答三个问题", "两项短任务均四轮成功，L1 成功三轮，L2 成功两轮。按轮次看是 13/16，按原任务看至少成功一次是 4/4，四轮全成是 2/4。长任务单独看，八轮有五轮成功，却没有哪一题四轮都成功。程序核验这些统计是否忠于原计划，正常轮允许出现故意安排的超时。"),
    ("任选两轮与固定两轮", "四轮中任选两轮有六种组合。L1 有三种全成，L2 仅一种，长任务的两轮全成比例平均是 1/3。若恰取前两轮，两题都各有一次超时，结果为零。使用组合估计前先确定要回答的问题，轮间状态持续变化时，随机抽取不能替代特定顺序的实测。"),
    ("别只看走到最后一步的任务", "长任务前两步共有八轮到达，第三、四步只有五轮到达。末步未出现失败并不能排除前三轮已经中止。现场记录每步首次进入、结束、重试、交接、实际终态和起始快照。把同一任务的多次调用留在原轮次下。"),
    ("何时允许继续", "以独立原题估计关键长度组的持续成功率下界，对照获批目标。两道长任务只够证明报表口径，无法支撑推广。恢复时先清空测试缓存，再用原初态复跑同一轮次和故障前后步骤，另开保留历史的实验核对真实跨轮状态。"),
]
ROUTE = [
    ("计划长度", "固定任务、四个轮号和初始快照"),
    ("逐步耗时", "记录实际到达和首个超期步骤"),
    ("归组", "早停任务仍归计划长度组"),
    ("可靠性", "区分曾成功、全成与随机两轮全成"),
    ("复验", "检查缓存残留，再用全新初态重复"),
]
CASES = [
    ("独立重置", "每轮要求相同的初始状态", "第一轮运行后重建第二轮工作区", "核对快照、缓存、凭据范围与起点", "后轮不能借用前轮成果", "清理状态再跑原任务"),
    ("长任务早停", "按计划深度预先分组", "在长流程的前段引入超期", "查原始分组和最后抵达步骤", "早停仍属于长任务失败", "解除延迟后复验全程"),
    ("恰好到期", "期限是否含边界已确认", "使最后一步分别在截止点及稍后结束", "读取调用端时钟和终态", "边界判定与合同一致", "恢复正常时延再测"),
    ("轮内重试", "每题轮号固定，允许有限重试", "同一轮中先失败再恢复", "核对尝试编号与所属轮", "重试不增加独立轮数或题数", "复位计数器并复跑"),
    ("缺轮", "保留原始轮次清单", "让一项结果未进入归档", "逐题比较计划与实际轮号", "缺轮不能当作成功或从分母消失", "补齐缺失记录，保留未采集原因"),
    ("组合抽取", "每题有完整的重复记录", "枚举同题内两轮的所有组合", "对照正确轮数与组合计数", "不能将跨题组合或首次两轮替代随机抽取", "固定抽取方法重算"),
    ("记忆累积", "隔离数据可保留跨轮记忆", "分别采用每轮清空与连续保留", "记录起始状态及后续步骤耗时", "两种执行协议各自出结果", "撤销测试记忆并核对清理"),
    ("末段选择偏差", "多条任务提前中止", "按每步记录进入与完成数", "核对最后一步分母和全程起始数", "不得用幸存轮次替代全程表现", "按原计划重新统计到达人数"),
    ("恢复后再中断", "任务已从检查点继续", "下一个依赖再次超时", "查已耗时间、剩余预算和实际动作", "恢复不能偷偷重置总时限", "清理环境后复查两个断点"),
    ("独立中断与共同中断", "隔离依赖能分别在单步或整轮不可用，预先冻结流程长度", "先逐步独立安排中断，再让一轮的所有步骤共享同一依赖状态", "按任务保留首次失败、到达数、共用依赖和全程成功", "相同单步边际风险不保证相同全程概率，需检查失败聚集", "解除中断，按原深度与依赖拓扑重验"),
]
SOURCES = [
    ("NIST · 串联系统可靠性", "https://www.itl.nist.gov/div898/handbook/apr/section1/apr182.htm", "只有步骤独立且任一步失效即中止时，才直接相乘各步边际成功概率。"),
    ("Anthropic · 智能体评估中的多轮可靠性", "https://www.anthropic.com/research/demystifying-evals-for-ai-agents", "按用途选择至少一次成功或多轮持续成功。"),
    ("GitHub · τ-bench 逐题计分", "https://github.com/sierra-research/tau-bench/blob/main/tau_bench/run.py", "用同一任务的成功轮数构建组合比例，最后按题汇总。"),
    ("NIST · 二项比例区间", "https://www.itl.nist.gov/div898/handbook/prc/section2/prc241.htm", "独立原题极少时不得用观测比例冒充可靠下界。"),
]
FAULTS = {
    "survivors": ("用实际抵达步数代替计划长度", "三个长任务失败轮被转入短组，长组剩下五轮全成功。"),
    "warm": ("后续轮次沿用成功轮的完成快照", "跳过原有慢步骤，掩盖 L1 的第二轮与 L2 的第三轮超期。"),
    "prefix": ("只取最初两轮代表全部组合", "L1 与 L2 的随机两轮持续成功比例都被报成零。"),
}


def plan():
    return [[key, n, k, 5 if k in slow else 0] for key, n, slow in
            (("S1", 2, []), ("S2", 2, []), ("L1", 4, [2]), ("L2", 4, [1, 3]))
            for k in range(1, 5)]


def simulate(fault):
    done, rows, scores = set(), [], []
    for key, size, turn, wait in plan():
        initial = size if fault == "warm" and key in done else 0
        ends, clock = [], 0
        for step in range(initial+1, size+1):
            clock += 2 + (wait if step == 2 else 0)
            ends.append(clock)
            if clock > 8:
                break
        ok = clock <= 8
        if ok:
            done.add(key)
        group = len(ends) if fault == "survivors" else size
        rows.append([key, turn, initial, ends, group, ok])
    for key in sorted(done):
        passed = [row[-1] for row in rows if row[0] == key]
        both = int(all(passed[:2])) if fault == "prefix" else comb(sum(passed), 2)/comb(len(passed), 2)
        scores.append([key, any(passed), all(passed), both])
    return {"version": "four-rounds", "plan": plan(), "runs": rows, "per_task": scores}


def assess(raw):
    from itertools import combinations
    if raw["version"] != "four-rounds" or raw["plan"] != plan():
        raise ValueError("计划修订或轮次不匹配")
    items = {(k, t): (start, ends, group, ok) for k, t, start, ends, group, ok in raw["runs"]}
    if len(raw["runs"]) != 16 or set(items) != {(k, t) for k, _, t, _ in plan()}:
        raise ValueError("应有十六个独立执行轮次")
    expected, errors = {}, []
    for key, size, turn, wait in plan():
        initial, ends, group, ok = items[key, turn]
        full = [2*i + (wait if i >= 2 else 0) for i in range(1, size+1)]
        target = [end for i, end in enumerate(full) if i == 0 or full[i-1] <= 8]
        if initial or group != size or ends != target or ok != (full[-1] <= 8):
            errors.append(f"{key} 第 {turn} 轮须从空状态进入 {size} 步组，预期各步截止 {target}，实得 {ends}、组 {group}")
        expected.setdefault(key, []).append(full[-1] <= 8)
    if len(raw["per_task"]) != 4 or {r[0] for r in raw["per_task"]} != set(expected):
        raise ValueError("缺少逐题报告")
    for key, once, always, pair in raw["per_task"]:
        mask = expected[key]
        fraction = sum(a and b for a, b in combinations(mask, 2))/6
        if [once, always, pair] != [any(mask), all(mask), fraction]:
            errors.append(f"{key} 应有 {sum(mask)} 次按时完成，随机两轮全成比例 {fraction:.3f}")
    return errors


STUDY = (
    "只有单步成功率，能推算整条流程吗",
    "另设无重试、任一步失败就停止的流程。每个步骤若单独测试都能有 98% 成功机会。第一种安排让各步独立，逐步把仍在运行的概率乘以 0.98。第二种安排让所有步骤依赖同一个整轮可用状态，五十个等可能状态中有一个会导致整轮不可用。现场按起始任务追踪共用依赖和中断位置，不能从末步幸存记录反推边际成功率。",
    ["计划长度（步）", "各步独立时全成（%）", "共用状态时全成（%）", "独立时预计执行（步）"],
    "十步全成在独立情形约为 81.71%，五十步时降到 36.42%。共用状态下两种长度均为 98%，失败集中在同一批轮次。预计执行步数包含遇错那一步。两种安排都只是对照，真实流程有恢复、并发或不同依赖时，先测各路径和共同故障，再按完整任务做验收。",
)


def measure():
    rows = []
    for steps in (1, 5, 10, 25, 50):
        alive, reached = 1.0, 0.0
        for _ in range(steps):
            reached += alive
            alive *= .98
        completed = sum(all(state != 0 for _ in range(steps)) for state in range(50))
        rows.append([str(steps), round(100*alive, 2), 100*completed/50, round(reached, 2)])
    return rows
