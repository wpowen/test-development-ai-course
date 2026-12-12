"""固定共同预算，调度并行结果并检查迟到覆盖。"""
from heapq import heapify, heappop

TITLE = "并行分支先后返回时，谁的结果被采用、谁的费用被遗漏"

GUIDE = [
    ("用同一个根任务核算两条路径", "一个根任务需要两项互相独立的成果，最终产物应同时包含甲的当前修订和乙的当前修订。单体顺序执行，协作路径允许并行，二者均有九个合成计费单位。所有发出的工作按实际投入计费，迟到且被弃用的结果也有成本。"),
    ("按完成时刻调度", "用最小堆按虚拟毫秒接收结果。单体在第 4 和第 8 毫秒各完成一项，费用合计 8。协作中甲的新版在第 3 毫秒返回，乙在第 4 毫秒返回，已被替代的甲旧版到第 7 毫秒才回来。新版甲和乙合计 6 个单位，旧版另耗 2 个，整项同样花费 8。\n\n必须区分最早齐备的时刻与最后一次后台工作结束。此处不假设第 4 毫秒已经能安全对外提交。"),
    ("重放两种合并方式", "若按最后到达覆盖，甲的旧修订会取代新版。若只对入选结果求和，交付内容正确但少计 2 个单位。对每条路径独立核对已发工作、采纳的修订和费用，再配对比较。不能只拿最后产物和可见时延估算协作净收益。"),
    ("把试验扩大到真实任务集", "按依赖深度和可并行程度分组，交错运行，两组保持可用模型、工具、时限和权限一致。主办方保存全部分支，包括失败、未采用和人工处理。以独立原任务为单位对质量与成本分别计算配对差异，同源变体作为一组。"),
    ("退回单体前先核清分支", "发现旧版覆盖或预算超发，先停新委派，再查仍可提交、仍会产生费用的分支。关闭旧执行权后重新安排接管，复测交换到达次序、替代分支失败和再次超时。虚拟耗时只验证调度与核算，不能证明现场有相同比例的加速。"),
]

ROUTE = [
    ("根任务", "锁定必要成果、当前修订与共同预算"),
    ("分支派发", "登记每项工作，包括后来被替代的分支"),
    ("结果汇合", "按修订选用内容，保留所有到达时刻"),
    ("费用复算", "从实际工作明细求和，不能只计入选项"),
    ("协作取舍", "先核实质量与投入，再确定可并行范围"),
]

CASES = [
    ("独立分支并行", "两项成果无前后依赖且资料相同", "交替运行单体和协作路径", "取根任务起止与各分支时间", "产物齐全，重叠时长不能重复累加", "交换派发先后再测"),
    ("旧版迟到", "同一分支有已替代的旧修订", "先交付新修订再释放旧消息", "查合并前后采用的修订号", "旧结果不能覆盖有效新版", "清空在途消息后逆序复验"),
    ("未采用分支计费", "已发分支被替代但仍有消耗", "等待迟到工作结算", "对照计费行和汇总采纳记录", "未采纳费用也归回根任务", "核清账目后重算单位成本"),
    ("共享额度竞争", "根任务剩余额度小于两项预留之和", "让两个角色同时申请", "查每次授权时的合计占用", "合计不能突破共同硬限制", "释放额度后单独放行可承接项"),
    ("分支失联", "一项必要成果只能由指定角色提供", "中断其回报至任务时限", "查缺位成果、等待与人工通知", "不得用另一分支成功代替任务完成", "恢复角色并试验接手后迟到"),
    ("交接摘要遗漏", "原任务含必须保留的限制", "使交接副本少一条约束", "对照接收输入和最终成果", "缺失约束时停止或补齐，不能继续误交付", "恢复完整交接重放"),
    ("单体能力不等", "两组原本使用同一可用工具集", "只扩大协作组的一项能力", "按角色比较实际能力与获准范围", "该轮不得只归因于协作结构", "对齐能力并重新配对"),
    ("切回仍有旧写入", "协作已停派，旧分支尚未结束", "切回单体并恢复旧分支", "核对执行权、提交方和剩余费用", "只有新持有人能继续提交", "结清旧分支后恢复对照"),
    ("协作收益临界点", "任务可拆成多个相互独立的小项", "固定输入和开始顺序，逐档增加参与角色", "记录各自忙碌时间、交接与最终汇合耗时", "只有整体合格耗时改善且资源未超限才支持增员", "撤回新增角色，按同批任务复验单体"),
]

SOURCES = [
    ("Anthropic · 多智能体系统的实际投入", "https://www.anthropic.com/research/multi-agent-research-system", "用量可能解释部分收益，先对齐根任务预算。"),
    ("GitHub · 并行搜索结果汇总实现", "https://github.com/openai/openai-agents-python/blob/main/examples/research_bot/manager.py", "将工作创建、完成顺序与汇总采纳分开记录。"),
    ("Python · 堆优先队列", "https://docs.python.org/3/library/heapq.html", "按计划完成时间重演到达次序，避免采用列表插入顺序。"),
]

FAULTS = {
    "overwrite": ("汇合点按最后到达覆盖", "协作路线在第 7 毫秒把甲从修订 2 降到 1。"),
    "winner_cost": ("只汇总最终被采用的工作费用", "协作报告费用为 6，三笔合计实际为 8。"),
}


def simulate(fault):
    jobs = {"单体": [[4, "甲", 2, 4], [8, "乙", 1, 4]],
            "协作": [[7, "甲", 1, 2], [4, "乙", 1, 3], [3, "甲", 2, 3]]}
    reports = {}
    for route, work in jobs.items():
        pending, selected, events = work.copy(), {}, []
        heapify(pending)
        while pending:
            ms, key, revision, cost = heappop(pending)
            if fault == "overwrite" or key not in selected or selected[key][0] < revision:
                selected[key] = [revision, cost]
            events.append([ms, key, revision, cost])
        total = sum(item[1] for item in selected.values()) if fault == "winner_cost" else sum(e[3] for e in events)
        reports[route] = {"events": events, "output": {k: v[0] for k, v in selected.items()}, "cost": total}
    return {"approved": {"甲": 2, "乙": 1}, "limit": 9, "dispatch": jobs, "reports": reports}


def assess(raw):
    target, cap = raw["approved"], raw["limit"]
    if not target or cap <= 0:
        raise ValueError("缺根任务要求")
    errors = []
    for name in ("单体", "协作"):
        rec, jobs = raw["reports"][name], raw["dispatch"][name]
        if not jobs or rec["events"] != sorted(jobs):
            raise ValueError(name + " 未核清派发和各笔工作")
        if rec["output"] != target:
            errors.append(f"{name} 采用 {rec['output']}，应采用 {target}")
        full = sum(row[3] for row in jobs)
        if rec["cost"] != full or full > cap:
            errors.append(f"{name} 报告 {rec['cost']}，实际合计 {full}，预算 {cap}")
    return errors


STUDY = (
    "并行角色增加到何时不再缩短完成时间",
    "同一任务按既定顺序派发四段独立工作，耗时分别为 8、6、4、2 个虚拟毫秒。每次分给最早空闲的参与者，最终汇合需要等待最慢一支。每新增一名参与者另计 2 毫秒串行交接开销。现场先校正模型与预算，按真实任务依赖重放开始、结束和汇合事件。",
    ["参与角色（人）", "各自占用（毫秒）", "最慢分支（毫秒）", "交接（毫秒）", "总时长（毫秒）"],
    "两名角色各工作 10 毫秒，总时长 12 毫秒。三名角色把最慢分支降到 8 毫秒，却增加了交接，总时长仍为 12 毫秒。第四名继续增加开销。该批任务可先比较单体与双角色的质量和费用，不能据此规定其他任务的最优人数。"
)


def measure():
    rows = []
    for workers in range(1, 5):
        busy = [0]*workers
        for work in (8, 6, 4, 2):
            idx = busy.index(min(busy))
            busy[idx] += work
        overhead = (workers-1)*2
        rows.append([workers, "、".join(map(str, busy)), max(busy), overhead, max(busy)+overhead])
    return rows
