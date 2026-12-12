TITLE = "两道题没有共同编号，为什么仍要从终审池一起移走"
GUIDE = [
    ("先把来源接起来", "把题目、上游材料和派生关系分别登记。实验中开发题 seed 使用材料 x，中间稿 bridge 同时使用 x 和 y，改写题 tail 只标记 y。末端两题没有直接交集，答案线索仍能沿中间稿传递。先将所有相连材料视作一个来源组，再决定能否拆分。"),
    ("抽样前处理间接交叉", "实验逐轮吸收与开发来源相连的材料，直到不再出现新来源。复核器另从每道入选题往回找通往开发题的路径。真实项目先用规范化摘要与近似检索召回，再区分共同版式和共享答案，避免把所有相同模板误并成一组。保留人工归并理由。"),
    ("让难题有足够样本，又不改写总体", "清理后常规、困难两层各有三题。按事先冻结的抽签顺序各抽两题，常规两题都答对，困难一题答对。样本直接平均为 75%，目标使用构成是常规 3/4、困难 1/4，按层还原得到 7/8。边界挑战题另行检查，不能偷偷加入任一层。\n\n抽签顺序由实验固定，便于逐题复核。现场应在看不到标签和输出时完成随机抽取，保存完整候选框、抽签种子、分层规则和每项入样概率。"),
    ("先复核标签，再打开输出", "任务要求判断两个整数是否达到含边界的比较条件。两名盲审人分别采用含边界和严格大于的理解，在相等处发生争议。按批准条款仲裁，保留原始分歧。若沿用更严的一方，困难题 d1 的真实错误反而会被判对。"),
    ("何时换题，何时重算", "材料泄漏要移除整个相关来源，补采新来源，重新核实层比例和难度。纯标签错误可复用同批原输出，但须更正所有受影响候选。调整协议时再次接触封存答案的人员不能继续利用原题选版。实验没有检验未知训练语料。"),
]
ROUTE = [
    ("来源登记", "核对开发题、派生材料及多源连接"),
    ("隔离划分", "排除能连回开发集的整组题目"),
    ("层内抽签", "冻结顺序和目标权重，另放挑战题"),
    ("盲审仲裁", "保存分歧，按有效条款核对相等边界"),
    ("还原分布", "发现泄漏换来源，标签不符整批重算"),
]
CASES = [
    ("间接同源", "存在同时引用两份材料的中间稿", "从开发材料沿派生链查到终审候选", "取材料到任务的完整关系及人工依据", "共享答案线索的整组不跨开发和终审", "整组移走，补新来源并复查"),
    ("版式相同", "两份独立来源使用同样格式", "隐去公共格式后复查剩余内容", "记录事实和解题依据是否共用", "不能只按外观相似合并独立来源", "复原格式并更新归并依据"),
    ("困难层过采", "目标比例由独立入口统计给出", "在低频层增加抽取数量", "比较入样概率、层内达标率与目标权重", "加权估计不随过采比例直接变化", "重新抽签检查层间稳定性"),
    ("挑战题混入", "代表题和挑战题已有用途标记", "让导出同时包含两种用途", "核对总体分母的题号", "刻意补采的挑战项单列", "恢复筛选规则并复算"),
    ("相等边界争议", "独立标注员理解的比较符不同", "交付临界值及其相邻值盲标", "保留原判、证据和仲裁记录", "以生效条款统一边界，重审同类题", "修订指南后换人盲标"),
    ("脱敏改变含义", "预期依赖两个主体的关系", "脱敏后让独立人员重新作答", "比对替换前后的关系和答案", "若条件丢失不得沿用旧标签", "调整映射再核对可答性"),
    ("无代表样本", "某目标层全部关联开发材料", "清理来源后尝试生成终审清单", "检查剩余独立组及空层", "不能用邻层替代缺失层", "补获准材料后重新抽取"),
    ("答案已暴露", "封存后仍有调试反馈记录", "核对反馈接收者和后续版本变更", "查访问时间线及候选冻结时间", "参与调整的题目失去独立性", "更换来源并重新封存"),
    ("抽签偶然漏错", "已通过来源隔离，每个代表层可多取一题", "在小框中枚举所有等额抽签，按事前权重重算", "按抽中来源保存抽签概率、层内正确数与全题参考", "不可事后挑出完全正确的抽签结果，样本稀疏要披露所能覆盖的范围", "封存抽签顺序，优先补采影响大的困难层"),
]
SOURCES = [
    ("scikit-learn · 分层分组划分", "https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.StratifiedGroupKFold.html", "来源隔离和分层平衡可能冲突，切分后另查比例。"),
    ("scikit-learn · 多轮随机切分", "https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.GroupShuffleSplit.html", "多轮测试子集可能重合，不能累加成独立来源。"),
    ("GitHub · 分组切分实现", "https://github.com/scikit-learn/scikit-learn/blob/main/sklearn/model_selection/_split.py", "切分器的分组取决于输入标签，先处理多源连接。"),
]
FAULTS = {
    "direct": ("只排除直接碰过开发材料的任务", "tail 经 bridge 与 seed 相连，却占用一个常规题名额。"),
    "strict": ("仲裁时只采纳严格大于的标签", "相等边界 d1 错标为否，原本答错的输出变成正确。"),
    "equal": ("把均衡抽样当成真实任务构成", "分层结果不变，总率从 7/8 被改成 3/4。"),
}


def frame():
    return [
        ["seed", ["x"], "dev", 1, 2, False],
        ["tail", ["y"], "regular", 3, 2, True],
        ["bridge", ["x", "y"], "regular", 4, 1, True],
        ["s1", ["a"], "regular", 4, 2, True], ["s2", ["b"], "regular", 2, 4, False],
        ["s3", ["c"], "regular", 2, 1, True], ["d1", ["d"], "hard", 2, 2, False],
        ["d2", ["e"], "hard", 3, 4, False], ["d3", ["f"], "hard", 4, 3, True],
        ["rare", ["g"], "challenge", 0, 0, True],
    ]


def simulate(fault):
    pool, used = frame(), {"x"}
    if fault != "direct":
        while True:
            before = len(used)
            for _, docs, *_ in pool:
                if used.intersection(docs):
                    used.update(docs)
            if len(used) == before:
                break
    sample, score = [], 0
    for layer, weight in (("regular", .75), ("hard", .25)):
        picked = [x for x in pool if x[2] == layer and used.isdisjoint(x[1])][:2]
        hits = 0
        for key, _, _, a, b, output in picked:
            labels = [a >= b, a > b]
            result = labels[1] if fault == "strict" else labels[0]
            sample.append([key, labels, result])
            hits += result == output
        score += hits/len(picked) * (.5 if fault == "equal" else weight)
    return {"version": "pool-1", "pool": pool, "sample": sample, "weighted": score}


def assess(raw):
    if raw["version"] != "pool-1" or raw["pool"] != frame() or len(raw["sample"]) != 4:
        raise ValueError("抽样框或预定样本数量不符")
    bank = {row[0]: row for row in raw["pool"]}
    results, errors = {}, []
    for key, labels, verdict in raw["sample"]:
        if key in results or key not in bank or type(verdict) is not bool:
            raise ValueError("样本重复、未知或无裁决")
        _, docs, level, a, b, answer = bank[key]
        if labels != [a >= b, a > b]:
            raise ValueError(f"{key} 盲审记录缺失或不符")
        pending, visited = [[key]], set()
        while pending:
            path = pending.pop(0)
            last = path[-1]
            if last == "seed":
                errors.append("终审来源回连开发题 " + " → ".join(path))
                break
            if last not in visited:
                visited.add(last)
                pending.extend(path + [k] for k in bank if k not in visited and set(bank[last][1]) & set(bank[k][1]))
        expected = not a < b
        if verdict != expected:
            errors.append(f"{key} 含边界规则应裁决为 {expected}")
        results[key] = answer == expected
    if set(results) != {"s1", "s2", "d1", "d2"}:
        errors.append("入选题目与冻结的独立分层抽签不符")
    else:
        target = (3*(results["s1"] + results["s2"]) + results["d1"] + results["d2"])/8
        if raw["weighted"] != target:
            errors.append(f"按目标比例应为 {target}，报告为 {raw['weighted']}")
    return errors


STUDY = (
    "分层权重正确，一次抽签还会漏掉多少错误",
    "只用独立材料 s1 至 s3 和 d1 至 d3，穷举每层各取两题的九种等可能组合。按含边界规则逐题评分，固定这些组合，分别代入三种目标常规占比。每行再用全部六题计算有限题框的参照值。现场要在查看输出前锁定抽签种子和目标权重，小框能全查时优先全查。",
    ["目标常规占比（%）", "最低估计（%）", "九次均值（%）", "最高估计（%）", "全框参照（%）", "估计满分（次）"],
    "常规占 75% 时，一次抽签可能得到 87.5% 或 100%。三次满分都恰好没有抽到困难层唯一错误 d1，九次均值才与全框 91.67% 相同。困难层比重越高，这个波动越大。这里的极值来自已知六题的有限枚举，没有覆盖新来源、误标或总体构成的不确定性。",
)


def measure():
    from itertools import combinations, product
    bank = {key: int((a >= b) == ans) for key, _, _, a, b, ans in frame()}
    easy, hard = [[bank[f"{prefix}{i}"] for i in range(1, 4)] for prefix in "sd"]
    rows = []
    for w in (.25, .50, .75):
        def score(s, d):
            return 100*(w*sum(s)/len(s) + (1-w)*sum(d)/len(d))
        estimates = [score(s, d) for s, d in product(combinations(easy, 2), combinations(hard, 2))]
        rows.append([str(int(100*w)), min(estimates), round(sum(estimates)/len(estimates), 2),
                     max(estimates), round(score(easy, hard), 2), estimates.count(100.0)])
    return rows
