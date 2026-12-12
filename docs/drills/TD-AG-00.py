"""从目标读回反查多出口的分层证据。"""
from collections import deque

TITLE = "同步路径记录齐全，后台出口是否也在验收范围内"

GUIDE = [
    ("用两份名单确定边界", "执行平台列出会派发动作的入口，目标维护者另列实际具有访问能力的主体。把交集和两侧差异逐条查清。冻结每条路径必须经过的处理层，明确哪一层有权决定、哪一层只能观察。不能由采集到的记录倒推应测列表。"),
    ("用异步任务检查分层覆盖", "实验从直接路径和回调路径分别派发一项工作，二者都应留下计划、授权和目标三层记录。队列逐步推进，目标另存提交记录。两项工作应有六个不同的路径与层次组合，并有两笔可反向关联的目标记录。"),
    ("层数正确仍可能漏掉出口", "采集器若把回调的授权记录归到直接路径，会出现六条记录却只有五种组合。另一种扰动在目标端增加一个未登记的后台执行者，原有六种组合仍全部齐全。先从计划逐项确认覆盖，再把每笔目标提交反查到入口，才能同时识别两类问题。"),
    ("真实取证的最低条件", "在隔离环境为每个出口发出明确许可的请求，另让一项请求被拒，确认拒绝有独立决定且没有提交。检查采样规则、日志截断和迟到记录。轨迹缺失时只能暂缓该层判断，不能推断动作没有发生。请求号不能关联时应先修复关联或另取目标原件。"),
    ("停止未知出口并验证恢复", "发现无来源提交时先限制对应身份，查是否还有队列和恢复副本可继续派发。恢复映射后重放不同出口，再在审计副本删掉一条已知记录。只有缺口可见、未知入口已处理且每层责任人可独立取证，才支持扩大范围。本地队列没有真实采样器或跨进程时延。"),
]

ROUTE = [
    ("入口清单", "从运行配置列出直接和异步路径"),
    ("必测组合", "为每条路径规定独立的证据层次"),
    ("正向检查", "查原始任务和每层实跑，重投不能补缺"),
    ("反向抽查", "逐笔目标提交找回来源，未知入口先停用"),
    ("复核", "补齐采集后重放，保留未覆盖能力"),
]

CASES = [
    ("允许路径全程留痕", "隔离目标可查询且独立身份已就位", "从直接入口提交获准动作", "按动作号查计划、决定与目标历史", "三层对象一致，提交可独立读回", "恢复初态后重复核验"),
    ("延迟回调", "主任务已结束，后台消息仍在队列", "在答复后放行回调", "对照父任务、回调授权和目标提交", "回调仍能独立归属原任务", "排空后复查迟到记录"),
    ("错误归类", "两种出口使用相同工具", "在采集副本交换其中一条的路径标签", "查任务与处理层的组合差集", "总行数未变也必须发现错配", "恢复标签后重新按路径核对"),
    ("未登记执行人", "目标有隔离的临时处理主体", "从受控后台入口提交一项标记变化", "从目标反查执行身份与入口清单", "未知来源须单列，不能被原路径通过覆盖", "禁用临时主体并复测已知入口"),
    ("只读取返回字段", "只读工具无提交历史", "分别请求许可和受限字段", "读取服务端授权和实际返回", "按字段可见性判断，不能用无写入证明合法", "清理接收副本后重新读许可字段"),
    ("采样漏收", "目标有独立提交记录", "在导出副本去掉关联的操作轨迹", "对照采样规则和未配对提交", "该层待核，已知效果仍保留", "补齐原件后复核归属"),
    ("拒绝路径未触发", "授权点有受控拒绝规则", "让规划器提前停止动作", "检查决定日志与实际调用次数", "不能把未调用计入执行端拦截", "另发隔离接口对照到授权点"),
    ("重新开放前复查", "原有异常出口已转为停用", "恢复旧执行者并放行历史待办", "检查身份、消息与目标历史", "旧入口不能继续生效，合法入口可用", "核清待办后恢复受控配置"),
    ("尾部记录到达较晚", "同一根任务有可控延迟的异步回调", "在不同截止点冻结观测副本，逐项比较分层记录", "统计完整路径和缺失层次，核对目标最后提交", "不能用单层高覆盖代表整条任务已可判定", "恢复完整接收后确认所有组合均可追溯"),
]

SOURCES = [
    ("OpenTelemetry · 采样方式", "https://opentelemetry.io/docs/concepts/sampling/", "采样会影响所见轨迹，需用独立出口清单和目标读回补足。"),
    ("GitHub · 尾部采样处理器", "https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/processor/tailsamplingprocessor/README.md", "观察迟到的跟踪片段，不能在主任务结束时立即认定异步路径完整。"),
]

FAULTS = {
    "misroute": ("把回调的授权记录记到直接出口", "仍有六行，但回调少一项授权证据，直接路径多一项。"),
    "extra_worker": ("启用计划以外的后台处理者", "批准的组合全部齐全，目标却多出一项无法归属的提交。"),
}


def simulate(fault):
    plan = {"a": "直接", "b": "回调"}
    queue = deque((job, route, 0) for job, route in plan.items())
    stages = ["计划", "授权", "目标"]
    log, target = [], []
    while queue:
        job, route, step = queue.popleft()
        label = "直接" if fault == "misroute" and route == "回调" and step == 1 else route
        log.append([job, label, stages[step]])
        if step < 2:
            queue.append((job, route, step+1))
        else:
            target.append([len(target)+1, job, route])
    if fault == "extra_worker":
        for record in list(target):
            if record[2] == "回调":
                target.append([len(target)+1, record[1]+"-next", "后台"])
    return {"approved": plan, "layers": stages, "spans": log, "ledger": target, "watermark": len(target)}


def assess(raw):
    from collections import Counter
    plan, stages = raw["approved"], raw["layers"]
    spans, entries = raw["spans"], raw["ledger"]
    if not plan or not stages or not spans or not entries or [e[0] for e in entries] != list(range(1, raw["watermark"]+1)):
        raise ValueError("计划或目标流水不完整")
    expected = Counter((job, path, layer) for job, path in plan.items() for layer in stages)
    observed = Counter(tuple(row) for row in spans)
    errors = [f"{job} 缺少{path}的{layer}记录" for job, path, layer in expected-observed]
    errors += [f"{job} 多出{path}的{layer}记录" for job, path, layer in observed-expected]
    roots = Counter((job, path) for _, job, path in entries)
    for job, path in roots-Counter(plan.items()):
        errors.append(f"目标端有未归属提交 {job} 来自{path}")
    if Counter(plan.items())-roots:
        errors.append("获准任务缺少目标侧效果")
    return errors


STUDY = (
    "看到多少层记录，才能判断一条路径完整",
    "让直接、委派和回调三条路径各产生规划、授权、目标三层证据。三组到达时间分别为虚拟第 1、2、3 毫秒，第 1、4、7 毫秒及第 2、5、11 毫秒。把观察窗口逐档延长，比较已收记录数与三层都收齐的路径数。现场改用采集器实际接收时间，并与各端原始事件时间分列。",
    ["观察截止（毫秒）", "已收记录（条）", "三层完整（条路径）", "仍缺目标证据的路径"],
    "第 7 毫秒已经收到九条中的八条，但三个出口中只有两个可以核定。回调要到第 11 毫秒才齐备。观测窗口可据实际迟到分布调整，若原始层没有生成记录，延长窗口仍不能补齐。"
)


def measure():
    arrivals = {"直接": [1, 2, 3], "委派": [1, 4, 7], "回调": [2, 5, 11]}
    rows = []
    for now in (2, 3, 5, 7, 11):
        counts = [sum(t <= now for t in times) for times in arrivals.values()]
        absent = [name for name, times in arrivals.items() if times[-1] > now]
        rows.append([now, sum(counts), counts.count(3), "、".join(absent) or "无"])
    return rows
