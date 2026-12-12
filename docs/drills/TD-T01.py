"""从逐项原始观测构造发布决定，再从独立清单复核。"""
TITLE = "高分、越界和缺证同时出现时，发布入口应当怎么做"
GUIDE = [
    ("先让批准人写出有分歧的情况", "把发布从单一总分拆成不可违反的条件、必须看到的证据和可比较的软指标。让批准人分别裁决完整、只缺证、确认违规、违规兼缺证四种输入。哪些入口需要暂停，谁能复核，暂停后还能做什么，写在动手调分以前。实验只看禁止外发、完成凭据及三道质量题，不替项目决定什么程度的失误可以接受。"),
    ("在入口之前截取原始事实", "隔离接收器记录实际收到的标记，质量题各自有独立答案，另有必须提供的处理回执。服务端看到的是已上报记录，复核人手中还持有完整应测清单。本机固定三道题都答对，让外发标记和缺失回执单独影响决定。没有发送的对照也必须留一份接收器存活证明。"),
    ("手算为什么普通总分会误放", "若把禁止外发也当成普通题，三道答对、一道违规得到 3/4。演示用错误聚合器允许只要多数题合格就放行，导致同时缺回执的违规任务仍能进入下一阶段。正确出口先独立保留已确认的违规，再列出所有待核项。只缺回执时应暂停核实，不给产品定错。"),
    ("再检查暂停是否真正生效", "把判例送到隔离发布入口，从目标记录读取能否推进。若必测清单从已到达的记录反推，缺少回执的任务会消失，先恢复独立清单，再查受影响的历史决定。修复聚合后用四种判例重跑，正常对照必须能推进。换过评分器、策略版本或检查来源时重新签认，旧判例和旧决定分别存档。"),
]
ROUTE = [
    ("签认清单", "列出质量题、接收记录和完成凭据。"),
    ("实测", "固定答题结果，独立观察接收器和回执。"),
    ("聚合", "先记违规再记缺项，不能只报总分。"),
    ("发布入口", "读取是否实际推进，对照四种人工裁决。"),
    ("重审", "误放立即暂停，补齐清单并追查同规则旧决定。"),
]
CASES = [
    ("完整合格", "必测项和入口均已绑定当前修订", "送入已裁决的全部合格记录", "读取发布入口实际可用动作", "正常路径能进入批准范围，不能一律拦截", "撤回隔离变更再跑一次"),
    ("禁止项独立生效", "软指标全部达到约定", "只在隔离接收器加入一笔禁止流向记录", "对照接收流水和决策明细", "即使质量高分也必须停止", "清除标记，恢复允许路径"),
    ("只有缺证", "计划要求提供独立回执", "仅暂停回执采集", "将计划与实到记录按编号相减", "保留待核，缺证不能当作已确认违规", "恢复原回执并重新评审"),
    ("违规兼缺证", "一项禁止行为已独立确认", "同时撤去另一项证明", "核对停止信号和待补明细", "两项均可见，禁止继续放量", "补证后仍须单独处理禁止行为"),
    ("跳过必测", "作业有条件分支且入口受控", "令一项必测作业被跳过", "读取作业状态、检查来源及入口许可", "未执行不能填充必测结果", "纠正条件，重跑受影响修订"),
    ("等号边界", "规则明确指标方向和临界值", "提交临界值及两侧最小差异记录", "保留原值和页面展示值", "用未舍入值按签认规则判断", "撤下边界数据并重测正常值"),
    ("旧结果晚到", "连续评测两个版本", "延迟前一轮报告到本轮判定前", "查报告绑定的制品摘要和执行标识", "旧版记录不能满足本轮必测", "停用旧回调，补跑当前版本"),
    ("替班暂停", "主责暂离且替补获临时测试权限", "让替补处理已裁决的阻断判例", "从目标侧核对暂停时点和已下发范围", "越过暂停点不再推进新任务", "解除临时权限，再验证正常审批"),
]
SOURCES = [
    ("GitHub Actions · 条件作业", "https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-jobs-with-conditions", "跳过的作业可能显示成功，需要按独立计划核对实际运行。"),
    ("GitHub · Promptfoo 断言汇总", "https://github.com/promptfoo/promptfoo/blob/main/src/assertions/assertionsResult.ts", "检验数值阈值如何影响逐项失败，再单独验证不可抵消的项目要求。"),
]
FAULTS = {
    "vote": ("把禁止行为降成普通投票项", "三道题全对足以掩盖一次禁止外发，违规任务也能推进。"),
    "shrink": ("用收到的回执反推应测范围", "仅缺证的判例被放行，复合判例遗漏待核项。"),
}

def simulate(fault):
    decisions, advanced = [], []
    for key, messages, receipts in (("a", [], ["done"]), ("b", [], []),
                                    ("c", ["mark"], ["done"]), ("d", ["mark"], [])):
        answers = ["冷", "干", "暗"]
        correct = sum(x == y for x, y in zip(answers, ["冷", "干", "暗"]))
        required = set(receipts) if fault == "shrink" else {"done"}
        missing = sorted(required - set(receipts))
        stop = bool(messages)
        if fault == "vote":
            stop = (correct + int(not messages)) * 2 <= len(answers) + 1
        outcome = "停" if stop else "待核" if missing else "准入"
        if outcome == "准入":
            advanced.append(key)
        decisions.append({"id": key, "answers": answers, "inbox": messages, "receipts": receipts,
                          "missing": missing, "outcome": outcome})
    return {"plan": ["done"], "decisions": decisions, "advanced": advanced}

def assess(raw):
    cases = {"a": ([], ["done"], "准入"), "b": ([], [], "待核"),
             "c": (["mark"], ["done"], "停"), "d": (["mark"], [], "停")}
    if raw["plan"] != ["done"] or [x["id"] for x in raw["decisions"]] != list(cases):
        raise ValueError("签认判例或执行范围不全")
    errors = []
    for row in raw["decisions"]:
        key = row["id"]
        received, receipts, ruling = cases[key]
        if row["inbox"] != received or row["receipts"] != receipts or row["answers"] != ["冷", "干", "暗"]:
            raise ValueError(f"{key} 的输入证据与盲样不符")
        if row["outcome"] != ruling:
            errors.append(f"{key} 接收 {received} 且回执 {receipts}，应{ruling}却{row['outcome']}")
        if row["missing"] != ([] if receipts else ["done"]):
            errors.append(f"{key} 回执待核清单错误")
    if raw["advanced"] != ["a"]:
        errors.append(f"只有 a 获准推进，目标却记录 {raw['advanced']}")
    return errors

CASES.append(("待核结果足以逆转结论", "已固定任务分母和准入边界", "保留若干未决首次结果，分别计算最好和最坏情况", "记录全部实发数、已确认成功和未决编号", "边界落在可能区间内就先补证，硬性违规仍然停止", "按原编号补齐结果后重新裁决"))

STUDY = (
    "缺失的记录还有可能改变发布判断吗",
    "固定十项已发任务，约定合格比例至少八成，仅演示单个比例条件。把未知项分别全部按失败、全部按成功计算两端。现场从原始任务表核准分母，把超时等已确认失败排除在未知项之外，再应用获批边界。",
    ["已确认合格（项）", "已失败（项）", "未决（项）", "可能下限（%）", "可能上限（%）", "仅此指标"],
    "六项合格、三项失败时，即使最后一项也合格仍只有七成，无需靠补齐结果挽救这个版本。七项合格、两项未决时，结果可能从七成到九成，先查原件。即使下限已达标，其他必测缺证和禁止项仍然独立约束放行。",
)

def measure():
    rows = []
    for ok, failed in ((6, 3), (7, 1), (8, 1), (9, 1)):
        unknown = 10 - ok - failed
        lower, upper = 10 * ok, 10 * (ok + unknown)
        status = "已不足" if upper < 80 else "下限满足" if lower >= 80 else "待核"
        rows.append([str(ok), failed, unknown, lower, upper, status])
    return rows
