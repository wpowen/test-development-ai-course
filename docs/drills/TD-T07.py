"""枚举有约束的三因素输入，独立检查成对投影、强制组合与拒绝路径。"""

from itertools import combinations, product

TITLE = "十二个参数对全都命中，为什么还缺一项关键交互"

GUIDE = [
    ("先确认被排除的组合在什么地方失效",
     "选三个开关，规则要求至少一个开启。八种完整输入只有全关闭不合法。评审人另指定全部开启时必须测试一次，因为此时有三项共同生效。全关闭要在拒绝路径验证，不能拿它替正向测试补覆盖。\n\n"
     "现场先确认互斥来自协议限制、配置约束还是目前环境无法构造。只有被有效规则排除的输入才移出正向分母。环境无法提供的组合保留为执行缺口。"),
    ("从完整合法行推回参数对",
     "三列有三种列对，每种列对含四种二元取值。即使两列都关闭，第三列仍可打开，所以十二个参数对都合法。独立复核器把每个开关的实际取值与列位置一起记录。它只接收通过校验且进入目标分支的输入。\n\n"
     "实验从七条正向输入中删除全开启一行，剩余六条仍覆盖全部十二个参数对。三开路径没有执行，成对覆盖率却保持不变。强制高阶组合需要用完整输入另查。"),
    ("输入合法不等于目标实际收到了它",
     "另一处故障在接收端合并设置时忽略第三个开关。只开启第三项的合法输入被改成全关闭，其他开启第三项的输入也被折叠。此时生成器导出的七行看似齐全，判定位置却已缺少与第三列有关的交互。先查转换前后的第一个差异，再决定是否增补数据。"),
    ("数值边界和状态前提另取证",
     "实际参数可能是整数范围、精度受限的读数或操作历史。先用分区代表值和边界两侧最近的可表示值建立离散输入。若生成操作序列，记录每一步进入条件和可观察的不变量。为了缩减失败输入删除前序动作时，先重建初态，确保仍由同一条件触发相同错误。"),
    ("约束改变后为什么不能只删掉非法行",
     "若新增规则规定前两个开关不得同时打开，110 和 111 都失去合法性，原来的强制三开与新规则直接冲突。先请规则负责人裁决适用版本，不能悄悄从分母删掉强制项。其余参数对也要从新的完整合法行重新推导。\n\n"
     "用 PICT 生成时把已经生效的互斥条件写入模型，再独立检查结果。一个被删整行往往还承担其他合法参数对的覆盖，直接过滤可能把它们一起删掉。执行端另保留非法输入，具体检查拒绝发生在哪一层。"),
    ("扩充覆盖还是提高交互强度",
     "先保护已知高阶组合，再对剩余区域选择交互强度。大输入域无法枚举时，从待核参数对出发求能否扩展成合法整行，找不到解与求解资源耗尽分开。撤销错误过滤后按实际生效值重新投影，再用新的输入顺序检查覆盖是否依赖先前状态。"),
]

ROUTE = [
    ("规则域", "区分七个合法整行和一个拒绝输入"),
    ("生成端", "保留明确要求的三项联动"),
    ("接收端", "回读实际开关，过滤或折叠需定位"),
    ("覆盖复算", "合法行算参数对，强制整行另核"),
    ("复测", "保留失败原值，重置后定向补齐"),
]

CASES = [
    ("全关闭拒绝", "约定至少一个开关开启", "提交全关闭输入", "入口校验与目标执行记录", "应被拒绝且不计正向覆盖", "恢复任意合法输入并确认正常"),
    ("唯一可达扩展", "一个参数对只能由特定第三项补齐", "构造该参数对并切换第三项", "完整行与进入条件", "合法扩展能进入，非法扩展单列", "重新投影覆盖"),
    ("三项同时生效", "强制要求已独立签认", "剔除三项全开行后复算", "参数对清单与强制整行", "成对齐全也应指出高阶缺口", "补回全开输入并核实目标实值"),
    ("默认值覆盖", "启用多层配置合并", "将显式设置与默认值设成相反", "输入原文、装配值和判定值", "按规则取得实参，不能静默折叠", "恢复配置次序再跑差异行"),
    ("相邻数值跨界", "某开关由精度受限的数值派生", "取分界前后最近可表示值", "转换前后记录与分支结果", "两侧真的走到不同判定", "恢复原精度再验证等号"),
    ("改约束后删行", "旧集合已覆盖合法参数对", "收紧一条互斥约束并删去非法行", "新旧可达投影与实测差集", "原行内其他可达交互必须重算", "补缺失的合法扩展"),
    ("缩减前提", "保留一条失败操作序列", "逐步删前置动作并重建初态", "每步状态和首个偏差", "触发条件改变时不能称原错误已缩减", "重放原序列和最小复现"),
    ("执行缺口", "生成器输出均完整", "从试验批次取消一项关键输入", "调度记录与实际接收轨迹", "不凭生成完成补执行证据", "按完整初态补跑"),
    ("重复预算", "输入池大小已知", "比较有放回抽样和整组不重复执行", "独立整行数与强制组合命中数", "重复次数不增加唯一覆盖", "先排入强制组合再分配余量"),
]

SOURCES = [
    ("NIST · 组合测试实践", "https://www.nist.gov/publications/practical-combinatorial-testing", "低阶交互覆盖不能推断所有高阶故障都已验证。"),
    ("Microsoft PICT · 约束和负向值", "https://github.com/microsoft/pict/blob/main/doc/pict.md", "合法集合和拒绝输入分开生成，移除整行后重新核算。"),
    ("Hypothesis · 状态前提", "https://hypothesis.readthedocs.io/en/latest/stateful.html", "关注真正进入目标的动作，并在缩减后确认前提仍然成立。"),
]

FAULTS = {
    "trim_triple": ("压缩集合时移去三个开关全开的输入", "参数对仍齐全，独立要求的三项联动没有执行。"),
    "force_default": ("接收端总用默认值覆盖第三列", "部分合法输入被意外拒绝，与第三列相关的参数对不再命中。"),
}


def simulate(fault):
    sent = [list(x) for x in product([0, 1], repeat=3)]
    if fault == "trim_triple":
        sent = [x for x in sent if sum(x) < 3]
    log = []
    for row in sent:
        actual = list(row)
        if fault == "force_default":
            actual[-1] = 0
        log.append({"sent": row, "used": actual, "entered": sum(actual) >= 1})
    return {"required": [1, 1, 1], "sent_count": len(sent), "observations": log}


def assess(raw):
    rows = raw["observations"]
    if raw["required"] != [1, 1, 1] or len(rows) != raw["sent_count"] or not rows:
        raise ValueError("缺少强制组合或实际接收明细")
    legal = {tuple(map(int, format(n, "03b"))) for n in range(1, 8)}
    valid, rejected, issues = set(), set(), []
    for row in rows:
        start, used = tuple(row["sent"]), tuple(row["used"])
        if len(used) != 3 or len(start) != 3 or set(used + start) - {0, 1}:
            raise ValueError("三列开关记录格式不正确")
        if start != used:
            issues.append(f"实际输入被改写 {start} 变成 {used}")
        if row["entered"] is not (start in legal):
            issues.append(f"{start} 与独立准入规则不一致")
        if row["entered"] and used in legal:
            valid.add(used)
        elif not row["entered"]:
            rejected.add(start)
    if (0, 0, 0) not in rejected:
        issues.append("未验证全关闭输入的拒绝路径")
    if tuple(raw["required"]) not in valid:
        issues.append("没有执行三个开关同时开启的路径")
    for i, j in combinations(range(3), 2):
        need = {(x[i], x[j]) for x in legal}
        actual = {(x[i], x[j]) for x in valid}
        for pair in sorted(need - actual):
            issues.append(f"第{i+1}、{j+1}列缺 {pair}")
    return issues


STUDY = (
    "同样四次执行，随机抽取和按约束选行相差多大",
    "正向域仍是七个合法整行。每个预算下先按等概率独立有放回抽取，用所有序列数减去从未抽到三开行的序列数，算至少命中一次的概率。再枚举所有不重复的选行集合，分别数出覆盖十二个合法参数对的集合，以及同时保住三开行的集合。现场替换真实约束和强制清单，按执行后的参数值核对。负向拒绝路径单列，不占表内预算。",
    ["正向预算（次）", "有放回命中三开（%）", "不重复选法（种）", "成对齐全（种）", "成对且三开齐全（种）"],
    "四行有 35 种不重复选法，只有一种能把全部参数对和三开行都留下。它由三个仅开一项的输入和三开行组成。六行时有 4 种能覆盖所有参数对，仍有一种丢失三开行。即使独立随机抽七次，命中三开的概率也只有 66.01%。小域可直接挑满足约束的行集，大域应先锁定强制交互再补覆盖。有偏采样或去重生成不能沿用这个概率。",
)


def measure():
    domain = [row for row in product((0, 1), repeat=3) if any(row)]
    keys = list(combinations(range(3), 2))
    target = (1, 1, 1)
    projections = {row: {(i, j, row[i], row[j]) for i, j in keys} for row in domain}
    needed = set().union(*projections.values())
    rows = []
    for size in range(1, len(domain) + 1):
        ways = len(domain) ** size
        without = (len(domain) - 1) ** size
        total = paired = joint = 0
        for chosen in combinations(domain, size):
            total += 1
            reached = set().union(*(projections[row] for row in chosen))
            if reached == needed:
                paired += 1
                joint += int(target in chosen)
        rows.append([size, round(100 * (ways - without) / ways, 2), total, paired, joint])
    return rows


CASES.append(("最小组合能否落地", "正向域足够小，可枚举合法行且另有高阶强制项", "按预算枚举满足两项要求的集合，实际运行最小集合并交换顺序重跑", "可行选法、最小行集、接收端有效参数及拒绝样本", "每项强制交互真正执行且合法参数对齐全，负向样本不充数", "撤回预算限制，恢复全量后重核漏项"))
SOURCES.append(("Python · 不重复组合枚举", "https://docs.python.org/3/library/itertools.html#itertools.combinations", "按不重复整行枚举选法，另按有放回序列计算三开命中概率，避免混用分母。"))
