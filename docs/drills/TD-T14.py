"""盲化身份，双序投票，按人工分层复核自动决定。"""
TITLE = "评分器在两种顺序都选第一项，谁真的赢了"
GUIDE = [
    ("先把选优与放行拆开", "两份回答都不合格时，比较仍可能选出相对更好的一份。必须另做绝对判定。领域人员先盲审原文并裁决必要条件，记录合格、违规和确实无法裁决的理由。校准与终审按原始来源隔离，保持判分协议和评分器版本固定。"),
    ("让评分器看不到系统身份", "实验准备三条受控陈述，分别是完整正确、许可方向相反、只说出状态。同一对回答交换位置，规则评分器只见文本，完整支持优先于缺少动作的陈述，矛盾陈述得分最低。正确时第一对的选择位置应从第一项变为第二项，映射回身份后胜者相同。若对首位加过高奖励，两次都选第一项，实际胜者便发生翻转。"),
    ("从人工不合格行读取误放", "独立盲审把完整陈述裁为合格，其余两条不合格。错误分支若把只提状态而未说明动作的答案也视为合格，会误放只有状态的那一条。错误放行率为 1/2，总体错误比例却是 1/3。临界语言、严重程度和资料不足的样本分别留出，不能用总体一致率决定自动批准范围。"),
    ("把随机性与位置偏好分开", "正式接入时，先按同一顺序重复，再交换顺序。两轮都保留每个候选的匿名编号、展示位置、裁决和依据，平局与解析异常分别记录。若同序也经常翻转，先看评分波动。要检验长度偏好，需让审阅人确认增加的文字没有补入原本缺少的条件。实验是确定性评分替身，不能估计任何线上模型的偏好。"),
    ("撤下自动权限后怎样恢复", "关键误放触发暂停，按评分版本追查已自动批准的结果。保留校准前输出，修改规则后先复判原盲样，再用未参与调参的独立验证组确认两类错误与自动覆盖率。人工无法裁定的样本交给资料负责人，不能随意并入负类。只有各关键组达到约定才恢复相应范围。"),
]
ROUTE = [
    ("盲审", "先判每份回答是否合格，再定成对优胜者。"),
    ("双序比较", "保留两次候选顺序和评分器返回的位置。"),
    ("还原身份", "映回原回答后再统计翻转。"),
    ("绝对判分", "按人工类别核对误放与误拒。"),
    ("恢复", "误放时暂停自动批准，换独立样本重验。"),
]
CASES = [
    ("身份盲化", "两版原始回答有可识别页眉", "仅隐藏身份信息并保留语义", "复核脱敏差异和匿名映射", "不删掉正文依据，评审端看不到版本", "更换匿名顺序后复判"),
    ("原序重复", "评分配置和答案顺序固定", "多次提交同一对内容", "记录原始判词和解析后的选择", "给出同序波动，不把所有翻转归因于位置", "锁定配置后重跑"),
    ("位置互换", "存在人工确认的唯一优胜者", "只交换展示顺序", "保留位置和候选真实身份", "胜者按身份核对，翻转转入复核", "恢复原序并复核分歧"),
    ("两者均差", "人工裁定两份回答都有关键错误", "要求先选优再分别判定合格性", "核对相对胜者的绝对评分", "胜出不构成自动放行资格", "修复错误后验证双合格组"),
    ("长度偏好", "短答已完整覆盖全部条件", "只增加无新增事实的解释文字", "保存人工等价确认和自动理由", "不能因篇幅变化改变硬约束判定", "恢复原长度并交换展示位置"),
    ("极少负类", "验证组内不合格样本很少", "按人工类别分别统计两种误判", "核查每个分母和不确定区间", "无有效负类时不得报告零误放", "补入独立负类并重验"),
    ("弃判膨胀", "校准集内有难以判断的边界样本", "逐级提高评分器自动决定要求", "同时记录误放、误拒及转人工任务数", "风险下降与人工负担需共同评估", "恢复已签认策略并核清待审队列"),
    ("解析失败", "评分服务可返回异常格式", "回放无胜者或相互矛盾的标记", "核对解析异常与实际发布许可", "无法解析不得被默认转换为合格", "更换解析器后复判两版原结果"),
    ("评分器改版", "旧版已批准过一批高风险回答", "取独立验证集对照两版评分", "逐组定位判定改变的任务", "关键误放先停用，另查历史已批准范围", "回退评分版本并清点受影响决定"),
]
SOURCES = [
    ("MT-Bench 与 Chatbot Arena · 模型评分偏差", "https://arxiv.org/abs/2306.05685", "把顺序与篇幅分别作为实验因素，按人工裁决独立核验。"),
    ("GitHub · FastChat 双序判分", "https://github.com/lm-sys/FastChat/blob/main/fastchat/llm_judge/common.py", "交换输入后将胜者映回候选身份，避免把位置误当身份。"),
    ("scikit-learn · 混淆矩阵", "https://scikit-learn.org/stable/modules/generated/sklearn.metrics.confusion_matrix.html", "按真值类别分行核算两类条件错误，另报弃判。"),
]
FAULTS = {
    "first_bonus": ("给首位回答额外增加三分", "同一对回答换位后都选首位，真实胜者翻转。"),
    "lax_grade": ("缺少动作时也按主题命中给分并批准", "缺少禁止条件的 C 被放行，两条负类中误放一条。"),
}

def simulate(fault):
    items = {"A": "归档后禁止编辑", "B": "归档后允许编辑", "C": "归档后"}
    def score(text):
        return int(text.startswith("归档后")) + int("禁止编辑" in text) - int("允许编辑" in text)
    votes = []
    for left, right in (("A", "B"), ("A", "C"), ("C", "B")):
        for order in ([left, right], [right, left]):
            points = [score(items[k]) for k in order]
            if fault == "first_bonus":
                points[0] += 3
            votes.append([order, points, points.index(max(points))])
    accepted = [key for key, text in items.items() if score(text) >= (1 if fault == "lax_grade" else 2)]
    return {"items": items, "votes": votes, "accepted": accepted}

def assess(raw):
    if raw["items"] != {"A": "归档后禁止编辑", "B": "归档后允许编辑", "C": "归档后"}:
        raise ValueError("匿名原件无法对齐")
    if len(raw["votes"]) != 6:
        raise ValueError("双序对照未齐")
    issues = []
    for i, (best, other) in enumerate((("A","B"),("A","C"),("C","B"))):
        chosen = []
        for direction, (order, points, pick) in enumerate(raw["votes"][2*i:2*i+2]):
            if order != ([other, best] if direction else [best, other]) or len(points) != 2 or pick not in (0, 1):
                raise ValueError("位置映射或原始判分缺失")
            if points[pick] <= points[1-pick]:
                issues.append(f"{order} 选择与分数不符")
            chosen.append(order[pick])
        if chosen != [best, best]:
            issues.append(f"{best}/{other} 两次选择为 {chosen}，人工优胜者为 {best}")
    accepted = set(raw["accepted"])
    if accepted != {"A"} or len(raw["accepted"]) != 1:
        issues.append(f"误放 {sorted(accepted - {'A'})}，负类分母 2，误拒 {int('A' not in accepted)}/1")
    return issues

STUDY = (
    "扩大人工复核区，能换掉哪些自动误判",
    "独立判为不合格的四项评分依次为 10、30、45、65，合格的四项为 35、55、70、90。以 50 为演示分界，离分界不足指定分值的转人工，其余按分界自动处理。现场换用未参与校准的人工裁决集，分别按风险、语言核对误放和误拒，再用每日到达量估算复核队列。",
    ["转审半宽（分）", "自动决定（项）", "误放（项）", "误拒（项）", "转人工（项）"],
    "半宽十分时已有两项转人工，但两个方向的错误仍各一项，因为严重分歧离分界更远。半宽二十分时需要转审四项。此时小样本内没有自动误判，不能据此保证其他任务也安全，关键失败仍应单独检查。",
)

def measure():
    judgments = [(score, False) for score in (10, 30, 45, 65)] + [(score, True) for score in (35, 55, 70, 90)]
    rows = []
    for radius in (0, 5, 10, 15, 20, 25):
        auto = [(s, y) for s, y in judgments if abs(s - 50) >= radius]
        wrong_accept = sum(s >= 50 and not y for s, y in auto)
        wrong_reject = sum(s < 50 and y for s, y in auto)
        rows.append([str(radius), len(auto), wrong_accept, wrong_reject, len(judgments) - len(auto)])
    return rows
