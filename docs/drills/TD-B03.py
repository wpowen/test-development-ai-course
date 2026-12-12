from itertools import product
from math import ceil

TITLE = "通过率提高 50 个百分点，配对差的下界为何仍为负值"
GUIDE = [
    ("把每个来源的两版结果并排放", "四个独立来源的稳定版判定依次为 1、0、0、0，候选为 0、1、1、1。第二个来源多跑一次，结果相同。以来源等权计算，四个差分别为 −1、1、1、1，均值为 0.5。若按运行行数等权，均值变成 0.6。多跑一轮改变了第二个来源的权重。"),
    ("完整枚举这次重抽", "从四个来源有放回抽四次，一共 4⁴＝256 种有序抽法。每次保留抽中来源的两版和所有轮次，按来源算平均差。演练取经验分布的单侧第 5 百分位，采用升序第 ⌈0.05×256⌉＝13 项。\n\n负差来源被抽中四次有 1 种，三次有 12 种。第 13 项恰好落在 −0.5。复核器不重复枚举，直接用二项计数重建每个差值的出现次数。"),
    ("两条错误路径都能越过界限", "演练要求下界至少为 −0.25。按五条记录重抽，负差概率从 1/4 变为 1/5，下界升至 −0.2。把候选列错移一位，两版的平均值不变，差值却变成 0、1、1、0，下界升到 0。两种错误都会把原本证据不足的结论改成可继续。"),
    ("选择现场样本规模", "使用开发样本估计来源内相关、正负反转比例和缺测，按计划任务构成模拟无实际改善及最小有用改善两种情形。逐步增加独立来源数，记录每个规模下误选和正确选中的频率。先锁定主指标、关键层、查看次数和误判预算，再开放终审。"),
    ("何时不能用这个区间", "完整枚举消除了这组数据的抽样计算噪声，不能消除小样本和总体代表性的限制。四个来源仅供查算法。实际来源较多时使用足够次数的成组随机重抽，保留种子与分位算法，按层固定权重。样本过少、差值全相同或主要依靠一个来源时先补样，切勿把区间退化理解为没有风险。"),
]
ROUTE = [
    ("计划单位", "以独立来源登记任务及重复轮次"),
    ("组内配对", "按任务和轮次对齐两版，先求组内平均差"),
    ("重抽分布", "整组带走两版，用精确计数复核分位"),
    ("非劣界限", "下界跨过允许损失时保留原方案"),
    ("修复复验", "恢复来源与配对关系，按原规则重算"),
]
CASES = [
    ("重复次数失衡", "每个来源目标等权", "给一个来源增加相同结果的重复轮", "检查来源权重与汇总差", "点估计不因重复抬高该来源权重", "撤去追加轮并比较"),
    ("配对错位", "两版题目相同但导出顺序不同", "只对候选文件排序后重算", "对照任务和来源联合键", "按标识配对的结果不随顺序改变", "修正连接条件后再乱序"),
    ("成组重抽", "单一来源有多条关联任务", "查看一次抽到同一来源多次的样本", "核对该来源的全部轮次与抽中次数", "两版必须使用同一下标且保留抽中重数", "重建抽样清单再算"),
    ("分位边界", "小规模分布可以枚举", "让目标位置接近两个离散取值交界", "查排序位置和插值规则", "算法应与事前约定一致", "锁定分位定义重算历史结果"),
    ("缺一版本", "清单包含完整的两版任务", "移除某一来源的候选记录", "列出缺配对与未执行原因", "不能直接舍弃缺失来源", "补齐缺失版本再估计"),
    ("差值稀疏", "两版几乎全部同判", "检查重抽分布是否退化", "记录非零反转数与独立来源数", "零宽度不能证明总体等效", "增加独立来源或采用已批准替代方法"),
    ("关键层缺样", "小层承担独立约束", "保留总体规模但减少关键层来源", "分别查各层区间和覆盖", "总体改善不能替代关键层证据", "补足该层并按原权重再算"),
    ("反复挑选", "存在多名候选和多次观察", "复核最终选择对应哪次查看", "核对预定停测计划和选版记录", "不能从中途有利区间倒推终审通过", "另取未使用的终审样本"),
    ("有效反转稀少", "开发样本能按独立来源确认反转方向", "先指定等可能假设和最小有用胜率，再逐档增加反转数", "保留每档临界胜数、误选率、检出率及总来源需求", "全体任务规模不能直接当成反转数，反转不足时不宣称无差异", "换新来源按预登记规模一次性复验"),
]
SOURCES = [
    ("NIST · 二项概率累积", "https://www.itl.nist.gov/div898/handbook/eda/section3/eda366i.htm", "枚举单侧符号检验临界胜数，并在预定胜率下重算检出概率。"),
    ("SciPy · bootstrap 配对与区间方法", "https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.bootstrap.html", "配对须使用相同重抽下标，百分位法与默认方法需区分。"),
    ("GitHub · SciPy 重抽样实现", "https://github.com/scipy/scipy/blob/main/scipy/stats/_resampling.py", "配对机制不自动识别来源关系，应在调用前完成归组。"),
    ("NIST · 同时比较", "https://www.itl.nist.gov/div898/handbook/prc/section4/prc473.htm", "多项结论共同使用时另行分配误判风险。"),
]
FAULTS = {
    "rows": ("按五条运行记录重抽", "独立来源被多计，点估计变成 0.6，下界变成 −0.2。"),
    "rotate": ("按错误排序连接候选结果", "均值仍为 0.5，但配对差改变，下界变成 0。"),
}


def pairs():
    return [["a", 1, 1, 0], ["b", 1, 0, 1], ["b", 2, 0, 1], ["c", 1, 0, 1], ["d", 1, 0, 1]]


def simulate(fault):
    groups = {}
    for key, run, old, new in pairs():
        groups.setdefault((key, run) if fault == "rows" else key, []).append([old, new])
    means = [[sum(x)/len(x) for x in zip(*rows)] for rows in groups.values()]
    left, right = map(list, zip(*means))
    if fault == "rotate":
        right = right[1:] + right[:1]
    delta = [y-x for x, y in zip(left, right)]
    n = len(delta)
    distribution = sorted(sum(sample)/n for sample in product(delta, repeat=n))
    bound = distribution[ceil(len(distribution)*.05)-1]
    return {"version": "paired-4", "pairs": pairs(), "deltas": delta,
            "point": sum(delta)/n, "lower": bound, "draws": len(distribution),
            "decision": "advance" if bound >= -.25 else "hold"}


def assess(raw):
    from math import comb
    if (raw["version"] != "paired-4" or raw["pairs"] != pairs() or len(raw["deltas"]) not in (4, 5)
            or len(raw["deltas"])**len(raw["deltas"]) != raw["draws"]):
        raise ValueError("缺少封存配对、差值或统计协议")
    values = []
    for source in "abcd":
        rows = [y-x for key, _, x, y in raw["pairs"] if key == source]
        values.append(sum(rows)/len(rows))
    count = 0
    n = len(values)
    negative = values.count(-1)
    for hits in range(n, -1, -1):
        count += comb(n, hits) * negative**hits * (n-negative)**(n-hits)
        if count * 20 >= n**n:
            lower = 1 - 2*hits/n
            break
    errors = []
    if raw["deltas"] != values or raw["draws"] != n**n:
        errors.append(f"应按四个来源差值 {values} 成对重抽，共 {n**n} 种")
    if raw["point"] != sum(values)/n or raw["lower"] != lower:
        errors.append(f"点估计应为 0.5，下界应为 {lower}，实报 {raw['point']} 和 {raw['lower']}")
    if raw["decision"] != ("hold" if lower < -.25 else "advance"):
        errors.append("可靠下界不足以支持下一阶段")
    return errors


STUDY = (
    "为发现方向性改善，需要观察多少次反转",
    "单独规划一项单侧符号检验。每个独立来源只记一次胜负，同判不进入反转数。假设反转中候选胜出的概率为 50%，枚举使误选概率不超过 5% 的最小胜数。再假定真实胜率为 70%，按同一临界值计算检出概率。现场用开发资料估算反转比例和最小有用胜率，事先选定一行执行。",
    ["独立反转（对）", "最少胜出（对）", "等可能时误选（%）", "胜率七成时检出（%）"],
    "8 对至少胜 7 对才满足误选限制，但胜率真有七成时也仅约 25.53% 会被发现。64 对的检出概率约 92.36%。若只有一成任务发生反转，期望获得 64 对约需 640 个独立来源，实际仍可能不足。这里检验胜负方向，不能替代差值大小的非劣检验，也不允许逐档查看直到碰到显著结果。",
)


def measure():
    from math import comb
    rows = []
    for n in (8, 16, 32, 64, 128):
        def tail(k, p):
            return sum(comb(n, i)*p**i*(1-p)**(n-i) for i in range(k, n+1))
        wins = next(k for k in range(n+1) if tail(k, .5) <= .05)
        rows.append([str(n), wins, round(100*tail(wins, .5), 2), round(100*tail(wins, .7), 2)])
    return rows
