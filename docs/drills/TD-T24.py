TITLE = "任务构成变了，例外到期和恢复计时还可靠吗"
GUIDE = [
    ("先把采集缺口和质量变化分开", "从入口日志获取分层任务数，另取独立裁决完成时间，按事件时间归回原窗口。实验以每个窗口一分钟的虚拟时钟推进。常规组和困难组在参考期各占一半，分组标准化结果取两组正确率的算术平均。该做法只适用于已知的等权目标。"),
    ("把第一轮下降算清楚", "第 0 窗常规组 8 项全对，困难组 2 项对 1 项，原始正确率 90%。第 1 窗改成常规组 2 项全对，困难组 8 项对 4 项，原始正确率降到 60%。两组各自的表现没变，标准化后仍为 75%。构成变化确实影响整体交付，还要另查实际服务目标，不能据此宣布服务无损。"),
    ("隔离真正的退化", "第 2 窗困难组降至 2/8，标准化降至 62.5%。用固定输出重跑评分器，再用同输入重跑稳定版，排除评分修订和采集差异。演练仅对可豁免的观察指标允许临时维持原范围，批准有效期为第 2 窗起至第 3 窗前，原规则要求至少 75%。真正的禁止行为直接隔离。"),
    ("到期与恢复分属两个决定", "第 3 窗原规则仍不合格，应暂停并切回。第 4 窗第一次恢复，第 5 窗标签未到齐，稳定计数必须清零。第 6、7 窗数据完整且达标，到第 7 窗结束才可申请重开。脚本只检查申请时点，不直接授权流量。现场把窗口长度和连续要求换成经批准的恢复目标。"),
    ("核对切回效果", "用隔离控制器记录逐窗决定，从实例和目标系统另查路由、旧任务、延迟写入和外部补救。恢复时同步检查旧权限未复活。撤回临时许可，重新采集连续可比窗口。标签迟到可以修订历史统计，不能倒推当时已经拥有放行证据。"),
]
ROUTE = [
    ("入口与标签", "逐窗对齐分组暴露和独立裁决"),
    ("构成校正", "同时保留原始结果与固定权重结果"),
    ("例外截止", "按执行时刻重验，失效转入切回"),
    ("稳定观察", "缺测重新计数，保留中断前后记录"),
    ("重开申请", "核实连续窗口与实际接管后再复审"),
]
CASES = [
    ("构成替换", "两组成功概率保持不变", "只调整两个任务组的流量占比", "对照原始率、固定权重率及组内分母", "定位构成变化，同时保留真实整体损失", "恢复原流量配比后再算"),
    ("评分变更", "保留同一批已裁决输出", "仅替换评分规则", "逐条比对改判与人工结论", "不能将重评差异归到生成服务", "撤回错误评分并重算原窗"),
    ("组内退化", "入口和评分器相同", "只降低困难组的受控输出质量", "读取分组交叉表与候选命中版本", "不得用其他组改善抵消关键退化", "恢复原配置复跑两组"),
    ("持证跨期", "临时许可有效，原规则仍不满足", "在失效前入队，到期后执行", "读取控制端取时和决定依据", "到期不再沿用旧许可", "清除缓存并重演到期两侧"),
    ("补偿失效", "临时放行依赖人工复核", "隔离通道中停止复核接收", "对照待办数量及许可状态", "停止依赖已缺席复核的动作", "恢复接收后重新申请"),
    ("恢复期缺测", "已记录首个合格窗口", "使下一窗口一组裁决延迟", "从入口和标签水位查实际覆盖", "计数中断，不得沿用前窗", "补录原窗并重新观察连续窗口"),
    ("切回残留", "存在候选版长连接和待执行任务", "切回后再发送同组请求", "从实际实例和队列读回版本", "新工作不得继续落在候选版", "排查旧路由，核实未结任务再复测"),
    ("许可撤销后达标", "旧例外已撤销", "让原规则恢复满足并再次申请", "查执行端使用的决策依据", "正常批准不能复用旧例外标识", "复核许可清单并重演下一批"),
    ("不利标签晚到", "在隔离标签队列放入同一窗口等量两组任务", "先送正确标签，再分两批补入错误标签", "从入口总量、原窗标签数、接收时间和决策流水还原各次快照", "未齐时保留缺口，不能把早到的高分算成完整恢复窗", "恢复正常到达次序，确认历史重算未修改当时的动作"),
]
SOURCES = [
    ("Prometheus · 告警等待与持续条件", "https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/", "区分达到阈值、持续等待和真实告警时刻。"),
    ("OPA · 当前时间的求值范围", "https://www.openpolicyagent.org/docs/policy-reference/builtins/time", "跨越有效期必须在执行时重新求值。"),
    ("GitHub · Argo Rollouts 分析记录", "https://github.com/argoproj/argo-rollouts/blob/master/analysis/analysis.go", "分别核对分析状态与控制器是否继续推进。"),
]
FAULTS = {
    "pooled": ("直接使用当窗总正确率", "流量构成改变就触发切回，第 1 窗出现误报。"),
    "expiry": ("把许可截止点当成仍生效", "第 3 窗仍维持候选，错过撤销时刻。"),
    "resume": ("缺测时沿用前一次合格计数", "第 6 窗提前发出重开申请。"),
}


def windows():
    return [[8, 8, 2, 1], [2, 2, 8, 4], [2, 2, 8, 2], [2, 2, 8, 2],
            [4, 4, 4, 2], [4, 4, 4, None], [4, 4, 4, 2], [4, 4, 4, 2]]


def simulate(fault):
    actions, stable, paused = [], 0, False
    for i, (a, x, b, y) in enumerate(windows()):
        if y is None:
            if fault != "resume":
                stable = 0
            action = "wait"
        else:
            score = (x+y)/(a+b) if fault == "pooled" else (x/a+y/b)/2
            if score < .75:
                stable = 0
                valid = 2 <= i < (4 if fault == "expiry" else 3)
                if valid and not paused:
                    action = "exception"
                else:
                    action, paused = "rollback", True
            elif paused:
                stable += 1
                action = "review" if stable >= 2 else "observe"
            else:
                action = "hold"
        actions.append([i, action, stable])
    return {"version": "monitor-8", "labels": windows(), "actions": actions}


def assess(raw):
    labels, actions = raw["labels"], raw["actions"]
    if raw["version"] != "monitor-8" or labels != windows() or len(actions) != len(labels):
        raise ValueError("窗口计划、数据到齐标记或策略版本有缺口")
    errors, cut, start = [], None, None
    for i, (a, x, b, y) in enumerate(labels):
        run = 0
        if y is None:
            expected, start = "wait", None
        elif 2 * (x*b + y*a) < 3*a*b:
            start = None
            if i == 2 and cut is None:
                expected = "exception"
            else:
                expected, cut = "rollback", i
        elif cut is not None:
            if start is None:
                start = i
            run = i - start + 1
            expected = "review" if run >= 2 else "observe"
        else:
            expected = "hold"
        if actions[i] != [i, expected, run]:
            errors.append(f"第 {i} 窗应为 {expected}、连续 {run} 窗，实际 {actions[i]}")
    return errors


STUDY = (
    "标签来得快，恢复窗口就能提前关闭吗",
    "取同一窗口常规和困难任务各四项，常规全对，困难对两项。六个正确标签在窗后第 1、1、2、3、4、5 分钟到达，两项错误分别到第 7、9 分钟才到。每次观察只使用当时收到的标签，同时按入口八项计算未到标签全错和全对的两端。现场按原窗和裁决入库时间做同样的截面回放。",
    ["窗后（分钟）", "收到（项）", "已收正确率（%）", "全窗下界（%）", "全窗上界（%）", "可计入恢复"],
    "第 3 分钟报表为 100%，全窗最低却只有 50%。第 5 分钟下界虽已达到 75%，按全量裁决要求仍不能计入恢复。第 9 分钟两端才合到 75%。上、下界回答的是未结任务能改变多少，不是抽样置信区间。这里两组等量，实际构成不等时要在组内分别求界再按目标权重合并。",
)


def measure():
    labels = [(1, 1), (1, 1), (2, 1), (3, 1), (4, 1), (5, 1), (7, 0), (9, 0)]
    rows = []
    for clock in (3, 5, 7, 9):
        visible = [ok for at, ok in labels if at <= clock]
        complete, correct = len(visible), sum(visible)
        pending = len(labels) - complete
        rows.append([str(clock), complete, round(100*correct/complete, 2),
                     100*correct/len(labels), 100*(correct+pending)/len(labels),
                     "是" if not pending and 4*correct >= 3*len(labels) else "否"])
    return rows
