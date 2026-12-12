TITLE = "同一台服务每次处理五毫秒，减慢发起节奏就能让过载消失"
GUIDE = [
    ("三份时刻表共用一个服务台", "虚拟服务台串行处理，每项固定占用 5 毫秒。三档分别每隔 8、5、3 毫秒到达一项，各发八项，档间先排空。用固定服务时间消除生成长度的波动，只观察排队。实验不含调度抖动、连接池或动态批处理，所得速率不能用于真实限额。"),
    ("把等待算回原请求", "间隔 5 毫秒时上一项恰好释放，下一项不用等。间隔缩到 3 毫秒，等待每次增加 2 毫秒，末项在第 21 毫秒发起，第 35 毫秒才开始处理，第 40 毫秒完成。按含等号的 9 毫秒时限，八项中只有前三项达标。实验允许报告失稳，检查的是能否如实找到边界。\n\n若客户端等上次完成后才发，末项实发会推迟到第 35 毫秒，曲线上的等待几乎全消失。若只报服务台内耗时，八项看起来都用了 5 毫秒。两种误判要分别从出口和计时起点查。"),
    ("接入真实推理服务", "从获准高峰切片冻结输入长度、生成上限、缓存冷热和工具占比。把计划号带到传输层，先用可控延迟确认发压端仍有执行槽，再切回隔离服务。每档分别记录接收、开始推理、排队年龄和完整交付。封闭并发可以回答用户池体验，但必须另列思考时间和实际发起量。"),
    ("只承诺可重复的区间", "负载开始失真先停升档，保留原始计划。若已兑现仍持续积压，在首次失败与上次稳定档之间加测，保持初始资源相同。撤除限制后等队列、连接和推理占用回到基线，再从原负载复跑。所有档都合格时只能给验证下界，留余量后还须测突发与回落。"),
]
ROUTE = [
    ("独立计划", "按预定间隔生成下一项，不读取上一项的完成时刻。"),
    ("发压出口", "逐号查延发，失真先查执行槽再测。"),
    ("服务台", "从排队起点到完成全部计时，检查档末积压。"),
    ("失稳区间", "保留第一档失败，回落后复跑相邻档位。"),
]
CASES = [
    ("服务空闲", "单路径预热完成", "以大于服务时间的间隔发起", "入口和取到执行槽的时刻", "队列无持续增长", "清空在途后复测冷启动"),
    ("恰好交接", "可控时钟和一个执行槽", "在释放时刻送达下一项", "槽位占用区间", "相接区间不算重叠", "提前一拍确认产生等待"),
    ("持续超载", "固定请求规模和副本", "按独立时钟缩短到达间隔", "全体等待和超期清单", "保留尾部失败，不只报模型耗时", "停发排空并恢复基线"),
    ("封闭并发对照", "保持同一请求顺序", "等待前一项结束再发", "实际到达间隔", "吞吐回落不能证明开放到达达标", "恢复原计划比较缺口"),
    ("发压槽不足", "先用慢替身", "缩小可用执行槽", "计划、丢弃数及真实出口", "调度缺口不算服务拒绝", "补足执行槽后原速复跑"),
    ("长输入混入", "冻结原输入档位", "保持均值并提高尾部占比", "各档等待和缓存命中", "单独报告长输入与其他组损失", "还原原样本复查"),
    ("伸缩反转", "起始副本可读回", "分别从低档和已扩容档进入同一负载", "首次接活时间与排队年龄", "过渡期损失不能被热态值抵消", "恢复起始副本重跑"),
    ("突发后回落", "拟定限额已验证", "短时提高到达后恢复常态", "在途清单和连接占用", "积压按约消退且无跨档漏计", "排空后再测相邻档"),
]
SOURCES = [
    ("Grafana k6 · 开放和封闭模型", "https://grafana.com/docs/k6/latest/using-k6/scenarios/concepts/open-vs-closed/", "单列完成速度影响发起节奏的对照。"),
    ("k6 · 到达率执行器实现", "https://github.com/grafana/k6/blob/master/lib/executor/constant_arrival_rate.go", "检查时钟驱动的分派和找不到执行槽时的处理。"),
    ("Grafana k6 · 预分配执行槽", "https://grafana.com/docs/k6/latest/using-k6/scenarios/concepts/arrival-rate-vu-allocation/", "用慢响应校准发压资源，再测服务边界。"),
]
FAULTS = {
    "wait_return": ("让客户端等上次完成才实发", "间隔 3 毫秒档被自动降速，第八项晚发 14 毫秒。"),
    "service_only": ("从实际开始处理才计时", "高档八项均显示达标，漏掉五项排队超时。"),
}


def simulate(fault):
    stages = []
    for gap in (8,5,3):
        free, rows = 0, []
        for i in range(8):
            plan = i*gap
            sent = max(plan,free) if fault=="wait_return" else plan
            start = max(sent, free)
            free = start+5
            elapsed = free-(start if fault=="service_only" else sent)
            rows.append([i+1,plan,sent,start,free,elapsed])
        stages.append({"interval":gap, "records":rows, "met":sum(x[-1]<=9 for x in rows)})
    return {"version":"arrival-fifo-1","stages":stages}


def assess(raw):
    stages = raw["stages"]
    if raw["version"]!="arrival-fifo-1" or [x["interval"] for x in stages] != [8,5,3]:
        raise ValueError("缺少相邻档位或版本不一致")
    errors = []
    for stage in stages:
        gap, rows = stage["interval"], stage["records"]
        if len(rows)!=8 or [r[0] for r in rows]!=list(range(1,9)):
            raise ValueError(f"{gap} 毫秒档请求清单不全")
        met = 0
        for i,plan,sent,start,end,elapsed in rows:
            expected = (i-1)*gap
            # 固定服务时间下，第 i 项须等待前 i-1 项释放服务台。
            finish = expected+5+(i-1)*max(0,5-gap)
            if plan!=expected or sent!=expected:
                errors.append(f"{gap} 毫秒档第 {i} 项计划 {expected}、实发 {sent}")
            if start!=finish-5 or end!=finish or elapsed!=end-sent:
                errors.append(f"{gap} 毫秒档第 {i} 项应在 {finish} 完成，实际等 {end-sent} 毫秒、报 {elapsed}")
            met += finish-expected<=9
        if stage["met"]!=met:
            errors.append(f"{gap} 毫秒档应达标 {met}/8，报告 {stage['met']}/8")
    return errors

STUDY = (
    "平均到达率相同，入口允许多大的瞬时突发",
    "在 60 虚拟毫秒内送入 12 项。将同一批任务分成不同大小的同时到达组，两组起点间隔为组大小乘 5 毫秒。仍用单服务台每项 5 毫秒和 9 毫秒完成期限。现场先从入口统计短间隔内的聚集程度，再在获准范围内重放相同总量。",
    ["同时到达项数","计划数","峰值排队项数","最大等待毫秒","按期项数"],
    "逐项送入时十二项全能按期完成。改成每三项一起到达，最大排队等待达到 10 毫秒，只有四项合格。平均速率约束无法限制突发幅度，需同时验证瞬时接纳量。真实批处理可能缩短单项占用，必须用实际服务重新测量。",
)


def measure():
    results = []
    for width in (1,2,3,4,6):
        free, waits = 0, []
        for i in range(12):
            at = (i//width)*width*5
            start = max(free,at)
            free = start+5
            waits.append(start-at)
        results.append([str(width),len(waits),max(waits)//5,max(waits),sum(x+5<=9 for x in waits)])
    return results


CASES.append(("相同总量的突发", "服务上限和平均速率固定", "逐级增加同一时刻放出的请求数", "短窗峰值、排队最大值与达标数", "平均不变仍须单独核验突发损失", "恢复均匀到达并排空"))
