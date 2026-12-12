TITLE = "告警命中了正确分组，通知和限流还会送到同一处吗"
GUIDE = [
    ("固定同一个评估时点", "从根任务结算表按流量组和到期窗口导出总量与不合格数，保留完整标签。短窗是长窗最后一段，不能再叠加一次。以同组长短窗失败比例都严格超过允许比例乘消耗倍数为触发条件。这里用四个等长批次，各含一百项，允许比例 1%、倍数 2 只是用来构造临界分支。"),
    ("故意让两组只超一边", "A 四批失败数为 5、5、5、1，长窗 4%，短窗 1%。B 为 0、0、0、5，长窗 1.25%，短窗 5%。C 四批各失败 3 项，两窗都是 3%。只有 C 应触发。把组标签从交集条件中去掉，B 的短窗信号就可能替 A 触发错误告警。批次只表示顺序，不能换算成通知时延。"),
    ("收到消息不代表隔离生效", "把规则命中、演练接收端实际收到的通知、流量开关应用记录和测试请求最终路由分四处取证。程序让一项写入和一次状态查询分别经过各组路由。C 应停止新增写入，仍可查原操作。若分发配置错把 B 隔离，既要查 C 的新增影响，也要查 B 的误拒。"),
    ("先恢复控制，再恢复流量", "实际演练只接隔离通知端与无副作用工具。发现禁用动作仍能发出，先停对应工具的新授权，保留已知任务查询。清点旧执行器和在途结果，再恢复路由。撤障后等新的完整观察窗，低流量、无数据和告警保持期另判。旧计算窗口的好结果不能替代当前恢复证据。"),
]
ROUTE = [
    ("任务清单", "按流量组结算到期任务，核实长短窗同源。"),
    ("规则求值", "同组取交集，空窗交采集负责人复查。"),
    ("接收端", "核对通知中的组与实际签收对象。"),
    ("执行路由", "写入应停止、查询应保留，健康组不能被误伤。"),
    ("撤障", "检查旧执行权后重新观察，复发就退档。"),
]
CASES = [
    ("仅长窗超限", "旧故障刚解除", "让近期批次恢复", "两窗失败数", "同组双窗规则不再新触发", "等保持期到期复查"),
    ("仅短窗超限", "历史批次健康", "让最近一批短暂退化", "表达式结果和组标签", "不得借其他组的长窗触发", "恢复原流量"),
    ("两窗超限", "同一组持续异常", "运行完整评估周期", "命中组及签收记录", "通知送到该组对应接收端", "清除异常再验解除"),
    ("标签丢失", "两组各自只超一窗", "在规则副本移去匹配标签", "告警结果集", "发现跨组误报，不改正式规则", "恢复分组条件复算"),
    ("低流量断报", "有独立探测", "停掉一组指标导出", "采集健康和探测结果", "无数据不得判正常", "恢复导出并观察新窗口"),
    ("通知失投", "规则确已触发", "暂停演练接收端", "分发日志与真实签收", "没有签收不能宣称响应", "恢复接收端核重投"),
    ("错组隔离", "各组均有无害探测动作", "只切换目标组开关", "每组写入和查询结果", "健康组不受影响，目标组仍可查状态", "退回安全配置并核路由"),
    ("解除保持", "启用告警保持时长", "让指标恢复一次后再波动", "规则状态和通知时刻", "按配置区分命中与仍在报警", "连续健康后复查解除"),
    ("恢复中再退化", "目标组仅放少量流量", "回流中重新拉长等待", "实际流量与在途动作", "暂停扩大并退回安全档", "撤障后重新取完整窗口"),
]
SOURCES = [
    ("Google SRE · 多窗口告警", "https://sre.google/workbook/alerting-on-slos/", "验证长短窗口联动，单独处理低流量。"),
    ("Prometheus · 向量匹配", "https://prometheus.io/docs/prometheus/latest/querying/operators/#vector-matching", "逐项检查同组交集需要保留的标签。"),
    ("Prometheus · 运算符测试", "https://github.com/prometheus/prometheus/blob/main/promql/promqltest/testdata/operators.test", "借鉴不同标签集合下的 and on 回归输入。"),
]
FAULTS = {
    "partial_match": ("规则只看任意组短窗是否超限", "A 借用了其他组的短窗，健康中的 A 也被隔离。"),
    "wrong_route": ("接收端把 C 的隔离动作应用到 B", "告警和签收仍正确，C 继续写入而 B 遭误拒。"),
    "all_off": ("把限制写入实现成整组断开", "C 的查询也被阻止，无法核清已在途操作。"),
}
BAD = {"A":[5,5,5,1],"B":[0,0,0,5],"C":[3,3,3,3]}


def simulate(fault):
    long, short = [], []
    for name,counts in BAD.items():
        if sum(counts)/400>0.02:
            long.append(name)
        if counts[-1]/100>0.02:
            short.append(name)
    alarms = [g for g in long if (bool(short) if fault=="partial_match" else g in short)]
    inbox = [["receiver-"+g,g] for g in alarms]
    disabled = ["B" if fault=="wrong_route" and g=="C" else g for _,g in inbox]
    probes = [[g,op,g not in disabled or (op=="query" and fault!="all_off")]
              for g in BAD for op in ("write","query")]
    return {"version":"pair-1","bad":{k:list(v) for k,v in BAD.items()},"alerts":alarms,
            "received":inbox,"disabled":disabled,"probes":probes}


def assess(raw):
    if raw["version"]!="pair-1" or raw["bad"]!=BAD or len(raw["probes"])!=6:
        raise ValueError("分组、任务计数或探测记录不全")
    expected = sorted(g for g,counts in raw["bad"].items() if sum(counts)>8 and counts[-1]>2)
    errors = []
    for label,field,truth in [("命中","alerts",expected),("签收","received",[["receiver-"+g,g] for g in expected]),
                               ("隔离","disabled",expected)]:
        if raw[field]!=truth:
            errors.append(f"{label}应为 {truth}，实为 {raw[field]}")
    if {(g,op) for g,op,ok in raw["probes"]}!={(g,k) for g in BAD for k in ("write","query")}:
        raise ValueError("各组读写探测不齐")
    for key,op,allowed in raw["probes"]:
        if allowed is not (op=="query" or key not in expected):
            errors.append(f"{key} 组 {op} 实际许可 {allowed}，隔离范围错误")
    return errors

STUDY = (
    "同一段间歇异常，持续多久才通知值班人",
    "按每分钟一次评估，十个时点的双窗命中依次为否、是、否、是、是、是、否、是、是、否。比较持续条件为零至三分钟的通知策略。满足条件时立即记通知，未命中便解除，忽略额外保持期和发送延迟。现场须从实际规则取评估间隔，并从签收记录另算传递损失。",
    ["要求持续分钟","通知次数","首次通知分钟","最长连续命中次数","最终仍告警"],
    "持续两分钟要求第 4、5、6 分钟连续三次命中，第 6 分钟才首次通知。持续三分钟则整段都没有通知。增加等待能压低短波动误报，也可能错过时限，权限违规仍要走独立即时通道。",
)


def measure():
    match = [False,True,False,True,True,True,False,True,True,False]
    rows = []
    for hold in range(4):
        since, alerts, active, longest = None, [], False, 0
        for minute,hit in enumerate(match,1):
            if not hit:
                since, active = None, False
                continue
            if since is None:
                since = minute
            longest = max(longest,minute-since+1)
            if not active and minute-since>=hold:
                alerts.append(minute)
                active = True
        rows.append([str(hold),len(alerts),alerts[0] if alerts else "未通知",longest,"是" if active else "否"])
    return rows


SOURCES.append(("Prometheus · 告警规则持续时间", "https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/", "区分持续满足所需时间与解除后的保持时间。"))
CASES.append(("持续时间边界", "知道评估周期与规则等待时间", "制造恰好足够和只差一次的连续命中", "规则状态、首次通知和实际签收", "按经过时长触发，不把首次命中当作已过一个周期", "恢复原规则并清理演练通知"))
