"""分开保存界面快照、本地操作和接收端提交，按进程重建时点回放。"""
import sqlite3

TITLE = "进程换了，未完成的提交还能认出原操作吗"
GUIDE = [
    ("先区分三个消失时刻",
     "旋转可能重建界面，保留同一进程。系统回收后台进程后，界面可能从任务快照和持久数据中恢复。用户主动移除任务则可能明确表示不再继续。分别写下操作意图，给临时筛选、已保存草稿和已经送出的动作各定一条预期。切勿把用户主动退出当成后台回收的等价操作。"),
    ("准备一次真正可辨认的重建",
     "给调试构建的每次主进程启动、页面创建和发送尝试分配不同的实例号，原始操作号在提交点击前持久化。只记录测试数据的版本与摘要。记录设备、系统、用户、构建、任务号、主进程名和窗口模式，先在无回收条件下建立对照。\n\n"
     "在授权测试机上按 Home 进入后台，保留原任务，让受测进程处于允许回收的状态。从任务列表返回，确认启动实例变化、任务仍是原任务。下列只读命令用来核对设备与进程，替换包名并指定测试机。进程号可能复用，最终以启动实例为准。未实际换进程就保留待测，不能把开发者选项中的活动重建记成进程回收。",
     "adb devices -l\nadb -s DEVICE_SERIAL shell pidof com.example.testapp"),
    ("服务接收、本地记账和恢复不能共用一个判断",
     "实验在两个 SQLite 内存库中分别保存设备的待办和远端收到的动作。待办 r7 携带草稿修订 2。服务已提交，但回复未写回设备。这时丢弃内存中的对象，保留两个数据库，从待办表重新读取应用状态。保留的旧界面快照只有修订 1。\n\n"
     "按原请求键重新查询或提交，接收端应能给出已有结果。只恢复界面文本会丢掉待办。若恢复时给同一意图另发新键，接收端会出现两条提交，虽然设备端最终只显示一次成功。用原始意图号分组，再查每次请求键。"),
    ("把离线、重连和执行器接手放在同一条时间线上",
     "先让后台任务停在网络约束处，再让前台恢复并触发同步。约束解除后分别核对工作实例、发送次数、接收端生效行。唯一工作名可以协调本地排程，同一工作重试或多台设备产生的效果还要看服务端。\n\n"
     "现场让服务先确认目标状态，允许客户端刷新后再执行补偿。若出现重复提交，立即冻结同一测试账号的自动补发，先列明实际影响再清理。直接清除本地数据会同时丢掉排查所需的待办。"),
    ("恢复后还要留一个旧快照",
     "先用旧快照覆盖顺序验证已保存草稿不会回退，再改变保存时点，让新草稿只停留在内存，核对未保存内容的承诺。跨版本升级要从旧版真实存储起步。此处的两个内存库只代表跨重建保留的数据边界，不能证明 Android 落盘、OEM 回收时机、序列化大小或升级安装路径。"),
]
ROUTE = [("触发前","保存草稿版本和操作编号，再安排后台任务"),("接收端","查到远端提交后，暂缓返回确认"),("进程重建","核实启动实例变化；未变化则重做该条件"),
         ("重新调度","关联原键和两次发送，检查工作实例"),("业务读回","分别核对草稿修订、远端次数与待办终态，出现重复先停补发")]
CASES = [
    ("旋转保持输入","草稿已经保存，自动旋转已启用","前台旋转两次并回到原方向","读进程实例、页面实例和界面内容","按配置处理重建或复用，均不能重复提交","恢复原方向，改在校验错误时旋转"),
    ("多窗口切换","设备和应用声明支持分屏","由全屏进入分屏，再移动分隔条","查当前任务、重建记录和焦点位置","窗口变化后可继续此前任务，内容不串窗","退出分屏后复测另一尺寸"),
    ("后台回收","原任务仍在最近任务中","进入后台并在回收确认后从原卡片进入","对齐启动实例、任务标识、草稿与本地修订","进程必须真的更换，已承诺字段可恢复","保留证据后清理草稿，再测相邻保存点"),
    ("主动移除任务","已标明哪些数据只在会话中保留","移除任务后从启动器新进","查持久数据、历史栈与临时筛选项","按新任务约定进入，不恢复已放弃的临时态","与原任务返回对照一次"),
    ("回复丢失","服务支持按原始操作核对提交","冻结回包，进程重建后恢复网络","查待办、重投键与接收端流水","同一意图只有一次生效，确认补齐","恢复回包，复验先回包再退出"),
    ("网络约束解除","后台待办正等待网络","前台发起恢复后放开执行器约束","查任务实例、重试次数及外部提交","允许多次尝试，外部效果不重复","撤销测试约束并核对队列清空"),
    ("旧快照覆盖","快照版本低于持久草稿","先恢复本地库，再返回旧界面状态","记录每次渲染和持久化版本","晚到的旧快照不改写较新草稿","交换两个回调顺序复核"),
    ("权限撤回","受控数据源此前已授权","从设置撤销后回到原任务","读当前授权、实际访问和后台重试","不继续用旧授权读取，保留可用替代路径","按测试机原状恢复权限并重进"),
    ("账户切换","两个合成身份使用同一设备","A 留下草稿后切到 B，再恢复旧任务","查当前用户、缓存键和任务归属","B 看不到 A 的草稿且不能代为提交","退出两个身份并作反向对照"),
    ("升级恢复","旧安装含未确认操作与旧版草稿","在支持的签名和升级路径上保留数据安装","对齐迁移记录、待办主键和服务回执","迁移不能生成第二个业务动作或丢失草稿","从另一个旧版起点复验迁移中断"),
    ("持久写入失败","专用测试存储支持可撤回故障","使草稿提交在落盘前失败后再退出","查错误提示和独立存储读回","不得提示已保存，未确认操作可查询","修复存储条件后重试一次"),
    ("清理后延迟重试","已确认旧工作退出，仍保留迟到回调","用新实例打开另一个任务，再释放旧回调","查询目标对象版本及发送记录","旧回调不能覆盖新任务或再次排程","回收测试记录并检查残留工作"),
]
SOURCES = [
    ("Android · 保存界面状态","https://developer.android.com/topic/libraries/architecture/saving-states","按状态生命周期和用户意图区分销毁与恢复目标。"),
    ("Android · Compose 状态保存","https://developer.android.com/develop/ui/compose/state-saving","只保留重建所需的小量输入，独立读回应用持久记录。"),
    ("WorkManager · 任务管理","https://developer.android.com/develop/background-work/background-tasks/persistent/how-to/manage-work","核对唯一工作名、冲突策略和实际工作实例。"),
    ("Android 架构示例","https://github.com/android/architecture-samples","把 UI 状态和数据源读回分开采集，不从测试按钮状态推断数据库结果。"),
]
FAULTS = {
    "fresh_key": ("恢复时重新生成请求键","服务按请求键防重，新的键会让同一意图再次生效。"),
    "old_draft": ("晚来的旧快照直接覆盖当前草稿","提交确认能够补齐，界面却回到修订 1。"),
    "lost_pending": ("从当前页面倒推待办，未读本地存储","远端只执行了一次，但本地待办仍悬空，用户无法确认结果。"),
}


def simulate(fault):
    local, remote = sqlite3.connect(":memory:"), sqlite3.connect(":memory:")
    try:
        local.executescript("CREATE TABLE drafts(id TEXT PRIMARY KEY, rev INT, token TEXT, ack INT);"
                            "INSERT INTO drafts VALUES('r7',2,'k1',0);")
        remote.execute("CREATE TABLE deliveries(token TEXT PRIMARY KEY, intent TEXT)")
        attempts, frames = [], []
        for instance in ("p1","p2"):
            draft = list(local.execute("SELECT * FROM drafts").fetchone())
            view = draft[1]
            if instance == "p2":
                snapshot = 1
                view = snapshot if fault == "old_draft" else max(view,snapshot)
            frames.append([instance,"task7",view])
            if instance == "p2" and fault == "lost_pending":
                continue
            key = "k2" if instance == "p2" and fault == "fresh_key" else draft[2]
            attempts.append([instance, draft[0], key])
            with remote:
                remote.execute("INSERT OR IGNORE INTO deliveries VALUES(?,?)", (key,draft[0]))
            if instance == "p2" and remote.execute("SELECT 1 FROM deliveries WHERE token=?", (key,)).fetchone():
                with local:
                    local.execute("UPDATE drafts SET ack=1 WHERE id=?",(draft[0],))
        return {"frames": frames, "attempts": attempts, "pending": list(local.execute("SELECT * FROM drafts").fetchone()),
                "commits": [list(row) for row in remote.execute("SELECT * FROM deliveries ORDER BY token")]}
    finally:
        local.close()
        remote.close()


def assess(raw):
    frames, attempts, row, commits = (raw[k] for k in ("frames","attempts","pending","commits"))
    if [x[:2] for x in frames] != [["p1","task7"],["p2","task7"]] or row[:3] != ["r7",2,"k1"] or not attempts or not commits:
        raise ValueError("缺少跨进程、同一任务或接收端的证据")
    errors = []
    if any(rev != 2 for _,_,rev in frames):
        errors.append(f"草稿修订应保持 2，实际轨迹为 {frames}")
    if commits != [["k1","r7"]]:
        errors.append(f"原意图 r7 要求一次生效，接收端记录为 {commits}")
    if attempts != [["p1","r7","k1"],["p2","r7","k1"]] or row[3] != 1:
        errors.append("未用原始键完成两次发送并补齐确认")
    return errors


STUDY = ("服务端去重记录要保留到什么时候",
         "用虚拟分钟模拟一项已成功但没有收到回复的操作。重试发生在第 3、8 和 20 分钟。假设有效期从首次写入开始，命中不续期，恰好到期允许新写。现场从最晚重投时间反推保留期，还要计入离线时长和时钟误差。",
         ["保留期（分钟）","实际生效（次）","再次生效时点（分钟）"],
         "保留 20 分钟时，末次重试刚好处在失效边界。延长一分钟可以覆盖这批输入，无法保护无限离线。若允许更晚重投，先按业务意图查询终态或转人工确认。")


def measure():
    rows = []
    for ttl in (3,8,12,20,21):
        saved = []
        for minute in (0,3,8,20):
            if not saved or minute >= saved[-1]+ttl:
                saved.append(minute)
        rows.append([ttl,len(saved),"、".join(map(str,saved[1:])) or "无"])
    return rows
