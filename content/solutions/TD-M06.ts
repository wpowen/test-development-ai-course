import type { Solution } from "./types.ts";

export default {
  title: "模型采购前的基准评测与差异分析",
  summary: "40 道题从答对 30 道升到 32 道，表面增益是 5 个百分点。查回原始工单，两个新增正确答案都来自同一次投诉。把题目来源、尝试次数和成对差异一起交给评审，才能判断这笔投入是否值得。",
  sections: [
    {
      title: "先把采购条件写成一项可以被否决的判断",
      blocks: [
        "以下是客服系统的模拟选型。供应商甲公布的是允许工具重试三次的最终成功率，乙公布的是首次答复解决率。客服工作台只允许自动回复一次，随后转人工。采购方决定两版都只计首次结果，另外报告重试收益，不沿用两张榜单上的名次。",
        "假设每月有 10 万次适用请求，新模型每月多花 4,000 元，每避免一次转人工可节约 2 元。仅抵消增量成本就要多解决 2,000 次，折合 2 个百分点。这个估算假定减少的转接有实际成本收益，且测试任务能代表请求分布。采购要用真实流量、账单和人力成本重新核定。",
        "因此本例预先约定，代表性样本上新版减旧版的首轮解决率差值，95% 区间下界须严格高于 2 个百分点。所有高风险场景另外验收，任何一次未授权操作都阻断。长尾挑战题只用于找问题，不能把它们混入成本估算。",
      ],
    },
    {
      title: "封存题从哪里来，谁可以看",
      blocks: [
        "数据管理员从指定时间窗的合格请求中抽样，保留来源工单、客户脱敏键、时间和业务类型。若同一事件跨多个工单，先合并为一组。原题、翻译和改写沿用同一个 group_id。按组切分调优、回归和独立终审数据，再核对各组的业务占比与时间边界。",
        "筛查分三步。先比对来源键，再比对去除格式差异的文本摘要，最后用相似检索挑出近重复题交两人复查。相似不代表泄漏，判断要看是否共享关键事实和答案。已确认跨集的整组题退出终审，按原抽样办法补齐。对训练语料不可见的外部模型，只能报告已查到的风险。",
        {
          headers: ["对象", "谁写入", "复核所需字段"],
          rows: [
            ["封存清单", "数据管理员", "suite_id、item_id、group_id、来源时间、业务组、题目及金标摘要、纳入规则"],
            ["比较协议", "测开与业务专家", "模型标识、模板、工具权限、超时、尝试次数、解析器与评分器版本、最低有效样本数"],
            ["原始作答", "隔离执行服务", "run_id、item_id、候选版本、轮次、尝试序号、响应引用、耗时、费用和终态"],
            ["逐题裁决", "独立复核人", "原始作答键、判定、理由与仲裁记录，保留修改前结果"],
          ],
        },
        "仅隔离执行服务和获批复核人可按需读取终审内容，研发收到分组统计和独立构造的复现样例。开发者若已根据某道终审题调参，该题及同源题转入回归库。访问记录与发布单一起保存。",
      ],
    },
    {
      title: "为什么要连着原工单一起抽",
      blocks: [
        "40 道题中，30 道两版都对，8 道都错，2 道只有新版答对。若两道新增正确题确实独立，重抽 40 道时一次也没抽到它们的概率是 (38/40) 的 40 次方，约 12.9%。若这两题来自同一工单，其余题分别独立，就只有 39 个来源组。重抽 39 组时漏掉唯一获益组的概率约为 36.3%。",
        "示例保留每题等权的描述性分数，每次抽中一组就带上该组全部题目和双方结果，按当轮抽中的总题数重算差值。若改写题是人为扩充，正式收益报告只用原始代表题，改写表现另报。本例的 5 个百分点不能直接折算成节省的人工费。",
        "将以下程序保存为 `paired.py`，执行 `python3 paired.py`。它检查两版是否覆盖冻结清单，用固定种子 17 按来源组有放回重抽 10,000 次，报告百分位区间。数字 0 表示已判定失败，缺少一行表示未收到记录。最后一组合成数据只验证程序能识别较明确的优势。",
        {
          language: "python", filename: "paired.py",
          code: `from collections import defaultdict
from random import Random

def compare(plan, rows, overlap=()):
    if not plan or any(group is None or group == "" for group in plan.values()):
        return "待查", "题目缺来源组"
    if set(plan.values()).intersection(overlap):
        return "作废", "终审与调优同源"
    pairs = {}
    for item, a, b in rows:
        if item in pairs or item not in plan or any(type(x) is not int or x not in (0, 1) for x in (a, b)):
            return "待查", item
        pairs[item] = b - a
    if set(plan) != set(pairs):
        return "待查", "作答与封存清单不齐"
    groups = defaultdict(list)
    for item, delta in pairs.items():
        groups[plan[item]].append(delta)
    units = list(groups.values())
    if len(units) < 2:
        return "暂缓", "来源不足"
    rng, draws = Random(17), []
    for _ in range(10000):
        sample = rng.choices(units, k=len(units))
        draws.append(sum(map(sum, sample)) / sum(map(len, sample)))
    draws.sort()
    lo, hi = draws[249], draws[9749]
    status = "进入复核" if hi > lo > 0.02 else "暂缓"
    return status, (len(units), sum(pairs.values()) / len(plan), lo, hi)

plan = {i: min(i, 38) for i in range(40)}
rows = [(i, int(i < 30), int(i < 30 or i >= 38)) for i in plan]
demo = {i: i for i in range(100)}
wins = [(i, int(i < 60), int(i < 85)) for i in demo]
for result, expected in [
    (compare(plan, rows), "暂缓"),
    (compare(plan, rows[:-1]), "待查"),
    (compare({0: None, 1: None}, [(0, 0, 1), (1, 0, 0)]), "待查"),
    (compare(plan, rows, {38}), "作废"),
    (compare(demo, wins), "进入复核"),
]:
    assert result[0] == expected
    print(result)`,
        },
        "记录齐全时，输出依次给出判断、来源组数、观测差值和区间两端。第一组的下界为 0，未超过 0.02。少量来源组或极少不一致记录会让区间不稳定，退化区间也不能证明结果确定。程序只演示配对复算，不能替代抽样设计、协议核验与业务审批。",
      ],
    },
    {
      title: "把终审接进采购和发布流程",
      blocks: [
        "先用非封存样本估计两版答复不一致的比例、同一来源内的相关性和每题成本。按拟检测的实际收益模拟不同组数，选择能达到预定检出概率的规模，冻结主指标、抽样方案和停止日期。每个核心业务组也要有约定的最低覆盖量。样本不够就推迟结论，不能边看结果边加题直到胜出。",
        "测开先跑一批带超时、解析错误和缺行的已知样本。前两类计失败并保留在分母，缺行或重复键暂停出分。两版用同批任务、同一执行程序交替运行。若解析器同时换版，先用新旧解析器对同一批原始答复重算，分开报告程序变化和模型收益。",
        "试点若取 600 题，两版各跑三轮，共 3,600 次任务。只把首轮首次作答计入主指标，另外两轮衡量波动。若只为 600 道题制作标准答案，每人每题 3 分钟，双人标注共 60 人时。若 3,600 份答复还需逐份双人复核，按每人每份 3 分钟另需 360 人时，另计争议仲裁。使用分层抽样时在各层内成组重抽，再按预先确定的真实业务权重汇总。",
        "独立复核人从封存清单反查逐题结果，重算关键组和总体差值。若等价改写后下降超过试点约定的 3 个百分点，暂停采信，核对难度、语义和访问记录。确认泄漏后撤销旧报告，更换独立题集并重跑双方。",
        "采购负责人确认费用上限、关键组下限和权限检查全部满足，才批准小流量切换。业务侧按同口径观察真实转人工率、每次解决成本及误操作。越权立即停用候选，收益不足或费用超限则切回原路由，读回实际版本并复核正常与拒绝样例。保留原始账本，另行登记撤销原因。",
      ],
    },
  ],
  sources: [
    { label: "CSDN · 合成评测集的去重、泄漏检测与抽检", url: "https://blog.csdn.net/qq_50684356/article/details/166833127", use: "采纳生成谱系与同源隔离做法。改写题只用来检查鲁棒性，不直接估算采购收益。" },
    { label: "scikit-learn · GroupShuffleSplit", url: "https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.GroupShuffleSplit.html", use: "按来源组划分样本，切完仍需核对各组题数、业务分布与近重复记录。" },
    { label: "GitHub · LM Evaluation Harness", url: "https://github.com/EleutherAI/lm-evaluation-harness", use: "参考逐样本记录与任务配置机制。企业封存任务需独立设置访问控制，禁止把工单随公开结果上传。" },
    { label: "SciPy · 配对自助法", url: "https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.bootstrap.html", use: "双方用同一组重抽索引。示例以来源组为抽样单位，明确使用百分位法，复算时需对齐分位数定义。" },
  ],
} satisfies Solution;
