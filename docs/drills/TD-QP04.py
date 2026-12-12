"""本地发件箱与独立接收库，模拟回执丢失后的补发。"""
import sqlite3

TITLE = "提交后丢回执，换一个事件号重送会不会再做一遍"

GUIDE = [
    ("分开编号，才能区分重发和新动作", "一份运行结论可能既要更新状态，又要登记证据。本地输入用事件号区分通知，用原操作号识别实际动作。E1 和 E2 都要求完成 P，E3 要求完成 Q。把运行号当去重键会丢掉 Q，按事件号防重又会让 P 做两次。\n\n接入时加上来源、目标、对象修订和动作类别。相同来源与事件号却出现不同内容时，保留两份摘要，交来源负责人处理，不能采用较晚到的一份覆盖原记录。"),
    ("制造两处提交边界", "发件箱和接收端分用两个 SQLite 内存库。发送方登记每条通知，接收方以防重键约束插入。第一笔提交成功后丢掉回执，发送方继续保留待确认项。重送时接收端会按同一键返回已存在的执行号。\n\n本地对同一动作有三次发送机会，P 只应有一个执行号，Q 也应有一个。接收端的约束与发送端的状态分别读回。只看发件箱全部完成，会漏掉错误归并与额外执行。"),
    ("先查真实影响，再决定补发", "现场先读取目标权威流水，再按原操作核实目标、内容和执行次数。确认已写只补回执，确认未写且批准仍有效才补发。记录保留期短于允许重放期时，将超出可查范围的项转给有权复核的人。查不到记录也可能是查询副本滞后。"),
    ("复核双向差集", "从批准清单找出缺失动作，从独立流水找出多余动作，再逐个比对回执指向的提交。错绑或多做时立即暂停自动补发。目标负责人指定可撤销的修复动作，数据负责人核对修复结果。新一轮同时试同号重送、换号重送和一个真正的新动作。"),
]
ROUTE = [("来源通知", "分辨事件号与原操作号"), ("发件箱", "未确认项跨重试保留"), ("目标提交", "接收库按实际动作分配执行号"), ("回程中断", "先查执行号，再补回执或重送"), ("审计复核", "按批准动作反查缺失和多做")]
CASES = [
    ("多动作同运行", "一份结论有两个独立动作", "同一轮发往隔离目标", "两个动作的目标提交号", "各自生效一次", "清理临时目标后调换顺序"),
    ("同号重送", "已确认原始通知", "重复投递未修改的通知", "收件索引和实际执行号", "重复确认不产生额外动作", "刷新收件状态后复测"),
    ("同号异文", "保留首份事件摘要", "提交同号但内容有差异的合成通知", "冲突记录及目标前后值", "暂停应用并保留双方证据", "来源裁决后新开一次投递"),
    ("换号同动作", "发送方产生新的事件号", "保持原操作与目标不变再发", "接收方按操作查询的流水", "重送指向同一执行号", "用真正新操作检查误合并"),
    ("本地事务回退", "判定和待发项可同事务提交", "在登记待发项前中断并撤销", "判定表、发件箱和目标审计", "未提交决定不外发", "恢复后提交完整事务"),
    ("已写无回执", "接收方写入已提交", "延迟回程并重启发送方", "原操作与目标回执对应关系", "补记或幂等重送不再生效", "另测补记中断后的接续"),
    ("到期许可", "待发动作尚未提交", "撤销批准后恢复通道", "许可历史与目标执行时刻", "失效动作不执行", "重新批准后定向重放"),
    ("查询滞后", "目标存在未追平的副本", "从副本查询已提交动作", "副本位置和主记录", "不凭空结果立即重发", "追平后重查并核实次数"),
    ("旧修订晚到", "目标已经使用较新结论", "延迟送达旧版更新", "对象修订与状态历史", "当前结论不倒退", "恢复时再投递最新版本"),
    ("去重记录到期", "获准的最迟重放时间接近保留期", "用虚拟时钟在到期前、正好到期和之后重送", "原始动作流水与防重记录有效期", "超出可查期限应转人工核实", "恢复时钟并查询全部动作"),
]
SOURCES = [
    ("CloudEvents 1.0.2 · 事件标识", "https://github.com/cloudevents/spec/blob/v1.0.2/cloudevents/spec.md#id", "联合来源和事件号识别通知，原操作与目标生效次数另查。"),
    ("AWS · 事务发件箱", "https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html", "拆开本地提交与远端处理，保留重发及消费幂等验证。"),
    ("SQLite · 冲突处理", "https://sqlite.org/lang_conflict.html", "在本地用唯一键和 INSERT OR IGNORE 抑制重复插入，再查询实际执行号，确认没有错误合并。"),
]
FAULTS = {
    "event_key": ("接收方只按事件号防重", "第二份不同编号的通知让 P 产生两个执行号。"),
    "run_key": ("用整次运行号代替动作键", "Q 的回执错误指向 P，目标端缺少独立的 Q 提交。"),
}
_INPUT = [["E1", "P"], ["E2", "P"], ["E3", "Q"]]


def simulate(fault):
    out, sink = sqlite3.connect(":memory:"), sqlite3.connect(":memory:")
    try:
        out.execute("CREATE TABLE pending(e TEXT PRIMARY KEY, op TEXT, ack INTEGER)")
        out.executemany("INSERT INTO pending(e,op) VALUES (?,?)", _INPUT)
        out.commit()
        sink.execute("CREATE TABLE effects(id INTEGER PRIMARY KEY, k TEXT UNIQUE, op TEXT)")
        attempts = []
        for event in ["E1", "E1", "E2", "E3"]:
            op, = out.execute("SELECT op FROM pending WHERE e=?", (event,)).fetchone()
            key = event if fault == "event_key" else "batch" if fault == "run_key" else op
            with sink:
                sink.execute("INSERT OR IGNORE INTO effects(k,op) VALUES(?,?)", (key, op))
            row_id, = sink.execute("SELECT id FROM effects WHERE k=?", (key,)).fetchone()
            attempts.append([event, row_id])
            if len(attempts) > 1:
                with out:
                    out.execute("UPDATE pending SET ack=? WHERE e=?", (row_id, event))
        return {"run": "batch-v3", "events": _INPUT, "wire": attempts,
                "acks": [list(x) for x in out.execute("SELECT e,ack FROM pending ORDER BY e")],
                "effects": [list(x) for x in sink.execute("SELECT id,op FROM effects ORDER BY id")]}
    finally:
        out.close()
        sink.close()


def assess(raw):
    if raw["run"] != "batch-v3" or raw["events"] != _INPUT:
        raise ValueError("批次或源事件发生变化")
    if ([x[0] for x in raw["wire"]] != ["E1", "E1", "E2", "E3"] or
            [x[0] for x in raw["acks"]] != ["E1", "E2", "E3"] or not raw["effects"]):
        raise ValueError("投递、回执或目标原件不全")
    ledger = dict(raw["effects"])
    if len(ledger) != len(raw["effects"]):
        raise ValueError("目标流水执行号重复")
    errors = []
    for op in sorted(set(ledger.values()) | {"P", "Q"}):
        executions = [i for i, name in ledger.items() if name == op]
        if op not in ("P", "Q") or len(executions) != 1:
            errors.append(f"动作 {op} 的实际执行号为 {executions}")
    for event, ack in raw["wire"] + raw["acks"]:
        if ledger.get(ack) != dict(_INPUT)[event]:
            errors.append(f"{event} 指向执行号 {ack}，实际动作 {ledger.get(ack)}")
    return errors


STUDY = (
    "防重记录要覆盖多长的重送窗口",
    "同一操作分别在虚拟第 0、1、4、9 分钟到达。第一次生效时建立防重记录，重复命中不续期，等于到期时刻就失效。比较四种保留期。现场从首次提交量到最后允许重放的时间，包含延迟队列、人工接管和恢复后积压。",
    ["保留分钟", "实际生效时刻（分）", "额外生效次数"],
    "保留 4 分钟时，恰在第 4 分钟的重送会再执行，第 9 分钟还会执行一次。保留 10 分钟能覆盖这一组，不能据此规定线上期限。无限期重放需持久唯一约束或重放前核账。"
)


def measure():
    rows = []
    for ttl in [1, 4, 5, 10]:
        until, commits = -1, []
        for minute in [0, 1, 4, 9]:
            if minute >= until:
                commits.append(minute)
                until = minute + ttl
        rows.append([ttl, "、".join(map(str, commits)), len(commits) - 1])
    return rows
