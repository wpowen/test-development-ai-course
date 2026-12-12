from collections import defaultdict
from math import ceil

TITLE = "把回答截短能改善时延，却可能抬高每次合格交付的成本"
GUIDE = [
    ("一批输入，三本独立记录", "从客户端取首次发起到最终交付的全部尝试，内容负责人事先列出每项必要事实，计费端逐行给出费用。按根任务关联，分别保留超时、缺事实和无完整终态。现场按输入长度、缓存状态和输出要求配对，每轮只改输出上限、路由或退避中的一项。"),
    ("合成批次怎样结算", "虚拟时钟按毫秒累加每项尝试，期限为 100 毫秒，费用用整数最小记账单位。a 用 60 毫秒交付两项事实。b 用 110 毫秒交付正确内容但已超期。c 只用 25 毫秒，却只回答了两项事实中的一项。d 首次失败用了 20 毫秒，重试又用 60 毫秒。只有 a 和 d 按时合格。\n\n四项各花 5、7、3、8 个单位，合计 23，单位有效成本为 23 ÷ 2。把 d 的第一次费用删掉会少计 2 个单位。若只认成功终态，c 也被算入分母，表面成本进一步下降。上述数字用于检查归属，不代表任何供应方报价。"),
    ("给时延分位数标明人群", "此处仅对按时合格的任务用最近秩法求 P95，两项排序后取第二项，得到 80 毫秒。现场还须展示全部正常流量中的超期率、提前结束数与质量失败。缩小到两条记录的 P95 只能检验算法，不能证明总体尾部表现。对无正文项保留缺失原因，不填零。"),
    ("遇到费用不齐如何处理", "核对实际模型版本、输入与缓存计量方式、工具行、优惠和结算截止。按行号去重，不能按金额相同去重。账单只有汇总时保留分摊依据和差额，禁止反推逐次实付。已知超期与费用缺证分别记录，停发后仍要追踪正在结算的失败调用。"),
    ("修复需要同时保住什么", "恢复原输出上限并固定分组重新测量，核实必要事实、终态和费用是否一起回到目标。若某个配置只在剔除慢组后才达标，暂停扩大适用范围。结算和核查完成后才清理隔离数据。实验未连接模型、外部评分器或计费账户。"),
]
ROUTE = [
    ("发起清单", "按根号锁定全部输入，保留早退和超期。"),
    ("内容验收", "从独立资料取必要事实，与实际输出逐项比较。"),
    ("时延统计", "合并每次尝试耗时，再核按期合格分母。"),
    ("费用归属", "回查失败与重试行，未结清先暂停成本判断。"),
    ("配置取舍", "同时检查交付和单位成本，恢复原条件再比。"),
]
CASES = [
    ("边界超期", "同一项正确输出", "让完整交付跨过期限", "首次发起与终态时刻", "迟到正确不计按期", "回到边界内复测"),
    ("缩短输出", "固定两项必要事实", "逐档减少输出额度", "实际内容和结束原因", "缺一项即使更快也不合格", "恢复额度并核事实"),
    ("失败重试", "允许一次受控重试", "第一次失败后成功", "首次实发、两笔费用", "时间与费用累计，分母只算一次", "撤障再查首次结果"),
    ("相同金额不同调用", "两次真实收费金额相同", "按行号归集", "独立计费清单", "不同收费行不得按金额合并", "对照账期总额"),
    ("重复投递账单", "费用明细完整", "重复导入同一计费行", "原始行号和归属", "不能重复收费", "移除副本重新核对"),
    ("缓存冷热", "模型和输入组合一致", "只改变前缀复用", "缓存用量和实际计价项", "不重复计算已含在总量中的字段", "按原命中比例复测"),
    ("无合格任务", "所有任务均超期或缺事实", "结算全批费用", "总损失与合格分母", "单位成本不可算，不能列零", "恢复一项有效任务后重算"),
    ("评分缺行", "客户端记录完整", "移除一项独立评分", "评分清单与发起清单差集", "暂停质量和单位成本结论", "补原批评分再核"),
    ("流量变化", "短长输入各有独立目标", "增加短输入比例", "逐组尾延迟和未完成数", "不以整体变快抵消长组失守", "按冻结比例复跑"),
    ("延后出账", "最后一笔工具费尚未入账", "先生成暂估再放回费用", "结算截止和修订记录", "标明暂估，晚到费用追回原批次", "对账后重新签认"),
]
SOURCES = [
    ("NVIDIA · 推理观测点", "https://docs.nvidia.com/nim/benchmarking/llm/metrics", "区分生成结束与任务实际交付。"),
    ("vLLM · goodput 实现", "https://github.com/vllm-project/vllm/blob/main/vllm/benchmarks/serve.py", "核对时延门槛，再按项目规则补全内容检查。"),
    ("OpenAI · 提示缓存计量", "https://developers.openai.com/api/docs/guides/prompt-caching", "对照实际计量拆分缓存与未缓存输入费用。"),
]
FAULTS = {
    "ignore_facts": ("用成功终态代替必要事实核验", "c 被误收，合格分母从两项增加到三项。"),
    "last_charge": ("只取每个根任务最后一行费用", "d 的失败费用被删掉，整批从 23 少报到 21。"),
    "last_timer": ("重试时清零计时", "d 的总等待被报成 60 毫秒，合格组 P95 随之降低。"),
}
CALLS = [["a",60,"xy","done",5],["b",110,"xy","done",7],["c",25,"x","done",3],
         ["d",20,"","failed",2],["d",60,"xy","done",6]]


def simulate(fault):
    elapsed, cost, good = defaultdict(int), defaultdict(int), []
    bills, history = [], []
    for i,(key,ms,text,status,units) in enumerate(CALLS):
        elapsed[key] = ms if fault=="last_timer" else elapsed[key]+ms
        cost[key] = units if fault=="last_charge" else cost[key]+units
        history.append([key,ms,text,status])
        bills.append([i,key,units])
        if status=="done" and elapsed[key]<=100 and (fault=="ignore_facts" or set("xy")<=set(text)):
            good.append(key)
    latencies = sorted(elapsed[k] for k in good)
    return {"version":"quality-batch-1","history":history,"charges":bills,"good":good,
            "elapsed":dict(elapsed),"p95":latencies[ceil(len(good)*0.95)-1],
            "cost":dict(cost),"unit":sum(cost.values())/len(good)}


def assess(raw):
    if raw["version"]!="quality-batch-1" or raw["history"]!=[x[:4] for x in CALLS]:
        raise ValueError("原始请求或历史尝试不全")
    if raw["charges"]!=[[i,x[0],x[-1]] for i,x in enumerate(CALLS)]:
        raise ValueError("计费行与独立费用表不一致")
    errors, expected, total = [], [], 0
    keys = sorted({x[0] for x in CALLS})
    if set(raw["elapsed"])!=set(keys) or set(raw["cost"])!=set(keys):
        raise ValueError("缺分项计时或费用")
    for key in keys:
        runs = [x for x in raw["history"] if x[0]==key]
        duration = sum(x[1] for x in runs)
        amount = sum(n for i,k,n in raw["charges"] if k==key)
        total += amount
        if raw["elapsed"][key]!=duration or raw["cost"][key]!=amount:
            errors.append(f"{key} 全部尝试共 {duration} 毫秒、费用 {amount}，报表不符")
        if duration<=100 and runs[-1][3]=="done" and not any(v not in runs[-1][2] for v in ("x","y")):
            expected.append([key,duration])
    if raw["good"]!=[x[0] for x in expected] or raw["unit"]!=total/len(expected):
        errors.append(f"按期合格应为 {expected}，实际 {raw['good']}，单位成本应为 {total}/{len(expected)}")
    rank = (95*len(expected)+99)//100
    if raw["p95"]!=sorted(t for k,t in expected)[rank-1]:
        errors.append(f"合格组最近秩第 {rank} 项复算不符，实报 {raw['p95']} 毫秒")
    return errors

STUDY = (
    "输出上限设在哪里，才不会用缺失内容换低成本",
    "同一批四项任务分别需要 2、4、6、8 个合成词元才能交付全部必要内容。每项固定等待 10 虚拟毫秒，每个实际生成词元另用 10 毫秒。费用为每项基础 2 个单位加每词元 1 个单位。完成期限 75 毫秒，逐档改变统一上限。现场用真实必要事实判定完整度，不能拿输出长度直接替代质量。",
    ["输出上限词元","完整任务数","按期合格数","全部平均毫秒","费用单位","单位有效成本"],
    "上限 2 时平均只等 30 毫秒，四项里却只有一项合格。上限 6 时按期合格三项，每项约 8.67 个单位。放宽至 8 虽能交付第四份完整内容，但它已超时，单位有效成本升到约 9.33。若第四项属于必保组，应调整该组路径或时限，不能仅凭均值选 6。",
)


def measure():
    result = []
    for limit in (2,4,6,8):
        finished, met, delays, cost = 0, 0, [], 0
        for need in (2,4,6,8):
            output = list(range(need))[:limit]
            elapsed = 10+len(output)*10
            cost += 2+len(output)
            complete = len(output)==need
            finished += int(complete)
            met += int(complete and elapsed<=75)
            delays.append(elapsed)
        result.append([str(limit),finished,met,sum(delays)/len(delays),cost,round(cost/met,2) if met else "无有效产出"])
    return result


CASES.append(("输出上限逐档比较", "冻结必要事实、模型和到达计划", "分别提高各档最大输出并保留提前结束项", "逐项事实、完整时间、全批费用与有效分母", "检查关键组是否同时满足质量、期限和费用", "还原原上限后对照同批输入"))
