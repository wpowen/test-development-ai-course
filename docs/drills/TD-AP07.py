TITLE = "探针一读就清理，怎么证明后台原本没有释放"
GUIDE = [
    ("先取不会改变对象状态的快照", "在独立资源管理器记录分配、续租、取消和清理批次。先取当前持有者集合，再用正常客户端访问过期对象，最后再取一份快照。若平台只提供访问时触发清理的查询接口，不能由查询后的低点推断后台按期完成了回收。"),
    ("三轮清理和一次续租", "虚拟时钟以秒计。旧会话在第 8 秒到期，续租会话原定第 9 秒到期，第 7 秒延至第 25 秒。新会话在第 12 秒加入，到第 19 秒失效。清理器每 10 秒运行一次，约定首个到期后的完整清理点就应释放。第 10 和第 20 秒清理后都只应保留续租会话，第 30 秒全部归还。\n\n这项承诺专属于演练的资源池。真实缓存可能只承诺到期后读不到，物理清理另受后台预算影响，必须分别取得期限。"),
    ("两个都像正常下降的错误", "关闭主动清理时，探针访问会顺手回收已过期项，访问后看起来完全正常。忽略续租时，连接会更早下降，但仍在有效期内的会话失去资源。按最新租约和持有者逐个对账，同时报告应释放未释放与仍有效却已消失的对象。"),
    ("怎样把时长选对", "从实际保留期、清理周期、延迟回调和伸缩计划选取可覆盖多轮的时段。保持任务组合和进程启动标识可比，分段记录每轮清理后的内存、连接和最老在途任务。用固定探测集单独检查质量漂移。进程替换后另起一段，不拼接成连续健康曲线。"),
    ("停流后的最后一轮", "触及资源保护线先留持有栈和独立快照，再停新任务。等待在途结束、最后租约到期和完整清理。修复后分别以关闭读取探针和开启探针的方式复跑，核对下一轮续租仍有效。脚本只检查租约语义，不测真实内存、垃圾收集或长时间运行后的性能。"),
]
ROUTE = [
    ("租约流水", "从分配和续租重建每项最后有效期。"),
    ("周期清理", "记录清理批次及实际释放对象。"),
    ("无扰快照", "在任何主动读取前核实剩余持有者。"),
    ("读取对照", "比较读取之后的状态，识别探针掩盖的滞留。"),
    ("停流排空", "等最后期限和清理点，仍未释放则保全现场。"),
]
CASES = [
    ("首次到期", "登记最晚释放点", "让一项到期后跨过清理周期", "管理器持有者与清理日志", "到点释放已过期项", "分配新会话验证复用"),
    ("续租覆盖", "旧到期任务仍排队", "到期前成功续租", "最新租约和旧任务执行记录", "旧事件不能释放新租约", "等新期限再查"),
    ("探针干扰", "过期对象支持被动清理", "先取快照再读取对象", "访问前后持有者差集", "读取释放不能算后台按期清理", "关闭探针重跑"),
    ("集中到期", "批量对象同一时点失效", "观察多个清理周期", "积压年龄与清理预算", "按批准期限判断，不能只看末次清空", "错开到期时间复测"),
    ("进程重启", "已记录进程启动标识", "令测试进程跨周期替换", "重启前后低点与持有对象", "另起时间段，不把重启算自然回收", "恢复固定进程跑整轮"),
    ("缓存平台期", "缓存上限已知", "固定输入集重复多轮", "命中率和保留对象类型", "有界填充与持续增长分别报告", "关闭会话复用作对照"),
    ("固定质量探测", "留出不参与调试的输入", "每周期相同位置复跑", "交付正确率和时延", "区分同输入退化与流量漂移", "恢复初始状态检查能否复现"),
    ("停止新流量", "仍有回调和租约", "停发后等待最终清理点", "未决任务与持有者差异", "只剩合规保留项", "恢复原负载检验资源可用"),
]
SOURCES = [
    ("Redis · 主动与被动过期", "https://redis.io/docs/latest/commands/expire/", "把读取前的状态单独保存，防止触发清理后才取证。"),
    ("Redis · 主动过期循环", "https://github.com/redis/redis/blob/unstable/src/expire.c", "从实现识别后台清理预算，现场按实装版本核对，不能套用演练周期。"),
]
FAULTS = {
    "probe_cleanup": ("停掉周期回收，仅保留访问触发的清理", "第十秒旧会话仍占用，探针读取后证据消失。"),
    "stale_lease": ("清理器继续使用续租前的到期时间", "第十秒提前释放本应活到第二十五秒的会话。"),
}
LEASES = [[0,"old",8],[1,"keep",9],[7,"keep",25],[12,"new",19]]


def simulate(fault):
    pool, initial, snapshots = {}, {}, []
    for t in range(31):
        for at,name,expiry in LEASES:
            if at==t:
                pool[name] = expiry
                initial.setdefault(name,expiry)
        if not t or t%10:
            continue
        if fault!="probe_cleanup":
            for name in list(pool):
                deadline = initial[name] if fault=="stale_lease" else pool[name]
                if deadline<=t:
                    del pool[name]
        before = sorted(pool)
        for name in list(pool):
            if pool[name]<=t:
                del pool[name]
        snapshots.append([t,before,sorted(pool)])
    return {"version":"lease-sweep-2","leases":[list(x) for x in LEASES],"snapshots":snapshots}


def assess(raw):
    if raw["version"]!="lease-sweep-2" or raw["leases"]!=LEASES or [x[0] for x in raw["snapshots"]]!=[10,20,30]:
        raise ValueError("租约或完整清理周期不全")
    errors = []
    for t,before,after in raw["snapshots"]:
        latest = {name:end for at,name,end in raw["leases"] if at<=t}
        expected = sorted(name for name,end in latest.items() if end>t)
        for label,held in [("读取前",before),("读取后",after)]:
            if held!=expected:
                errors.append(f"第 {t} 秒{label}应保留 {expected}，实际持有 {held}")
    return errors

STUDY = (
    "每轮清理预算能否跟上过期速度",
    "连续六轮，每轮开始新增四个已过期待释放对象，后台按最老优先清理。每轮间隔 10 虚拟秒。第六轮后停止新增，继续回收至空。现场按每轮实际新到期量与清理完成量分组，检查扩大预算时对正常请求等待的影响。",
    ["每轮最多释放数","第二轮残留","第四轮残留","第六轮残留","停流后排空秒数"],
    "每轮释放 3 个时，第六轮仍有 6 个待清理，停流后还需 20 秒才排空。提高到 4 个能跟上恒定到期速度，却没有抵御突发的余量。扩大清理预算前还要复查处理器和存储竞争，停流能排空不代表长稳达标。",
)


def measure():
    from collections import deque
    result = []
    for cap in (1,2,3,4,5):
        queue, history, now = deque(), [], 0
        while now<6 or queue:
            now += 1
            if now<=6:
                queue.extend([now]*4)
            for _ in range(min(cap,len(queue))):
                queue.popleft()
            history.append(len(queue))
        result.append([str(cap),history[1],history[3],history[5],(now-6)*10])
    return result


CASES.append(("清理预算临界量", "核准每周期新到期对象数", "逐档增减清理上限并在结束后停流", "周期末残留、排空时间和前台等待", "稳定负载不积累，提高清理量也不损害前台", "恢复原预算再测突发到期"))
