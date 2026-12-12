import heapq

TITLE = "四项并发可以交付，为什么三项并发仍要停下来"
GUIDE = [
    ("复现扩容前的低占比损失", "用每批同时到达的任务数表示并发档，不换算成每秒接入量。每批按固定顺序先到普通任务，末项为受保护任务。普通项允许等 12 虚拟毫秒，受保护项只允许 7 毫秒。单项处理均为 5 毫秒，两个执行槽起步。达到四项时，调度器在分派前把槽增到四个。这是刻意简化的瞬时扩容条件，现场还要量扩容触发到实际接活的迟滞。"),
    ("盯住第三项", "两项同时来，都在第 5 毫秒完成。三项来时，末项要等一次释放，完成时已到第 10 毫秒。若只验总体至少三分之二达标，这一档刚好通过，受保护组却全失守。四项档有四个槽，全部恢复。直接挑最高合格档和只看总体两种策略都会报出 4，错误发生在不同环节。"),
    ("用三种起始条件验证瓶颈", "隔离环境先复位到相同初始副本重放，再只将执行槽提前备好，最后还原。记录受保护任务进队、出队、处理时间与下游错误。若增加槽位只把等待推到下游配额，不能据本地队列缩短认定修复。对基于队列的伸缩策略还要查是否计入已取走、待确认和延迟投递的任务。"),
    ("从失守档退回", "发现必保组失守就停止实际升压。演练各档为独立重置的试验，用来展示非单调结果，并不要求现场强行跑到更高档。先排空、核清副作用，再按批准的新配置复测临界档与缩容后的下一波。只有连续稳定范围可用于推导拟定限额，还须扣余量并复核工具配额。"),
]
ROUTE = [
    ("初始副本", "从相同槽数分别启动独立批次。"),
    ("分组排队", "保留每批最末受保护任务的等待与完成。"),
    ("扩容读回", "核对新增槽真正可用的时刻，解释高档恢复。"),
    ("限额决策", "首个失守档截断连续范围，退回低档复测。"),
]
CASES = [
    ("普通独占", "初始槽数冻结", "只运行普通任务", "单项服务时间和依赖占用", "建立独占基线", "排空后换受保护组"),
    ("末项受挤占", "固定到达先后", "把受保护任务置于批尾", "按组记录排队和超期", "总体合格也要检查受保护组", "交换顺序定位排队效应"),
    ("临界档", "伸缩尚未触发", "增加一项并发", "首个超时的任务号与槽释放", "超过时限立即停止继续加压", "退回已验档再跑"),
    ("扩容已就绪", "额外资源获准且预热", "重放失守档", "实际接活时间与下游等待", "验证增加资源能否消除原等待", "还原起始槽数对照"),
    ("扩容迟滞", "可控伸缩策略", "延迟新副本开始接活", "触发、就绪、首个任务时刻", "计算过渡期损失，不从就绪后才计时", "撤销延迟复测"),
    ("缩容二次峰值", "完成首波后等待缩容", "重复同一突发", "初始副本与两轮尾延迟", "热态结果不能覆盖冷态失败", "恢复常态观察排空"),
    ("在途隐藏", "工具任务从队列取走尚未确认", "暂停确认", "可见、在途和延迟数量", "主队列下降不等于已交付", "恢复确认并逐项核清"),
    ("瓶颈转移", "上游并发可调整", "只增加上游执行槽", "依赖拒绝与总交付量", "不能以局部改善替代整体达标", "撤回增配核对原等待"),
    ("限额复核", "拟定上限已扣余量", "按真实混合比例重放", "各组时限、质量和成本", "未跑档不能补作稳定证据", "回退基线并交接已验证范围"),
]
SOURCES = [
    ("Google SRE · 过载保护", "https://sre.google/sre-book/handling-overload/", "将关键程度和等待目标分别纳入容量判断。"),
    ("KEDA · SQS 伸缩器", "https://github.com/kedacore/keda/blob/main/pkg/scalers/aws_sqs_queue_scaler.go", "核实已取走任务是否进入伸缩依据。"),
    ("Amazon SQS · 队列指标", "https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-available-cloudwatch-metrics.html", "用任务流水补核近似队列指标和移队造成的变化。"),
]
FAULTS = {
    "pool": ("只要求总体三分之二合格", "三项档的受保护任务超期仍被判稳定。"),
    "highest": ("从所有合格档直接取最大值", "分组能查出三项档失败，限额却跨过它选中四项档。"),
}


def simulate(fault):
    batches, limit, consecutive = [], 0, True
    for n in (2,3,4):
        slots = 4 if n>=4 else 2
        idle, rows = [0]*slots, []
        for i in range(n):
            start = heapq.heappop(idle)
            end = start+5
            heapq.heappush(idle,end)
            group = "protected" if i==n-1 else "ordinary"
            rows.append([i+1,group,start,end])
        met = [end <= (7 if group=="protected" else 12) for _,group,start,end in rows]
        ok = 3*sum(met)>=2*n and (fault=="pool" or met[-1])
        consecutive = consecutive and ok
        if ok and (consecutive or fault=="highest"):
            limit = n
        batches.append({"jobs":rows,"slots":slots,"eligible":ok})
    return {"version":"burst-2","batches":batches,"advertised":limit}


def assess(raw):
    if raw["version"]!="burst-2" or len(raw["batches"])!=3:
        raise ValueError("档位不全或配置版本错误")
    failed, errors = [], []
    for n,batch in enumerate(raw["batches"],2):
        slots = 2 if n<4 else 4
        rows = batch["jobs"]
        if len(rows)!=n or batch["slots"]!=slots:
            raise ValueError(f"{n} 项档的资源或任务数不符")
        for i,row in enumerate(rows):
            start = (i//slots)*5
            if row!=[i+1,"protected" if i==n-1 else "ordinary",start,start+5]:
                raise ValueError(f"{n} 项档第 {i+1} 条排队记录不符")
        passing = rows[-1][3]<=7 and sum(row[3]<=12 for row in rows[:-1])+int(rows[-1][3]<=7)>=2*n/3
        if not passing:
            failed.append(n)
        if batch["eligible"] is not passing:
            errors.append(f"{n} 项档受保护任务实际 {rows[-1][3]} 毫秒，时限 7 毫秒，分组判定错误")
    ceiling = min(failed)-1 if failed else 4
    if raw["advertised"]!=ceiling:
        errors.append(f"失守档 {failed}，连续稳定上限 {ceiling} 项，报告 {raw['advertised']} 项")
    return errors

STUDY = (
    "扩容何时真正接活，才能保住受保护任务",
    "仍让四项同时进入两个空闲槽，最后一项受保护。新增的两个槽分别在第 0、1、2、3、5、10 虚拟毫秒可用，调度器总选最早空闲的槽。每项执行 5 毫秒，受保护任务的完成期限是 7 毫秒。现场记录从触发伸缩到新副本首次拿到任务的分布，不能只取控制面显示就绪的时刻。",
    ["新槽可用毫秒","受保护等待毫秒","受保护完成毫秒","达标项数","最晚完成毫秒"],
    "新增槽最晚要在第 2 毫秒开始接活，晚到第 3 毫秒，受保护任务要到第 8 毫秒才完成。延迟达到 5 毫秒后，旧槽已能接手，新增槽对这一批没有帮助。是否预热或保留名额，还要结合实际突发长度、费用和普通组损失。",
)


def measure():
    results = []
    for delay in (0,1,2,3,5,10):
        workers = [0,0,delay,delay]
        heapq.heapify(workers)
        ends = []
        for _ in range(4):
            done = heapq.heappop(workers)+5
            heapq.heappush(workers,done)
            ends.append(done)
        met = sum(a<=b for a,b in zip(ends,[12,12,12,7]))
        results.append([str(delay),ends[-1]-5,ends[-1],met,max(ends)])
    return results
