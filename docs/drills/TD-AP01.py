from collections import Counter

TITLE = "调用总数一样，回放却避开了六路同时占用"
GUIDE = [
    ("从入口选取连续片段", "先用未抽样的入口表确定常态和高峰时段，再按根任务号取完整轨迹。每条保留到达时间、上下文档、并行分支和工具占用时长。会话复用时按会话成组抽取。公开推理数据能给出上下文规模，却不能补齐工具并行和状态依赖。"),
    ("保留每一行里的关系", "内存中的四项根任务共发八次工具调用。长输入先处理 4 虚拟毫秒，短输入用 1 毫秒。前两项分别在第 4 和第 6 毫秒同时启动三路工具，各占用 6 毫秒。按左闭右开区间，在第 6 至第 10 毫秒之间需要六个执行槽。\n\n单独反转并行宽度这一列，宽度分布和调用总数不变，三路调用却被移到了两个相隔很远的短任务。另一种故障把到达时间平均摊开，即使每条任务内部结构完整，也会抹掉突发。"),
    ("用两种算法查峰值", "回放器按开始、释放事件累计占用。复核人从原始切片逐任务求区间，再在每个起点数同时活动的分支。相同时刻先归还再占用。计算的是给定时长下的需求，不含槽不足后的排队反馈，不能拿六个槽当作生产配置建议。"),
    ("在现场校准混合负载", "核对常态与高峰各自的缺轨迹比例、每组权重、短窗峰值及实际工具出口次数。关键组缺失时补采，额外挑战组单列。若压力超过获准隔离额度，先改用可控替身。恢复原始顺序后以未参与调参的一段轨迹复核，资料只够核词元时就限制结论范围。"),
]
ROUTE = [
    ("原始切片", "按入口根号取整条轨迹，核对漏采。"),
    ("回放计划", "保留到达节奏与任务内部组合。"),
    ("工具占用", "逐路展开并按区间求同时占用数。"),
    ("偏差处置", "总量相同仍查峰值，失真就回到整行抽样。"),
]
CASES = [
    ("常态抽样", "有完整入口量和脱敏轨迹", "按根号关联并保留未匹配项", "各类任务覆盖率", "缺轨迹不能静默剔除", "补采后重算权重"),
    ("异常偏采", "追踪优先保留慢任务", "对照全量入口各组占比", "采样策略和组别分母", "不能用慢轨迹估计总体", "按入口权重重放"),
    ("长输入并行", "两档输入均有工具调用", "只重排并行宽度", "联合频数和实际调用区间", "即使边际频数相同也应发现错配", "改回整行抽取"),
    ("突发摊平", "保存连续高峰片段", "按平均间隔重排到达", "短窗并发峰值", "识别突发消失", "恢复原偏移重跑"),
    ("会话复用", "两轮共享上下文", "用独立根号回放同一会话", "状态版本和工具分支", "保留前序依赖，不串入其他会话", "复位会话后再试"),
    ("重试误抽", "一条任务发生多次投递", "按入口任务与尝试分别统计", "原操作号和各次出口", "任务一次，尝试均留存", "去重后再算依赖压力"),
    ("专项混入", "另有罕见路径补测集", "核对抽样权重与总体清单", "任务来源标记", "补测不改变常态组占比", "拆组后重算"),
    ("多路同时释放", "可控工具占用相接", "让下一路恰在释放时刻启动", "同一时钟的起止记录", "相接不重复占槽", "提前一拍确认峰值改变"),
    ("外部配额不足", "隔离额度低于已知需求", "改用同延时替身预演", "替身和目标配置差异", "仅确认调度，不宣称真实容量", "获准联调后单独复核"),
]
SOURCES = [
    ("Azure · 推理轨迹数据字段", "https://github.com/Azure/AzurePublicDataset/blob/master/AzureLLMInferenceDataset2023.md", "保留输入与生成长度，额外补采编排分支。"),
    ("Grafana k6 · 场景与负载", "https://grafana.com/docs/k6/latest/using-k6/scenarios/", "按场景隔开常态、峰值与低频补测。"),
]
FAULTS = {
    "shuffle_width": ("只反转并行数序列", "两条长输入从各三路变为各一路，峰值降至三路。"),
    "smooth": ("将原始到达间隔固定为十毫秒", "调用总数和每项组合均正确，峰值仍从六路降到三路。"),
}
SLICE = [["a",0,"长",3,6],["b",2,"长",3,6],["c",20,"短",1,2],["d",30,"短",1,2]]


def simulate(fault):
    plan = [list(x) for x in SLICE]
    events, calls = [], []
    for i,x in enumerate(plan):
        if fault=="shuffle_width":
            x[3] = SLICE[-1-i][3]
        if fault=="smooth":
            x[1] = i*10
        key,at,size,width,duration = x
        start = at+{"长":4,"短":1}[size]
        for j in range(width):
            calls.append([key,j,start,start+duration])
            events += [[start,1],[start+duration,-1]]
    active = peak = 0
    for _,change in sorted(events):
        active += change
        peak = max(peak,active)
    return {"version":"mix-4","plan":plan,"calls":calls,"peak":peak}


def assess(raw):
    if raw["version"]!="mix-4" or len(raw["plan"])!=len(SLICE) or not raw["calls"]:
        raise ValueError("缺原始切片对应的回放记录")
    errors, slots = [], []
    for source,replay in zip(SLICE,raw["plan"]):
        key,at,size,width,duration = source
        if source!=replay:
            errors.append(f"{key} 原始到达和组合 {source}，回放 {replay}")
        start = at+(4 if size=="长" else 1)
        slots += [(key,j,start,start+duration) for j in range(width)]
    if Counter(map(tuple,raw["calls"]))!=Counter(slots):
        errors.append("逐分支的开始、释放时刻或调用号偏离高峰切片")
    peak = max(sum(a<=t<b for _,_,a,b in slots) for _,_,t,_ in slots)
    if raw["peak"]!=peak:
        errors.append(f"切片峰值 {peak} 路，回放仅报 {raw['peak']} 路")
    return errors

STUDY = (
    "每隔四项抽一项，会不会刚好避开所有重任务",
    "构造四个连续周期，每周期按三项轻任务、一项重任务到达，轻项调用一次工具，重项调用五次。以不同起点做等距抽样，再在每个周期轮换起点。各方案只取四项，按样本均值估计十六项的调用总量。现场核对任务调度与采集是否共享周期，必要时改用按任务层分配样本的办法。",
    ["抽样位置","样本数","重任务数","估计调用数","与真实总量差"],
    "全集实际有 32 次调用。从第一项固定间隔抽取时只估出 16 次，从第四项开始却会估到 80 次。轮换起点在这段周期数据上恰好还原总量，但没有还原每次突发，核峰值仍要保留连续切片。",
)


def measure():
    population = [1,1,1,5]*4
    picks = [(f"固定第 {offset+1} 项",population[offset::4]) for offset in range(4)]
    picks.append(("轮换起点",[population[4*i+i] for i in range(4)]))
    rows = []
    for label,sample in picks:
        estimate = sum(sample)*len(population)//len(sample)
        rows.append([label,len(sample),sample.count(5),estimate,estimate-sum(population)])
    return rows


CASES.append(("周期性漏采", "可取得入口完整任务序列", "改变等距抽样的首个位置并比较连续切片", "重任务覆盖及依赖调用总量偏差", "起点敏感时不能用单一周期样本估总体", "按分层或轮换方式重抽后核完整量"))
