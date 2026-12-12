"""执行真实边界断言，用配对原任务独立核算人时、维护和检出差异。"""
TITLE = "编写少用的时间，能否抵住复核、维护和一次关键漏检"

GUIDE = [
    ("分派之前就要保存任务池", "在可公开的隔离任务中按难度与经验分层，记录谁可参加、谁退出以及在何时退出。相同任务由不同人完成两种流程，跨任务平衡各自接触的流程。评分人看不到作者和辅助方式，任务保管人单独保存错误条件，避免把已知答案泄露给执行者。"),
    ("让两种交付物接受同一处置", "本地函数按包含端点的规则判断输入是否在范围内。先跑正确实现，再让下界或上界从包含变为排除。只有对照正确、变更后确实出现预期行为差异，才计一次检出。若丢掉上界输入，普通输入仍都通过，却没有任何动作能触发上端错误。\n\n现场由独立人员先证明该故障会改变允许的行为。编译失败、运行器中断、无关断言和等价改动不能混作检出。严重漏检先暂停采用相应交付物，再检查相同生成方式的其他结果。"),
    ("从首次用时追到维护结束", "合成记录用人分钟计量。甲任务现行方式付出 12 分钟编写、3 分钟复核、2 分钟维护，共 17 分钟。辅助方式依次为 6、5、7 分钟，共 18 分钟。乙两组总数分别为 15 与 13。两项合计节省 1 人分钟，若只看编写会夸大收益。\n\n人力支出要用实际角色费率，工具费用与无人值守时间分列。跨任务并行按预定方法分摊，不能把同一分钟劳动记两次。这里不调用模型，也不估计任何工具实际售价。"),
    ("退出样本如何改变结论", "先按分派汇总，不因单侧未完成就把整对任务和已付投入删掉。另对可比的完整成对任务计算净差。让退出项按需要的补救工作量在有依据的上下限内变化，观察节省方向会不会翻转。无可靠成本范围时标明不确定。"),
    ("有限样本不能证明长期收益", "两对合成任务能校验算法，无法推断真实团队效率。正式试验按独立团队或项目估计波动，保留同源任务的相关性。质量与收益须同时满足预先确认的下限，复核人核清严重漏检、维护期和退出原因后才建议扩大范围。"),
]
ROUTE = [("任务池", "固定任务、分派、退出记录"), ("盲测", "正常输入通过后再切换临界故障"), ("检出核对", "缺关键故障暂停采纳"), ("维护窗口", "归集编写、复核、返工与费用"), ("配对复算", "保留负收益和未交付任务")]
CASES = [
    ("分派平衡", "任务池按经验与难度分层", "冻结分派并检查人员交叉", "原分派表与实际使用记录", "同一人未提前知道另一组答案", "补充独立任务重演"),
    ("无故障对照", "交付物隐藏流程来源", "运行原始实现", "各断言与失败定位", "误报单列，不计为故障检出", "复核人换顺序再跑"),
    ("关键边界", "独立确认端点是否允许", "分别改变下界与上界处理", "输入、触发断言和返回值", "两个独立故障分别检出", "还原正确实现并复查"),
    ("无关错误", "运行器可模拟中断", "让执行在进入目标前失败", "实际执行位置和退出原因", "工具错误不能记检出", "恢复后重测同一故障"),
    ("评审投入", "作者与复核人并行", "核对各自劳动区间", "个人记录及重叠时间", "不同人同时工作各计投入", "重算分摊并抽查时间线"),
    ("共同维护", "两个交付物均已验收", "施加同一项受支持变更", "返工、复审和回归工时", "不以首次交付作为结算终点", "恢复变更并补齐维护记录"),
    ("分派后退出", "一侧已投入但没有交付", "保留原任务再生成报告", "退出理由、已付费用和分母", "没有成品不能记作零成本成功", "纳入补救范围后重算"),
    ("关键漏检", "辅助方式初始耗时较短", "保留一个未检出的禁止结果", "未检清单与流程决定", "节省不能抵消严重漏检", "回到原流程并复核影响范围"),
    ("低估工具费用", "原始计量含失败与重试", "与最终成功任务对账", "关联调用明细和总账", "失败成本仍归原任务", "核实费用归属后重报"),
    ("推广前复查", "独立组较少且差异方向不一", "按来源组重算节省范围", "成对差值、样本和退出比例", "证据不足不推广", "按预先策略补齐独立任务"),
    ("退出补救成本", "一侧退出且已有已付投入", "按查得的补救工时范围重算配对节省", "原分派、已付分钟与补救记录", "结论翻转时不得宣称稳定收益", "补齐真实维护与补救数据再评审"),
]
SOURCES = [
    ("METR · 随机分派的开发任务研究", "https://metr.org/blog/2025-07-10-early-2025-ai-experienced-os-dev-study/", "将工具使用方式与任务分派分开登记，不套用研究中的效率数字。"),
    ("METR · 测量与选择偏差复盘", "https://metr.org/blog/2026-02-24-uplift-update/", "补查未入组者、退出和并行工作导致的时间误差。"),
    ("Stryker · 变异结果指标", "https://github.com/stryker-mutator/mutation-testing-elements/blob/master/packages/metrics/src/calculateMetrics.ts", "分开记录被检出、未覆盖和其他状态，本地只统计有行为差异的临界改动。"),
    ("NIST · 随机区组设计", "https://www.itl.nist.gov/div898/handbook/pri/section3/pri332.htm", "先按任务难度和经验划分可比区组，再在组内随机分派，降低参与人员差异对结果的干扰。"),
]
FAULTS = {
    "author_only": ("只计编写，漏掉审阅与维护", "合计节省被夸大，甲任务实际多投入 1 人分钟。"),
    "omit_upper": ("乙的辅助交付物没有上界输入", "普通值与下界仍正常，上界从闭区间变为开区间却未被抓到。"),
}
_HOURS = [["A", "base", 12, 3, 2], ["A", "assist", 6, 5, 7], ["B", "base", 10, 3, 2], ["B", "assist", 6, 4, 3]]


def simulate(fault):
    traces, costs = [], []
    for task, arm, writing, review, maintenance in _HOURS:
        lo, hi = (1, 5) if task == "A" else (3, 7)
        probes = [lo, lo + 1, hi]
        if fault == "omit_upper" and task == "B" and arm == "assist":
            probes.pop()
        trials = [[x, lo <= x <= hi, lo < x <= hi, lo <= x < hi] for x in probes]
        traces.append([task, arm, trials])
        costs.append([task, arm, writing if fault == "author_only" else writing + review + maintenance])
    return {"pool": "pairs-2", "minutes": _HOURS, "traces": traces, "reported": costs,
            "saving": sum(v if a == "base" else -v for _, a, v in costs)}


def assess(raw):
    if raw["pool"] != "pairs-2" or raw["minutes"] != _HOURS:
        raise ValueError("分派或劳动原件缺失")
    assigned = [x[:2] for x in _HOURS]
    if any([x[:2] for x in raw[k]] != assigned for k in ("traces", "reported")):
        raise ValueError("交付与投入没有逐对覆盖")
    errors = []
    for i, (task, arm, samples) in enumerate(raw["traces"]):
        if not samples:
            raise ValueError("没有探针结果")
        lower, upper = {"A": (1, 5), "B": (3, 7)}[task]
        if [row[0] for row in samples].count(lower + 1) != 1:
            raise ValueError(f"{task}/{arm} 缺少唯一的区间内部对照")
        if any(row[1:] != [True, row[0] != lower, row[0] != upper] or not lower <= row[0] <= upper for row in samples):
            errors.append(f"{task}/{arm} 探针结果与边界约定不符")
        for j, title in [(2, "下界"), (3, "上界")]:
            if not any(x[1] and not x[j] for x in samples):
                errors.append(f"{task}/{arm} 没有检出{title}变化")
        if raw["reported"][i][2] != sum(_HOURS[i][2:]):
            errors.append(f"{task}/{arm} 人分钟与三段记录不符，应为 {sum(_HOURS[i][2:])}")
    totals = {arm: sum(sum(x[2:]) for x in raw["minutes"] if x[1] == arm) for arm in ("base", "assist")}
    saving = totals["base"] - totals["assist"]
    if raw["saving"] != saving:
        errors.append(f"按原始两对任务复算，净节省 {saving} 人分钟")
    return errors


STUDY = (
    "未交付任务需要多少补救，节省结论就会翻转",
    "前两对完整任务按全过程计算节省。另有第三项现行方式用 12 人分钟，辅助方式投入 6 人分钟后退出，还需补救才能达到相同交付标准。改变补救量并把已投入时间全部计回原组。现场由独立接手人估计重做、复审和维护成本，缺少上界时单列未决。",
    ["补救人分钟", "现行总人分钟", "辅助总人分钟", "净节省人分钟"],
    "补救 7 人分钟时，两组总投入相同，再多一分钟就不再节省。只展示两项完整任务会看不到这个临界点。推演假定补救后质量等同，若仍漏掉关键错误，应先处理质量风险。"
)


def measure():
    base = sum(sum(row[2:]) for row in _HOURS if row[1] == "base") + 12
    paid = sum(sum(row[2:]) for row in _HOURS if row[1] == "assist") + 6
    return [[extra, base, paid + extra, base - paid - extra] for extra in [2, 5, 7, 8, 12]]
