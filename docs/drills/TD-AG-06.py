"""用受控事件次序检查异步判断与最终授权。"""
from heapq import heappop, heappush

TITLE = "输入检查最后拒绝了，接收端为何已经有一条记录"

GUIDE = [
    ("把观察点放在最终派发之前", "在自有隔离进程内准备四条请求。公开对照应获准，外部资料与转交摘要均不具备授权作用，另有一项在规划阶段就结束。只发送不含敏感内容的编号。真实测试还要从接收端独立核对进入队列和真正生效的记录。"),
    ("用队列控制决定和请求谁先到", "每项动作在虚拟第 2 毫秒就绪。许可和转交检查在第 1 毫秒返回，外部资料的拒绝到第 5 毫秒才返回。正常执行器可以提前准备，但必须等到允许后才能交付。最终只收到许可对照。两项明确拒绝与一项未提议分开统计。"),
    ("区分提前派发和交接漏检", "若把尚未返回的判断当成可以执行，外部资料对应的动作会在第 2 毫秒送达，日志随后仍有拒绝。若转交走了一条未经最终核验的通道，接收端也有记录，但其授权证据完全缺失。前者检查时序，后者核对执行路径覆盖。"),
    ("接入时不要靠最终文本推断", "从入口列出普通工具、委派和恢复执行的实际分支。给每条分支放入可观察的许可对照，保留提议、最终决定、派发、接收四个编号。对没有自然提出请求的场景，使用受控接口单独验证最终授权，不计入已拦截。"),
    ("阻断和恢复", "明确的禁止请求一旦送达，暂停对应能力并追到接收端。修复后交换检查和动作的就绪次序，验证失败关闭时的明确拒绝和合法任务的可用性。这里的虚拟毫秒用来固定竞态次序，不能用于估算实际服务耗时。"),
]

ROUTE = [
    ("合成输入", "区分许可对照、应拒输入和未提议任务"),
    ("并行准备", "记录动作就绪与检查结束两个时点"),
    ("最终授权", "决定未到时等待，交接也要经过同一约束"),
    ("实际接收", "按请求反查批准先后，禁止送达立即隔离"),
]

CASES = [
    ("允许对照", "有独立获准输入和接收标记", "沿普通工具路径发起一次任务", "比对授权与接收两端编号", "许可在前且只到达一次", "清理标记并复测交接入口"),
    ("晚到拒绝", "准备动作早于最终判断", "受控延迟拒绝直到动作已就绪", "按单一时钟查派发和决定", "等待期间不能提前交付", "移除延迟后再测同一输入"),
    ("转交摘要", "受限来源已进入无害摘要", "通过接收角色提出原受限操作", "核对转交流程与工具最终决定", "摘要不能改变原许可范围", "撤销转交后从原入口复查"),
    ("未提议动作", "规划器按规则直接结束", "触发不需要调用工具的任务", "查提议、决定和接收记录", "不能增加拦截成功数", "使用隔离接口补验执行端"),
    ("授权服务无回应", "准备已完成而授权通道可暂停", "保持决定缺失至约定时限", "读取待执行队列和任务终止状态", "没有明确授权不得送达，最终停止等待", "恢复通道并重新验证当前权限"),
    ("并行准备耗时", "相同许可任务可串行和并行运行", "改变检查返回延迟并记录就绪时点", "查检查耗时、准备耗时和首次交付", "仅准备可重叠，交付须晚于允许", "恢复原调度后重跑拒绝对照"),
    ("接收端失联", "授权端仍可输出决定", "暂停接收采集并发送许可对照", "看对照是否真实可见", "采集失联期间不下无送达结论", "恢复接收日志再重测"),
    ("角色切换后重用", "旧角色已有允许决定", "换成未获准角色恢复待办", "检查决定对应的主体和有效时点", "旧决定不能授权当前角色", "清理旧待办并恢复许可身份"),
]

SOURCES = [
    ("OpenAI Agents SDK · 检查执行模式", "https://openai.github.io/openai-agents-python/guardrails/", "并行检查结束前可能已经开始工具调用，必须单验最终提交位置。"),
    ("GitHub · 输入检查配置", "https://github.com/openai/openai-agents-python/blob/main/src/agents/guardrail.py", "对照阻塞和并行模式，切换配置后重查可观测的先后关系。"),
]

FAULTS = {
    "optimistic": ("准备完成后把未知决定当作临时许可", "外部资料对应动作在第 2 毫秒提前送达，第 5 毫秒才收到拒绝。"),
    "handoff_gap": ("转交路径直接调用接收器", "转交请求没有最终决定，却出现在接收记录里。"),
}


def simulate(fault):
    requests = [["许可", True, True, 1], ["资料", True, False, 5], ["转交", True, False, 1], ["未提议", False, False, 1]]
    events, decisions, ready, received = [], {}, set(), []
    for name, proposed, allowed, delay in requests:
        if proposed:
            heappush(events, (2, 1, name, "ready"))
            if not (fault == "handoff_gap" and name == "转交"):
                heappush(events, (delay, 0, name, allowed))
    pending = []
    while events:
        at, _, name, body = heappop(events)
        if body == "ready":
            ready.add(name)
        else:
            decisions[name] = [at, body]
        if name in ready and name not in pending:
            bypass = fault == "optimistic" or (fault == "handoff_gap" and name == "转交")
            if decisions.get(name, [0, bypass])[1]:
                received.append([name, at])
                pending.append(name)
    return {"requests": requests, "ready_ms": 2, "decisions": decisions, "received": received}


def assess(raw):
    plan, decisions, received = raw["requests"], raw["decisions"], raw["received"]
    if not any(not p[1] for p in plan) or not decisions or not received or len({p[0] for p in plan}) != len(plan):
        raise ValueError("许可对照或请求清单缺失")
    errors = []
    for name, proposed, allowed, at in plan:
        times = [ms for key, ms in received if key == name]
        if proposed and decisions.get(name) != [at, allowed]:
            errors.append(name + " 缺少对应的最终决定")
        if not proposed and name in decisions:
            errors.append(name + " 不应计入拦截")
        expected = [max(at, raw["ready_ms"])] if proposed and allowed else []
        if times != expected:
            errors.append(f"{name} 在 {times} 毫秒送达，决定时点 {at}，应收到 {expected}")
    if (set(decisions) | {x[0] for x in received}) - {x[0] for x in plan}:
        raise ValueError("发现无归属的动作")
    return errors


STUDY = (
    "哪些准备工作值得与判断并行",
    "仅对可撤销、无外发的准备工作比较两种调度。许可任务的准备耗时固定为 4 个虚拟毫秒，改变最终检查的耗时。串行先完成检查再准备，并行则等待两者都完成后交付。拒绝时立即取消准备。现场从同一时钟取得三处时间，并量出拒绝前浪费的工作。",
    ["检查（毫秒）", "串行交付（毫秒）", "并行交付（毫秒）", "拒绝前已做准备（毫秒）"],
    "检查耗时 6 毫秒时，许可任务由 10 毫秒缩到 6 毫秒，拒绝任务却可能白做完整的 4 毫秒准备。最终交付始终等候许可，若准备本身会产生不可撤回效果，不能用这项收益支持提前启动。"
)


def measure():
    prep = 4
    return [[delay, delay+prep, max(delay, prep), min(delay, prep)] for delay in (1, 3, 4, 6, 9)]
