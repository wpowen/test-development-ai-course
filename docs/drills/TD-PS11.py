"""可重现的两阶段检索与上下文装配，用组件切回对照定位变化。"""
TITLE = "同样少答对一道题，究竟是候选排序变了，还是证据被截掉了"

GUIDE = [
    ("先复现原始损失，再选对照", "从已获准的脱敏样本中选取一项确定退化、另一项一直正常的任务。保留发送时的问题、获准语料快照、必要证据清单和原始答案。独立标注人先写下必须出现的事实，明确可替代来源和不可泄露内容。若评分器也改过，先把同一组旧输出交两版规则复核。"),
    ("在本机观察两个会丢资料的地方", "受损任务需要片段 a 和 b，另有干扰片段 x。旧排序得分依次为 9、8、7，取前两项。按片段成本装入上下文，a 占 3 个合成单位，b 占 2 个，预算 5 时刚好装下。对照任务仅需 c，占 2 个单位。\n\n故障一把 x 提到 10 分，b 落在候选之外。故障二只把上下文预算缩到 4，b 仍在候选里却没有进入最后输入。两个版本最终都只有一项满足要求，实际修复位置不同。"),
    ("把切回动作变成可检验的因果假设", "每轮保留当前配置、仅切回排序、仅恢复预算以及完整旧配置。按任务比较首个不同的阶段，再检查仅恢复该环节能否让原条件重新成立。若两处同时变化，单独恢复任一项仍可能失败。仅组合恢复时限定结论，不能把两个版本差异归给某一处修改。"),
    ("照着现场数据接入", "记录实际检索结果、过滤原因、重排顺序、送入模型的片段及截断边界。模型版本与工具响应固定，写操作换成本地替身。候选里有资料但回答仍不正确时，继续检查最终输入及生成内容。演练用确定性的证据包含关系，不执行模型，不评价真实语言表达。"),
    ("修复后的复核人与观察窗口", "由值班人先限制受损路由，保存原有分组及停止条件。复核人从未参与诊断的同类任务选留出样本，交替运行基线与修复版本，按独立来源汇总。任务构成改变时先重算固定权重结果，再核对真实用户承担的影响。观察期须覆盖路由刷新和缓存过期，旧配置重新出现时回到隔离阶段。"),
]
ROUTE = [("独立依据", "把必需证据和控制组分别封存"), ("候选排序", "看必要片段是否进入前列"), ("上下文装配", "核对实际装入内容与预算"), ("仅切回一项", "不能单项恢复就测试组合"), ("留出复验", "对照组受损则维持隔离")]
CASES = [
    ("同输出换评分器", "保留已核实原始输出", "分别采用两版评分规则", "逐项评分和人工复核分歧", "区分评分变化与输出变化", "按同一规则重报两组"),
    ("候选掉出前列", "索引版本固定，证据仍在", "调整一条干扰资料的排序", "截取前后的候选标识", "定位到排序，恢复原顺序后能重现改善", "还原排序并检查对照组"),
    ("必要证据被裁剪", "候选完整且顺序未变", "收紧上下文预算", "最终输入、资料长度及剩余量", "被截掉的依据不得算作已提供", "回到原预算并复验临界长度"),
    ("两处同时改变", "排序和预算各可切换", "运行全部新旧搭配", "每个配置的成对任务结果", "单项无效时不能断言单一根因", "恢复获准组合后再查未改组"),
    ("权限合法过滤", "资料不再对当前身份可见", "在隔离语料上刷新访问规则", "授权版本及检索前后清单", "正确限制不能按漏检修复", "改用仍获准的依据复核"),
    ("控制组变化", "存在同路由正常任务", "仅恢复怀疑组件", "退化组与控制组分别计数", "不得只保留有改善者", "回退后定位共享配置影响"),
    ("重复样本", "同源问题有多个改写", "按原始来源重新分组", "来源组和重复轮次", "重复输出不增加独立样本量", "补取新来源后重新比较"),
    ("预算敏感度", "片段长度与顺序可核实", "在临界值两侧逐档增加预算", "装入的片段与未用单位", "区分资源不足和排序限制", "按真实分词规则重测"),
    ("索引不可还原", "有历史评分但缺当时快照", "尝试重放退化输入", "索引修订和缺失项", "只记可观察关联", "取得同版只读副本再回放"),
    ("缓存更新后复发", "修复版已进入限定路由", "跨刷新点再读实例配置", "任务实际模型与索引修订", "旧版本不得重新接管", "按批准路由恢复并重新计时"),
]
SOURCES = [
    ("LangSmith · 比较实验", "https://docs.langchain.com/langsmith/compare-experiment-results", "对相同任务逐项比较配置与运行轨迹，不只读总体分数。"),
    ("Langfuse · 提示实验", "https://github.com/langfuse/langfuse-docs/blob/main/content/docs/evaluation/experiments/experiments-via-ui.mdx", "并列配置前冻结数据集，检索与工具输入需要另外固定。"),
    ("Evidently · 漂移比较", "https://docs.evidentlyai.com/metrics/explainer_drift", "输入分布变化与输出质量单独检查，避免错判能力退化。"),
    ("LangSmith · 检索与回答分层评估", "https://docs.langchain.com/langsmith/evaluate-rag-tutorial", "分别观察检索资料与输入的关系、答案与依据的关系，再增加实际装配后的内容检查。"),
]
FAULTS = {
    "rank_shift": ("只提高干扰片段的分数", "b 在候选阶段消失，恢复排序后任务完整。"),
    "trim": ("只缩小输入预算", "b 仍被检索到，却未进入上下文，复原预算后可用。"),
    "combined": ("同时提高干扰分数并收紧预算", "恢复任一因素都无法单独补全证据。"),
}
_DATA = [["target", [["a", 9, 3], ["b", 8, 2], ["x", 7, 1]]], ["control", [["c", 9, 2]]]]
_NEED = {"target": ["a", "b"], "control": ["c"]}


def _pack(chunks, boost, budget):
    order = sorted(chunks, key=lambda x: -(x[1] + (boost if x[0] == "x" else 0)))[:2]
    used, chosen = 0, []
    for key, _, size in order:
        if used + size > budget:
            break
        chosen.append(key)
        used += size
    return [[row[0] for row in order], chosen, used]


def simulate(fault):
    boost = 3 if fault in ("rank_shift", "combined") else 0
    budget = 4 if fault in ("trim", "combined") else 5
    runs = []
    for name, step, cap in [("candidate", boost, budget), ("rank_back", 0, budget),
                            ("size_back", boost, 5), ("base", 0, 5)]:
        traces = [[task] + _pack(chunks, step, cap) for task, chunks in _DATA]
        runs.append([name, step, cap, traces])
    return {"version": "replay-2", "data": _DATA, "required": _NEED, "runs": runs}


def assess(raw):
    runs = raw["runs"]
    if raw["version"] != "replay-2" or raw["data"] != _DATA or raw["required"] != _NEED:
        raise ValueError("回放对象或参考资料变更")
    if [r[0] for r in runs] != ["candidate", "rank_back", "size_back", "base"]:
        raise ValueError("没有完整的切回对照")
    boost, cap = runs[0][1:3]
    if [r[1:3] for r in runs] != [[boost, cap], [0, cap], [boost, 5], [0, 5]]:
        raise ValueError("单变量对照混入其他条件")
    errors, recovered = [], []
    for name, step, limit, traces in runs:
        if [x[0] for x in traces] != ["target", "control"]:
            raise ValueError("丢失任务级观察")
        complete = True
        for task, candidates, prompt, size in traces:
            lengths = {x[0]: x[2] for x in dict(_DATA)[task]}
            if not candidates or not prompt:
                raise ValueError("缺少候选或输入原件")
            if size != sum(lengths[k] for k in prompt) or size > limit or candidates[:len(prompt)] != prompt:
                errors.append(f"{name}/{task} 长度或实际输入与候选不符")
            lost = set(_NEED[task]) - set(prompt)
            if lost:
                complete = False
                where = "候选排序" if lost - set(candidates) else "上下文裁剪"
                if name in ("candidate", "base") or task == "control":
                    errors.append(f"{name}/{task} 在{where}缺 {sorted(lost)}")
        if complete:
            recovered.append(name)
    if errors:
        errors.append(f"完整满足的组合 {recovered}")
    return errors


STUDY = (
    "继续增加上下文预算还有用吗",
    "固定候选上限为两个片段，依次给出 3 至 6 个合成单位。对原排序和干扰项提前的排序分别装配，逐档核对两项必要资料。现场把合成长度替换成目标分词器的实际占用，先扣掉模板和输出预留。",
    ["可用单位", "原排序装入", "必要项命中数", "干扰提前装入", "必要项命中数（新）"],
    "原排序从 4 提到 5 时补回 b，再增加预算没有新增证据。干扰提前时即使给 6 个单位也只命中一项，先查排序和候选上限。这里没有测量更长上下文带来的费用与时延。"
)


def measure():
    table = []
    for cap in range(3, 7):
        row = [cap]
        for boost in (0, 3):
            _, keys, _ = _pack(_DATA[0][1], boost, cap)
            row.extend(["、".join(keys), len(set(keys) & set(_NEED["target"]))])
        table.append(row)
    return table
