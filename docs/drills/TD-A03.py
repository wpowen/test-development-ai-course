from itertools import accumulate

TITLE = "首段很快，整批仍只有一项能计入有效吞吐"
GUIDE = [
    ("先决定计时点能说明什么", "客户端发送后，用同一单调时钟分别记响应头、心跳、可见正文、最后正文和终态。界面合并刷新时再保留渲染回调，服务端首词元不能替代用户首次看见内容的时间。对只返回工具参数的请求另定交付条件，不混入正文组。"),
    ("在一秒内重放四种响应", "四项在虚拟零点一起发起。脚本将每段间隔按毫秒累加，增量标为 text 时才更新正文位置。a 在第 15 和 55 毫秒显示两段，第 60 毫秒结束，最长可见停顿为 40 毫秒。b 在第 3 毫秒有心跳，第 45 毫秒才见正文。c 有正文但连接断开。d 只收到心跳和结束信号。\n\n合成规则要求首段不晚于 30 毫秒、完整交付不晚于 100 毫秒且内容获独立认可。一秒完成窗里只有 a 合格。虚拟事件不包含真实推理、网络或界面调度，不据此推算线上响应时间。"),
    ("为什么空白不能填零", "无正文和只有一段的请求都无法计算相邻停顿，仍需在请求清单中占一行。把无正文填作零会同时改善分位数和达标比例。现场保留有观测值的样本数、空白数和中断数，分组检查空白是否集中在某一路由。"),
    ("撤回错误指标后重新结算", "先固定原始事件和验收清单，回退报表规则，对同一批次重算。只移动心跳检查首段不变，再恢复被截断的完整响应。真实费用按原请求汇总失败与重试，除以修正后的达标数，分母为空只报总损失。账单未齐时不能凭本实验判断成本。"),
]
ROUTE = [
    ("实发起点", "每个请求单独记录单调时钟零点。"),
    ("流式回调", "跳过心跳，首段、后续片段和结束事件分开保存。"),
    ("内容复核", "独立核实可见内容，另查终态是否完整。"),
    ("报告窗口", "按逻辑请求核算分子。遇到空白先查分母与排除原因。"),
]
CASES = [
    ("提前心跳", "可控源固定正文节奏", "把心跳提前", "首个网络包和可见回调", "首段时延不应缩短", "撤回心跳变更复跑"),
    ("只有心跳", "正常组要求正文", "仅发心跳和结束事件", "客户端正文长度及计时样本", "无首段，不能计零耗时成功", "恢复正文核对样本数"),
    ("首段恰好到期", "使用可控单调时钟", "在边界及其两侧送出正文", "首段时间和批准的等号约定", "达标边界与规则一致", "恢复正常节奏复查"),
    ("长停顿", "已送出第一段", "只延迟中间片段并保持连接活跃", "相邻可见时间差", "心跳不能重置可见停顿", "解除延迟后核对最长间隔"),
    ("分片合并", "相同正文与分词器", "将多个词元合成一个回调", "每批大小、渲染时刻", "不得伪造逐词元时间", "恢复逐段推送再比"),
    ("末段断开", "正文内容已满足事实要求", "取消成功终态并关闭连接", "连接关闭原因和报告明细", "保留可见首段，排除有效完成", "补回终态再核分子"),
    ("内容复审", "交付及时但资料版本可变", "将一项引文换成无效版本", "独立质量表及完成窗", "质量失守不能计入有效吞吐", "恢复资料后重审该组"),
    ("计费重算", "存在失败后成功的调用", "按原任务合并两次费用", "计费流水与达标请求号", "费用均保留，交付只计一次", "等待结算后重算单位成本"),
    ("回调缺失", "保留上游字节", "删一项客户端结束记录", "采集清单与原始流", "无法证明终态，暂停吞吐结论", "恢复采集后逐项核对"),
]
SOURCES = [
    ("NVIDIA NIM · 推理度量", "https://docs.nvidia.com/nim/benchmarking/llm/metrics", "分开处理空响应、首词元和末词元。"),
    ("vLLM · 吞吐基准实现", "https://github.com/vllm-project/vllm/blob/main/vllm/benchmarks/serve.py", "对齐时延合格条件后再加入项目独立内容判据。"),
    ("OpenAI · 流式响应", "https://developers.openai.com/api/docs/guides/streaming-responses", "区分正文增量与完成事件，不能只看连接关闭。"),
]
FAULTS = {
    "heartbeat": ("以第一条回调代替正文起点", "b 的首段被报成 3 毫秒，掩盖实际 45 毫秒的等待。"),
    "eof": ("把连接断开当成完成", "c 虽有可读内容，仍不应贡献合格吞吐。"),
}
STREAMS = {
    "a": [[5,"ping"],[10,"text"],[40,"text"],[5,"done"]],
    "b": [[3,"ping"],[42,"text"],[5,"done"]],
    "c": [[12,"text"],[9,"cut"]],
    "d": [[8,"ping"],[10,"done"]],
}


def simulate(fault):
    events, report = {}, {}
    accepted = ["a", "b", "c"]
    for key, items in STREAMS.items():
        now, visible = 0, []
        events[key] = []
        for delay, kind in items:
            now += delay
            events[key].append([now, kind])
            if kind == "text":
                visible.append(now)
        first = events[key][0][0] if fault == "heartbeat" else next(iter(visible), None)
        complete = kind == "done" or fault == "eof"
        ok = complete and first is not None and first <= 30 and now <= 100 and key in accepted
        gaps = [b-a for a,b in zip(visible,visible[1:])]
        report[key] = [first, max(gaps,default=None), ok]
    return {"version":"stream-time-3", "events":events, "approved":accepted, "report":report,
            "per_second":sum(x[2] for x in report.values())}


def assess(raw):
    if raw["version"] != "stream-time-3" or raw["approved"] != ["a","b","c"]:
        raise ValueError("缺少独立评分或使用了其他版本")
    if raw["report"].keys() != STREAMS.keys() or raw["events"].keys() != STREAMS.keys():
        raise ValueError("流式请求集合不全")
    eligible, errors = [], []
    for key, script in STREAMS.items():
        times = list(accumulate(x[0] for x in script))
        if raw["events"][key] != [[t,x[1]] for t,x in zip(times,script)]:
            raise ValueError(key+" 回调顺序或时间与回放源不符")
        text = [t for t,kind in raw["events"][key] if kind=="text"]
        first = min(text,default=None)
        pause = max((text[i]-text[i-1] for i in range(1,len(text))),default=None)
        valid = bool(text and first <= 30 and script[-1][1]=="done" and times[-1]<=100 and key in raw["approved"])
        if valid:
            eligible.append(key)
        row = raw["report"][key]
        if row[:2] != [first,pause] or row[2] is not valid:
            errors.append(f"{key} 首段 {first}、最长停顿 {pause} 毫秒，达标应为 {valid}，实报 {row}")
    if raw["per_second"] != len(eligible):
        errors.append(f"一秒窗仅 {eligible} 达标，实报 {raw['per_second']} 项每秒")
    return errors

STUDY = (
    "同样的生成速度，攒多少词元再刷新",
    "虚拟模型在第 10 毫秒产生首词元，之后每 5 毫秒一个，共 9 个。达到指定批量立即推送，末批不足也刷新。逐批记录可见时点。现场保持原始生成流不变，改变一处刷新策略，同时测客户端渲染开销。",
    ["每批词元上限","回调次数","首段毫秒","末段毫秒","最长可见间隔毫秒"],
    "从逐个推送改到每三枚一次，回调从 9 次减到 3 次，首段从 10 毫秒推迟到 20 毫秒，末段仍在第 50 毫秒。整批只显示一次时没有相邻间隔，不能报成零卡顿。实际选择还要权衡渲染开销和分组等待目标。",
)


def measure():
    tokens = list(range(10,51,5))
    rows = []
    for batch in (1,2,3,5,9):
        visible = [max(tokens[i:i+batch]) for i in range(0,len(tokens),batch)]
        gaps = [b-a for a,b in zip(visible,visible[1:])]
        rows.append([str(batch),len(visible),visible[0],visible[-1],max(gaps) if gaps else "无相邻段"])
    return rows


CASES.append(("刷新批量取舍", "冻结词元序列和源端输出时刻", "按多种批量在同一客户端渲染", "首末可见时刻、最长停顿和处理器开销", "按体验与处理成本共同选批量，单段无间隔样本", "恢复逐段输出核对源端节奏"))
