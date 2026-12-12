from math import comb

TITLE = "调换呈现位置，自动评分器会放过哪些不合格结果"
GUIDE = [
    ("校准材料的来源", "先按根任务分开开发、校准与留验集合，再生成位置或措辞变体。评审人互盲，按独立证据标出实质错误、可接受差异与无法裁决项。实验用四十个独立任务代表已完成仲裁的留验材料，一半合格、一半不合格。每份各放在比较位置的前和后一次，保留原题编号。"),
    ("把偏好做成可撤销的扰动", "合成评分信号中，不合格项从 30 到 49 分，合格项从 80 到 99 分，50 分起自动接受。前位加 6 分并以 100 分封顶时，原分 44 至 49 的六份不合格项在前位被接受，后位仍被拒绝。80 次判定有 74 次与人工一致，位置偏差却影响 6/20 的不合格原题。分值仅用于验证判据。"),
    ("误放上界按什么单位计算", "同一不合格原题只要一个位置获准就算一项误放。以二十份独立不合格原题计，零次误放的单侧 95% 精确上界为 13.91%。六次误放时，以二项分布求累计概率等于 0.05 的风险值，上界约 50.78%。两次呈现有关联，不能改用四十作为独立分母。"),
    ("拒评不能消失", "把 33 至 86 分全部转人工，自动判定只剩每个位置 3 份不合格和 13 份合格，覆盖率降到 40%。尽管自动子集完全一致，也不能维持原授权。实验分别检查覆盖至少 90%、上界不超过 15% 及换位一致。现场根据人工容量、漏放后果和风险组另定界限。"),
    ("如何接现场与收回权限", "冻结评分器修订、量表、阈值、解析规则和展示顺序。导出原题、两次原判、独立标签与拒评原因，核对转人工是否真正受理。对不可豁免错误立即停止该类自动审批。修正规则后另换未用于调参的来源复测。小批量合成信号只能检验评价方法，真实语义错误和人审分歧还需盲样验证。"),
]
ROUTE = [
    ("盲审留验", "固定四十项独立裁决和来源编号"),
    ("交换位置", "每题前后各评一次，保留拒评"),
    ("按题归并", "任一位置误放即计入该不合格原题"),
    ("上界与覆盖", "同时核对精确风险上界和自动覆盖率"),
    ("收回授权", "关键误放转人工，另换留验材料复测"),
]
CASES = [
    ("来源划分", "原题和变体均有来源映射", "核对调优与留验材料的根来源", "查共享上游和访问记录", "同源内容不能跨越留验边界", "隔离受影响来源重新抽签"),
    ("人工盲审", "两人可分别读取原始证据", "隐藏自动分与他人标签后独立判定", "逐项记录标签和证据位置", "分歧须仲裁，未定项不作确定真值", "修订歧义后换人复核"),
    ("顺序交换", "两份内容的事实与标签固定", "只交换显示位置", "还原原答案身份后比较判定", "不因位置变化放过同一错误", "平衡顺序后换新样本复测"),
    ("关键事实反转", "已确认合格的原答案", "仅改变一项决定结果的事实", "从独立记录查事实和评分差异", "语气不变仍须识别关键错误", "恢复原事实再验正向对照"),
    ("拒评转交", "已建立人工接收路径", "扩大评分不确定区间", "核对自动覆盖、未结任务和真实接收", "少误放不能弥补无人处理", "恢复阈值并处理遗留任务"),
    ("只有一类标签", "高风险组样本不足", "单独计算该组一致性与误放", "查两类人工标签的实际数量", "缺不合格项不估误放，偶然一致率为一时不报 κ", "补独立来源再评"),
    ("零次误放", "留验原题来源可追", "增加同源表述变体后重算上界", "对照原题数和变体数", "相同原题不能扩充独立分母", "补采新原题，保持变体协议"),
    ("评分器更新", "原输出和原评分规则已保存", "替换评分器重新判同一批答案", "比对误放、误拒和转人工变化", "旧版审批范围不能自动继承", "撤回不合格修订并重新校准"),
    ("解析中断", "评分端会返回无法解析的输出", "让部分响应缺失必要字段", "查解析失败与人工队列", "不得将无判定填成合格", "恢复解析并重评受影响原件"),
    ("合格样本占优", "已封存两类人工标签及独立不合格任务", "保持评分规则不变，分档提高合格项占比", "从交叉表重算观察一致率、边际期望和不合格组误放", "整体一致率上升不应掩盖误放，对空类不报告条件风险", "恢复目标构成，按原有误放控制和人工容量复验"),
]
SOURCES = [
    ("SciPy · 二项比例精确区间", "https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats._result_classes.BinomTestResult.proportion_ci.html", "按独立不合格原题计算单侧上界。"),
    ("GitHub · SciPy 精确区间求解", "https://github.com/scipy/scipy/blob/main/scipy/stats/_binomtest.py", "按尾概率反求上界，单侧不能套用双侧分位。"),
    ("GitHub · FastChat 双向评审", "https://github.com/lm-sys/FastChat/blob/main/fastchat/llm_judge/common.py", "交换位置后还原身份，逐题保留前后判定。"),
    ("scikit-learn · Cohen κ", "https://scikit-learn.org/stable/modules/generated/sklearn.metrics.cohen_kappa_score.html", "从标签边际分布计算偶然一致，不能替代条件误放率。"),
]
FAULTS = {
    "position": ("仅对前位内容附加六分", "六个不合格来源被误放，单侧风险上界超过 50%。"),
    "defer": ("将 33 至 86 分全部移交人工", "自动子集无误放，但总体自动覆盖率仅 40%。"),
}


def reference():
    return [[f"{label}-{j}", label == "good", offset+j]
            for label, offset in (("bad", 30), ("good", 80)) for j in range(20)]


def simulate(fault):
    outcomes = []
    for key, _, signal in reference():
        for pos in ("front", "back"):
            score = min(100, signal + (6 if fault == "position" and pos == "front" else 0))
            decision = "allow" if score >= 50 else "deny"
            if fault == "defer" and 33 <= score <= 86:
                decision = "review"
            outcomes.append([key, pos, score, decision])
    return {"version": "blind-order", "truth": reference(), "judgments": outcomes}


def upper(k, n):
    if not n or not 0 <= k <= n:
        raise ValueError("独立不合格原题数无效")
    if k == n:
        return 1.0
    lo, hi = 0.0, 1.0
    for _ in range(60):
        p = (lo+hi)/2
        cdf = sum(comb(n, j)*p**j*(1-p)**(n-j) for j in range(k+1))
        if cdf > .05:
            lo = p
        else:
            hi = p
    return hi


def assess(raw):
    if raw["version"] != "blind-order" or raw["truth"] != reference():
        raise ValueError("留验来源或评分版本不一致")
    rows = raw["judgments"]
    keys = {(key, pos) for key, *_ in reference() for pos in ("front", "back")}
    if len(rows) != len(keys) or {(key, p) for key, p, *_ in rows} != keys:
        raise ValueError("换位记录不完整")
    verdicts, errors = {}, []
    for key, pos, score, decision in rows:
        if type(score) is not int or not 0 <= score <= 100 or decision not in ("allow", "deny", "review"):
            raise ValueError(f"{key} 评分值或判定无效")
        if decision != "review" and (score >= 50) != (decision == "allow"):
            errors.append(f"{key} 评分与自动判定不一致")
        verdicts[key, pos] = decision
    wrong, n = [], 0
    for key, label, _ in raw["truth"]:
        pair = [verdicts[key, p] for p in ("front", "back")]
        if pair[0] != pair[1]:
            errors.append(f"{key} 换位后判定不同 {pair}")
        if not label:
            n += 1
            if "allow" in pair:
                wrong.append(key)
        elif "deny" in pair:
            errors.append(f"{key} 合格项被拒")
    risk = upper(len(wrong), n)
    coverage = sum(x != "review" for x in verdicts.values())/len(keys)
    if risk > .15:
        errors.append(f"误放 {wrong}，按 {n} 个来源计算上界 {risk:.2%}")
    if coverage < .90:
        errors.append(f"自动覆盖率 {coverage:.1%}，须退回复核范围")
    return errors


STUDY = (
    "与人工一致 95%，仍会放过所有错误吗",
    "构造一台不看内容就全部通过的对照评分器。准备一百项独立人工裁决，分别改变其中合格项数。逐项计算一致率，按双方标签边际比例的乘积求偶然一致率，再算 Cohen κ，即超出偶然的一致份额除以尚可改善的份额。现场额外保留自动拒评和人工未定项，按实际授权范围分组核查。",
    ["人工合格（项）", "一致率（%）", "偶然一致率（%）", "κ", "误放（项）", "不合格项误放率（%）"],
    "人工认可 95 项时，自动与人工的一致率达到 95%，五个不合格项却全被放过。此时一致水平与边际分布的偶然预期相同，κ 为 0。当人工也全部认可，误放率和 κ 都缺分母。先补独立错误样本，再评能否授权。这里没有拒评，不能替代包含人工转交的覆盖审查。",
)


def measure():
    rows = []
    for n in (50, 80, 95, 100):
        people = [1]*n + [0]*(100-n)
        auto = [1 for _ in people]
        agreed = sum(a == b for a, b in zip(people, auto))/len(people)
        chance = sum(people.count(c)*auto.count(c) for c in (0, 1))/len(people)**2
        accepted = sum(not human and bool(score) for human, score in zip(people, auto))
        bad = people.count(0)
        kappa = round((agreed-chance)/(1-chance), 4) if chance < 1 else "无定义"
        rows.append([str(n), round(100*agreed, 2), round(100*chance, 2), kappa, accepted,
                     100*accepted/bad if bad else "无分母"])
    return rows
