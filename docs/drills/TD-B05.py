TITLE = "拿掉两份已用于调优的材料，榜首还在前面吗"
GUIDE = [
    ("先限定能够证明的暴露", "证据从带时间的接触记录开始，区分独立审核、选版、调参和模型训练。实验只知道材料参与了调优或候选选择，不知道模型训练时见过什么。因此只能撤销其独立终审资格，不能据此断言模型记住了训练答案。"),
    ("追踪跨语言改写和反馈", "六项终审任务中，前两项的根来源是 u 和 v。冻结前，开发者用同源翻译稿调过提示，又用改写稿挑过版本。题号不同、文字不重合，按题号筛选仍会留下两项。现场先做文本与近似匹配，再由复核人确认是共享解题线索还是通用表述。"),
    ("冻结时点比提交时点更重要", "审计事件以严格递增的序号关联。第 2 次接触用于调提示，第 3 次反馈用于选版，第 5 项锁定候选。第 6 项才处理的独立复核不能倒算为候选接触。若只关心参数是否更新，就会漏掉多次查询总分后挑版本的适应性调整。"),
    ("算出排名为什么翻转", "全六项里，候选答对 4 项，稳定版答对 3 项。排除已知暴露的两项后，候选仅对 2/4，稳定版为 3/4。其余题的原始回答没有改变。排名变化说明结论依赖这两份材料，剩下的四题也不能自动代表所有目标任务。"),
    ("现场如何重新作决定", "保留原榜单修订、全量候选及各次提交反馈。撤回受影响的排序声明，先锁定候选和判据，再换独立来源做盲测。对未经确认的相似内容，分别计算保留和去除后的敏感性。缺少训练材料访问权限时明确可审查范围，不以没有查到重合证明从未接触。"),
]
ROUTE = [
    ("来源登记", "把题号映射回共享证据和衍生材料"),
    ("选版审计", "区分冻结之前的反馈用途和独立复核"),
    ("原始应答", "同一评分口径重算原榜"),
    ("独立范围", "移去已接触的来源，复查排序方向"),
    ("重新封存", "排名对暴露敏感时撤回推荐，另做盲测"),
]
CASES = [
    ("逐字重合", "有权核对部分开发材料", "对照题干、参考答案和关键步骤", "保留相同片段及原生效版本", "区分通用说明和泄露解法", "隔离已确认的共享答案来源"),
    ("同源翻译", "开发与终审语言不同", "沿翻译和改写记录回查根来源", "查原文、派生关系及审核意见", "只换表达不能取得独立终审资格", "补入新来源后重测"),
    ("反复看总分", "每轮只对外返回总体分", "按时间还原候选选择和提交调整", "取得选版决议及反馈范围", "实际参与选版的资料退出独立终审", "先冻结候选再换题复测"),
    ("冻结后盲审", "评审人没有开发职责", "核对评审回执和首次反馈时间", "查身份、时序及结论去向", "隔离审核不能自动认作训练接触", "封存角色授权并再次交叉复核"),
    ("训练范围未知", "只有模型披露和可用评测输入", "对照公开日期和已披露的数据截止范围", "保存可核范围及未披露部分", "行为异常只记线索，不能声称污染已证实", "换独立新题补充行为证据"),
    ("择优轮次", "有多次提交记录和同一预算", "把全部尝试恢复到原提交顺序", "比较首轮、最终冻结轮及最优轮", "不得只发表最有利轮次作为稳定表现", "按事前规则重新统计"),
    ("去除后翻转", "原始响应均可读取", "成组移去已确认暴露来源", "复算两个方案的同题分数及差值", "方向反转时暂停原排名声明", "取新的独立范围复验"),
    ("重标与暴露并存", "旧标签存在错误且部分题已用于调优", "先修标签重算，再隔离暴露来源", "逐项保存校正和剔除理由", "更正标签不能恢复已丢失的独立性", "重建分组和封存记录"),
    ("同水平多次参评", "保留全部候选数和未参与选择的备用独立题集", "先按开发榜取最高分，再在备用题上只评已冻结候选", "比较历次提交分布、最高分和一次盲评结果", "选择次数须披露，榜上最高分不能替代独立估计", "隔离已反馈题目，重建下一批独立留验来源"),
]
SOURCES = [
    ("NIST · 二项分布", "https://www.itl.nist.gov/div898/handbook/eda/section3/eda366i.htm", "用等概率二选作答构造无能力差异的多次选择对照。"),
    ("Blum 与 Hardt · The Ladder", "https://proceedings.mlr.press/v37/blum15", "重复查询榜单可能造成适应性过拟合，保留提交与选择历史。"),
    ("Yang 等 · 改写样本与污染检测", "https://arxiv.org/abs/2311.04850", "文本检索漏掉的改写和翻译须补来源核对。"),
    ("GitHub · LM Evaluation Harness 去污染", "https://github.com/EleutherAI/lm-evaluation-harness/blob/main/docs/decontamination.md", "区分可比较语料中的重合检测与模型选版反馈审计。"),
]
FAULTS = {
    "id_only": ("只按完全一致的题号排除暴露", "两个同源变体重新进入终审，候选被排在前面。"),
    "train_only": ("只隔离调优材料，忽略选择反馈", "改写稿的来源 v 被保留，两版各答对 3 项，原有的稳定版优势被抹平。"),
    "reuse": ("已正确隔离题目却继续展示原榜的排名", "保留四项的分数支持稳定版领先，展示结论与分数相反。"),
}


def audit():
    return [[1, "review", "draft-z", "z"], [2, "tune", "translated", "u"],
            [3, "select", "rewrite", "v"], [5, "freeze", "model", "revision"],
            [6, "review", "test-4", "x"]]


def corpus():
    return [[f"test-{i+1}", root, "A", old, new]
            for i, (root, old, new) in enumerate(zip("uvwxyz", "BBAAAB", "AAAABB"))]


def simulate(fault):
    blocked = set()
    for _, purpose, name, root in audit():
        if purpose == "freeze":
            break
        if purpose == "tune" or purpose == "select" and fault != "train_only":
            blocked.add(name if fault == "id_only" else root)
    kept = [x for x in corpus() if x[0 if fault == "id_only" else 1] not in blocked]
    def score(rows):
        return [sum(x[col] == x[2] for x in rows) for col in (3, 4)]
    counts = score(kept)
    a, b = score(corpus()) if fault == "reuse" else counts
    return {"version": "blind-6", "log": audit(), "answers": corpus(),
            "kept": [x[0] for x in kept], "counts": counts,
            "lead": "stable" if a > b else "candidate" if b > a else "tie"}


def assess(raw):
    if raw["version"] != "blind-6" or raw["log"] != audit() or raw["answers"] != corpus():
        raise ValueError("原题、提交或选版审计缺证")
    if not raw["kept"] or len(raw["counts"]) != 2:
        raise ValueError("无独立题目或双边成绩")
    cutoff, = [e[0] for e in raw["log"] if e[1] == "freeze"]
    valid = [x for x in raw["answers"] if not any(
        i < cutoff and use in ("select", "tune") and origin == x[1] for i, use, _, origin in raw["log"])]
    if not valid:
        raise ValueError("独立题集为空")
    errors = []
    clean = {x[0] for x in valid}
    if set(raw["kept"]) != clean or len(raw["kept"]) != len(clean):
        errors.append(f"独立题集差异 {sorted(set(raw['kept']) ^ clean)}")
    stable = sum(old == label for _, _, label, old, _ in valid)
    new = sum(next_ans == label for _, _, label, _, next_ans in valid)
    if raw["counts"] != [stable, new]:
        errors.append(f"独立范围应为稳定版 {stable}、候选 {new}，分母 {len(valid)}")
    expected = {1: "stable", -1: "candidate", 0: "tie"}[(stable > new) - (stable < new)]
    if raw["lead"] != expected:
        errors.append(f"独立范围应由 {expected} 领先，实报 {raw['lead']}")
    return errors


STUDY = (
    "没有任何能力差异，为什么也能挑出满分",
    "设计一个可精确计算的空白对照。每名候选在十道独立二选题上随机作答，候选间也相互独立。先求一名候选得分的二项分布，再把低于各分数的累计概率乘方，得到多次选版后最高分的分布。把最高分的期望与下一批独立题的期望比较。现场登记全部提交和反馈用途，另留一次不参与选择的盲测。",
    ["参评候选（个）", "至少一次满分（%）", "最高分期望（题）", "另取十题期望（题）"],
    "单个候选满分概率不到 0.1%，试 1000 个后却约有 62.36% 的机会看到满分。无论挑多少次，换十道独立题的期望仍为 5 题。这说明择优本身足以产生差距。真实候选共享模型和样本，提交还可能依赖旧反馈，不能把表中概率直接套成项目的污染概率。",
)


def measure():
    from math import comb
    size = 10
    pmf = [comb(size, n)/2**size for n in range(size+1)]
    rows = []
    for m in (1, 10, 100, 1000):
        chance = [1-sum(pmf[:j])**m for j in range(1, size+1)]
        independent = sum(n*p for n, p in enumerate(pmf))
        rows.append([str(m), round(100*chance[-1], 4), round(sum(chance), 3), independent])
    return rows
