import heapq
from collections import Counter

TITLE = "本窗收到三张受理回执，实际应交付哪两项"
GUIDE = [
    ("把窗口边界钉在发起端", "发压端保存每项任务首次实发时间、受理时间、获知可核验终态的时刻和任务截止点。若使用状态轮询，最后一次未完成和第一次完成之间只能给出区间。需要报告用户等待时用首次可查的时间，分析执行器时另读服务端记录。"),
    ("窗口左闭右开，任务期限含等号", "合成时钟以毫秒推进，完成窗为 [100, 200)。p 在 80 发起、120 完成，属于本窗。q 在 110 发起、200 完成，应留到下一窗。r 在 160 完成时已晚于自身期限 155。s 在 160 完成，随后又收到同一结果通知。有效分子只有 p 和 s，除以 0.1 秒得到每秒 20 项。\n\n事件堆按实际到期顺序调度，刻意让两项同时完成。它没有模拟真实网络和轮询成本。窗口速率含上期在途任务，不能直接当作本期新接入能力。"),
    ("找到多算的那张回执", "将网关受理、执行器交付、目标端状态和通知投递分开保存。仅按 202 结算会丢掉 p、提前算进 q 和 r。只按投递号去重则会把 s 的再通知当作另一次完成。即使计数相同，也要比较根任务集合，并确认同一任务在相邻窗只贡献一次。"),
    ("超期后仍需交接", "让晚到结果进入查询历史，不能追改按时达标数。若已出现未知写入，冻结重发并核对原操作。恢复通知消费者后补齐连续窗口，在途守恒、质量验收和任务时限要分别核实。未决任务仍留在发起批次，不能等它们全部成功后才选分母。"),
]
ROUTE = [
    ("发起批次", "冻结任务号和期限，保留上一窗尚未完成的根号。"),
    ("异步受理", "记录确认时间，暂不增加完整交付数。"),
    ("结果通知", "按根号识别重复通知并核对最终结果。"),
    ("完成窗口", "先按期限筛选，再按窗口定位，缺回执转状态查询。"),
]
CASES = [
    ("前窗在途", "开窗前已受理一项", "本窗内完成", "期初清单及独立交付记录", "本窗计入完成，发起批次不变", "续查下一窗无重复"),
    ("右端点", "可控时钟", "在窗口末端整点完成", "两窗原始编号", "只进入下一窗", "向前移一个时钟单位重算"),
    ("任务期限", "期限和窗口末端不同", "在期限前后各完成一项", "完整结果与绝对截止", "按各自时限判断，不拿窗末代替", "改为正好到期检查等号"),
    ("仅受理", "执行器可暂停", "受理后暂不消费", "入口回执与目标端读取", "不记有效产出", "恢复消费后核时间"),
    ("重复回调", "同根任务已完成", "重投一条通知", "投递号和根任务号", "只贡献一次交付", "关闭重投并清点"),
    ("转交未接收", "规则允许人工接管", "只发转交消息", "接收方签收记录", "未签收不能计成功", "恢复签收后按转交口径结算"),
    ("轮询变慢", "固定执行时间", "延长轮询间隔", "最后未完成与首次可见时刻", "区分感知等待与执行时间", "恢复原周期复测"),
    ("完成证据缺失", "保留受理及工具回执", "移除结果验收记录", "任务、回执和验收清单", "标未核，不能由受理推断质量", "补验原结果并复算两窗"),
]
SOURCES = [
    ("RFC 9110 §15.3.3 · 受理", "https://www.rfc-editor.org/rfc/rfc9110.html#section-15.3.3", "将 202 从完成分子中移出。"),
    ("Azure · 异步请求模式", "https://learn.microsoft.com/en-us/azure/architecture/patterns/asynchronous-request-reply", "分别采集状态查询和结果可见时间。"),
    ("Azure Durable Functions · HTTP 实现", "https://github.com/Azure/azure-functions-durable-extension/blob/dev/src/WebJobs.Extensions.DurableTask/HttpApiHandler.cs", "核对运行版本怎样区分受理和执行完成。"),
]
FAULTS = {
    "ack": ("收到受理回执便结算", "本窗会记录 q、r、s，遗漏上一窗发起的 p。"),
    "redelivery": ("按通知次数累计完成", "s 在第 160 和 170 毫秒被算两次。"),
    "closed_right": ("把窗口右端点也记入本窗", "q 在第 200 毫秒完成，被提前计入。"),
}
TASKS = [["p",80,40,125],["q",110,90,210],["r",120,40,155],["s",130,30,170]]


def simulate(fault):
    pending, delivered, log = [], [], []
    limits = {}
    for key,sent,duration,due in TASKS:
        limits[key] = due
        heapq.heappush(pending,(sent+5,key,"accepted"))
        heapq.heappush(pending,(sent+duration,key,"finished"))
    while pending:
        stamp,key,kind = heapq.heappop(pending)
        log.append([stamp,key,kind])
        if key=="s" and kind=="finished":
            heapq.heappush(pending,(stamp+10,key,"again"))
        if (kind=="accepted") != (fault=="ack"):
            continue
        inside = 100<=stamp<200 or (stamp==200 and fault=="closed_right")
        if inside and stamp<=limits[key] and (key not in delivered or fault=="redelivery"):
            delivered.append(key)
    return {"version":"async-2","events":log,"tasks":[list(x) for x in TASKS],"counted":delivered,"rate":len(delivered)*10}


def assess(raw):
    if raw["version"]!="async-2" or raw["tasks"]!=TASKS:
        raise ValueError("批次或版本不符")
    expected, evidence = [], [[170,"s","again"]]
    for key,start,duration,deadline in TASKS:
        end = start+duration
        evidence.extend([[start+5,key,"accepted"],[end,key,"finished"]])
        if end in range(100,200) and end<=deadline:
            expected.append(key)
    if raw["events"]!=sorted(evidence):
        raise ValueError("异步回执缺失、错序或结束时间不符")
    delta = Counter(expected)
    delta.subtract(raw["counted"])
    errors = [f"{key} 本窗应记 {expected.count(key)} 次，实报 {raw['counted'].count(key)} 次" for key,n in delta.items() if n]
    if raw["rate"]!=len(expected)*1000/(200-100):
        errors.append(f"100 毫秒应计 {expected}，实报每秒 {raw['rate']} 项")
    return errors

STUDY = (
    "把状态查询间隔放宽，用户要多等多久",
    "四项异步任务同时实发，目标端分别在第 11、21、39、49 虚拟毫秒完成。客户端从第一个查询周期末开始检查，各项一旦读到终态即停止。所有任务的可见期限是 50 毫秒，查询本身瞬时完成。现场换成任务真实完成时间、轮询退避及接口响应时长，分别计量探测开销与用户等待。",
    ["查询周期毫秒","查询总次数","最长额外等待毫秒","按期可见项数","末项可见毫秒"],
    "每 10 毫秒查询一次共需 14 次，四项均按期可见。改成 20 毫秒只查 8 次，最后一项要等到第 60 毫秒才看见。若采用 25 毫秒周期恰好对齐截止，结果又会变化。还要移动任务完成相位再决定周期，不能把一次对齐当作保证。",
)


def measure():
    done = [11,21,39,49]
    result = []
    for period in (5,10,20,25,30):
        reads = [(t+period-1)//period for t in done]
        visible = [x*period for x in reads]
        result.append([str(period),sum(reads),max(a-b for a,b in zip(visible,done)),sum(t<=50 for t in visible),max(visible)])
    return result
