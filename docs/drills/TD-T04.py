"""从配对轮次算到来源组，穷举两次有放回重抽。"""
from collections import defaultdict
from itertools import product
from statistics import mean

TITLE = "把九轮输出摊在一起，改善与退化会交换方向"
GUIDE = [
    ("决定给谁相同的权重", "目标是比较原始来源的平均表现。先在任务内算达标率，再在来源内平分给同源变体，最后每个来源等权。若现场要估计每次实际请求的表现，改按真实到达分布加权。两种设计回答不同问题，不能看完结果再换权重。\n\n独立编号至少含来源、任务、计划轮次和配置。重试放在原轮次下面。到期未完成按既定承诺计分，采集丢失另行核对。只有完整可比的配对才能进入本实验。"),
    ("从九条记录手算原始差异", "甲只有一项任务一轮，稳定版成功而候选失败，差为负 100 个百分点。乙包含原题和改写，每题四轮，稳定版都未达标，候选各有两轮达标，来源差为正 50 个百分点。两来源等权后下降 25 个百分点。\n\n把所有轮次合并，候选相对稳定版会多三次成功，分差变成 3/9。把三道题当成三份独立材料则得到零差异。现场应追查为何某类任务被安排更多轮次，以及改写是否共享答案和来源。"),
    ("把小样本的重抽完整列出来", "两个来源有放回地各抽两次，总共四个有序结果。甲甲下降 100 个百分点，甲乙和乙甲各下降 25 个百分点，乙乙上升 50 个百分点。检验同一组重复抽中后有没有被集合去重，两版是否保持配对。这四个数只用来检查重抽实现，两个来源不能给出可靠的外推界限。"),
    ("把波动与关键错误分开交付", "正式评测按抽样层和独立来源成对重抽，保留每次选中的来源及重复次数，报告区间方法和预定停止规则。区间跨越容忍边界，按事前计划增加独立来源。若同一任务内波动过大，另安排对称重复。已确认的禁止行为不进平均分争议，立即暂停相应配置。修复计分后先重算旧轮次，再按新计划补测。"),
]
ROUTE = [
    ("调度记录", "逐任务核对两版相同的轮次编号。"),
    ("任务", "候选达标率减稳定版达标率。"),
    ("来源", "同源变体先合并，不能各算一票。"),
    ("重抽", "两版共用来源索引，保留抽中次数。"),
    ("判断", "对照权重与分差，重抽范围过窄时退回检查。"),
]
CASES = [
    ("轮数不等", "各任务轮数已在执行前确定", "分别按计划目标和全部轮次计算", "核对各任务实际权重", "目标估计量按事前约定，方向翻转需说明", "修正聚合后重算两版"),
    ("改写成组", "同一来源有多条等价改写", "增加改写数但不改变来源采样权重", "对照来源内权重与独立组数", "变体不增加独立组数", "恢复约定变体集并复算"),
    ("对侧缺轮", "已知某任务两版的完整计划", "只删去候选一条观察副本", "按任务和轮号核对缺口", "不能以剩余完整记录代表全组", "补齐原轮证据或两侧重跑"),
    ("重试冒充新轮", "某次尝试先失败后重试成功", "将两次尝试交给汇总器", "核查首次与最终指标及尝试关系", "原轮只计一次，首次失败仍可见", "恢复关联后复算重试开销"),
    ("同组重复抽中", "有可核查的小样本重抽表", "让同一来源多次进入一轮抽样", "核查抽中次数和重算权重", "重复次数保留，不按集合去重", "恢复预设抽样方案并对照"),
    ("配对打散", "两版各自任务顺序不同", "打乱一侧的记录次序", "按稳定键比对每一对输入和结果", "行序变化不能改变配对差", "还原顺序，追加同名不同来源任务"),
    ("极少独立组", "重复轮多但只来自少数来源", "按目标精度重审可推断范围", "提交独立来源数及各组差异", "证据不足时只报告实测集合", "按原规则补新来源再估计"),
    ("中途改版", "同一任务跨多个执行窗口", "混入一条不同修订的回放记录", "核对每轮部署端修订和配对编号", "错版结果不得纳入当前候选", "锁定修订后重跑受影响配对"),
]
SOURCES = [
    ("NIST · 方差分量", "https://www.itl.nist.gov/div898/handbook/prc/section4/prc44.htm", "分开估计来源差异和组内扰动，在独立且均衡的假设下推演不同重复分配的标准误。"),
    ("SciPy · 配对重抽", "https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.bootstrap.html", "样本共用重抽索引，先明确索引指向来源组还是单个输出。"),
    ("GitHub · SciPy 重抽实现", "https://github.com/scipy/scipy/blob/main/scipy/stats/_resampling.py", "核对配对索引和统计量的作用次序，小样本用穷举检查重复权重。"),
    ("LangSmith · 重复执行", "https://docs.langchain.com/langsmith/repetition", "执行次数和独立任务量分开记录，再选适用的聚合方法。"),
]
FAULTS = {
    "pool_runs": ("把九轮贡献直接平均", "报告多出 3/9 的改善，实际上来源等权后下降 25 个百分点。"),
    "split_family": ("把乙的改写拆成新来源", "重抽单位由两个变成三个，有序结果从四种增加到二十七种，均值变为零。"),
}

def simulate(fault):
    rows = []
    for group, task, old, new in (("甲", "a", "1", "0"), ("乙", "b", "0000", "1100"), ("乙", "c", "0000", "1010")):
        for n, (a, b) in enumerate(zip(old, new), 1):
            rows.append([group, task, n, int(a), int(b)])
    tasks, units = defaultdict(list), defaultdict(list)
    for family, task, n, a, b in rows:
        tasks[(family, task)].append(b - a)
    for (family, task), diffs in tasks.items():
        units[task if fault == "split_family" else family].append(mean(diffs))
    effects = [mean(values) for values in units.values()]
    delta = mean(b - a for _, _, _, a, b in rows) if fault == "pool_runs" else mean(effects)
    samples = [mean(pick) for pick in product(effects, repeat=len(effects))]
    return {"pairs": rows, "groups": list(units), "mean": delta, "resamples": samples}

def assess(raw):
    expected = [["甲", "a", 1, 1, 0]]
    for task, wins in (("b", {1, 2}), ("c", {1, 3})):
        expected += [["乙", task, n, 0, int(n in wins)] for n in range(1, 5)]
    if sorted(raw["pairs"]) != sorted(expected):
        raise ValueError("原始配对与已封存轮次或结果不符")
    errors = []
    if sorted(raw["groups"]) != sorted(["甲", "乙"]):
        errors.append(f"同源改写被拆开，独立单位为 {raw['groups']}")
    if raw["mean"] != -0.25:
        errors.append(f"来源等权应为 −25 个百分点，报告为 {100 * raw['mean']:.2f} 个百分点")
    if sorted(raw["resamples"]) != [-1, -0.25, -0.25, 0.5]:
        errors.append(f"应保留甲乙与乙甲共四种有序抽取，实际 {len(raw['resamples'])} 种")
    return errors

CASES.append(("补来源还是补轮次", "试跑能估计同源相关程度和资源预算", "比较固定总调用数下不同来源与轮次分配", "核对来源间差异和同一来源内部波动", "补轮次不得虚增独立来源数量", "保留选定分配及假设，在新来源上复核"))

STUDY = (
    "同样二十四次配对调用，优先扩来源还是增加重复",
    "固定每版二十四次运行。假设任务差异可分为独立的来源效应和轮次扰动，标准差分别为 20 和 10 个百分点，各来源轮数相同。均值方差等于来源方差除以独立来源数，再加轮次方差除以总轮数。现场从非封存试跑估算两个方差分量，并用实际采集成本比较可行分配。",
    ["独立来源（组）", "每来源轮数", "每版调用（次）", "均值标准误（百分点）"],
    "三组各跑八轮的标准误约 11.73 个百分点，十二组各两轮约 6.12 个百分点。若要判断同一任务是否每轮都成功，仍需保留重复。此处是给定方差的均衡设计推演，不能作为实测置信区间，轮次有关联时要重新估计。",
)

def measure():
    from math import sqrt
    rows = []
    for groups in (3, 4, 6, 8, 12, 24):
        repeats = 24 // groups
        error = sqrt(20**2 / groups + 10**2 / (groups * repeats))
        rows.append([str(groups), repeats, groups * repeats, round(error, 2)])
    return rows
