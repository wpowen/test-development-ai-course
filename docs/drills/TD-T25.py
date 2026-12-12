"""把一份合成质量报告还原到同一批任务的每次尝试。"""
TITLE = "两版都通过三项，报告却漏掉了退步和额外开销"

GUIDE = [
    ("先锁定签核对象", "分别从发布清单与服务实际加载值取模型、提示、索引、工具和路由修订。签核范围要细到使用人群、允许流量、有效期和可退回的组合。对不上时先拆批，禁止把另一组合的成绩写进这次建议。\n\n报告复核人从独立任务清单拿到分组和评分定义，不能从已经过滤的汇总表重建分母。内部样本只导出获准的标识和裁决，原文由有权人员在受控位置核对。"),
    ("总体相同的两种变化", "四个合成任务的旧结果依次为合格、失败、合格、合格。新结果依次为失败、合格、合格、合格。两版都是四项中三项合格，A 退步，B 改善。若只算净变化，这两项都会从报告消失。A 和 C 属于关键组，组内变化须单独提交。"),
    ("一份成本要有两个方向的复核", "实验费用单位是合成记账点。新版本 A 消耗 4 点，B 首次 2 点、重试 5 点，C 与 D 分别 3、2 点，合计 16 点。最终合格数为 3，单位成本保留为 16 除以 3。只计最后成功的尝试会漏掉 6 点。\n\n项目现场先按尝试核对原始计量行，再从总账反查无法归属的明细。没有合格任务时保留全部费用与零分母，单位成本未定义。"),
    ("审核人怎样拒绝过期报告", "在隔离审批目标更换实际路由，确认即使报告中的数字都能复算，旧签认也失效。临时例外要逐条核实批准人、覆盖范围、到期和补偿责任。必要时关停相关路径，恢复已验证组合，复查在途动作。\n\n演练只验证数字、配对和版本归属。任务是否真正合格、遗漏组是否足以影响发布、统计差异能否外推，都需要独立判断。"),
]
ROUTE = [("发布清单", "核对计划组合和运行路由"), ("原任务", "保持配对，保留关键组"), ("报告复算", "分列退步与改善，核对每次费用"), ("签核时点", "实际目标改变就退回补审")]
CASES = [
    ("两版配对", "基线和候选使用同一来源组", "交换结果行顺序后生成报告", "按任务号匹配的逐项差异", "配对不随顺序改变", "回到原顺序复核"),
    ("同分互换", "两份输出总分相同", "分别放入一次改善和一次退步", "双向变化与原始判定", "不以净变化抹去退步", "核实受损组后复跑"),
    ("多标签任务", "一个任务同时属于两类风险", "将一项失败计入两组", "封存标签和各组分母", "两组均保留，总体仅计一次", "重建分组后独立复算"),
    ("重试成本", "同一任务多次尝试", "让首次失败、后次合格", "尝试明细与总账", "费用全计，任务只计一次", "核对账期后补记跨窗费用"),
    ("无有效产出", "已发任务都有成本", "使全部任务超期", "发起批次与完成时间", "保留费用，不显示零单价", "恢复时限内样本复查"),
    ("未裁决项", "包含人工判定任务", "临时撤去一条必要裁决", "应评与已评清单", "保留缺口并暂停相应签核", "盲审补齐后重算"),
    ("路由换版", "报告已签，目标路径可切换", "只改实际加载路由", "目标配置与报告原件", "旧范围的批准无效", "恢复旧路由或重新评测"),
    ("例外到期", "短期例外即将结束", "到有效期边界再申请使用", "批准记录与目标时刻", "按规则停止旧例外", "修复后取消例外重新申请"),
    ("退回组合不可用", "候选尚未扩量", "在替身中撤去旧版本的一项必要依赖", "恢复演练及依赖检查", "不以历史演练代替当前可恢复性", "恢复依赖后重新演练"),
    ("时限敏感度", "有原任务交付时刻和独立质量结论", "仅改变分析用期限，保持输入和实耗不变", "各任务交付时间及进入分母的清单", "晚交付不算按时，质量失败不能靠放宽时间消除", "恢复已批准期限并核对正式结论"),
]
SOURCES = [
    ("LangSmith · 评测概念", "https://docs.langchain.com/langsmith/evaluation-concepts", "区分样本数据、实验和评分，按独立任务元数据恢复分组。"),
    ("lm-evaluation-harness · 样本日志", "https://github.com/EleutherAI/lm-evaluation-harness/blob/main/docs/interface.md", "逐样本暂存任务结果，完整尝试与计量另从执行服务取回。"),
    ("LangSmith SDK · 运行记录", "https://github.com/langchain-ai/langsmith-sdk/blob/main/python/langsmith/schemas.py", "核实参考样本关联字段是否存在，关联缺失时不能按行号配对。"),
    ("LangSmith · 比较改善与退步", "https://docs.langchain.com/langsmith/compare-experiment-results", "从同一输入的结果交叉复核两个变化方向，汇总净差之外保留关键损失。"),
]
FAULTS = {
    "net_only": ("仅根据两版合格数净差推断改善和退步", "四项中都通过三项，A 的退步和 B 的改善同时消失。"),
    "success_cost": ("只保留成功尝试对应的费用", "实耗 16 点被写成 10 点，分母仍为 3。"),
    "route_change": ("签核时将服务实际路由换到另一组合", "报告仍引用原组合，无法覆盖新的实际加载版本。"),
}
_OLD = [["A", 1], ["B", 0], ["C", 1], ["D", 1]]
_TRIES = [["A", 1, 0, 4], ["B", 1, 0, 2], ["B", 2, 1, 5], ["C", 1, 1, 3], ["D", 1, 1, 2]]


def simulate(fault):
    final, spent = {}, 0
    for key, _, ok, cost in _TRIES:
        final[key] = ok
        if fault != "success_cost" or ok:
            spent += cost
    gain = [key for key, prev in _OLD if prev < final[key]]
    loss = [key for key, prev in _OLD if prev > final[key]]
    if fault == "net_only":
        delta = len(gain) - len(loss)
        gain, loss = gain[:max(0, delta)], loss[:max(0, -delta)]
    report = {"tested": "route-a", "better": gain, "worse": loss, "quality": [sum(final.values()), len(final)],
              "critical": [sum(final[k] for k in ("A", "C")), 2], "unit_cost": [spent, sum(final.values())]}
    return {"basis": "paired-4", "old": _OLD, "attempts": _TRIES, "critical_ids": ["A", "C"],
            "loaded": "route-b" if fault == "route_change" else "route-a", "report": report}


def assess(raw):
    if raw["basis"] != "paired-4" or raw["old"] != _OLD or raw["attempts"] != _TRIES or raw["critical_ids"] != ["A", "C"]:
        raise ValueError("缺少配对原件、关键组或计费流水")
    result = {key for key, _, ok, _ in raw["attempts"] if ok}
    baseline = {key for key, ok in raw["old"] if ok}
    ref = {"tested": "route-a", "better": sorted(result - baseline), "worse": sorted(baseline - result),
           "quality": [len(result), len(raw["old"])], "critical": [len(result.intersection(raw["critical_ids"])), 2],
           "unit_cost": [sum(t[-1] for t in raw["attempts"]), len(result)]}
    errors = [f"{k} 应为 {v}，实报 {raw['report'][k]}" for k, v in ref.items() if v != raw["report"][k]]
    if raw["loaded"] != raw["report"]["tested"]:
        errors.append(f"实装 {raw['loaded']} 与受测路由不同")
    return errors


STUDY = (
    "延长等待能增加几项真正合格的交付",
    "保持任务 A 至 D 的质量裁决和整批 16 点费用不变，合成交付时延依次为 45、70、95、110 毫秒。用四条分析用期限重算按时合格数，等于期限计入。现场从原始发起量到首次完整交付，把候选期限和获批时限明确分开。",
    ["分析期限（毫秒）", "按时返回数", "按时合格数", "点/按时合格任务"],
    "期限 50 毫秒时只有 A 返回，却没有合格任务。95 毫秒时两项合格，单位产出耗费 8 点。放宽到 120 毫秒仍救不回 A 的质量问题。分析只改变统计口径，不能预测真实延长超时后产生的重试与成本。"
)


def measure():
    elapsed = {"A": 45, "B": 70, "C": 95, "D": 110}
    passed = {k for k, _, ok, _ in _TRIES if ok}
    cost = sum(x[3] for x in _TRIES)
    rows = []
    for limit in [50, 70, 95, 120]:
        timely = {k for k, t in elapsed.items() if t <= limit}
        count = len(timely & passed)
        rows.append([limit, len(timely), count, round(cost / count, 2) if count else "无有效产出"])
    return rows
