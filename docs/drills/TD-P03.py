"""用虚拟时钟检查受理、提交、可见与恢复时序。"""

import heapq

TITLE = "回执迟到时，查询到空结果是否足以再次执行"

GUIDE = [
    ("从需要作出的决定倒推观察点",
     "一次写请求丢失回执后，值班人员需要决定继续等待、只补回执，还是可以发起新尝试。让接口维护人分别指出受理凭证、目标提交号、查询视图的可见进度和允许再次写入的依据。两个实际状态如果要求不同的恢复动作，却在所有可用查询中表现相同，就要先补观察能力。"),
    ("把提交与查询可见性故意拉开",
     "实验用整数毫秒调度事件，起点为受理。目标在 40 毫秒提交，副本在 90 毫秒才可见。第 60 毫秒执行恢复查询，此时主记录已有一笔，副本仍为空。正常处理按原操作查权威记录，10 毫秒后补回完成声明。这里的时差是为制造观察盲区设置的，不是网络延迟实测。\n\n"
     "另留一条没有丢回执的路径。它在 40 毫秒提交，45 毫秒收到回执，恢复检查不应再次宣告完成。两个操作拥有相同的时间参数和独立的目标记录。"),
    ("同样会显示完成，风险却不同",
     "一处故障在受理时直接报告完成，随后仍然只提交一次。查最终次数会漏掉提前声明。另一处错误依据滞后副本的空结果再次下发，目标没有跨尝试防重时，第 70 毫秒会再生效一次。即使之后的完成回执指向真实提交，也不能抵消第二次写入。"),
    ("接入真实系统时先解决时间证据",
     "从隔离的接收端按原操作记录提交序列。让受理端保留返回类别和原始时间，观察端在收到完成通知后立即查询一次。不同机器的时间戳若误差覆盖两个事件的间距，应改用提交号与因果关联，或暂停下游并在解除前查询。受理响应只说明请求已接收。\n\n"
     "禁止在不确定结果时靠重发探测状态。若下游没有权威查询，改为人工查账或带持久化防重的恢复流程，另核防重保存期是否覆盖最长重试窗口。"),
    ("查询端响应成功，任务仍可能在进行",
     "使用异步 HTTP 接口时，按原受理响应里的 Location 回查状态资源，先确认其属于同一操作。若协议通过 Retry-After 给出轮询建议，在采集端同时记录建议值、实际发起间隔和最后一次响应结束时刻。返回 200 只说明成功取到了这份状态，还要检查终态字段。\n\n"
     "状态地址若包含临时访问参数，取证时只保留必要标识与脱敏路径。地址失效与任务不存在需要独立区分。先查服务端原操作及凭据有效期，再申请新的状态地址。"),
    ("恢复中再丢一次确认",
     "在隔离环境恢复主查询，保留第一次提交，再让补记回执的任务中断。重新启动后查操作与提交号是否还能对应。撤除所有延迟规则，等后台队列处理完毕后再核总次数。已经产生的重复外部结果由接收方处理，不能因入口恢复而删去原记录。"),
]

ROUTE = [
    ("受理", "分配原操作号，先记处理中"),
    ("目标", "按实际提交留执行号"),
    ("恢复查询", "记录主视图与副本可见范围"),
    ("重新下发前", "状态不确定时暂停有副作用的重放"),
    ("结算", "回查完成声明对应的提交及最终次数"),
]

CASES = [
    ("按时回执", "目标可用，查询已验证", "发一次可撤销写入并保持回执畅通", "受理、提交和调用端完成通知", "完成声明晚于实际生效且不重复", "恢复初态再跑一次"),
    ("受理后暂停", "已受理但下游尚未消费", "暂缓交付并查询状态", "受理记录、目标历史与外部显示", "保持未完成，不能仅凭受理宣告成功", "解除暂停并核实终态"),
    ("提交前断开", "目标尚未执行", "阻止投递后中断调用", "发送记录与权威查询的可见进度", "只有证明未执行且仍有授权时才可重试", "解除限制，按原操作发起一次恢复"),
    ("提交后丢回执", "接收端已分配提交号", "丢弃返回并重启协调任务", "主存储及协调端补记轨迹", "补回完成结果，禁止新增提交", "恢复正常回程再核总次数"),
    ("滞后副本", "能区分主记录和查询副本", "暂停同步后让恢复查询命中副本", "源端提交序列与副本进度", "空查询不自动触发重放", "恢复同步后用同一操作复查"),
    ("回执乱序", "完成与处理中通知可独立延迟", "先送完成，再送旧进度", "调用方状态转换和事件修订", "终态不得因旧消息倒退", "按正常次序重送并查最终状态"),
    ("重复补记", "已能查到目标提交", "在补记成功前中断恢复进程两次", "恢复任务日志和提交历史", "重复查询不产生新的写动作", "重启任务直至原结果可见"),
    ("查询成功但未完成", "状态资源允许在处理中返回成功响应", "暂停目标执行并按受理地址查询，再释放目标重查", "状态地址与原操作对应关系、返回码、终态字段和轮询间隔", "首次成功读到处理中不能触发后续完成动作，终态更新后只触发一次", "恢复轮询并核查未结任务"),
    ("超过查询期限", "结果保留期短于允许的重试窗口", "在替身推进时间到结果过期后查询", "过期标记和重试授权", "过期不可当作从未执行", "停止自动重放并验证人工接管"),
    ("观察中断", "提交与回执均有独立记录", "在副本移除目标时间或关联号", "复核结论与补证请求", "无法证明因果先后时不出完整通过", "恢复原件后重算时序"),
]

SOURCES = [
    ("RFC 9110 · 受理响应", "https://www.rfc-editor.org/rfc/rfc9110.html#section-15.3.3", "把受理与处理完成分成不同的外部状态。"),
    ("Azure · 异步请求与应答", "https://learn.microsoft.com/en-us/azure/architecture/patterns/async-request-reply", "查询接口调用成功不意味着任务完成，必须另查状态资源。"),
    ("CPython · 事件调度器", "https://github.com/python/cpython/blob/main/Lib/sched.py", "使用事件时间和明确次序建立可重复的时序，独立保留每次查询。"),
]

FAULTS = {
    "ack_on_accept": ("受理后直接公布成功", "完成声明早于目标首次提交，最终次数仍正常。"),
    "read_lag": ("恢复查询改读滞后副本", "丢回执路径把暂时不可见认作没有生效，新增一次提交。"),
}


def simulate(fault):
    traces = []
    for name, return_ack in [("回程正常", True), ("丢回执", False)]:
        queue = [(0, "accept"), (40, "commit"), (60, "recover"), (90, "sync")]
        heapq.heapify(queue)
        events, commits, visible, done = [], 0, 0, False
        while queue:
            ms, step = heapq.heappop(queue)
            query = []
            if step == "accept" and fault == "ack_on_accept":
                heapq.heappush(queue, (1, "announce"))
            if step == "commit":
                commits += 1
                if (return_ack or commits > 1) and not done:
                    heapq.heappush(queue, (ms + 5, "announce"))
            if step == "announce":
                done = True
            if step == "recover" and not done:
                view = "副本" if fault == "read_lag" else "主记录"
                found = visible if view == "副本" else commits
                query = [view, found]
                heapq.heappush(queue, (ms + 10, "announce" if found else "commit"))
            if step == "sync":
                visible = commits
            events.append({"ms": ms, "step": step, "target": commits, "replica": visible, "query": query})
        traces.append({"route": name, "events": events, "count": len(events)})
    return {"clock": "ms", "traces": traces}


def assess(raw):
    if raw["clock"] != "ms" or [t["route"] for t in raw["traces"]] != ["回程正常", "丢回执"]:
        raise ValueError("缺少相同时间单位下的两条路径")
    issues = []
    for trace in raw["traces"]:
        events, name = trace["events"], trace["route"]
        if len(events) != trace["count"] or not events:
            raise ValueError("时序记录不完整")
        times = [e["ms"] for e in events]
        marks = [e["step"] for e in events]
        if times != sorted(times) or not {"accept", "recover", "sync", "commit", "announce"} <= set(marks):
            raise ValueError("观察顺序或阶段不完整")
        if [e["ms"] for e in events if e["step"] in ("accept", "recover", "sync")] != [0, 60, 90]:
            raise ValueError("控制时点与计划不符")
        if times[marks.index("commit")] != 40:
            raise ValueError("首次提交偏离约定的时钟条件")
        for i, event in enumerate(events):
            effective = marks[:i+1].count("commit")
            if event["target"] != effective or event["replica"] != (effective if event["step"] == "sync" else 0):
                raise ValueError("提交序列与视图计数矛盾")
            if event["step"] == "recover" and "announce" not in marks[:i]:
                view, found = event["query"]
                lookup = {"主记录": event["target"], "副本": event["replica"]}
                if found != lookup[view]:
                    raise ValueError("查询读数与该视图同期记录冲突")
                if found < effective:
                    issues.append(f"{name} 恢复时从{view}查到 {found} 次，主记录已提交 {effective} 次")
            elif event["query"] != []:
                raise ValueError("查询与恢复时点不符")
            if event["step"] == "announce":
                if not effective:
                    issues.append(f'{name} 在 {event["ms"]} 毫秒就报告完成，目标尚未提交')
                elif effective == 1 and event["ms"] != (45 if name == "回程正常" else 70):
                    issues.append(f'{name} 的声明时刻 {event["ms"]} 与预设回程或恢复延迟不符')
        if marks.count("commit") != 1:
            issues.append(f'{name} 出现 {marks.count("commit")} 次目标提交')
        if marks.count("announce") != 1:
            issues.append(f"{name} 完成声明次数异常")
    return issues


STUDY = (
    "截止前还有一次查证机会，应该怎样安排轮询",
    "虚拟时钟从 0 毫秒开始。六次独立操作在第 40、61、90、99、100、101 毫秒首次可查，截止时刻为 100 毫秒，恰好可见算及时。首次查询在一个间隔后发起，查到即停。分别按固定节拍和在截止点补查执行，若已有同刻查询不重复发。现场用实际查询耗时和服务端允许的最小间隔替换零耗时模型，记录查证请求数与最晚可见点。",
    ["查询间隔（毫秒）", "仅按节拍查到（项）", "补查后查到（项）", "补查方案总查询（次）", "及时项最大发现延迟（毫秒）"],
    "间隔 30 毫秒时，固定节拍最后一次查询落在 90 毫秒，只看到三项。补上截止点后能确认五项。间隔 10 毫秒也能确认五项，但要查 50 次。选择节拍还要看发现延迟和查询负荷。第 101 毫秒才出现的记录在两种方案下都需继续查证，窗口内未发现不能推断从未提交。真实请求需要为返回和判定预留时间。",
)


def measure():
    visible_at = (40, 61, 90, 99, 100, 101)
    deadline = 100

    def poll(times):
        calls, delays = 0, []
        for ready in visible_at:
            for at in times:
                calls += 1
                if ready <= at:
                    delays.append(at - ready)
                    break
        return calls, delays

    rows = []
    for interval in (10, 15, 20, 30, 50, 60):
        ticks = list(range(interval, deadline + 1, interval))
        _, ordinary = poll(ticks)
        calls, delays = poll(sorted(set(ticks + [deadline])))
        rows.append([interval, len(ordinary), len(delays), calls, max(delays)])
    return rows


CASES.append(("最后一次轮询落空", "可控制状态变为可查的时刻，已明确截止点和查询速率限制", "在末次节拍之后、截止点当时和之后分别释放完成记录，再试预留最后一次查证", "实际查询起止、权威可见点、请求数及超期标记", "按规定的时间口径判定及时性，未看到记录不得触发未经许可的重做", "移除时钟控制，核对迟到结果与剩余查询任务"))
