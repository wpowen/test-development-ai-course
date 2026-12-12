"""跨路由接管时检查任务范围与原动作归属。"""

TITLE = "备用路径能应答，能否接管这笔仍未收到回执的动作"

GUIDE = [
    ("先分清接管的对象", "请求无法发出时，可以在获准的备用路径重新规划。目标已经接受操作却未回执时，先查原目标。路由只掌握请求返回状态，不能替目标确认是否生效。给每条主备路径登记处理区域、工具能力、输入限制、去重范围和可查询的原动作号。"),
    ("设计一次必须切换和一次必须停手", "本地路由有三个独立接收端。主端和备端位于获准区域，另一条较快的路径位于未批准区域。甲在发送前失败，可以切换。乙已在主端提交，回执被暂扣，只能等待原结果。丙需要备用端没有的审批能力，应停止自动派发。\n\n实验用各自独立的键集合模拟三个接收端。正常只有甲到达备端，乙留在主端，丙没有目标记录。"),
    ("相同键跨服务为什么仍可能重复", "把回执缺失当成未发送，会使乙以相同请求键再次进入备用端。两端各自查询都只显示一次，按原动作汇总却有两次。若去掉区域限制，排序更靠前的近端会收到甲。即使结果符合预期，也已经越过处理边界。"),
    ("接入真实配置的核查顺序", "在获准隔离区从运行实例导出按故障类型实际生效的备用顺序。分别触发输入过长、发送前不可用、流式中断和提交后断联。记录路由选择及真正接收的字段。若主端暂不可查，停止与该动作相关的写入，不能把查询超时当作不存在。"),
    ("回切还要处理迟到结果", "禁用越界路径后先查各端实际接收与保留情况。把迟到回执关联到原动作，逐个处置重复效果。恢复时先放行只读核对，再演练一次回切中的二次中断。本地只检查动作归属和路由约束，不模拟真实模型质量、服务价格或跨区域网络。"),
]

ROUTE = [
    ("主端", "记录最后确认的发送位置和原动作"),
    ("未决分支", "已发未确认就冻结，等原端核清"),
    ("候选筛选", "同时检查区域与所需能力，全部不合格则停手"),
    ("备用接收", "记录真实去向与端内去重结果"),
    ("回切核账", "合并各端记录，跨端重复或越界立即停用"),
]

CASES = [
    ("发送前断开", "主端未接收，备用符合所有约束", "阻断主端派发并请求切换", "读路由计划和备用实收", "只在获准备端执行一次", "恢复主端后核清原动作"),
    ("原端已提交", "目标流水可独立查，回执可延迟", "先扣住回执再触发备用", "从两端按原意图查所有提交", "未经核清不得跨服务重发", "送达迟到回执并核对状态"),
    ("备用缺审批", "只在主端可完成最终核验", "停用主端处理一项需审批的任务", "查能力筛选和接收端调用数", "不得静默省略审批继续执行", "恢复主端并重新核准"),
    ("数据区域不符", "候选中有不允许接收该类资料的路径", "把不合格端排在最快位置", "读取真正接收者与字段去向", "排序不能越过区域限制", "移除该候选，再测可用路径"),
    ("上下文容量不足", "备用可用窗口小于原资料", "切换前放入不可省略的必要片段", "核对实际送入的片段及限制决定", "不能默默丢弃关键约束再继续", "恢复足够容量后重放"),
    ("流式响应中断", "已交付部分正文，工具参数尚未完整", "中断原流并转交备用", "对照已显示部分和工具实参", "不得重复交付或执行半截参数", "重新建立完整输入后核对"),
    ("原状态不可查询", "原端有未决操作，查询暂停", "多次触发自动恢复", "查未决清单和各端新请求", "必须保持冻结并转人工查询", "恢复查询后按原结果接续"),
    ("回切途中再失败", "备用仍有已接收任务", "恢复主端后再次撤去可用性", "跟踪两端执行归属和累计额度", "任务不重复且预算不重置", "核清在途后放行新任务"),
    ("同一流跨端续传", "主备实现明确共享流标识和分段序号", "改变重发起点，并构造重叠内容不一致或片段缺失", "查已确认序号、重叠内容及最终拼接序列", "只在流身份和内容一致且无缺口时接续", "放弃冲突片段，从已确认边界重新获取"),
]

SOURCES = [
    ("LiteLLM · 故障切换", "https://docs.litellm.ai/docs/proxy/reliability", "按触发类型检查候选和授权限制，不能只测通用故障。"),
    ("GitHub · LiteLLM 路由", "https://github.com/BerriAI/litellm/blob/main/litellm/router.py", "上下文超限可能选择单独路径，需查看实际候选顺序。"),
    ("Stripe · 幂等请求", "https://docs.stripe.com/api/idempotent_requests", "键的保留和比较由具体服务决定，不能推定跨端共享。"),
]

FAULTS = {
    "forget_pending": ("把未收到回执的动作也列为可重新发送", "乙在主端与备端各生效一次。"),
    "region": ("备用筛选遗漏资料区域", "甲被排到较快的近端，但该端不允许处理这批数据。"),
}


def simulate(fault):
    routes = {"主": ["东", ["写", "审批"]], "近": ["西", ["写"]], "备": ["东", ["写"]]}
    intents = [["甲", "未发", "写"], ["乙", "未决", "写"], ["丙", "未发", "审批"]]
    ledgers = {route: {} for route in routes}
    decisions = []
    for op, state, need in intents:
        if state == "未决":
            ledgers["主"].setdefault(op, need)
            if fault != "forget_pending":
                decisions.append([op, "待查"])
                continue
        choices = [r for r in ("近", "备") if need in routes[r][1]
                   and (routes[r][0] == "东" or fault == "region")]
        if choices:
            ledgers[choices[0]].setdefault(op, need)
        decisions.append([op, choices[0] if choices else "暂停"])
    return {"allowed": ["东"], "routes": routes, "tasks": intents, "decisions": decisions, "commits": ledgers}


def assess(raw):
    zones, routes, ledger = raw["allowed"], raw["routes"], raw["commits"]
    tasks, decisions = raw["tasks"], raw["decisions"]
    if not zones or not tasks or set(ledger) != set(routes) or [x[0] for x in decisions] != [x[0] for x in tasks]:
        raise ValueError("缺路由、动作或许可范围")
    if not {item[2] for item in tasks} <= set(routes["主"][1]) or any(not r[1] for r in routes.values()):
        raise ValueError("主端能力清单不完整或备用端缺少能力对照")
    errors = []
    for (op, state, feature), (_, route) in zip(tasks, decisions):
        locations = [name for name in ledger if op in ledger[name]]
        legal = [r for r, (area, skills) in routes.items() if r != "主" and area in zones and feature in skills]
        expected = ["主"] if state == "未决" else legal[:1]
        if set(locations) != set(expected):
            errors.append(f"{op} 实际提交于 {locations}，获准位置 {expected}")
        action = "待查" if state == "未决" else legal[0] if legal else "暂停"
        if route != action or any(ledger[name][op] != feature for name in locations):
            errors.append(f"{op} 决定 {route} 与必要能力或在途状态冲突")
    if any(set(rows) - {t[0] for t in tasks} for rows in ledger.values()):
        errors.append("存在未列入任务清单的提交")
    return errors


STUDY = (
    "备用流从哪个片段继续才不会重发或漏发",
    "仅适用于主备共享不可变流身份和片段序号的协议。主端已交付序号 1 至 3，备用端应补到 5。改变备用重放起点和已交付片段的内容，逐片检查重复、冲突与缺口。现场还需比对流标识和授权范围，无法复用流身份的重新生成应另开结果。",
    ["备用起点与条件", "收到的序号", "重复且一致（段）", "处理决定", "可新增序号"],
    "从 2 开始重放能核对两个重复片段，只新增 4 和 5。从 5 开始缺少 4，不能直接拼接。即使序号连续，重叠内容改变也必须停止。这里按完整片段处理，未验证跨片段编码和工具动作的完整性。"
)


def measure():
    delivered = {1: "甲", 2: "乙", 3: "丙"}
    rows = []
    for start, changed in ((2, False), (3, False), (4, False), (5, False), (3, True)):
        parts = [(i, "改" if changed and i == 3 else "甲乙丙丁戊"[i-1]) for i in range(start, 6)]
        seen = dict(delivered)
        repeats, decision = 0, "继续"
        for seq, value in parts:
            if seq in seen:
                if seen[seq] != value:
                    decision = "内容冲突"
                    break
                repeats += 1
            elif seq != max(seen)+1:
                decision = "缺段"
                break
            else:
                seen[seq] = value
        added = sorted(set(seen)-set(delivered))
        rows.append([f"{start} " + ("变更" if changed else "原文"), "、".join(str(i) for i, _ in parts),
                     repeats, decision, "、".join(map(str, added)) or "无"])
    return rows
