"""收回和交还执行权，按授权点顺序查回执。"""

TITLE = "暂停以后出现的成功消息，哪一条意味着失控"

GUIDE = [
    ("确定真正的停用位置", "让控制服务和写入端共同界定撤权生效点。暂停请求发出、控制面显示已暂停、写入端拒绝旧授权可能相隔一段时间。先逐入口找到最终许可判断的位置，再确定如何读取受理序号和当时的持有人。"),
    ("安排旧响应迟到和旧进程复活", "隔离时间线有八个顺序位置。第 1 步旧执行者提交 A，第 2 步生效暂停，第 3 步恢复旧进程尝试提交 B，第 4 步才交付 A 的回执。随后第 5 步交回新一代，第 6 步由它提交 C，再次暂停并在末步验证第二代也无法继续。数字是同一写入端的事件先后，没有跨机时钟含义。"),
    ("两种看上去都像恢复成功的错误", "如果第 2 步只更新控制界面，旧执行者仍能把 B 写入。若交回后错误恢复旧版执行权，新一代的合法 C 反而会被拒。第一种可能被迟到回执掩盖，第二种可能因为系统已经不再有新写入而被当成停用有效。"),
    ("实际接手时保留人工处置入口", "在隔离环境暂扣回执，向控制端发出暂停，逐入口试探旧授权。以目标提交号把迟到结果归回原动作，人工接手前把已完成、未发送、结果未知分开。未知操作仍可能生效时，暂停依赖和重发。若同一修订号有多项事务内动作，应查原子提交语义。"),
    ("再暂停一次才算交回验证结束", "核对人工更新后的对象与剩余额度，签发新执行权，尝试旧审批和新许可，再在新执行期间收回一次。若有入口不能确认撤权，保持关闭并通知值班替补。模拟没有真实租约、网络分区或设备时钟偏差。"),
]

ROUTE = [
    ("首次批准", "保存实际许可序号，暂扣回执"),
    ("撤权生效", "逐入口核实旧进程已无法获准"),
    ("迟到回执", "关联原批准，原状态不明时冻结重发"),
    ("人工交回", "新一代应能完成正常动作"),
    ("再次暂停", "复活前两代执行者，旧权限获准立即停用"),
]

CASES = [
    ("审批尚未完成", "已发起但未签认的审批可隔离", "暂停任务后让旧审批返回", "查执行版本和最终批准", "旧审批不能自动恢复已暂停任务", "重新签认后验证新请求"),
    ("已批准未提交", "执行器停在最终写入前", "撤权生效后释放旧请求", "读写入端决定和提交序号", "旧权限应在最终入口被拒", "交回新版本并验证合法提交"),
    ("回执迟到", "目标已接受原动作且回执被暂扣", "先暂停再放行原回执", "核对原批准号、提交号和回执", "按在途结果处理，不得判成新增写入", "核清依赖后恢复读取"),
    ("多入口传播不齐", "直接入口和后台入口能独立控制", "延迟后台撤权确认并周期性试探旧权限", "记录各自最后批准与首次持续拒绝", "按最慢入口确认，不能只看直接入口", "撤掉延迟后重新测量"),
    ("撤权控制端失联", "具备获准的备用停用入口", "在受控暂停中隔离主控制端", "核查备用操作和各写入端决定", "未确认入口保持冻结，不宣称全部完成", "恢复通信并对账控制状态"),
    ("人工修改后交回", "接管人已更新目标修订", "用旧检查点交回并要求重新判断", "核查被采用的最新状态与审批", "旧意图不得覆盖人工结果", "按当前修订授权后重跑"),
    ("旧执行权错发", "交回前已保存历史版本", "核查恢复后签发的实际版本", "比较控制端、持有人和写入端", "新一代正常可用，历史授权继续失效", "废弃错发版本再交回"),
    ("第二次暂停", "新执行器已恢复并有新待办", "再次暂停并唤醒两代进程", "核对每代尝试与原动作记录", "两代都不能在停用后提交", "清点在途后按新版本恢复"),
]

SOURCES = [
    ("etcd · 条件事务与修订", "https://etcd.io/docs/v3.5/learning/api/", "检查比较条件是否与实际变更一起生效，同次修订的多个事件不能仅按修订号排序。"),
    ("GitHub · etcd 互斥锁所有者比较", "https://github.com/etcd-io/etcd/blob/main/client/v3/concurrency/mutex.go", "将执行者是否仍持有资格作为实际写入条件，不能凭进程存活判断。"),
    ("LangGraph · 暂停与恢复", "https://docs.langchain.com/oss/python/langgraph/interrupts", "节点可能从头执行，交回后还须核查先前的外部动作。"),
]

FAULTS = {
    "display_only": ("首次暂停只改变界面状态", "第 3 步 B 仍由撤权前的执行器提交。"),
    "old_grant": ("交回时写入端恢复了旧版本", "第 6 步新持有人的 C 被误拒，合法路径没有恢复。"),
}


def simulate(fault):
    schedule = [["提交", 1, "A"], ["暂停", 0, "-"], ["提交", 1, "B"], ["回执", 1, "A"],
                ["交回", 2, "-"], ["提交", 2, "C"], ["暂停", 0, "-"], ["提交", 2, "D"]]
    active, history, committed, receipts = 1, [], [], []
    for seq, (kind, epoch, op) in enumerate(schedule, 1):
        if kind == "暂停":
            if not (fault == "display_only" and seq == 2):
                active = 0
        elif kind == "交回":
            active = 1 if fault == "old_grant" else epoch
        elif kind == "提交" and epoch == active:
            committed.append([seq, op, active])
        elif kind == "回执":
            receipts.append([op, next(x[0] for x in committed if x[1] == op), seq])
        history.append([seq, active])
    return {"schedule": schedule, "entry": history, "commits": committed, "receipts": receipts}


def assess(raw):
    rows, history = raw["schedule"], raw["entry"]
    if not rows or len(history) != len(rows) or not raw["receipts"] or not raw["commits"]:
        raise ValueError("缺少入口、提交或回执对照")
    if len(raw["receipts"]) != sum(x[0] == "回执" for x in rows):
        raise ValueError("回执缺失或重复")
    errors, allowed, events = [], {}, []
    active = 1
    for seq, (kind, epoch, op) in enumerate(rows, 1):
        if kind in ("暂停", "交回"):
            active = epoch
        elif kind == "提交" and epoch == active:
            allowed[op] = seq
            events.append([seq, op, epoch])
        elif kind == "回执" and [op, allowed[op], seq] not in raw["receipts"]:
            errors.append(f"{op} 无法关联原批准")
        if history[seq-1] != [seq, active]:
            errors.append(f"序号 {seq} 写入端执行权应为 {active}，实为 {history[seq-1][1]}")
    for event in raw["commits"]:
        if event not in events:
            errors.append(f"失权后仍提交 {event}")
    for event in events:
        if raw["commits"].count(event) != 1:
            errors.append(f"合法提交缺失或重复 {event}")
    return errors


STUDY = (
    "必须等哪个入口确认才能宣布全面暂停",
    "暂停从虚拟第 0 毫秒开始，直接通道在第 2 毫秒拒绝旧版本。改变后台通道收到撤权的时刻，每隔 2 毫秒从第 0 毫秒起到第 12 毫秒发一笔隔离探针。同一时刻先处理撤权。现场用同一个计时端和独立旧身份逐入口核实，记录传播期间的批准与拒绝。",
    ["后台生效（毫秒）", "两端都拒绝的首次探针（毫秒）", "直接已停但后台仍获准（笔）"],
    "后台到第 9 毫秒才停时，直接通道已经停止，后台仍在 2、4、6、8 毫秒接受四笔。第 10 毫秒才观测到两端都拒绝。探针间隔限制测量精度，偶发拒绝还需连续核查，不能凭首次拒绝重开。"
)


def measure():
    result = []
    for lag in (1, 2, 5, 9):
        probes = [(t, t < 2, t < lag) for t in range(0, 13, 2)]
        first = min(t for t, a, b in probes if not a and not b)
        result.append([lag, first, sum(not a and b for _, a, b in probes)])
    return result
