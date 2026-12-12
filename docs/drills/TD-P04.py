"""按任务前置关系和独占资源重建实际可执行窗口。"""

from graphlib import TopologicalSorter
from itertools import combinations

TITLE = "测试已经结束，下一组为什么还拿不到设备"

GUIDE = [
    ("先问哪些故障只有这台设备能看见",
     "把准备排期的检查写成触发条件、真实依赖和独立观察点。纯规则可以先在组件内测。若检查的价值来自设备上的权限、路由或状态恢复，模拟返回正确也不能替代这条路径。缩短窗口时先删除证明确实重复的动作，保留上层独有检查。"),
    ("排队时间由两条约束共同决定",
     "从执行平台导出依赖关系，从设备管理端读取领取和归还时刻。准备环境就占用设备，测试进程结束后仍可能在导出日志或清理数据。对独占资源，下一项最早开始时间是前置全部结束与设备实际可用这两个时刻的较晚者。\n\n"
     "实验用整数分钟表示相对时间，依赖图先排规则检查，再让集成和入口检查竞争同一个设备，结果齐全后才能复核。准备、运行和清理按连续区间计算，恰好在归还时接手不产生重叠。它验证排期可行性，不寻找最短排程。"),
    ("进程退出和归还相差四分钟",
     "规则检查用 6 分钟。集成占用 2 分钟准备、10 分钟测试和 4 分钟清理，从第 6 分钟持续到第 22 分钟。入口再占 12 分钟，复核用 4 分钟，最早第 38 分钟结束。若按测试退出时刻交出设备，入口第 18 分钟就开始，恰好与清理冲突 4 分钟。\n\n"
     "窗口共 48 分钟，其中 10 分钟留给恢复和复验。另一项试验让集成实际多运行 4 分钟。虽然没有争用，复核却到第 42 分钟才结束。最后 6 分钟不足以执行获准的恢复方案。"),
    ("流水线互斥范围要覆盖真正持有设备的任务",
     "以 GitLab 的资源组为例，若上游作业只触发下游流水线，检查触发作业是否等待下游完成。对照上游释放资源组的时间、下游清理退出和设备管理平台的归还事件。若平台已放行下一项，设备仍被下游使用，延长预估时长不能修补互斥范围。\n\n"
     "在隔离执行器上让下游停在清理阶段，再提交第二个申请。第二项应等待归还。若改由父流程持锁并等待子流程，先排除子流程也在等待同一把锁的情形，避免双方互相等待。"),
    ("现场估计不能只用历史平均数",
     "按设备、并行数和数据规模抽取近期相同任务的准备与归还记录，注意取消、重装和失败后的额外占用。保留同一批次内共同发生的延迟，按实际批次回放，不要把各阶段彼此无关的极慢值随意相加。复测预留由必须重跑的检查和恢复步骤决定。"),
    ("延迟发生后重新决定范围",
     "资源未归还时阻止下一项接手。重新计算剩余任务能否在决策时点前完成，必要时调入已验证的独立设备。不能用替身顶替唯一的真实观察点。恢复后先核对积压任务没有被重复调度，再重放一次延迟与相邻正常路径。未消除的缺口交发布负责人决定缩小范围或延期。"),
]

ROUTE = [
    ("风险清单", "标出不能下移的入口和依赖"),
    ("任务前置", "等必要产物实际就绪"),
    ("资源记录", "从准备占用到清理归还，重叠则重排"),
    ("最晚结束", "扣除恢复预留，超窗则缩范围或延期"),
    ("重排复验", "重放延迟并核对未丢失必测项"),
]

CASES = [
    ("可下移的规则检查", "上下两层各有一条同目标断言", "在隔离规则中引入同一偏差", "两层命中位置与维护工时", "仅触发点和观察对象一致才能考虑合并", "移除偏差后复验两层"),
    ("真实入口独有错误", "下层使用可控替身", "在隔离入口改为过期配置", "设备读回与组件测试记录", "下层仍通过时保留实际入口检查", "恢复配置复测关键路径"),
    ("前置产物迟到", "检查依赖已签认的构建", "延迟工件可下载时刻", "调度和执行器实际领取记录", "未取得指定工件前不能开跑", "恢复供应并复核检出版本"),
    ("清理未完成", "两组共用一台独占设备", "延长首组清理，保持测试用时不变", "设备归还与下一组领取时间", "前一组释放前不得接手", "解除延迟后核实初态无残留"),
    ("恰好交接", "资源独占区间约定为左闭右开", "在释放确认时调度下一项", "同一时间轴上的释放和领取顺序", "允许无重叠交接，不能提前占用", "重排到释放前一刻复核拒绝"),
    ("独立资源并行", "两套设备均验证通过", "移走共享依赖后同时调度", "实际占用设备和后台共享服务", "允许并行，不能发生隐藏的数据争用", "分别归还并清点资产"),
    ("挤占恢复时间", "已演练恢复并留足窗口", "让关键路径多运行一个可测时段", "最后必测完成时刻与剩余窗口", "不足时重作决定，不直接删除恢复步骤", "撤除延迟后重算"),
    ("缺归还记录", "任务页已显示完成", "从排期副本删去资源释放凭证", "设备独立台账及调度状态", "不能按作业退出推定资源可用", "补回归还原件并核对下一任务"),
    ("下游仍占有设备", "资源由触发作业申请，下游实际负责清理", "暂停下游清理，同时让另一批申请同一设备", "上下游任务状态、资源组释放和设备归还时刻", "后批须等到真实归还，父子任务不能因互相等待而卡住", "撤去暂停，确认两批都能顺序退出"),
    ("取消后接续", "设备正在准备且另有等待项", "取消当前作业并中断清理一次", "清理重启日志和后续领取记录", "实际归还后只恢复一次等待任务", "清除中断条件并重跑完整排期"),
]

SOURCES = [
    ("GitLab · 资源组互斥", "https://docs.gitlab.com/ci/resource_groups/", "将独占资源的占用窗口与作业依赖分开验证。"),
    ("Python · 拓扑排序", "https://docs.python.org/3/library/graphlib.html", "只用拓扑次序处理先后约束，资源是否冲突另做区间检查。"),
    ("CPython · 前置关系实现", "https://github.com/python/cpython/blob/main/Lib/graphlib.py", "核对节点与前置任务的方向，避免把后继当成依赖。"),
]

FAULTS = {
    "exit_release": ("把测试进程退出当成设备归还", "两项设备检查有四分钟重叠，排期表提前结束。"),
    "slow_integration": ("把集成运行段从十分钟延长到十四分钟", "复核到第 42 分钟结束，侵占四分钟恢复时间。"),
}


def _jobs():
    return [
        {"task": "规则", "needs": [], "resource": "cpu", "minutes": [0, 6, 0]},
        {"task": "集成", "needs": ["规则"], "resource": "设备", "minutes": [2, 10, 4]},
        {"task": "入口", "needs": ["规则"], "resource": "设备", "minutes": [1, 9, 2]},
        {"task": "复核", "needs": ["集成", "入口"], "resource": "审核", "minutes": [0, 4, 0]},
    ]


def simulate(fault):
    jobs = _jobs()
    graph = TopologicalSorter({j["task"]: j["needs"] for j in jobs})
    index = {j["task"]: j for j in jobs}
    done, free, log = {}, {}, []
    for key in graph.static_order():
        job = index[key]
        device = job["resource"]
        start = max([free.get(device, 0)] + [done[n] for n in job["needs"]])
        prep, length, clean = job["minutes"]
        if fault == "slow_integration" and key == "集成":
            length += 4
        exit_at = start + prep + length
        done[key] = exit_at + clean
        free[device] = exit_at if fault == "exit_release" else done[key]
        log.append({"task": key, "start": start, "exit": exit_at, "release": done[key]})
    return {"jobs": jobs, "window": 48, "reserve": 10, "times": log}


def assess(raw):
    if raw["jobs"] != _jobs() or (raw["window"], raw["reserve"]) != (48, 10):
        raise ValueError("任务或窗口与原排期不符")
    times = {x["task"]: x for x in raw["times"]}
    if len(times) != len(raw["times"]) or set(times) != {j["task"] for j in raw["jobs"]}:
        raise ValueError("占用记录缺失或重复")
    issues = []
    for job in raw["jobs"]:
        row = times[job["task"]]
        if not 0 <= row["start"] < row["exit"] <= row["release"]:
            raise ValueError("占用时刻不可用")
        prep, length, clean = job["minutes"]
        if row["exit"] - row["start"] < prep + length or row["release"] - row["exit"] < clean:
            issues.append(job["task"] + " 的实际占用不足以完成准备、运行和清理")
        if any(row["start"] < times[n]["release"] for n in job["needs"]):
            issues.append(job["task"] + " 在前置完成前启动")
    for a, b in combinations(raw["jobs"], 2):
        if a["resource"] != b["resource"]:
            continue
        x, y = times[a["task"]], times[b["task"]]
        overlap = min(x["release"], y["release"]) - max(x["start"], y["start"])
        if overlap > 0:
            issues.append(f'{a["task"]} 与 {b["task"]} 争用{a["resource"]} {overlap} 分钟')
    left = raw["window"] - max(x["release"] for x in times.values())
    if left < raw["reserve"]:
        issues.append(f'复测恢复只剩 {left} 分钟，缺 {raw["reserve"] - left} 分钟')
    return issues


STUDY = (
    "调一台备用设备究竟能提前几分钟",
    "沿用规则、集成、入口和复核四项实测段长。规则结束后才可开始准备备用设备，准备期间主设备立即执行集成。比较让入口排在主设备之后、等备用设备就绪后独立执行两种安排，复核都要等两项归还。将备用设备额外准备时间从 0 调至 20 分钟。现场需先证明两台设备能独立访问资源、观察点等价，并把镜像同步和环境确认算入准备。",
    ["额外准备（分钟）", "单台结束（第几分钟）", "双台结束（第几分钟）", "提前量（分钟）", "双台扣除预留后余量（分钟）"],
    "额外准备不超过 4 分钟时，入口仍能在集成结束前归还，两台设备第 26 分钟即可完成复核。准备增加到 16 分钟时，双台和单台都在第 38 分钟结束。再多 4 分钟，等待备用设备反而侵占恢复预留。此时可在主设备归还时改回串行。表中假定备用准备不占用主设备或审核人，若共享工位或同一操作者，还要把抢占时间计入。",
)


def measure():
    duration = {row["task"]: sum(row["minutes"]) for row in _jobs()}
    main_free = duration["规则"] + duration["集成"]
    serial = main_free + duration["入口"] + duration["复核"]
    rows = []
    for provision in range(0, 21, 4):
        backup_free = duration["规则"] + provision + duration["入口"]
        dual = max(main_free, backup_free) + duration["复核"]
        rows.append([provision, serial, dual, serial - dual, 48 - 10 - dual])
    return rows


CASES.append(("备用设备到场过晚", "两台设备均通过观察点等价性检查，已列明恢复预留", "分别让备用设备在主设备归还前后就绪，比较实际完成与临时改回串行", "两台领用、镜像同步、归还与复核时刻", "按全流程比较提前量，不能以多一台设备推断必然缩短窗口", "撤销备用预约或恢复原分派，排除同一任务重复启动"))
