from math import comb

TITLE = "同样三次作答，首次正确、选中正确和至少一次正确相差多少"
GUIDE = [
    ("先还原每道题允许怎样作答", "从公开评测或内部执行器导出共同题目版本、原始响应顺序、解析结果和选答规则。确认三次调用是相互独立的候选生成，还是后一轮能看见前次失败的连续修订。后者的先后次序有意义，不能随意打乱后套用随机抽取公式。"),
    ("一张明细算出四种结果", "实验的四道题都以 A 为正确标签，三次原始生成依次为 ABB、BAA、BBA、AAA。按提交顺序取首项，第一和第四题正确。对三项做多数投票，第二和第四题正确。两个结果同为 2/4，实际正确的是不同题。若看过参考答案再选，四题都能找到正确项，但线上未必有这种选择能力。"),
    ("从三份样本中随机取两份", "对某题的 n 次生成，若 c 次正确，不放回取 k 份至少一次正确的比例为 1−C(n−c,k)/C(n,k)。在这批样本中四题依次为 2/3、1、2/3、1，等权平均得到 5/6。实际按时间取前两次，有三题至少答对一次，比例为 3/4。实验另用枚举所有下标对来复核公式。"),
    ("只重算还是重新生成", "若只有聚合方式改变，保留原始生成和原顺序即可重算。若某方有额外工具、反馈、示范、提前停止或不同输出限额，先对齐预算重新生成。没有原始顺序时不要猜测首次正确率，只有共同子集时要披露剔除题目的构成。"),
    ("撤回错误的排名", "复核人逐题核对进入计分的响应和真正能用的选答信息。出现参考答案参与选答、重试被移到首位或比较范围变化，先撤回受影响的差值。锁定原协议重算，另以新运行确认实际选答器能工作。下列数字只说明这四道合成题的口径差异。"),
]
ROUTE = [
    ("共同题集", "核对题目修订、预算与判分依据"),
    ("原始顺序", "保留所有候选，检查首轮与重试"),
    ("可用选答", "隔离参考答案，重建多数结果"),
    ("随机抽取", "逐题枚举组合，另算按时序取前两份"),
    ("可比判断", "聚合不同重算，输入条件不同重跑"),
]
CASES = [
    ("原顺序复现", "原运行逐次响应可读", "按任务和原尝试序号还原首轮", "与调用日志和成功分子比对", "首轮失败不得因后来成功被改写", "重建原序并留存重算版本"),
    ("选择器盲验", "评测端持有参考答案，选择器无权读", "隐藏参考后继续执行多数选择", "保存选中下标和可见信息", "实际选择不能取决于隐藏标签", "恢复正常隔离重跑盲验"),
    ("同分不同题", "两种协议总体分数相同", "按题对照首次与投票结果", "读取两个方向的反转", "不能凭同分声明行为一致", "复核关键题后重建差异表"),
    ("抽取与前缀", "每题保留同量独立生成样本", "枚举随机组合并与时间前缀比较", "逐题查样本数、正确数与组合数", "两个量独立报告，不能互换标签", "恢复约定口径重算"),
    ("预算不足", "部分题因中断未达到预定抽取数", "尝试计算相同 k 下的估计", "列出总样本数小于 k 的题", "缺少组合时暂停比较，不静默删题", "补齐独立生成并保留中断原因"),
    ("连续修订", "后一轮可见前一轮错误", "与无反馈的候选生成分开运行", "核对实际输入及历史消息", "修订路径按顺序验收，不能视为独立抽样", "关闭反馈再做受控对照"),
    ("题集不交叠", "报告名称相同但数据修订不同", "按题目和内容摘要求共同范围", "记录排除题目的能力和难度", "无共同任务只作分项描述", "取得授权后统一题集复测"),
    ("解析器升级", "两边原始响应可取", "仅交换解析器处理相同输出", "查无效回答、清洗与首个反转", "只把计分变化归于解析环节", "统一解析后重新出具差值"),
    ("增采与平票", "每题预留三份独立响应，选答器看不到参考标签", "分别按一份、两份、三份作答，平票转人工", "查选中项、交给人工的题及总调用量", "变更预算后同时比较实际正确交付与转交量，候选中有真值不能直接算成功", "复原预算，用未接触的题实测选择器及人工容量"),
]
SOURCES = [
    ("Chen 等 · 生成样本的通过率估计", "https://arxiv.org/pdf/2107.03374", "区分有限候选样本上的组合估计与实际部署选答。"),
    ("GitHub · HumanEval 估计器", "https://github.com/openai/human-eval/blob/master/human_eval/evaluation.py", "使用每题正确数和样本数独立估算后再平均。"),
    ("GitHub · LM Evaluation Harness 输出过滤", "https://github.com/EleutherAI/lm-evaluation-harness/blob/main/docs/task_guide.md", "重复次数和过滤器是两个独立的协议条件。"),
]
FAULTS = {
    "oracle": ("让选答程序用参考标签筛选候选", "第 1、3 题由多数错误变成正确，虚报四题都可实际选中。"),
    "prefix": ("按实际前两项替代随机组合", "第 1、3 题的随机估计错误，平均数变成 3/4。"),
    "reorder": ("汇总前把答对的尝试移到首位", "第 2、3 题首轮被改成成功。"),
}


def source():
    return [[i, "A", list(seq)] for i, seq in enumerate(("ABB", "BAA", "BBA", "AAA"), 1)]


def simulate(fault):
    from collections import Counter
    report = []
    for key, target, samples in source():
        if fault == "reorder":
            samples.sort(key=lambda s: s != target)
        choice = Counter(samples).most_common(1)[0][0]
        if fault == "oracle":
            choice = next((s for s in samples if s == target), choice)
        correct = samples.count(target)
        p = 1 - comb(len(samples)-correct, 2)/comb(len(samples), 2)
        if fault == "prefix":
            p = float(target in samples[:2])
        report.append([key, samples[0], choice, p])
    return {"version": "three-draws", "inputs": source(), "report": report,
            "estimate": sum(x[3] for x in report)/len(report)}


def assess(raw):
    from itertools import combinations
    from math import isclose
    if raw["version"] != "three-draws" or raw["inputs"] != source():
        raise ValueError("生成协议或原始顺序不符")
    rows = raw["report"]
    if len(rows) != 4 or {x[0] for x in rows} != {1, 2, 3, 4}:
        raise ValueError("缺少共同题目的判分记录")
    errors, values = [], []
    for key, first, vote, p in rows:
        _, label, seq = source()[key-1]
        if first != seq[0]:
            errors.append(f"题 {key} 首轮实际为 {seq[0]}，报表为 {first}")
        if seq.count(vote) < 2:
            errors.append(f"题 {key} 的选中项 {vote} 没有取得多数")
        hits = [label in pair for pair in combinations(seq, 2)]
        values.append(sum(hits)/len(hits))
        if not isclose(p, values[-1], abs_tol=1e-12):
            errors.append(f"题 {key} 合格组合应有 {sum(hits)}/{len(hits)}，报表为 {p}")
    if not isclose(raw["estimate"], sum(values)/len(values), abs_tol=1e-12):
        errors.append(f"随机抽取估计应为 5/6，报告为 {raw['estimate']}")
    return errors


STUDY = (
    "再生成一份，能多交付几个正确答案",
    "不改变四题的原始候选。对每题分别枚举从三份中不放回抽取一、二、三份的所有下标组合。真实选答只看票数，平票转人。完成选答后再揭示参考标签，并另数候选中是否存在正确值。各题等权，转交项暂不记自动交付，调用量按实际采用的抽取规模计算。",
    ["每题抽取（份）", "四题调用（次）", "含正确项（%）", "自动选对（%）", "转人工（%）"],
    "每题取两份时，候选含正确项的比例为 83.33%，自动选对仅 33.33%，另有一半组合要转人。取三份免去平票，自动选对仍只有 50%，低于随机取一份的 58.33%。追加生成是否值得，取决于实际选择能力、人工余量和成本。这里枚举的是固定候选池，不能预测带反馈重试的收益。",
)


def measure():
    from collections import Counter
    from itertools import combinations
    rows = []
    for k in (1, 2, 3):
        counts = [0, 0, 0]
        total = 0
        for _, truth, seq in source():
            for sample in combinations(seq, k):
                response, votes = Counter(sample).most_common(1)[0]
                defer = votes*2 <= k
                counts[0] += truth in sample
                counts[1] += not defer and response == truth
                counts[2] += defer
                total += 1
        rows.append([str(k), k*len(source()), *[round(100*x/total, 2) for x in counts]])
    return rows
