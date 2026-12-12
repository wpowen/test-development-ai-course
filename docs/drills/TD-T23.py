"""固定到达计划，逐笔复核交付。实验时间均为虚拟毫秒。"""

TITLE = "答得更快，按时交付的合格任务反而更少"
GUIDE = [
    ("先确定哪一笔能进入分母", "从调用端的原任务编号开始。固定输入和截止时刻，由不参与执行的人给出必要输出。以调用端收到最后一段完整内容为交付点，只有内容合格且未超过期限的任务才进入单位成功成本的分母。服务侧的完成时间不包含回程，流式首段也不能代表交付。"),
    ("把等待放回时间线", "实验在第 0、4、8 直到 28 毫秒各送一项任务，两名执行者按空闲先后接单。每项输出依次需要 3 或 4 个符号，每个符号占用 2 毫秒。两个执行者都能在下一个同槽任务到达前释放，因此正常轮的等待为零。这里的槽位、符号单价和时限只用于手算，不模拟真实推理速度。\n\n接入时从压测端导出计划与实发时间，保留漏发。若上一项结束才发下一项，服务变慢会自动降低到达量。先查实发量，再把催发、排队、处理、回传分开。"),
    ("识别两种方向相反的损失", "每项固定开销 2 个计费单位，每个输出符号再计 1。正常支出为 8×2＋4×3＋4×4＝44，按时合格 8 项，单位成本 5.5。把输出上限压到 3，总支出降到 40，尾部耗时从 8 降到 6，完整交付只剩 4 项，单位成本升至 10。\n\n只保留一个执行者时，第二项等了 2 毫秒，恰好在第 10 毫秒的相对期限内交付，第三项已用 12 毫秒。输出仍全部正确，但只有头两项按时，单位成本为 22。"),
    ("让账单独立于质量报告", "现场用专用计费项目或可拆分的批次核对总支出。保留失败、后台继续工作、重试和工具费用。无法按次拆分时，先用封闭计费窗口试跑，等账期补录完成再签认。逐笔质量来自独立评审，时间来自同一调用方时钟，按原任务连接两份记录，禁止直接取两项达标数的较小值。"),
    ("决定何时停止比较", "实验用固定八项验证确定性约束，要求每项按时合格、单位成本不超过 6。尾部采用升序第 ⌈0.95n⌉ 项，八项时恰为最大值，不能推断线上尾部。现场应按获批的关键组和预算分别验收。出现退化先撤去输出限制或恢复执行容量，待旧工作清空后按原计划重放，保留两轮原账。"),
]
ROUTE = [
    ("原任务", "锁定到达时刻、必要输出与期限"),
    ("执行队列", "记录谁接手、何时开工及释放"),
    ("调用端", "把最终内容和交付耗时按编号相交"),
    ("结算端", "归集所有实际计费行，再除以按时合格数"),
    ("候选选择", "超时或内容缺失先退回，恢复后整批复跑"),
]
CASES = [
    ("无等待基线", "两条路径加载同一制品，队列已空", "交错发送短长任务", "从入口和执行端取起止时刻与实际版本", "同一初态下无意外排队，输出满足独立预期", "清空测试会话，交换路径重跑"),
    ("按时边界", "固定单调时钟和含边界的截止规则", "令完整输出分别恰好到期、稍晚到达", "调用端保留最后有效内容到达时间", "前者按时，迟到者记超期且仍需核费", "解除延迟后复验原边界"),
    ("输出提前截断", "已知长输入要求完整多段结果", "只调低输出上限", "对照原始响应、结束原因与评审结果", "尾部变快仍须扣除内容不完整的任务", "恢复上限并重跑长短输入"),
    ("容量缩减", "固定到达计划和独立资源池", "减少可用执行槽，保持服务时间不变", "按任务核对入口、开工、结束和回传", "排队须进入总耗时，迟到正确项不计按时成功", "恢复容量，等待旧队列排空再验"),
    ("发压端漏发", "计划编号已封存，入口可独立计数", "限制发起端资源直至错过计划时刻", "比对计划、启动记录和服务入口", "漏发列为负载缺口，不能换小分母评选", "补足发起资源，整窗重跑"),
    ("后台续费", "允许在隔离依赖上延迟取消", "在调用端到期后让处理继续完成", "取终止时刻、后台用量和结算分项", "调用仍记超期，已产生费用全部归回原批", "撤销延迟并确认后台工作释放"),
    ("同量异组", "两批质量通过数和按时数相等", "只对调合格与不合格任务的等待时间", "按任务号连接盲审表和计时表", "单位成本随交集改变，不能沿用原分母", "复原时序并复算两张明细"),
    ("没有合格交付", "小批量隔离任务，计费通道可读", "令所有完整响应超过期限", "保留实发总数、终态和实际支出", "交付数为零，单位成功成本无定义", "移除延迟，验证合格数恢复"),
    ("计费迟到", "运行结束但费用未封账", "推迟一个计费分项进入报表", "从独立结算端读取批次总额及截止点", "费用缺证不能按零处理或宣布更省", "补录后按原发起批次核账"),
    ("恢复中再积压", "保留旧队列并恢复部分容量", "在回流时再次降低可用槽位", "分开记录新发与积压任务的交付耗时", "未稳定前暂停扩量，不丢弃旧任务成本", "恢复配置后从最后一次稳定点重新观察"),
    ("到达间隔收紧", "隔离回放器有两个执行槽，固定八项任务和完结上限", "按不同固定间隔发起，确认计划量与实发量一致", "采集入口、排队、末段接收及每次消耗", "按原任务复算按时合格数和单位成本，不能用总花费相等推断容量相同", "放空队列，调回原间隔，复核尾部与等待"),
]
SOURCES = [
    ("Google SRE · 合格事件与观测位置", "https://sre.google/workbook/implementing-slos/", "把内容正确和按时交付落实到同一事件，保留调用端观测。"),
    ("Grafana k6 · 开放与封闭到达模型", "https://grafana.com/docs/k6/latest/using-k6/scenarios/concepts/open-vs-closed/", "固定计划到达，避免吞吐下降时测试自动减量。"),
    ("GitHub · k6 固定到达率执行器", "https://github.com/grafana/k6/blob/master/lib/executor/constant_arrival_rate.go", "发起资源不足会漏掉计划迭代，另查入口计数。"),
]
FAULTS = {
    "cut": ("收紧生成长度，最多输出三个符号", "长任务缺少末项，耗时变短但单位成功成本升至 10。"),
    "queue": ("只开放一个执行槽", "第 3 项起超时，8 项内容正确但只有 2 项按时，单位成本升至 22。"),
}


def simulate(fault):
    from heapq import heappop, heappush
    plan = [{"id": i + 1, "at": 4 * i, "required": "ABCD"[:3 + i % 2]} for i in range(8)]
    slots = [(0, j) for j in range(1 if fault == "queue" else 2)]
    events, charges = [], []
    for job in plan:
        free, worker = heappop(slots)
        begin = max(free, job["at"])
        out = "".join(chr(65 + j) for j in range(min(len(job["required"]), 3 if fault == "cut" else 4)))
        end = begin + 2 * len(out)
        heappush(slots, (end, worker))
        events.append({"id": job["id"], "worker": worker, "start": begin, "finish": end, "body": out})
        charges.append({"id": job["id"], "amount": 2 + len(out)})
    return {"version": "batch-1", "plan": plan, "events": events, "charges": charges,
            "bill": sum(x["amount"] for x in charges)}


def assess(raw):
    if raw["version"] != "batch-1" or type(raw["bill"]) is not int:
        raise ValueError("结算版本或单位不符")
    tables = []
    for field in ("plan", "events", "charges"):
        rows = raw[field]
        index = {x["id"]: x for x in rows}
        if len(rows) != 8 or set(index) != set(range(1, 9)):
            raise ValueError(f"{field} 应覆盖八项且不得重复")
        tables.append(index)
    plan, events, charges = tables
    latencies, errors, released = [], [], {}
    paid = success = 0
    for key, job in sorted(plan.items()):
        e = events[key]
        if job["required"] != ("ABC" if key % 2 else "ABCD") or job["at"] != 4 * (key - 1):
            raise ValueError(f"{key} 到达协议或参考输出变动")
        cost = charges[key]["amount"]
        if (any(type(z) is not int or z < 0 for z in (e["start"], e["finish"], e["worker"], cost))
                or not isinstance(e["body"], str) or e["finish"] < e["start"]
                or e["start"] < max(job["at"], released.get(e["worker"], 0))):
            raise ValueError(f"{key} 时序或费用记录无效")
        released[e["worker"]] = e["finish"]
        elapsed = e["finish"] - job["at"]
        latencies.append(elapsed)
        paid += cost
        if cost != len(e["body"]) + 2:
            errors.append(f"{key} 计费与实际输出不符")
        if e["body"] != job["required"]:
            errors.append(f"{key} 需要 {job['required']}，实收 {e['body']}")
        elif elapsed > 10:
            errors.append(f"{key} 正确但交付耗时 {elapsed} 毫秒，超过 10")
        else:
            success += 1
    if paid != raw["bill"]:
        errors.append("计费行合计与批次结算不符")
    if not success or paid > 6 * success:
        errors.append(f"总费用 {paid}，按时合格 {success}/8，P95 为 {max(latencies)} 毫秒，成本约束未满足")
    return errors


STUDY = (
    "两名执行者能否接住更密的到达",
    "保持八项内容完整，两个执行槽都从空闲开始。把相邻任务的计划到达间隔从 5 毫秒缩至 2 毫秒，前一项慢时不推迟发送。每次找最早释放的槽，分别记排队、接收耗时、支出和是否在 10 毫秒内交付。现场还要从另一端确认有足够的发送资源，并在轮间清空积压。",
    ["间隔（毫秒）", "最长排队（毫秒）", "接收 P95（毫秒）", "按时合格（项）", "每项按时合格成本（计费单位）"],
    "间隔为 4 和 5 毫秒时都无等待，单位成本同为 5.5。间隔缩至 3 毫秒只剩 6 项按时合格，缩至 2 毫秒只剩 4 项。总支出仍是 44 个单位，后者单位成本已升至 11。以首次超过期限的任务为起点核对占槽与排队，再选限流或增配。八项的尾部只是这次回放的最大值，推断持续容量还需稳定长窗和不同长度组合。",
)


def measure():
    from heapq import heappop, heappush
    rows = []
    for gap in (5, 4, 3, 2):
        free, waits, latency, bill = [0, 0], [], [], 0
        for i, length in enumerate([3, 4] * 4):
            at = i * gap
            start = max(at, heappop(free))
            done = start + 2 * length
            heappush(free, done)
            waits.append(start-at)
            latency.append(done-at)
            bill += length + 2
        delivered = sum(ms <= 10 for ms in latency)
        rank = (95*len(latency)+99)//100
        rows.append([str(gap), max(waits), sorted(latency)[rank-1], delivered,
                     round(bill/delivered, 2) if delivered else "无交付"])
    return rows
