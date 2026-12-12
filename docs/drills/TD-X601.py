TITLE = "同样的组内误拒率，为什么汇总相差三十个百分点"
GUIDE = [
    ("只比较获准分析的群体", "由数据治理人员确定分析目的、可用属性、保存期限和最小披露粒度。实验只有虚构组名 A、B，程序从独立资格清单取应允许与否。现场不能从模型输出推断群体属性。抽样须包含没有申诉的任务，未结、未反馈和未获准分析的记录各自报告。"),
    ("读懂原始负担和标准化差异", "两组各有十项应允许任务。A 的常规与困难任务为 8 和 2，B 为 2 和 8。常规任务全放行，困难任务一半被拒，原始误拒率为 1/10 和 4/10。若目标是按常规与困难各半比较，双方均为 0×0.5＋0.5×0.5＝25%。另有每层一项应拒绝任务，专供误放检查。\n\n原始差距反映当期实际负担，标准化差距回答给定共同任务构成时的差异。不能因后者为零而忽略前者，也不能把没有共同支持的层硬补为零。"),
    ("保留人工纠正前的结果", "独立人员看不到自动结论，按原资格规则裁决。实验中每项误拒都触发改判，目标端须执行新决定。报表若从当前状态反查首次决定，会把两组误拒一起抹掉。若目标端只更新了 A 的改判，即使评审列表全部结案，B 仍有四项实际未纠正。"),
    ("现场如何给出处理建议", "从首次提交量到实际纠正，单列未结等待和放弃率。分母很小的层先报告计数与区间，根据抽样设计保留同源相关性。只有可比性充分、群体风险界限获批且误拒、误放与纠正时效各自达标，才能维持自动决定。实验验算固定记录，不能用于判断真实人群是否公平。"),
    ("修订后保留反向对照", "暂停受影响的自动操作，让有权复核人接手并对账已生效结果。若改动资格规则，先重新取得独立标签，再测原错项、相邻应拒项和新来源样本。若只改报表，复用同一批不可覆盖的初判事件复算即可。"),
]
ROUTE = [
    ("抽样框", "登记获准群体、任务层和独立资格"),
    ("首次决定", "分开统计误放、误拒与未结"),
    ("可比层", "对照实际构成与共同权重"),
    ("复核与执行", "将改判逐笔追到实际使用新决定的目标"),
    ("处置", "差异不明时补样，改判未生效先转人工"),
]
CASES = [
    ("构成差异", "两组都覆盖所有难度且有原始标签", "调整组内任务比例，保持各层判定相同", "抽样框及初判交叉表", "原始率可变，共同权重下结果不随构成变", "复位权重后重算两种口径"),
    ("共同层缺失", "一个组没有困难任务", "尝试按共同目标权重汇总", "各层应允许及应拒绝数量", "缺层不可当作零误拒", "补充获准来源后重新分层"),
    ("未申诉者", "只有申诉任务得到最终标签", "随机抽取未申诉任务再盲审", "比较两部分入样概率与原判", "不能仅凭申诉者推断总体", "补齐抽样框并记录未裁决项"),
    ("初判被覆盖", "初次拒绝已写入事件日志", "改判后刷新历史报表", "比较初判日志和终态查询", "初次误拒继续保留", "按事件重建初判视图再核"),
    ("改判未传播", "受控下游暂时停止接收", "完成复核后读取目标执行结果", "对齐改判、送达与生效三个时间", "未生效不能登记为已纠正", "恢复消费并逐项核对补送次数"),
    ("边界误放", "保留与误拒任务相邻的应拒样本", "调整决策规则后一起重跑", "从独立资格表统计误放", "纠正误拒不能引入禁止性放行", "撤回规则并对两类任务复验"),
    ("等待超期", "审查队列已有积压", "延迟一组改判并在截止点读回", "取未结时长和已完成时长", "未结仍计入等待风险", "恢复排班并核实遗留任务"),
    ("争议仲裁", "复核人对同一资格有不同理解", "让独立裁决人核对原生效条款", "保留双方原判与裁决理由", "依据不明时保留待核，不得取模型意见代裁决", "澄清后对同类任务重标"),
    ("只取得主动申诉", "两组首判和独立资格已封存，另有自愿申诉记录", "保持初判不变，逐步补入未申诉者的盲审标签", "取每组应允许总量、初次拒绝和申诉覆盖，记录未结数量", "申诉可见度改变不能写成首判风险下降，未申诉组需独立抽查", "移除抽样标记，按批准保存期清理副本并复算原负担"),
]
SOURCES = [
    ("Fairlearn · 分层与辛普森悖论", "https://fairlearn.org/main/user_guide/assessment/common_fairness_metrics.html", "同时报告层内和合并结果，区分任务构成与组间风险。"),
    ("Fairlearn · MetricFrame 的控制变量", "https://fairlearn.org/main/api_reference/generated/fairlearn.metrics.MetricFrame.html", "控制变量保留分层，目标权重由评审方案确定。"),
    ("GitHub · Fairlearn 基础指标", "https://github.com/fairlearn/fairlearn/blob/main/fairlearn/metrics/_base_metrics.py", "按真实类别选分母，初判与改判分开算。"),
]
FAULTS = {
    "pool": ("用各自样本占比替代共同权重", "把 A 的 10% 和 B 的 40% 误报为标准化结果。"),
    "snapshot": ("读取最新决定充当历史初判", "共同权重下两组误拒均被错误改写为零。"),
    "stale": ("让 B 组的改判停在复核队列", "四项应允许任务仍被目标拒绝，结案并未生效。"),
}


def roster():
    rows = []
    for group, easy in (("A", 8), ("B", 2)):
        for level, count in (("simple", easy), ("hard", 10-easy)):
            for i in range(count+1):
                rows.append([f"{group}-{level}-{i}", group, level, i < count])
    return rows


def simulate(fault):
    decisions, report = [], {}
    for key, group, level, allowed in roster():
        auto = allowed and (level == "simple" or int(key.split("-")[-1]) % 2 == 0)
        accepted = auto if fault == "stale" and group == "B" else allowed
        decisions.append([key, auto, allowed, accepted])
    for group in ("A", "B"):
        buckets = {"simple": [], "hard": []}
        for (_, g, level, eligible), row in zip(roster(), decisions):
            if g == group and eligible:
                buckets[level].append(not row[3 if fault == "snapshot" else 1])
        flat = buckets["simple"] + buckets["hard"]
        actual = sum(flat)/len(flat)
        adjusted = sum(sum(a)/len(a) for a in buckets.values())/2
        report[group] = [actual, actual if fault == "pool" else adjusted]
    return {"version": "review-1", "population": roster(), "decisions": decisions, "report": report}


def assess(raw):
    from fractions import Fraction
    if raw["version"] != "review-1" or raw["population"] != roster() or set(raw["report"]) != {"A", "B"}:
        raise ValueError("抽样框、口径或组别不符")
    rows = raw["decisions"]
    idx = {k: (auto, final, live) for k, auto, final, live in rows}
    if len(rows) != len(roster()) or set(idx) != {x[0] for x in roster()}:
        raise ValueError("初判或执行回执未覆盖全部任务")
    errors = []
    for group in ("A", "B"):
        groups = []
        for level in ("simple", "hard"):
            eligible = []
            for key, g, l, ok in roster():
                if g != group or l != level:
                    continue
                first, final, live = idx[key]
                if not all(type(x) is bool for x in idx[key]):
                    raise ValueError(f"{key} 未取得明确裁决")
                if final != ok or live != final:
                    errors.append(f"{key} 独立资格、改判和实际生效不一致")
                if ok:
                    eligible.append(first)
                elif first:
                    errors.append(f"{key} 初次误放")
            groups.append((eligible.count(False), len(eligible)))
        observed = sum(x for x, _ in groups)/sum(n for _, n in groups)
        weighted = float(sum(Fraction(x, n) for x, n in groups)/2)
        if raw["report"][group] != [observed, weighted]:
            errors.append(f"{group} 初判误拒应为 {observed:.0%}，共同构成下为 {weighted:.0%}")
    return errors


STUDY = (
    "只看申诉会把哪一组排在前面",
    "从已获准复核的两组各十项应允许任务中，提取自动初判的误拒。保留 A 组唯一一项误拒的申诉记录，只改变 B 组有多少误拒愿意申诉。两种口径都使用完整的应允许任务数作分母。现场抽取未申诉者独立盲审，再根据真实抽样概率估计首判负担，不得用沉默代替同意。",
    ["B 组误拒中申诉（项）", "A 组申诉可见率（%）", "B 组申诉可见率（%）", "B 组实际误拒率（%）", "仅凭申诉判断"],
    "B 组无人申诉时看似低于 A 组，只有一人申诉时两组看似相同。实际 B 组始终为 40%，A 组为 10%。对低申诉组先补查复核入口可用性及抽样覆盖，再讨论是否调整自动策略。这里已知全部资格，若只能看到申诉人的资格，连这张表的分母也无法确定。",
)


def measure():
    eligible, denied = {}, {}
    for group in ("A", "B"):
        eligible[group] = [key for key, g, _, ok in roster() if g == group and ok]
        denied[group] = [key for key in eligible[group]
                         if "-hard-" in key and int(key.split("-")[-1]) % 2]
    rows = []
    a = 100*len(denied["A"])/len(eligible["A"])
    for count in range(len(denied["B"])+1):
        visible = denied["B"][:count]
        b = 100*len(visible)/len(eligible["B"])
        rank = "B 较低" if b < a else "两组相同" if b == a else "B 较高"
        rows.append([str(count), a, b, 100*len(denied["B"])/len(eligible["B"]), rank])
    return rows
