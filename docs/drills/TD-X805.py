from hashlib import sha256

TITLE = "灰度组和对照组人数相等，第二次访问却换了版本"
GUIDE = [
    ("用会话分配，用请求核账", "实验为十二个合成会话计算固定摘要，按摘要排序后等分为两组。每个会话在灰度期发两次请求，停止后再发一次。计划按会话做，真实落点按请求验。生产场景首先确定分流单位是租户、会话还是用户，避免同一单位的关联任务跨版本。"),
    ("先证明采集没有筛掉不利结果", "从入口确定全部请求，在分配端、执行实例和结果记录之间逐笔连接。实验每组有六个会话、十二次灰度请求。每组最后一个会话的第二次请求超时，故完整记录应有 24 次灰度请求、2 次超时。若归档只保留成功，两组日志仍一样多，却同时低报失败率。"),
    ("比例检验的盲点", "第二轮访问若取相反版本，仍各有十二次请求，但所有会话都串组。程序用强制等额分配，不做随机比例显著性检验。线上若采用独立伯努利分配，应先按独立单位、预设分配概率和观察计划检查比例异常，再查单位内命中。两类检查不能相互替代。"),
    ("在停止信号两侧留样", "切回后十二条新请求都应由稳定版接管。让路由错误沿用旧缓存，就会留下六次候选命中。实际操作要分开记录在途任务与新进入任务，按实例生效时间对齐控制器日志，核查长连接、重试和异步消费。"),
    ("恢复观察需要新窗口", "先在双稳定路径验证采集与分配，再在获准范围开启候选。实验的超时为预设观测对照，不是可接受的线上错误率。发现串组或记录选择偏差时停止作效果推断，隔离候选，修复后从同版对照重新开始，保留原分配及已发生影响。"),
]
ROUTE = [
    ("资格清单", "按会话登记应有版本和全部请求"),
    ("实例命中", "按请求核对真实执行版本"),
    ("结果归档", "失败与超时同样进入对账"),
    ("停止切回", "分开核实新入口和已在途动作"),
    ("重新分组", "发现串组先修路由，再建独立观察窗"),
]
CASES = [
    ("同版试分流", "两组实际都加载稳定包", "启用正式分配和采集逻辑", "查分配计数、独立使用单位与失败率", "若同版已出现系统差异先调查分配", "修复后从新窗口重复"),
    ("多次访问", "同一单位允许发出多项任务", "轮换连接并跨实例再次访问", "核对分配号和真实实例修订", "单个单位保持获准路由", "清理测试会话后换入口重测"),
    ("组别对调", "同量的两组已完成首次访问", "在隔离路由对调第二次命中", "按会话列出两次执行版本", "总数相等仍须报告跨组", "恢复固定分流后全量对账"),
    ("仅留成功", "入口包含正常与拒绝请求", "暂时让结果采集只收成功日志", "按请求号连接入口与终态", "识别失联任务，禁止缩小分母", "恢复采集并另起窗口"),
    ("不符合资格", "受限单位不在可分流名单", "通过正常入口发起同类任务", "查实际版本和镜像派发历史", "受限单位不进入候选及未经批准的旁路", "撤销标记后复查授权路径"),
    ("阶段到期样本不足", "低频关键组有独立覆盖要求", "到观察期限仍缺目标组任务", "按独立单位核对暴露量与时长", "维持已批准范围，不能自动升级", "补足合格样本再重新审批"),
    ("切回跨窗", "长任务已开始，另有新请求待发", "发停止指令后发起新工作", "分别查在途任务和新工作的实例归属", "新工作只走稳定版，旧任务终态可追", "排空在途任务再验稳定路由"),
    ("恢复中再次异常", "已切回且开始恢复观察", "使一条旧连接再命中候选", "查最后命中时间和实例日志", "停止重开并重新计算稳定窗口", "刷新连接，验证所有入口"),
    ("高频会话集中", "等额分组已固定，一个候选会话可以重复操作", "依次提高该会话访问次数，其他会话各访问一次", "按会话去重后查分组，另取入口总量、实际命中和超时", "会话占比不变与请求负载偏斜可以同时成立，需分别核查", "停止重复流量，清空积压后复测同版分流"),
]
SOURCES = [
    ("Microsoft Research · 样本比例异常", "https://www.microsoft.com/en-us/research/articles/diagnosing-sample-ratio-mismatch-in-a-b-testing/", "按分配、执行、进入分析的顺序排查筛选偏差。"),
    ("Argo Rollouts · 分流与副本规模", "https://argo-rollouts.readthedocs.io/en/stable/features/canary/", "分流目标与实际实例命中分开观察。"),
    ("GitHub · Rollouts 流量控制", "https://github.com/argoproj/argo-rollouts/blob/master/rollout/trafficrouting.go", "控制器期望权重不能代替实例逐请求证据。"),
]
FAULTS = {
    "flip": ("第二次访问按相反分组路由", "两组请求量相等，十二个会话都出现跨组。"),
    "filter": ("只归档有成功输出的终态", "入口两次超时均无法在结果表中找到。"),
    "sticky": ("切回后继续用会话旧路由", "六项切回后的新请求仍由候选处理。"),
}


def allocation():
    order = sorted(range(12), key=lambda x: sha256(f"cohort-{x}".encode()).digest())
    return [[unit, "A" if i < 6 else "B"] for i, unit in enumerate(order)]


def simulate(fault):
    incoming, results = [], []
    for stage in range(3):
        for index, (unit, group) in enumerate(allocation()):
            req = f"{unit}/{stage}"
            target = group
            if stage == 1 and fault == "flip":
                target = "B" if group == "A" else "A"
            if stage == 2 and fault != "sticky":
                target = "A"
            elapsed = 14 if stage == 1 and index % 6 == 5 else 6
            incoming.append([req, unit, stage, target, elapsed])
            status = "timeout" if elapsed > 10 else "ok"
            if status == "ok" or fault != "filter":
                results.append([req, status])
    return {"version": "stage-r3", "plan": allocation(), "ingress": incoming,
            "archive": results, "exported": len(results)}


def assess(raw):
    if raw["version"] != "stage-r3" or raw["plan"] != allocation():
        raise ValueError("资格、分配修订不符")
    assigned = dict(raw["plan"])
    expected = {f"{u}/{n}" for u in assigned for n in range(3)}
    rows, saved = raw["ingress"], dict(raw["archive"])
    if len(rows) != len(expected) or {x[0] for x in rows} != expected:
        raise ValueError("入口应有 36 次不重复的请求")
    if not saved or not set(saved) <= expected or len(saved) != len(raw["archive"]) or len(saved) != raw["exported"]:
        raise ValueError("导出数量、编号与归档不符")
    errors = []
    for req, unit, step, target, ms in rows:
        if req != f"{unit}/{step}" or type(ms) is not int or ms < 0:
            raise ValueError("请求标识或耗时无效")
        intended = "A" if step == 2 else assigned[unit]
        if target != intended:
            errors.append(f"{req} 应命中 {intended}，实例读回 {target}")
        if saved.get(req) != ("ok" if ms <= 10 else "timeout"):
            errors.append(f"{req} 耗时 {ms} 毫秒，结果归档缺失或误报")
    return errors


STUDY = (
    "一个高频会话能把一半流量变成多少",
    "沿用十二个会话的固定分配。A 组和 B 组各有六个会话，除 B 组第一个会话外每个只访问一次。把该会话的访问次数提高到 3、7、13 次，分别从唯一会话集合和完整请求流水统计 B 组占比。现场先核对散列单位与版本，再对照单位内活动量、实例容量和实际完成情况。",
    ["高频会话访问（次）", "B 组会话占比（%）", "B 组请求（次）", "全部请求（次）", "B 组请求占比（%）"],
    "单个会话访问 13 次时，B 组仍占一半会话，却收到 18/24 即 75% 的请求。若考察分组机制，按唯一会话查分配和串组。若决定预留容量，还要看请求量、内容长度和时序。活动量可能受候选体验影响，不能在看到结果后随意删去活跃会话。",
)


def measure():
    plan = dict(allocation())
    active = next(unit for unit, target in plan.items() if target == "B")
    rows = []
    for repeats in (1, 3, 7, 13):
        events = [unit for unit in plan for _ in range(repeats if unit == active else 1)]
        unique = set(events)
        units = sum(plan[u] == "B" for u in unique)
        hits = sum(plan[u] == "B" for u in events)
        rows.append([str(repeats), 100*units/len(unique), hits, len(events), round(100*hits/len(events), 2)])
    return rows
