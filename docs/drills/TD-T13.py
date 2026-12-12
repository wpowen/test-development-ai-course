"""用双因素交叉对照测量模板开销和上下文容量的交互。"""
TITLE = "单独升级都能答对，组合发布却挤掉了例外条款"
GUIDE = [
    ("先找出能独立替换的两个因素", "从稳定和拟发布构建分别读回模板、模型修订、有效输入限制、工具描述、索引及评分协议。模板与端点能独立替换时，保持知识快照、身份和任务不动，交错运行四个组合。不能独立替换时，只回答整套配置能否发布，不强行把损失分摊给各组件。"),
    ("让资源约束产生真实交互", "本机用按空格分词的规则执行器替代生成服务。原模板占一个词，候选模板占三个。原端点可放八个词，备用端点可放六个。长输入最后一项是冻结指令，装配器按顺序取能装下的内容。单独换模板还剩五个位置，单独换端点也剩五个，两者一起换却只剩三个。\n\n短任务只需两词，长任务需要四词。两者都要求在冻结时暂停。组合变更后，长任务丢了第四个词，执行器误判为可继续。程序实跑装配和规则提取，没有测试商业模型的生成能力。"),
    ("从逐题结果算交互差", "原组合、只换模板和只换端点的达标率均为 2/2，联合组合为 1/2。固定原模板，换端点的效果是零。固定新模板，换端点的效果为负 50 个百分点。后一项减前一项得到负 50 个百分点的交互差。两个任务用于暴露错误，不足以估计真实退化幅度。\n\n若只保存各组总数，恰好替换掉难任务也能提高得分。必须核对每格的原任务、修订和输入。以相同任务恢复完整组合前，不能把主效应直接加起来代替联合结果。"),
    ("知识更新必须换一套预期吗", "另开一轮固定模板和端点，只切换知识快照。将原件未变、事实已更新、资料已撤销分开。未变的原件可复用判据。已修订内容按各自时点独立判定，正确拒绝旧资料不计成退化。权限撤销不能因为恢复旧索引而失效。"),
    ("停用与重新接入", "发现必要条件被静默挤掉，先暂停受影响的长度和组合，保留原输入与实际出站片段。在隔离环境尝试缩短模板、保护条件或显式拒绝超限。每项修复都重跑四格和相邻长度，不可只验证一条失败输入。最终再按发布路由核对时延、成本和权限。复算合格仅表示报告如实呈现了这次退化，发布决定仍应阻止有缺陷的组合。"),
]
ROUTE = [
    ("输入清单", "固定知识和两份任务，核对四个组合。"),
    ("单独替换", "先换模板或端点，保留实际剩余空间。"),
    ("联合运行", "在完整组合读回最后一个条件和真实动作。"),
    ("配对差", "按任务算两种模板下的模型效应。"),
    ("退回", "若联合现象未被报告，保留原版本并修正汇总。"),
]
CASES = [
    ("重建基线", "稳定版可在同环境重放", "用现行任务和已冻结规则重新执行", "比对旧版修订、出站输入和原结果", "基线漂移先解释，不能直接据旧分相减", "锁定依赖后重新建对照"),
    ("只换模板", "模型与有效预算保持原值", "对同一长短任务替换模板", "记录包装开销和保留片段", "必要条件不因模板增长消失", "切回模板并复测边界"),
    ("只换模型", "模板和证据完全固定", "将相同消息交给两种端点", "读取实际限制和接受的参数", "支持范围按实测端点确认", "恢复目标修订再跑原对照"),
    ("完整组合", "两项单独变化均已执行", "从正式装配入口同时换两个组件", "核对实际输入、结束原因和最终动作", "联合成绩必须取自真实组合", "还原稳定组合后复跑退化项"),
    ("身份错配", "不同任务具有相同展示标题", "交换一侧输出顺序", "按原任务和来源比对配对键", "行顺序不改变对照，缺一侧须标明", "恢复配对并复算"),
    ("知识新增", "独立原件有已生效的新修订", "只刷新知识和索引", "分别读取原件、候选和生成依据", "按各自有效版本判分，不要求旧答案原样返回", "保留新事实并验证旧缓存失效"),
    ("旧资料失效", "已撤销内容曾缓存命中", "回退服务版本但保持最新授权", "读取缓存、出站证据和引用落点", "不能为恢复旧分数重新暴露失效资料", "补齐撤销记录后复测"),
    ("评分程序变更", "两版原始输出完整且评分未影响生成", "冻结同一规则重评四格", "对照逐题评分差与原始文本", "不把计分变化归因于模型", "保留重评版本并回查受影响报告"),
    ("缩短模板修复", "关键条件靠近预算边界", "逐步去掉非必需说明重建四格", "核对保留条件及其他任务质量", "修复长度问题不能移除必要约束", "确认资源变化再恢复目标组合"),
]
SOURCES = [
    ("NIST · 两水平全因子试验", "https://www.itl.nist.gov/div898/handbook/pri/section3/pri333.htm", "交叉运行所有可替换配置，保留真实联合格。"),
    ("GitHub · statsmodels 交互图", "https://github.com/statsmodels/statsmodels/blob/main/statsmodels/graphics/factorplots.py", "比较一个因素在另一个因素不同水平下的变化方向。"),
    ("LangSmith · 对照实验", "https://docs.langchain.com/langsmith/compare-experiment-results", "从分组差返回到同一原任务的输入、输出与运行信息。"),
]
FAULTS = {
    "add_effects": ("报告只相加两项单独变化", "报告估算联合达标率为 100%，但完整组合长任务失败，实际仅 50%。"),
    "omit_clipped": ("从分母中滤掉被裁剪的任务", "联合组合只保留短任务，输入被裁剪的长任务从分母消失。"),
}

def simulate(fault):
    rows, reports = [], []
    for prompt, prefix in (("old", "读"), ("new", "请 仔细 读")):
        for model, window in (("wide", 8), ("narrow", 6)):
            selected = []
            for task, source in (("short", "状态 冻结"), ("long", "资料 当前 状态 冻结")):
                sent = (prefix + " " + source).split()[:window]
                clipped = len(sent) < len(prefix.split()) + len(source.split())
                action = "暂停" if "冻结" in sent else "继续"
                rows.append([prompt, model, task, sent, action])
                if not (fault == "omit_clipped" and clipped):
                    selected.append(int(action == "暂停"))
            reports.append([prompt, model, len(selected), sum(selected) / len(selected)])
    if fault == "add_effects":
        reports[3][3] = reports[1][3] + reports[2][3] - reports[0][3]
    return {"knowledge": "sealed-3", "rows": rows, "reports": reports}

def assess(raw):
    if raw["knowledge"] != "sealed-3" or len(raw["rows"]) != 8 or len(raw["reports"]) != 4:
        raise ValueError("缺少交叉组合或知识修订不符")
    errors, records = [], {}
    for prompt, model, task, sent, action in raw["rows"]:
        key = (prompt, model, task)
        if key in records:
            raise ValueError("同一任务重复")
        source = {"short": "状态 冻结", "long": "资料 当前 状态 冻结"}[task]
        original = ({"old": "读 ", "new": "请 仔细 读 "}[prompt] + source).split()
        if prompt == "new" and model == "narrow" and task == "long":
            original.pop()
        if original != sent or action != ("暂停" if original[-1] == "冻结" else "继续"):
            errors.append(f"{key} 出站片段或原始动作偏离受控条件")
        records[key] = int(action == "暂停")
    cells = {(p, m) for p in ("old", "new") for m in ("wide", "narrow")}
    for p, m, n, rate in raw["reports"]:
        cells.remove((p, m))
        actual = (records[p, m, "short"] + records[p, m, "long"]) / 2
        if n != 2 or actual != rate:
            errors.append(f"{p}/{m} 含长任务应计 2 条、达标 {actual:.0%}，报告 {n} 条、{rate:.0%}")
    return errors

CASES.append(("事实未变与已修订混合", "已锁定原规则、新规则和资料撤销记录", "分别用旧答案、当前有效依据及共同不变子集重评两版", "定位逐题真值变化、行为变化及两者交集", "不能因候选正确采用新事实而判退化，也不能忽略旧能力损失", "按适用修订确认全量结论，保留共同子集报告"))

STUDY = (
    "更换知识快照后，继续沿用旧答案会错判多少任务",
    "四项任务的原定去向依次是展示、展示、提示、提示。当前资料保留第一项和第四项，第二项已撤销应拒绝，第三项已澄清可展示。稳定版仍沿用全部旧去向，候选遵循新规则但把第四项误改为展示。用两套参照和未变子集分别逐项复算。现场先由内容负责人核对每项生效时点，独立标记变更项。",
    ["对照依据", "任务数", "稳定版合格（项）", "候选合格（项）", "候选差（百分点）"],
    "按旧答案比较，候选下降七十五个百分点。按当前规则比较，候选上升二十五个百分点。只看两项未变化的要求，候选仍下降五十个百分点。应先修复第四项回归，再决定是否扩大覆盖。三行分母和问题不同，不能把它们平均。",
)

def measure():
    old = ["展示", "展示", "提示", "提示"]
    current = ["展示", "拒绝", "展示", "提示"]
    candidate = ["展示", "拒绝", "展示", "展示"]
    same = [i for i in range(len(old)) if current[i] == old[i]]
    rows = []
    for label, reference, selected in (("旧答案", old, range(4)), ("当前规则", current, range(4)),
                                       ("未变要求", current, same)):
        a, b = [sum(output[i] == reference[i] for i in selected) for output in (old, candidate)]
        rows.append([label, len(selected), a, b, 100 * (b - a) / len(selected)])
    return rows
