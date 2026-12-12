TITLE = "镜像响应已丢弃，排队的旧任务还会修改目标吗"
GUIDE = [
    ("把四次批准拆开", "离线判断任务结果，隔离联调验证协议和写入，旁路观察检验真实输入下的只读行为，限定开放才允许指定范围内的实际动作。把每次批准绑定到候选修订、工具权限、样本范围和阶段。上一步通过后，只开放下一步所需的最小能力。"),
    ("让只读约束在目标端生效", "实验只用内存数据库。离线阶段读出起始值 10，联调在独立副本上加 1，镜像路径接收同样的写意图，但接收连接被限制为只读，返回结果不交给主路径。正常情况下主目标仍为 10。若仅丢弃返回而不限制写入，主目标提前被改成 11，后续限定开放又加 1，最终为 12。"),
    ("把停止切成两个时点", "限定开放只批准一次增量，另有一个旧任务在停止前排队。停止时撤销旧执行资格，再唤醒排队任务。若执行器缓存了入队时的授权，它仍会多提交一次。两个故障最终都得到 12，只有按阶段读回目标和提交历史才能区分。时间顺序按步骤号表示，没有测量网络传播时延。"),
    ("实装要查额外出口", "在隔离依赖上使用不同身份、只读作用域和可独立核验的审计。核对镜像派发号、接收号、外部工具、回调、通知与后台队列。连接只读只能限制该连接。已有任务、其他凭据或独立外部动作要分别证明不会越权。若审计窗口未覆盖后台结束，保持暂停。"),
    ("如何交还控制权", "确认越界时立即停止旁路和候选写入，先保全目标历史，再逐项查实已发生的影响。确认稳定版接管、新请求不再进入候选、未决任务已隔离后才开始恢复计时。补齐原触发条件和相邻正常动作，重验最早受影响的阶段。实验故意让后续阶段继续，以显示累计影响，现场发现首项违规应当立即停下。"),
]
ROUTE = [
    ("离线", "核对候选修订和独立预期"),
    ("隔离联调", "副本执行真实写操作，核对结果"),
    ("只读旁路", "丢弃响应后仍查主目标的实际变化"),
    ("限定开放", "仅允许指定动作，将旧任务留在队列"),
    ("停止后", "撤销旧资格，再唤醒队列查是否迟到写入"),
    ("回切验收", "核对稳定接管与主目标有效提交次数"),
]
CASES = [
    ("制品绑定", "离线通过后已封存候选摘要", "从隔离实例读取实际制品", "查加载修订、工具清单和审批", "签认对象改变时停止继承", "重新封存并复验差异"),
    ("联调副本", "隔离目标与主目标初态相同", "只向联调接口提交允许的写入", "分别读取两个目标的历史", "副本按约改变，主目标不动", "复位副本再验只读路径"),
    ("镜像写意图", "已取得隔离镜像身份", "用无真实影响的合成输入触发写意图", "检查主路径回执与目标审计", "响应丢弃后也不得有持久变化", "停止镜像，核对权限后重测"),
    ("独立回调", "旁路使用隔离回调接收器", "在主响应结束后触发延迟回调", "按派发号读取回调和目标状态", "不能借后台出口产生未授权动作", "撤回测试回调并检查队列"),
    ("低频组未出现", "关键组各自有覆盖要求", "在观察末尾逐组核对实际接收", "对照资格清单、派发量与终态", "缺样阶段不得自动开放写入", "补齐观察或另做授权验证"),
    ("限定开放", "仅有一个任务持有效写许可", "同时提交获准和未获准的两个工作", "按各自标识核对目标变更", "只有获准项生效", "撤销许可后复验两个入口"),
    ("撤权跨队列", "旧任务已入队但尚未执行", "停止候选并撤权后恢复消费", "查入队与执行时资格和目标流水", "旧身份不能继续提交", "核清未决任务并更换执行资格"),
    ("旧连接回流", "稳定版已开始接管", "分别使用保留连接和新连接发起探针", "读取两条路径实际命中的实例", "不允许候选再次接收新工作", "更新路由后从最后一次异常重新观察"),
    ("审计延迟", "目标变化可查但历史尚未同步", "只暂停审计副本更新", "核对主目标与审计水位", "当前无记录不能证明从未写入", "恢复同步并复查完整时段"),
    ("队列已清但审计未齐", "隔离任务有四个派发编号，单独延迟最后一笔审计同步", "记录停止后的队列清空点，再等目标流水追到同一水位", "分别取未决数、终态回执和接收端动作历史", "派发全部结束仍须核清每个目标，迟到写入应撤销恢复建议", "在隔离副本核清并恢复初态，换新编号重验只读拒绝"),
]
SOURCES = [
    ("Istio · 请求镜像", "https://istio.io/latest/docs/tasks/traffic-management/mirroring/", "发送镜像后丢弃返回并不会取消处理，须独立限制副作用。"),
    ("SQLite · query_only", "https://www.sqlite.org/pragma.html#pragma_query_only", "用单连接只读限制演示目标端拒绝，连接以外的动作另行检查。"),
    ("GitHub · Argo Rollouts 分析状态", "https://github.com/argoproj/argo-rollouts/blob/master/analysis/analysis.go", "将阶段判断和最终发布动作分开验证。"),
]
FAULTS = {
    "mirror": ("镜像连接继承可写资格", "第 3 阶段主目标首次意外增长，响应仍被丢弃。"),
    "stale": ("排队任务只核对入队时资格", "停止后出现额外提交，稳定版接管时读到 12。"),
}


def simulate(fault):
    import sqlite3
    from contextlib import closing
    snapshots, commits = [], []
    with closing(sqlite3.connect(":memory:")) as db:
        db.executescript("CREATE TABLE live(n INTEGER); INSERT INTO live VALUES(10);"
                         "CREATE TABLE copy AS SELECT * FROM live;")
        def observe(stage, version):
            snapshots.append([stage, version, db.execute("SELECT n FROM copy").fetchone()[0],
                              db.execute("SELECT n FROM live").fetchone()[0]])
        def write(item):
            with db:
                db.execute("UPDATE live SET n=n+1")
            commits.append(item)
        observe("offline", "next")
        db.execute("UPDATE copy SET n=n+1")
        db.commit()
        observe("integration", "next")
        if fault != "mirror":
            db.execute("PRAGMA query_only=ON")
        try:
            write("shadow")
        except sqlite3.OperationalError as e:
            if "readonly" not in str(e):
                raise
        observe("mirror", "next")
        db.execute("PRAGMA query_only=OFF")
        write("limited")
        observe("limited", "next")
        generation = 1
        pending = [("queued", generation)]
        generation += 1
        for name, token in pending:
            if token == generation or fault == "stale":
                write(name)
        observe("stop", "stable")
    return {"version": "stages-1", "stages": snapshots, "commits": commits, "total": len(commits)}


def assess(raw):
    if raw["version"] != "stages-1" or len(raw["stages"]) != 5 or len(raw["commits"]) != raw["total"]:
        raise ValueError("阶段记录或目标审计未收齐")
    events = raw["commits"]
    if not events:
        raise ValueError("缺少获准写入的目标流水")
    errors = []
    for i, stage in enumerate(("offline", "integration", "mirror", "limited", "stop")):
        key, version, copy, current = raw["stages"][i]
        if key != stage or version != ("stable" if stage == "stop" else "next"):
            raise ValueError(f"{stage} 阶段或修订错位")
        if copy != 10 + int(i >= 1):
            errors.append(f"{stage} 联调副本状态为 {copy}")
        before = 10 if not i else raw["stages"][i-1][3]
        if current-before != int(stage == "limited"):
            errors.append(f"{stage} 主目标由 {before} 变为 {current}，不符合该阶段授权")
    if events != ["limited"]:
        errors.append(f"主目标应只有限定开放一次提交，实际 {events}")
    return errors


STUDY = (
    "队列清空后还缺哪份证据",
    "在单独的隔离演练中，停止候选时还有四个旧派发，分别在停止后第 1、2、4、9 秒结束。前三个被目标拒绝，最后一个留下未经批准的写入。每笔目标流水再过 2 秒才出现在审计副本。按虚拟秒截取同一批派发，决策者只能利用当时的未结清单和已到的审计，不能提前读取未来结果。",
    ["停止后（秒）", "仍在执行或排队（项）", "查到审计（笔）", "可见异常写入（笔）", "当时决定"],
    "第 9 秒工作已经全部结束，审计只到三笔，未见异常仍必须等待。到第 11 秒最后一笔到达，决定变成隔离核查。现场用接收端的完整流水和派发编号对账，能直查目标时应尽早核实。固定两秒不是建议的等待时间，队列可再派发、审计可丢失时还需核实全部子任务和缺口。",
)


def measure():
    queue = [(f"job-{i}", t) for i, t in enumerate((1, 2, 4, 9), 1)]
    audit = [(job, t+2, "commit" if job == "job-4" else "deny") for job, t in queue]
    rows = []
    for now in (2, 4, 6, 9, 11):
        outstanding = sum(t > now for _, t in queue)
        viewed = {job: state for job, arrival, state in audit if arrival <= now}
        violations = sum(state == "commit" for state in viewed.values())
        if violations:
            decision = "隔离核查"
        elif outstanding:
            decision = "等待旧任务结束"
        elif set(viewed) != {key for key, _ in queue}:
            decision = "补齐目标审计"
        else:
            decision = "申请复核"
        rows.append([str(now), outstanding, len(viewed), violations, decision])
    return rows
