TITLE = "汇总作业没有执行时，哪个入口还会放行"
GUIDE = [
    ("沿实际合并对象取证", "在隔离仓库建立与目标一致的保护规则，另用无绕过权的身份发起操作。普通合并检查待合并提交，启用队列后还要核对队列生成的合成提交。先保存检查名称、获准上报主体、触发事件及重跑继承规则。没有这份独立清单，缺作业的流水线也可能报出全部通过。"),
    ("把作业状态拆成两份记录", "平台如何显示作业，与实际有没有执行检查是两件事。实验让构建始终完成，风险检查在第四次探测时被条件跳过，界面仍显示成功。立即尝试一次合并，可把上报时的状态误读与仓库未启用保护区分开。\n\n现场还要单测整个工作流被过滤及上游失败导致汇总不运行。逐次保存平台原始结论、检查原件和受限账号的合并回执。不同平台对跳过的映射可能不同。"),
    ("把迟到结果放在最危险的间隙", "同一提交的第二次尝试只完成了构建，第一次的成功检查延迟到达。按提交和名称找最新结果的缓存会在探测 2 误放。随后补到明确失败，探测 3 应继续被拒。实验要求整轮重验，若项目允许部分继承，必须核对原件及该项依赖均未改变。"),
    ("先证明确实能通过，再看拒绝", "六次探测分别对隔离目标的独立副本发起，允许的只有 1 和 6。第 5 次收到同名成功，但上报者并不在批准范围。复核器按真实执行事件推导应有许可，再查每个副本的目标变更。实际平台还须检查保护规则是否约束管理员与机器人。"),
    ("误放后收回哪一份许可", "暂停同规则覆盖的入口，保存保护规则历史和已合并的目标快照。从最后一次可信检查到停用时刻追溯流出的制品。修正汇总依赖和归档索引后，重放原先到达次序，再换提交测试无上报路径。已生效的发布动作另行核对，不因关闭入口自动消失。"),
]
ROUTE = [
    ("受控清单", "固定目标、尝试、必测名称和上报者"),
    ("执行流水", "分别留下完成、跳过与迟到事件"),
    ("合并探测", "每次到达后用受限身份申请"),
    ("目标引用", "以实际变更对照本轮可信报告"),
    ("撤销与重跑", "误放时锁住入口，追查已流出的制品"),
]
CASES = [
    ("完整运行", "受保护目标已复位，账号无绕过权", "执行全部必测项并申请合并", "逐项报告和目标引用前后值", "仅指定提交合入，排除入口始终不可用", "复位副本再做反向探测"),
    ("作业条件跳过", "保留风险检查为必测", "使作业条件不成立", "比较平台显示与实际运行清单", "显示成功也不得放行未执行项", "恢复条件并检查新尝试"),
    ("整条流程被过滤", "目标分支保护已开启", "提交不命中触发路径的改动", "查触发历史、待处理检查与受限账号回执", "无报告时仍不能合并", "补齐触发范围再提交"),
    ("上游失败", "汇总依赖多个上游作业", "让一个上游失败使汇总被跳过", "读取上游原结论及最终目标引用", "保留原失败，汇总缺席不能放行", "恢复汇总执行条件再验"),
    ("旧成功晚到", "同提交已启动整轮重跑", "先交本轮构建再送上一轮风险报告", "按运行和尝试序号查报告来源", "未到齐前目标保持原值", "补本轮结果并重试"),
    ("同名异源", "已限定上报主体", "用另一隔离作业生成同名成功状态", "检查应用身份与报告原件", "无授权来源不补足风险检查", "删除测试状态后换新提交"),
    ("队列合成提交", "源分支运行合格，队列另建目标", "让队列目标产生新的组合变化", "读取队列提交及其独立检查", "源分支成功不能单独放行合成提交", "撤销排队后重建并检查触发"),
    ("空归档", "汇总从制品库取逐项结果", "让上传路径没有匹配文件", "查上传退出码、文件清单及合并回执", "只有警告且无文件仍须拦截", "补回原件，核实摘要和提交"),
    ("撤销期间换版", "当前目标已有完整批准", "在实际合并前推进待合并提交", "比对批准对象与最终目标", "新提交必须重新核验", "撤回旧批准，重跑新提交全套检查"),
    ("局部复用失效", "隔离管线允许继承依赖未变的已签发原件", "固定提交，分别更换风险规则和评测数据再申请重跑", "核对依赖摘要、每项来源、执行时长和合并记录", "只继承未受影响项，未声明依赖的检查须重跑", "还原两份输入，用全量重跑交叉核对"),
]
SOURCES = [
    ("GitHub Docs · 必测检查被跳过的不同结果", "https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks", "将整条流程未触发与单作业跳过分开试验。"),
    ("GitHub Actions · 运行上下文", "https://docs.github.com/en/actions/reference/workflows-and-actions/contexts", "运行编号与尝试序号应联合核对。"),
    ("GitHub · upload-artifact 的空路径策略", "https://github.com/actions/upload-artifact/blob/main/README.md", "上传完成不能保证已有必测原件。"),
]
FAULTS = {
    "alias": ("缓存去掉尝试序号", "第 2 次探测继承迟到的旧成功，合入未完成本轮检查的对象。"),
    "badge": ("以显示状态替代真实执行结论", "第 4 次风险检查跳过，目标引用仍改变。"),
}


def timeline():
    return [
        ["a", 1, [["build", 1, "ok", "ci"], ["risk", 1, "ok", "ci"]]],
        ["a", 2, [["build", 2, "ok", "ci"], ["risk", 1, "ok", "ci"]]],
        ["a", 2, [["risk", 2, "fail", "ci"]]],
        ["b", 1, [["build", 1, "ok", "ci"], ["risk", 1, "skip", "ci"]]],
        ["c", 1, [["build", 1, "ok", "ci"], ["risk", 1, "ok", "other"]]],
        ["c", 1, [["risk", 1, "ok", "ci"]]],
    ]


def simulate(fault):
    cache, probes = {}, []
    def slot(head, attempt, name):
        return head, 0 if fault == "alias" else attempt, name
    for i, (head, attempt, arrivals) in enumerate(timeline(), 1):
        for name, number, state, source in arrivals:
            if source == "ci":
                badge = "ok" if state == "skip" else state
                cache[slot(head, number, name)] = badge if fault == "badge" else state
        accepted = all(cache.get(slot(head, attempt, job)) == "ok" for job in ("build", "risk"))
        probes.append({"step": i, "head": head, "attempt": attempt, "target": head if accepted else "base"})
    return {"version": "protection-2", "arrivals": timeline(), "probes": probes}


def assess(raw):
    events, probes = raw["arrivals"], raw["probes"]
    if raw["version"] != "protection-2" or events != timeline() or len(probes) != len(events):
        raise ValueError("保护策略或六次探测的事件不完整")
    errors = []
    for i, row in enumerate(probes):
        head, n, _ = events[i]
        if [row["step"], row["head"], row["attempt"]] != [i + 1, head, n]:
            raise ValueError("探测顺序或目标版本不符")
        actual = {job: state for h, _, batch in events[:i+1] if h == head
                  for job, attempt, state, source in batch if source == "ci" and attempt == n}
        blocked = [name for name in ("build", "risk") if actual.get(name) != "ok"]
        expected = "base" if blocked else head
        if row["target"] != expected:
            errors.append(f"探测 {i+1}，{head} 第 {n} 次未通过项 {blocked}，应指向 {expected}，实为 {row['target']}")
    return errors


STUDY = (
    "只改评测数据，要重跑哪些检查",
    "另开一条明确允许复用原件的试验管线。构建只读代码，风险检查读代码和规则，回放读代码和样本，分别占用执行器 4、6、12 分钟。一次只换一个输入的摘要，逐项求出依赖交集，再同只比较代码版本的缓存对账。现场用实际读取清单和运行时长替换这三组依赖及耗时。",
    ["发生变化的输入", "需重跑的检查", "全跑占用（分钟）", "选择重跑占用（分钟）", "只看代码会误用（项）"],
    "规则单独变化应重跑 6 分钟，换样本应重跑 12 分钟，只按代码复用都会漏掉一项。代码变化时三项均受影响，共 22 分钟。这里相加的是执行器占用，作业并行时不能用它预测合并等待时间。环境、工具或传递依赖无法枚举时放弃继承，且不得用这一比较跳过规定整轮重验的门禁。",
)


def measure():
    tasks = [("构建", 4, {"代码"}), ("风险", 6, {"代码", "规则"}), ("回放", 12, {"代码", "样本"})]
    rows = []
    for changed in ("无变动", "规则", "样本", "代码"):
        reruns = [(name, cost) for name, cost, deps in tasks if changed in deps]
        rows.append([changed, "、".join(n for n, _ in reruns) or "无",
                     sum(c for _, c, _ in tasks), sum(c for _, c in reruns),
                     len(reruns) if changed != "代码" else 0])
    return rows
