"""用来源连通性与接触历史分别审计封存资格。"""
TITLE = "换了题面仍会泄题，先追合成输入，再追评分反馈"
GUIDE = [
    ("把封存判断放在切分之前", "从采集系统导出原件、会话、译文和合成任务的来源关系。独立保管人另从评审系统拿到逐题答案、误差分析与调参人员的接触记录。把会影响答案的材料纳入关系表。公共格式模板不应把所有任务连成一大组，是否携带答案要由领域人员复核。"),
    ("沿两个来源找到第三道题", "任务 A 依赖甲，B 同时依赖甲、乙，C 只依赖乙。A 用过以后，B、C 都不再适合独立终审。实现用共享来源构建邻接关系，从所有已接触任务出发，直到没有新邻居为止。只取合成题的第一个来源，会把 C 留在封存区。复核人从原件向任务反查，使用与分组器相反的遍历方向。"),
    ("题面未见过，反馈已经用过", "D 的原题从未被调试端读取，但逐题评分反馈已参加版本选择。它与 A、B、C 没有来源交集，也要撤销独立资格。E 没有接触记录且使用另一份材料，是这一轮唯一保留项。把 D 单独跑进历史回归是可行的，不能再拿它证明本轮候选对未见任务的表现。\n\n平台只有匿名、汇总反馈时，先核实能否反推出单题，以及是否反复用它选择版本。不能简单按一次查看就认定全部数据泄漏。"),
    ("按时间和用途补回覆盖", "对需模拟未来使用的任务，再查材料真正可用的时间。来源跨越切分日时，整组封存或移除跨期桥接样本后重建关系。补题先看受影响语言与风险的独立来源数，避免用同源改写恢复表面数量。确认接触后暂停相关独立结论，封存旧清单和访问记录，换入新来源后让所有候选按同一新清单重测。"),
]
ROUTE = [
    ("采集", "核准所有原件和合成来源，缺来源的先隔离。"),
    ("调试日志", "读取直接接触和用于选版的逐题反馈。"),
    ("来源关系", "从已接触任务扩展到全部关联材料。"),
    ("独立复核", "从原始材料反向核查封存名单。"),
    ("换集", "受影响组转入回归，补新来源后重测全部候选。"),
]
CASES = [
    ("译文与原题", "原题和译文有同一来源凭据", "只将原题投入调试", "查两条记录的最终用途", "译文不能以新编号进入终审", "替换整组并查来源交集"),
    ("多源桥接", "有两组原件和一条合成输入", "把合成输入关联到两个原件", "从合成记录核查全部父项", "连通组不得跨调试与终审", "移除无效关联后重建全组"),
    ("共享格式", "不同来源仅共享固定格式", "去掉公共格式后比较答案线索", "保存独立复核的归组理由", "格式相似不能直接当作内容泄漏", "保留规则版本并复查异常大组"),
    ("源项遗失", "派生样本只有局部追踪记录", "撤去一个来源凭证的副本", "核对生成清单与原件目录", "来源待核时禁止进入独立集合", "补齐来源后重新计算归组"),
    ("逐题反馈", "调试人员看不到封存输入", "在隔离审查中让逐题反馈进入选版记录", "对照访问时间与候选变更历史", "已用于选版的条目撤销独立资格", "停发逐题反馈，换新组盲测"),
    ("跨期信息", "原件公布和实际接入时点不同", "按历史时点重建可用资料", "查访问生效记录及输入快照", "早期任务不能依赖后来可见的内容", "重设时间边界，复核跨期组"),
    ("未授权导出", "使用无敏感内容的封存替身", "以普通调试身份请求导出", "核对保管端授权和隔离接收端记录", "未获准的原件、答案、逐题反馈均不可达", "释放测试账号并复查授权读取"),
    ("补样后代表性", "一类稀有来源因接触失效", "补入全新来源并按旧规则分层", "逐层核对独立组数与改写数量", "改写不能当作新增来源抵消缺口", "冻结替代版本，让候选同时重测"),
]
SOURCES = [
    ("scikit-learn · Jaccard 相似度", "https://scikit-learn.org/stable/modules/generated/sklearn.metrics.jaccard_score.html", "用两集合交集与并集的大小之比筛选近似文本，再独立复核实际派生关系。"),
    ("scikit-learn · 分组交叉验证", "https://scikit-learn.org/stable/modules/cross_validation.html#cross-validation-iterators-for-grouped-data", "分组器只能隔离给定的组，先自行查清同源传播。"),
    ("GitHub · scikit-learn 划分逻辑", "https://github.com/scikit-learn/scikit-learn/blob/main/sklearn/model_selection/_split.py", "组间隔离和类别平衡是两个问题，切分后另看少数组。"),
    ("LangSmith · 数据集管理", "https://docs.langchain.com/langsmith/manage-datasets", "按实际读取的子集核对实验用途，标签本身不能证明隔离。"),
]
FAULTS = {
    "first_parent": ("归组只保留首个来源", "跨来源合成题 B 未能连接 C，C 被错误留作独立终审。"),
    "skip_feedback": ("忽略用于选版的逐题反馈", "D 虽无原文阅读记录，却因泄露反馈失去独立资格。"),
}

def simulate(fault):
    tasks = [["A", ["甲"]], ["B", ["甲", "乙"]], ["C", ["乙"]], ["D", ["丙"]], ["E", ["丁"]]]
    audit = [["A", "调试"], ["D", "逐题选版"]]
    blocked = {key for key, kind in audit if kind == "调试" or fault != "skip_feedback"}
    graph = {k: set() for k, _ in tasks}
    owners = {}
    for k, origins in tasks:
        for src in origins[:1] if fault == "first_parent" else origins:
            other = owners.setdefault(src, k)
            graph[k].add(other)
            graph[other].add(k)
    queue = sorted(blocked)
    while queue:
        for key in sorted(graph[queue.pop()] - blocked):
            blocked.add(key)
            queue.append(key)
    return {"tasks": tasks, "audit": audit, "held": sorted(blocked), "sealed": sorted(set(graph) - blocked)}

def assess(raw):
    if raw["tasks"] != [["A", ["甲"]], ["B", ["甲", "乙"]], ["C", ["乙"]], ["D", ["丙"]], ["E", ["丁"]]]:
        raise ValueError("原件清单不完整")
    if raw["audit"] != [["A", "调试"], ["D", "逐题选版"]]:
        raise ValueError("接触历史不完整")
    blocked = {key for key, _ in raw["audit"]}
    while True:
        used = {s for k, refs in raw["tasks"] if k in blocked for s in refs}
        new = {k for k, refs in raw["tasks"] if used.intersection(refs)}
        if new == blocked:
            break
        blocked = new
    if sorted(raw["held"] + raw["sealed"]) != [k for k, _ in raw["tasks"]]:
        raise ValueError("划分遗漏或重复任务")
    errors = []
    for key in sorted(blocked ^ set(raw["held"])):
        reason = "已用于逐题选版" if key == "D" else "与调试材料连通" if key in blocked else "未接触的独立来源"
        errors.append(f"{key} 用途错误，{reason}")
    return errors

CASES.append(("近重复筛选成本", "人工核准同源、反向和不同来源的近似文本对", "逐档调整字符特征筛选线", "按每档统计复核工作量与漏掉的同源对", "保留来源追踪，否定词差异须人工复查", "恢复选定筛选线，补审边界附近的文本对"))

STUDY = (
    "相似度能省下多少人工核查，又会漏掉谁",
    "将“档案归档后允许编辑”与同源改写“归档之后可修改档案”、同源原句、独立反向条款“档案归档后禁止编辑”和无关句“目录按名称排序”比较。各取连续两字组成集合，用交集大小除以并集大小。现场从真实派生记录和独立原件各取盲审文本对，逐档报告送审量、误报和漏报。",
    ["筛选下限（%）", "送审（对）", "同源漏掉（对）", "不同源入选（对）"],
    "只留完全相同的句子会漏掉改写。把下限降到四成，反向条款因共享字面片段进入候选，改写仍未找回。相似度适合安排复核顺序，多来源关系仍要从原件和衍生记录取得。四组文本不足以替现场选择阈值。",
)

def measure():
    def grams(text):
        return {text[i:i+2] for i in range(len(text)-1)}
    base = grams("档案归档后允许编辑")
    pairs = [("归档之后可修改档案", True), ("档案归档后允许编辑", True),
             ("档案归档后禁止编辑", False), ("目录按名称排序", False)]
    scored = [(100 * len(base & grams(q)) / len(base | grams(q)), same) for q, same in pairs]
    rows = []
    for threshold in (10, 25, 40, 70, 100):
        rows.append([str(threshold), sum(s >= threshold for s, _ in scored),
                     sum(s < threshold and y for s, y in scored),
                     sum(s >= threshold and not y for s, y in scored)])
    return rows
