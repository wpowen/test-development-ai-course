"""虚拟时间的资源创建、续租和终止事件。"""
TITLE = "续租后的旧清理任务与取消后才创建成功的卷"

GUIDE = [
    ("先找资产的独立来源", "环境控制器持有的是期望清单。另从资源提供方导出实际创建请求、最终对象标识、租约代次和归属。创建请求发出后，环境可能在登记完整之前被取消，单查控制器的表会漏掉稍后才完成的对象。\n\n跨环境用相同资源名和不同唯一标识，凭据也分开。所有实验限于可撤销的临时分区，先确认清理身份不能触碰其他分区，撤权与释放各自取证。"),
    ("把续租和创建迟到放在同一时钟上", "虚拟时钟以秒为单位。甲在第 4 秒把租约从第一代续到第二代。第 5 秒第一代回收器才醒来，甲的计算实例必须仍可用。乙在第 3 秒已取消，但卷请求到第 6 秒才落地。第 7 秒巡检时须从提供方找回这个未登记的卷。\n\n正常轨迹在第 8 秒仍可读到甲，乙的卷已释放。第 10 秒甲到期后应归还实例。现场释放时限由合同和资源类型决定，实验秒数只安排事件次序。"),
    ("删除请求和释放回执分别采集", "先封闭入口并撤销临时授权，再给原对象发带唯一标识和版本条件的清理请求。若提供方返回正在终止，持续查询对象、关联卷、缓存和外部配额。清理标志被设置只能证明请求已受理。强行去掉终止保护可能遗留真实资源。"),
    ("如何接续中断的回收器", "保留清理队列的原始投递号和到期时读取的有效代次。若旧任务误删，停止相同清理策略，确认受影响环境后由所有者重建并补跑中断用例。若漏回收，按创建请求反查全部派生对象，完成归属核实才允许补清。最终从两个环境分别验证访问和提供方库存。"),
]
ROUTE = [("创建请求", "登记请求号和归属，不等待资源就绪"), ("取消乙", "封闭入口，保留未完成请求"), ("甲续租", "旧清理器重新读取代次"), ("迟到的卷", "巡检从提供方反查遗漏"), ("到期回读", "核对新旧租约各自的最终资产")]
CASES = [
    ("并行隔离", "两环境有独立身份和同名资源", "用各自身份读写合成对象", "目标侧访问与变更流水", "仅本环境能改变对象", "撤去探针，交换执行顺序"),
    ("续租先到", "旧回收任务尚未执行", "先换代次再唤醒旧任务", "回收器读取的租约及实际资源", "续租实例仍可用", "等新租约正常到期"),
    ("取消时未登记", "卷创建请求已发出", "取消环境后再返回创建成功", "提供方对象与本地登记差集", "迟到卷也会进入回收范围", "清点派生对象后重放取消"),
    ("同名重建", "旧对象已释放", "建立同名新对象再投递旧清理请求", "原标识与删除前置条件", "新对象未被删除", "撤销旧任务并单独回收新对象"),
    ("终止中", "用隔离替身延迟关联资源释放", "发起删除并观察清理计时", "受理时间、终止标志和实际释放时间", "受理不计为释放完成", "解除延迟，核对最后一个回执"),
    ("临时授权滞留", "实例已关闭，合成访问许可尚有效", "在替身上复核许可范围", "授权端失效时间与访问记录", "技术资源消失不代表环境已清完", "撤销许可，复测无权访问"),
    ("巡检重启", "回收动作已发出但未记账", "暂停再恢复清理器", "提供方执行号和重试结果", "不会处理新的同名对象", "验证重启后的第二轮巡检"),
    ("保留例外", "一份诊断副本有独立保留期限", "回收其余环境资源", "审批范围及副本读取权限", "例外不外溢到其他资源", "期限到后独立核实释放"),
    ("库存不可见", "控制器已报清理结束", "让提供方查询返回不完整页", "页游标与原始创建请求", "保留未核对象且不继续误删", "恢复查询，重算回收耗时"),
    ("巡检周期调整", "有创建完成时间及实际释放回执", "把同一批迟到资源交给不同巡检周期", "首次发现时间和残余占用", "按最大滞留而非平均数选择可接受周期", "恢复原巡检并查漏资产"),
]
SOURCES = [
    ("Kubernetes · 对象名称与 UID", "https://kubernetes.io/docs/concepts/overview/working-with-objects/names/#uids", "名称可复用，延迟清理时核实具体对象。"),
    ("Kubernetes · Finalizers", "https://kubernetes.io/docs/concepts/overview/working-with-objects/finalizers/", "终止中的对象仍待核实，回收计时量到实际释放。"),
    ("Kubernetes apimachinery · 删除前置条件", "https://github.com/kubernetes/apimachinery/blob/master/pkg/apis/meta/v1/types.go", "用 UID 和适用的资源版本约束删除目标，业务租约代次另核。"),
    ("Kubernetes · Lease 对象", "https://kubernetes.io/docs/concepts/architecture/leases/", "核实当前持有者和续约时间。演练用代次表达续租前后差异，具体回收策略由环境控制器提供。"),
]
FAULTS = {
    "stale_generation": ("旧回收任务跳过代次核对", "第 5 秒误删仍在第二代租约内的甲，期末空库存掩盖了误删。"),
    "inventory_gap": ("巡检只读控制器已登记的资产", "乙取消后才到达的卷没有进入登记表，第 7 秒后仍占用资源。"),
}
_EVENTS = [[0, "ready", "vm-A"], [1, "request", "disk-B"], [3, "cancel", "B"],
           [4, "renew", "A"], [5, "expire", 1], [6, "ready", "disk-B"],
           [7, "sweep", "B"], [8, "probe", "A"], [10, "expire", 2]]


def simulate(fault):
    assets, registered, cancelled = set(), set(), set()
    generation, history = 1, []
    for sec, action, item in _EVENTS:
        if action == "ready":
            assets.add(item)
            if item[-1] not in cancelled:
                registered.add(item)
        elif action == "renew":
            generation += 1
        elif action == "cancel":
            cancelled.add(item)
        elif action == "expire" and (item == generation or fault == "stale_generation"):
            assets.discard("vm-A")
        elif action == "sweep":
            inventory = registered if fault == "inventory_gap" else assets
            assets -= {x for x in inventory if x.endswith(item)}
        history.append([sec, generation, sorted(assets)])
    return {"lease": "A2-B1", "events": _EVENTS, "inventory": history}


def assess(raw):
    if raw["lease"] != "A2-B1" or raw["events"] != _EVENTS:
        raise ValueError("租期与来源请求无法核实")
    if [x[0] for x in raw["inventory"]] != [x[0] for x in _EVENTS]:
        raise ValueError("缺少事件后的提供方库存")
    errors = []
    for sec, gen, live in raw["inventory"]:
        wanted = (["vm-A"] if sec < 10 else []) + (["disk-B"] if sec == 6 else [])
        if gen != 1 + int(sec >= 4) or sorted(live) != sorted(wanted):
            errors.append(f"{sec} 秒租约代次 {gen}，应有 {wanted}，提供方读到 {live}")
    return errors


STUDY = (
    "迟到资源要等多久才会被巡检发现",
    "四项已取消的创建请求分别在第 2、6、11、14 秒落地。巡检从零时刻起按固定周期运行，同刻先落地再巡检。每发现一项即刻释放。接入时用提供方创建成功时间和巡检的实际启动时间，另把队列等待和删除耗时加回去。",
    ["巡检间隔（秒）", "最久未发现（秒）", "合计占用（资源秒）", "前 20 秒巡检轮数"],
    "间隔 3 秒时额外占用合计 3 资源秒，最长等待 1 秒。间隔 10 秒时只需两次巡检，却多占用 27 资源秒，最长等待 9 秒。取舍要同时受最大允许滞留和提供方读取配额约束。"
)


def measure():
    rows = []
    for period in [1, 3, 5, 10]:
        checks = list(range(period, 21, period))
        lag = [next(t for t in checks if t >= ready) - ready for ready in [2, 6, 11, 14]]
        rows.append([period, max(lag), sum(lag), len(checks)])
    return rows
