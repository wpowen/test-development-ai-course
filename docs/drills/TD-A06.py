TITLE = "退避结束才发现已经没有时间重试"
GUIDE = [
    ("从真正发出的下一次请求倒查", "在隔离服务只同步记录一次只读调用的出口、限流响应、定时器唤醒和备用结果。读取客户端库与网关的重试设置，确认谁有权再发。手工查日志时要保留原始等待头，避免一层按秒、另一层按毫秒解释同一数值。"),
    ("一个只有边界点的重试窗口", "虚拟时钟以首次实发为零毫秒。首次在 100 毫秒收到限流响应，等待建议为 1 秒，本地退避为 400 毫秒，按本策略选较长者。最早能在 1100 毫秒再发。总截止 1400 毫秒，调用至少占 250 毫秒，交付留 50 毫秒，因此最迟也在 1100 毫秒。这里允许刚好够用。\n\n另一路把定时器唤醒延后 50 毫秒。仅在睡前审查预算会让它在 1150 毫秒重发，最终交付超期。脚本用整数虚拟时间验证重试决策，不测操作系统唤醒精度，也不模拟公网等待。"),
    ("先查重放资格，再查时间", "本地另设一项外部动作已受理但尚未回执的输入，即使时间宽裕也转入查询。真实写入先读原操作状态，已生效则复用，查不到且仍可能在途时继续冻结。流式内容已显示时还要检查续传边界。备用路径只有通过身份、时效与必要内容校验才可启用。"),
    ("恢复时观察谁在同时醒来", "关闭故障后分批恢复，在同一短窗分开统计探测、正常请求和重试。发现所有层都在重试、备用路径越权或对照组也被挤占，立即收紧入口并冻结相关动作。撤掉延迟、恢复重试负责层，再把唤醒点放在截止前、恰好截止和截止后重复核验。"),
]
ROUTE = [
    ("限流响应", "保留原始等待建议、调用性质和首轮耗时。"),
    ("定时器", "较长等待决定最早时刻，不足则结束。"),
    ("传输出口", "实际醒来重读预算，写入未明转查询。"),
    ("交付处", "复核备用内容、最终时刻和实际尝试次数。"),
]
CASES = [
    ("整数秒", "只读任务允许重试", "返回整数秒建议", "原头与下次发送时刻", "按秒换算并与本地退避取较长值", "取消限流复测"),
    ("日期格式", "服务端时钟偏差已知", "改发 HTTP 日期", "服务日期与客户端换算误差", "不能把日期当秒数，边界不明时停止冒险重发", "校时后重做"),
    ("无等待建议", "已批准本地退避", "分别省略和损坏等待头", "客户端回退策略和次数", "不得形成无等待循环", "恢复合法头"),
    ("恰好够用", "预留交付时间固定", "让精确唤醒落在最晚时刻", "实际发送和交付时间", "按等号规则验收", "向两侧移动时钟重查"),
    ("唤醒迟到", "睡前预算充足", "延迟定时器恢复", "下游接收次数", "剩余不足时不得新增尝试", "撤销延迟重试"),
    ("结果未明", "隔离写入已受理", "扣住返回并恢复客户端", "目标端原操作历史", "先查状态，禁止自动换键重做", "回放迟到结果并核账"),
    ("双层重试", "客户端和代理默认值可查", "只令首次请求失败", "两层出口及上游尝试号", "总次数不随调用层数相乘", "关闭非负责层再试"),
    ("备用内容过期", "备用响应具备有效期", "将时钟推过可用期限", "返回内容版本和权限记录", "拒绝过期或越权内容", "刷新受控副本后验证切回"),
    ("集中恢复", "保留健康对照组", "同时解除一批限流", "短窗尝试量和对照组等待", "遵守共享重试预算", "分批释放剩余等待者"),
]
SOURCES = [
    ("RFC 9110 §10.2.3 · 等待建议", "https://www.rfc-editor.org/rfc/rfc9110.html#section-10.2.3", "区分整数秒和 HTTP 日期，等待下限由客户端策略明确。"),
    ("RFC 6585 §4 · 限流响应", "https://www.rfc-editor.org/rfc/rfc6585.html#section-4", "覆盖未附等待建议的分支。"),
    ("OpenAI Python SDK · 基础客户端", "https://github.com/openai/openai-python/blob/main/src/openai/_base_client.py", "核对所用版本采纳建议和执行退避的条件。"),
]
FAULTS = {
    "seconds_as_ms": ("把等待建议的整数直接加到毫秒时钟", "准时组只等了本地的 400 毫秒，早于请求方约定的下限。"),
    "sleep_check": ("唤醒后复用入睡前的余量", "迟醒组错误重发，交付到第 1450 毫秒。"),
    "blind_write": ("将已受理但未核清的动作视作可重放", "待核写入出现多余发送，不能用最终返回成功掩盖。"),
}
SCENARIOS = [["on_time",0,"read"],["late",50,"read"],["pending",0,"write"]]


def simulate(fault):
    records = []
    for key,lag,mode in SCENARIOS:
        now, sent = 100, [0]
        if mode=="write" and fault!="blind_write":
            wake, result = None, "查询"
        else:
            wait = max(400, int("1") * (1 if fault=="seconds_as_ms" else 1000))
            scheduled = now+wait
            now = wake = scheduled+lag
            check_at = scheduled if fault=="sleep_check" else now
            if check_at+250+50<=1400:
                sent.append(now)
                now += 250+50
                result = "交付"
            else:
                result = "停止"
        records.append([key, wake, sent, result, now])
    return {"version":"retry-window-1", "scenarios":[list(x) for x in SCENARIOS], "records":records}


def assess(raw):
    if raw["version"]!="retry-window-1" or raw["scenarios"]!=SCENARIOS or len(raw["records"])!=len(SCENARIOS):
        raise ValueError("缺重试条件与逐请求记录")
    errors = []
    for (key,lag,mode),(seen,wake,sends,status,end) in zip(SCENARIOS,raw["records"]):
        if key!=seen or not sends or sends[0]!=0:
            raise ValueError("无法关联首次请求")
        if mode=="write":
            if wake is not None or sends!=[0] or status!="查询" or end!=100:
                errors.append(f"{key} 动作未决应转查询，实际发送 {sends}，状态 {status}")
            continue
        earliest, latest = 100+1000, 1400-250-50
        if wake != earliest+lag:
            errors.append(f"{key} 应于 {earliest+lag} 毫秒醒来，实为 {wake}")
        allowed = earliest+lag <= latest
        expect = [0,earliest+lag] if allowed else [0]
        if sends!=expect or status!=("交付" if allowed else "停止") or end!=earliest+lag+(300 if allowed else 0):
            errors.append(f"{key} 可重发区间 [{earliest},{latest}] 毫秒，应发 {expect}，实发 {sends}，结束 {end}")
    return errors

STUDY = (
    "共同等待结束后，分散重试需要预留多少时间",
    "十二个只读请求同一时刻收到限流建议，均须等满 1000 虚拟毫秒。把额外等待分成间隔 20 毫秒的若干档，按请求序号循环分配。总时限 1350 毫秒，调用和交付需 300 毫秒，只允许在第 1050 毫秒前或恰在此时重发。现场用真实抖动分布重放，并按同一配额周期计数。",
    ["额外等待档数","同刻重发峰值","获准重发数","时限不足停发数","最晚实发毫秒"],
    "分成三档时峰值从 12 降为 4，全部赶得上截止。分成六档时峰值虽降到 2，却要停掉 6 个请求。分散同刻流量和保住重试机会存在取舍。这里采用确定性分配，只检查边界，不估计真实随机碰撞概率。",
)


def measure():
    from collections import Counter
    rows = []
    for buckets in (1,2,3,4,6):
        plan = [1000+20*(i%buckets) for i in range(12)]
        times = [t for t in plan if t+300<=1350]
        rows.append([str(buckets),max(Counter(times).values()),len(times),len(plan)-len(times),max(times)])
    return rows


CASES.append(("抖动与截止冲突", "一批可重发请求共享同一等待下限", "扩大额外退避范围但不改总时限", "实际出口峰值、被预算拦下的请求号", "超期前停止重发，分别报告峰值和放弃量", "还原退避参数后核正常流量"))
