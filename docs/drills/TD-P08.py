"""选测与全量在同一制品上运行，按独立根因验证选测召回。"""

TITLE = "选测找到了两条失败，为什么仍漏掉一个必须修复的原因"

GUIDE = [
    ("独立保存全量范围",
     "选测程序可以读改动清单和关联关系，但不能自己定义用来评价它的全量集合。先从受支持入口、历史故障与强制配置收集本轮义务。对每项分别记录入选理由，排除项需要有隔离或不适用的依据。若只有一份选测后的清单，无法知道哪些任务已经在筛选前消失。"),
    ("同一候选上放入两种可区分的偏差",
     "实验中同一数值转换由两个入口使用。候选漏掉最后一格，两个入口都会得到 9 而非 10。独立的旧格式读取还把毫量级的原始值直接当作整单位，得到 3000 而非 3。另保留一个正常入口，检查选择器确实可以缩小执行范围。\n\n"
     "在参考端用事先确认的期望值定位偏差。复核人已通过单独恢复转换和旧格式读取确认两类根因。现场没有这种证据时，先复现各失败、做单处恢复对照，再合并，不从相同错误文案推断。"),
    ("漏选来自两条不同规则",
     "正常策略覆盖两个转换入口和旧格式读取，共三项。全量多一项无关对照。首个故障忽略兼容配置的依赖，留下两个失败，但它们只代表同一类根因。第二个故障只保留兼容入口，仍能发现旧格式缺陷，却不再触发共享转换。两种策略都漏掉两个确认根因中的一个，修复位置不同。"),
    ("识别全量与选测不可比的情况",
     "对照两组实际制品、输入快照、进程状态和配置。先跑全量可能预热缓存，选测先跑也可能改变共享数据。交换顺序并使用独立副本，还原仅一侧出现的故障。若同一输入两组都执行过而结果不同，先归为执行差异，不能直接算作选测漏检。"),
    ("怎样计算漏检，又不把同一个错误算两次",
     "按入口计，忽略兼容配置后还触发了三处失败中的两处。按已确认根因计，两个入口都指向边界，只覆盖两类中的一类。若把最后的筛选改成仅选兼容，按入口只剩三分之一，按根因仍是二分之一。优先修复哪一处要回到遗漏的风险与必须保留的入口。\n\n"
     "回放历史变更时，按当时可以得到的依赖图先选，再揭开同版全量结果。禁止根据已经看见的失败名单补改本轮入选集合。训练选择器用过的变更另列，留一段后续变更独立检验。"),
    ("试用选择器时保留退出办法",
     "发现关键路径漏选时，立即恢复相关子系统全量检查，保存当时的依赖图和过滤表达式。修正后用同一候选重新比较，再换一批未参与调参的历史变更复核。全量零缺陷时仍可核对必测差集和运行成本，但没有缺陷分母可估算检出能力。实验的候选带有故意保留的错误，选择器通过不代表产品可发布。"),
]

ROUTE = [
    ("独立清单", "冻结全量入口与历史复现条件"),
    ("回归选择", "按依赖及配置生成子集"),
    ("同版实跑", "保存两组原始值，先排除数据干扰"),
    ("根因复核", "从两组确认根因求差集并定位漏选入口"),
    ("退出条件", "关键漏选先切全量，再修筛选规则"),
]

CASES = [
    ("共享计算", "两个入口调用同一变更组件", "单独引入一处边界偏差", "两入口实值与组件修订", "两次失败归因后只计一个根因", "恢复组件再核两个入口"),
    ("配置驱动", "旧格式仍在支持范围", "只修改读取配置并执行选择", "配置差异、选测清单及旧端结果", "没有代码差异仍覆盖在用格式", "还原配置并核对保底检查"),
    ("反向依赖", "有多级调用关系", "变更末端组件，保持入口文件不变", "依赖路径和实际启动项", "间接使用方按风险进入回归", "恢复依赖图后复试"),
    ("多配置同名", "一个用例有新旧配置", "让缺陷只在旧配置出现", "实际参数与失败值", "按用例名去重不能丢掉旧配置", "对两种配置复验"),
    ("同版顺序差异", "两组会共享缓存", "交换选测和全量执行次序", "缓存命中、数据快照和根因轨迹", "顺序干扰单列，不冒充漏选", "各组重建初态后对照"),
    ("只有选测失败", "已确认两组都执行目标项", "单独改变选测端的并发条件", "两端的资源占用与首次异常", "先定位条件差异，不能按全量成功关闭", "恢复同样并发后重查"),
    ("全量无确认缺陷", "基线无已知偏差", "用完整对照运行评估选择器", "根因总数与必测范围差集", "零分母不报告零漏检率", "另用受控错误验证检出能力"),
    ("覆盖记录缺失", "已生成两组原件", "删去全量一个分片的结果副本", "冻结全量清单与缺失项", "对照不完整时暂停收益判断", "补回同版原件或重跑两组"),
    ("撤回选测", "存在经复核的关键漏选", "切换全量并运行下一轮", "实际调度清单与遗漏项结果", "切换后不再沿用旧过滤", "修复映射后先旁路复核"),
]

SOURCES = [
    ("Azure Pipelines · 测试影响分析", "https://learn.microsoft.com/en-us/azure/devops/pipelines/test/test-impact-analysis?view=azure-devops", "保留全量对照及未知变更时扩大执行范围的机制。"),
    ("Nx · 受影响项目遍历", "https://github.com/nrwl/nx/blob/master/packages/nx/src/project-graph/affected/affected-project-graph.ts", "核查反向可达范围，补测无法仅靠项目图表达的配置关系。"),
    ("paths-filter · 变更筛选", "https://github.com/dorny/paths-filter/blob/master/README.md", "检查触发来源和筛选基准，防止配置文件或保底任务被表达式排除。"),
]

FAULTS = {
    "omit_config": ("选测只读取代码影响，忽略兼容配置", "两个共享入口均报错，旧格式的独立缺陷没有被触发。"),
    "last_filter": ("后加入的兼容筛选替换原有并集", "只留下旧格式入口，丢失共享组件的边界回归。"),
}


def _inventory():
    return [
        {"id": "直接", "path": "convert", "input": 10, "expected": 10, "cause": "边界"},
        {"id": "间接", "path": "adapter", "input": 10, "expected": 10, "cause": "边界"},
        {"id": "兼容", "path": "legacy", "input": 3000, "expected": 3, "cause": "单位"},
        {"id": "未改", "path": "plain", "input": 6, "expected": 6, "cause": "控制项"},
    ]


def simulate(fault):
    tests = _inventory()
    code = {x["id"] for x in tests if x["path"] in ("convert", "adapter")}
    config = {x["id"] for x in tests if x["path"] == "legacy"}
    chosen = code | config
    if fault == "omit_config":
        chosen = code
    if fault == "last_filter":
        chosen = config

    def execute(selection):
        outputs = []
        for test in tests:
            if test["id"] not in selection:
                continue
            value = test["input"]
            if test["path"] in ("adapter", "convert"):
                value = min(9, value)
            elif test["path"] == "legacy":
                value = int(str(value))
            outputs.append({"id": test["id"], "value": value})
        return outputs

    return {"scope": tests, "selected": sorted(chosen), "partial": execute(chosen),
            "full": execute({x["id"] for x in tests})}


def assess(raw):
    if raw["scope"] != _inventory():
        raise ValueError("全量范围与封存计划不符")
    available = {x["id"]: x for x in raw["scope"]}
    if not raw["selected"] or len(raw["selected"]) != len(set(raw["selected"])):
        raise ValueError("选测清单为空或重复")
    found = {}
    for mode, required in [("full", sorted(available)), ("partial", sorted(raw["selected"]))]:
        rows = raw[mode]
        if sorted(x["id"] for x in rows) != required:
            raise ValueError(mode + " 未收齐预定结果")
        found[mode] = {available[x["id"]]["cause"] for x in rows
                       if x["value"] != available[x["id"]]["expected"]}
    full_values = {row["id"]: row["value"] for row in raw["full"]}
    for row in raw["partial"]:
        if row["value"] != full_values[row["id"]]:
            raise ValueError(f'{row["id"]} 选测与全量实测值不同，先核对运行条件')
    if not found["full"] or "控制项" in found["full"]:
        raise ValueError("全量对照或正常控制不可用")
    issues = []
    for cause in sorted(found["full"] - found["partial"]):
        entries = [x["id"] for x in raw["scope"] if x["cause"] == cause]
        issues.append(f"漏检{cause}，检查入口 {'、'.join(entries)}")
    return issues


STUDY = (
    "窗口缩短后，怎样保留必测入口并减少重复检查",
    "另取五个串行任务。直接检查耗时 2 分钟且必须执行，间接检查耗时 1 分钟，两者覆盖同一边界。兼容检查用 4 分钟覆盖单位，解析检查用 3 分钟覆盖编码，联合检查用 6 分钟同时覆盖单位和编码。枚举每档预算可容纳的集合，先保留直接检查，再按独立风险数最多、用时最短择优。现场按历史复现记录确认覆盖关系，把准备与恢复成本并入各组合。",
    ["可用预算（分钟）", "所选入口", "实际耗时（分钟）", "触及风险（类）", "未覆盖风险"],
    "预算 3 分钟时，加入间接检查虽然能多跑一项，却没有增加独立风险。5 分钟时可增加编码，8 分钟时直接加联合检查可触及全部三类，比三条独立入口少用 1 分钟。若兼容入口本身必须验证，联合检查不能替代它，要先把兼容也列为硬约束。这里比较已知覆盖关系，无法预言新缺陷，也不考虑并行执行和共享准备。",
)


def measure():
    from itertools import combinations

    catalog = {
        "直接": (2, {"边界"}), "间接": (1, {"边界"}), "兼容": (4, {"单位"}),
        "解析": (3, {"编码"}), "联合": (6, {"单位", "编码"}),
    }
    risks = set().union(*(coverage for _, coverage in catalog.values()))
    choices = []
    for count in range(1, len(catalog) + 1):
        for picked in combinations(catalog, count):
            if "直接" not in picked:
                continue
            cost = sum(catalog[name][0] for name in picked)
            covered = set().union(*(catalog[name][1] for name in picked))
            choices.append((len(covered), cost, picked, risks - covered))
    rows = []
    for budget in (2, 3, 5, 6, 8, 9):
        feasible = (item for item in choices if item[1] <= budget)
        count, cost, picked, gaps = min(feasible, key=lambda x: (-x[0], x[1], x[2]))
        rows.append([budget, "、".join(picked), cost, count, "、".join(sorted(gaps)) or "无"])
    return rows


CASES.extend([
    ("窗口不足时的同类重复", "已核准不可省略的入口、历史触发记录和串行时长", "逐步减少可用预算，比较按用例数量和按独立风险选出的集合", "各任务成本、已确认覆盖关系、实际选入的强制项", "重复命中同一原因不能填补另一风险，预算不足时明确列出缺口", "恢复原预算并以完整执行复核选择差集"),
    ("联合检查替代失效", "联合入口曾同时覆盖两条规则，现有一条改用新适配器", "分别在单独入口和联合入口重演原偏差，再更新覆盖关系", "每次到达路径、目标断言与用时", "联合入口未再触发的风险必须恢复专门检查", "撤销旧替代关系，复测原本会被省掉的入口"),
])
