"""用虚拟时钟重放延迟告警、替补升级和未结项交回。"""
TITLE = "告警到达时已换班，未完成任务应该留给谁"

GUIDE = [
    ("把接手边界写成能算出答案的规则", "值班负责人和接手人先确认交接时刻依据哪个时区、触发后尚未送达的事件归谁、已确认未解决的任务是否转移。演练把新班次定在虚拟第 10 分钟开始，第 20 分钟交回。事件按触发时间确定最初责任人，交回时仍未解决的任务必须取得接收确认。现场若按其他规则，先改独立清单。"),
    ("先影子跟班，再移交动作权", "跟班阶段只给只读原件，由接手人在不看原结论的情况下写下判断。受监督阶段用受控通道执行一次确认、停止和恢复。临时主责阶段才切换演练路由，原团队保留约定的应急接管能力。每个阶段分别记录能做、需协助和无权执行的动作。"),
    ("让通知跨过两个边界", "事件 x 在第 9 分钟触发，第 11 分钟才送达。按到达时间派单会错误分配给新团队。事件 y 恰在第 10 分钟触发，新主责不应答，两分钟后才由替补确认。z 在第 19 分钟获确认，但直到交回时仍未解决。\n\n跟踪触发、分组等待、实际送达、确认和最终处理。通知平台停止升级，无法证明责任人已经解决事件。把确认误当成完成会在交回时漏掉 z。"),
    ("从交回人手中重新清点未结项", "由交回人与接收人分别按独立事件号列出未解决事项，核对下一动作、权限和跟进时间。核实交回后原团队能够执行恢复操作，再撤掉暂时授权。若只有排班表已切换、接手动作仍未生效，恢复前一安全阶段并保留替补。"),
    ("换班后的复查", "重复送达一条交接前的通知，再触发一条交接后的新事件。查看谁能处理、谁能复核，以及停止和恢复通道实际由谁控制。演练没有通知真实人员，分钟数仅规定模拟顺序，不用于估计真实值班响应速度。"),
]
ROUTE = [("交接清单", "明确触发时刻与半开时间区间"), ("延迟投递", "用触发时间查初始责任人"), ("主责不应答", "核对升级对象与确认时刻"), ("交回时点", "未解决项逐笔签收，缺项就退回"), ("新一轮", "再验证旧通知和新事件")]
CASES = [
    ("跟班独立判断", "接手者只有只读材料", "先记录判断再揭示原结论", "首份判断与协助记录", "分歧已说明且无未经授权动作", "换一组材料复查"),
    ("换班前触发", "通知可受控延迟", "让送达跨入下一班次", "触发时间和原始责任人", "按批准的归属规则派发", "恢复延迟参数再演练"),
    ("正好在交接点", "两个班次首尾相接", "在交界时刻触发探针", "有效排班与实际确认人", "无重叠认领和无人接收", "在边界前后各补一笔"),
    ("主责不响应", "设有替补及升级时限", "主责在模拟通道不确认", "通知尝试和替补回执", "按时转派且替补能处理", "恢复主责并复核下一笔"),
    ("确认未解决", "任务已获确认", "交回时保留一个待恢复事项", "未结清单和接手签收", "不能仅因已确认而消失", "接收人跟踪到独立恢复证据"),
    ("临时替班", "基础排班与临时覆盖并存", "在覆盖期间和结束后投递", "生效区间和实际路由", "分别交给当时有权的人", "撤除临时覆盖后再读回"),
    ("无权恢复", "接手者只能确认通知", "在隔离目标申请恢复", "入口裁决和授权清单", "升级处理，不绕过权限", "授权人完成恢复再确认"),
    ("交回后重复通知", "旧事件已有接收人", "重送旧通知并新建一项", "事件号、确认数与目标动作", "旧动作不重做，新事项正常派发", "结清两笔后恢复通道"),
    ("中途撤回交接", "接手阶段出现覆盖缺口", "切回原排班并撤临时权", "新旧路由及实际恢复能力", "旧团队重新可用，任务无遗漏", "从失败阶段重新验收"),
    ("替补通知过早", "可模拟快慢响应和失联", "调整升级等待并记录确认时间", "重复呼叫次数与最慢首次确认", "用响应约束与替补负担共同决策", "恢复正式规则后重试主责失联"),
]
SOURCES = [
    ("PagerDuty · 升级策略", "https://docs.pagerduty.com/incident-management/schedules/escalation-policies", "确认会影响后续升级，但不表示事件已解决，交回时按未结事项取数。"),
    ("Prometheus Alertmanager · 通知配置", "https://prometheus.io/docs/alerting/latest/configuration/", "分组等待可能让通知跨班次，保留触发与送达两个时点。"),
    ("Alertmanager · 调度代码", "https://github.com/prometheus/alertmanager/blob/main/dispatch/dispatch.go", "核对实际分组计时起点，操作责任仍按组织自己的交接规则分配。"),
    ("Google SRE · 事故交接", "https://sre.google/sre-book/managing-incidents/", "交回时要求接收方明确确认并向协作方告知责任转移，避免只修改排班表。"),
]
FAULTS = {
    "arrival": ("用通知送达时刻代替告警触发时刻选人", "x 原属前班，却被交给接手团队。"),
    "ack_closes": ("把得到确认的事项全部从交回清单删除", "尚未解决的 z 留在旧队列，交回人没有收到。"),
    "late_backup": ("替补通知计时在主责超时后又重新等待一次", "y 的确认从第 12 分钟拖到第 14 分钟。"),
}
_ALERTS = [["x", 9, 11, 13], ["y", 10, 10, 18], ["z", 19, 19, 24], ["w", 20, 20, 22]]


def simulate(fault):
    acks, transfers = [], []
    for key, fired, delivered, closed in _ALERTS:
        when = delivered if fault == "arrival" else fired
        owner = "next" if 10 <= when < 20 else "base"
        ack = delivered
        if key == "y":
            ack += 2
            owner = "backup"
            if fault == "late_backup":
                ack += 2
        acks.append([key, owner, ack])
        endpoint = ack if fault == "ack_closes" else closed
        if fired < 20 < endpoint:
            transfers.append([key, "base", 20])
    return {"schedule": "duty-10-20", "alerts": _ALERTS, "acks": acks, "handover": transfers}


def assess(raw):
    if raw["schedule"] != "duty-10-20" or raw["alerts"] != _ALERTS:
        raise ValueError("排班版本或事件时间线缺失")
    expected = [["x", "base", 11], ["y", "backup", 12], ["z", "next", 19], ["w", "base", 20]]
    if [x[0] for x in raw["acks"]] != [x[0] for x in expected]:
        raise ValueError("确认记录不全")
    errors = [f"{a[0]} 应由 {a[1]} 在第 {a[2]} 分钟确认，实际 {b}" for a, b in zip(expected, raw["acks"]) if a != b]
    pending = [[k, "base", 20] for k, t, _, end in raw["alerts"] if t < 20 and end > 20]
    if raw["handover"] != pending:
        errors.append(f"交回应包含 {pending}，实收 {raw['handover']}")
    return errors


STUDY = (
    "多快转给替补，能兼顾确认时间和额外呼叫",
    "四笔模拟事件的主责确认延迟为 1、3、5 分钟和不响应。等待结束仍未确认才呼叫替补，替补再用 2 分钟确认，先确认者接管。现场从演练事件提取实际延迟分布和未应答比例，换班次重复测量。",
    ["升级等待（分）", "替补呼叫次数", "最慢首次确认（分）", "替补先确认次数"],
    "等 1 分钟要通知替补三次，最慢首次确认用 3 分钟。等 6 分钟只需通知一次，失联场景却要等 8 分钟。不能只按呼叫量最少选策略。真实事件可能并发，替补响应也会受工作量影响。"
)


def measure():
    rows = []
    for wait in [1, 2, 4, 6]:
        calls, takeover, elapsed = 0, 0, []
        for primary in [1, 3, 5, None]:
            calls += int(primary is None or primary > wait)
            backup_first = primary is None or wait + 2 < primary
            takeover += int(backup_first)
            elapsed.append(wait + 2 if backup_first else primary)
        rows.append([wait, calls, max(elapsed), takeover])
    return rows
