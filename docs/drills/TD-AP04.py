TITLE = "两台发压机都报四次，合在一起却少了一半任务"
GUIDE = [
    ("下发计划时就保留全局编号", "先生成全局任务号和计划偏移，再拆到各发压节点。传输层记录首次出口，服务入口保存收到的原始任务号。一个迭代可能包含查询和重试，不能以迭代总数替代这些记录。节点恢复时还要记录领取的分片及其有效版本。"),
    ("按余数拆分八项工作", "全局计划从第 0 虚拟毫秒起每隔 10 毫秒发一项。节点 east 负责偶数号，west 负责奇数号。各自的下一次计划相隔 20 毫秒，合并后才是原来的节奏。两台节点使用各自的时钟起点，程序记录配对校准值，再换算回同一相对时间。\n\n若第二台也从偶数号开始，总量仍为八项，但 1、3、5、7 消失。若第二台每次比预定周期多等 2 毫秒，第 3、5、7 项逐渐晚发。这里允许早晚差 1 毫秒，纯为暴露累计偏差。"),
    ("频率对了也要对入口", "逐项核验出口与入口，区分未发和实发未达。演练中的传输固定耗时 1 毫秒，入口按实际送达顺序落记录。现场先校准节点偏移与置信范围，偏差和容差在同一量级时先补采，不能把两台主机的绝对时间直接相减。"),
    ("把发压失真和服务过载拆开处理", "先换固定时长的隔离替身，再逐步拉长响应，观察执行槽和调度延迟。仅增加发压资源复跑原分片。分片重叠或漏发时停止使用该档容量数字，保留已经观测到的服务异常。修正分片分配后从同一全局计划重开一轮，不能只补缺号拼成看似连续的窗口。"),
]
ROUTE = [
    ("全局计划", "给任务编号后再拆分两台节点。"),
    ("节点出口", "扣除各自起点，按号核对首次发送。"),
    ("服务入口", "比对实际到达的多重集合，单列传输差额。"),
    ("偏差判定", "发现重复、漏发或累计迟发就作废该档并重调度。"),
]
CASES = [
    ("等分计划", "全局清单已冻结", "按节点数取余分配", "两台分片及原始总表", "交集为空且并集完整", "对调节点重验"),
    ("分片重叠", "两个节点独立启动", "让两端领取相同测试分片", "出口任务号及入口计数", "总量相同也要报漏号与重号", "更正分片后整档复跑"),
    ("累计延发", "固定迭代起点", "在单节点每轮追加调度开销", "按节点画累计偏移", "发现偏移递增，不能只看平均速率", "改回绝对计划时刻"),
    ("时钟错位", "可取得端内起点", "给各节点不同本地时间零点", "校准记录与相对偏移", "时间平移不改变任务节奏", "重新校准后复验"),
    ("出口后丢失", "隔离接收器可选丢一项", "只中止其中一次传输", "出口和入口差集", "已发未达不可算漏调度", "恢复接收器再发原计划"),
    ("执行槽占满", "慢响应替身可控", "延迟完成直到可用槽耗尽", "未启动数和待发队列", "保留原计划分母", "只增执行槽复跑"),
    ("节点重启", "保留已分配编号", "一端中途退出再领取剩余任务", "分片版本、首次出口记录", "不得从零重放旧任务", "恢复双节点后核所有编号"),
    ("重试混入", "同一任务可安全重试", "只让首次尝试失败", "首发号、尝试号和入口结果", "一次首发，多条尝试", "关掉故障后对照"),
]
SOURCES = [
    ("Grafana k6 · 丢弃迭代", "https://grafana.com/docs/k6/latest/using-k6/scenarios/concepts/dropped-iterations/", "记录执行槽不足和服务变慢发生的先后。"),
    ("k6 · 固定到达率实现", "https://github.com/grafana/k6/blob/master/lib/executor/constant_arrival_rate.go", "从调度和执行槽分配之外补采真实出口及入口。"),
]
FAULTS = {
    "overlap": ("两节点领取相同的偶数分片", "八条出口中四个编号重复，四个奇数号缺失。"),
    "drift": ("第二台节点每轮多等待两毫秒", "最后一个任务晚发六毫秒，超出合成容差。"),
    "transport": ("第 5 项在出口之后未到接收器", "出口完整，服务入口只记录七次。"),
}
EPOCH = {"east":100,"west":700}


def simulate(fault):
    sends, arrivals = [], []
    for shard,(host,zero) in enumerate(EPOCH.items()):
        first = 0 if fault=="overlap" else shard
        tick = zero+10*first
        for key in range(first,8,2):
            sends.append([host,key,tick])
            if not (key==5 and fault=="transport"):
                arrivals.append([tick-zero+1,key])
            tick += 22 if fault=="drift" and shard==1 else 20
    return {"version":"shard-v1","epochs":dict(EPOCH),"sent":sends,"entry":sorted(arrivals)}


def assess(raw):
    from collections import Counter
    if raw["version"]!="shard-v1" or raw["epochs"]!=EPOCH or not raw["sent"] or not raw["entry"]:
        raise ValueError("节点校准、出口或入口采集不全")
    errors = []
    counts = Counter(k for h,k,t in raw["sent"])
    for k in sorted(set(counts)|set(range(8))):
        if counts[k]!=int(k in range(8)):
            errors.append(f"任务 {k} 首次实发 {counts[k]} 次")
    expected = Counter()
    for host,k,tick in raw["sent"]:
        offset = tick-raw["epochs"][host]
        if host!=("east" if k%2==0 else "west") or abs(offset-10*k)>1:
            errors.append(f"{host} 任务 {k} 分片或节奏错误，计划 {10*k}、实发 {offset} 毫秒")
        expected[offset+1,k] += 1
    got = Counter(tuple(x) for x in raw["entry"])
    for t,k in sorted(expected.keys()|got.keys()):
        if expected[t,k]!=got[t,k]:
            errors.append(f"任务 {k} 在 {t} 毫秒应到 {expected[t,k]} 次，实到 {got[t,k]} 次")
    return errors

STUDY = (
    "要兑现这份时刻表，至少先准备几个执行槽",
    "每隔 5 虚拟毫秒调度一项，共十二项。每三项为一组，第一项占用 16 毫秒，另两项各占 6 毫秒。槽用尽时直接记录漏发，不积压补发。逐次增加槽数并保留原编号。现场从发压端取得包含响应读取和清理的实际占用时间，先用时长可控的替身确定资源范围。",
    ["执行槽数","计划数","实发数","漏发数","首个漏发编号"],
    "两个槽仍会漏发。三个槽可以兑现当前计划，继续加槽也不会增加计划量。若真实响应变慢，槽位占用会改变，不能把这次所需的最小数当成稳定配置。复测还要检查连接池和出口带宽。",
)


def measure():
    import heapq
    result = []
    for slots in (1,2,3,4,5):
        active, dropped = [], []
        for i in range(12):
            at = i*5
            while active and active[0]<=at:
                heapq.heappop(active)
            if len(active)==slots:
                dropped.append(i+1)
            else:
                heapq.heappush(active,at+(16 if i%3==0 else 6))
        result.append([str(slots),12,12-len(dropped),len(dropped),dropped[0] if dropped else "无"])
    return result


CASES.append(("发压槽位预分配", "冻结含长短占用的调度清单", "按档上调执行槽且拒绝补发", "首个漏发号、活动槽与真实出口", "找到原计划能兑现的档位再测真实服务", "恢复原配置并用较慢响应校正"))
