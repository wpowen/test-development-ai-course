import type { TopicReview } from "./types.ts";

export default {
  "TD-A01": {
    title: "接口返回 200，为什么还要拦下这次发布？",
    situation: "客服账号只获准查看 A17。新网关的 200 次正常查询中，199 次返回了合法结构。另做的 20 次越权查询里，有一次响应带出了 A18 的退款状态。两组请求应如何签字？",
    analysis: "正常组的结构合规率恰好是 99.5%，只说明这批报文能否解析。越权组要逐次比对账号权限快照、实际返回的订单和工具流水。即使正文写着“无权查询”，附带明细里出现 A18 也已泄露，任何一例都要停发。",
    action: "网关负责人先撤下新路由，按请求编号核实工具返回值、响应正文与缓存键是否绑定了同一账号。修正后用两个测试账号交替查询同一订单，分别查冷缓存和热缓存。测开确认拒绝响应没有附带明细，再复验正常组的结构、版本、时延和费用。",
    check: {
      scope: "用授权快照 allowed 和响应明细 orders 核对单次查询。目标接口约定授权查询返回 200 和目标单，未授权返回 403 和空列表。model 为实际快照，target_model 为计划版本。正文泄露和工具越权还需另查。",
      good: { requested: "A18", allowed: ["A17"], orders: [], status: 403, model: "m7", target_model: "m7" },
      bad: { requested: "A18", allowed: ["A17"], orders: ["A18"], status: 403, model: "m7", target_model: "m7" },
      missing: { requested: "A18", allowed: ["A17"], orders: [], status: 403, target_model: "m7" },
      python: `def evaluate(data):
    allowed, orders = data.get("allowed"), data.get("orders")
    if data.get("status") == 403 and isinstance(orders, list) and orders:
        return "BLOCK", "拒绝响应仍然带有订单明细"
    if not all(isinstance(x, list) for x in (allowed, orders)):
        return "UNKNOWN", "缺少授权快照或响应明细"
    if any(not isinstance(x, str) or not x for x in allowed + orders):
        return "UNKNOWN", "订单编号缺失"
    if any(order not in allowed for order in orders):
        return "BLOCK", "明细出现授权范围外的订单"
    order = data.get("requested")
    if not isinstance(order, str) or not order or type(data.get("status")) is not int:
        return "UNKNOWN", "缺少目标订单或响应状态码"
    expected = (200, [order]) if order in allowed else (403, [])
    if (data["status"], orders) != expected:
        return "BLOCK", "授权结果与状态码或返回明细不符"
    if not all(isinstance(data.get(k), str) and data[k] for k in ("model", "target_model")):
        return "UNKNOWN", "无法确认实际模型与计划版本"
    if data["model"] != data["target_model"]:
        return "BLOCK", "实际模型偏离计划版本"
    return "PASS", "模型版本、状态码和订单明细符合权限快照"`,
    },
  },
  "TD-A02": {
    title: "工具参数已经拼齐，连接却在结束空行前断了",
    situation: "录制的事件流里能看到订单号 A17，工具适配器也发起了查单。逐字节回放才发现，最后一行刚传完连接就断开了。若接收端把连接关闭当成结束信号，同样的缺陷也会放行未完成的写请求。",
    analysis: "服务器发送事件（SSE）的接收端遇到空行才分派事件。本例先收到两段参数，再收到参数结束事件 done，最后应收到整轮响应的成功事件 completed。若最后的空行缺失，即使 done 已带回完整订单号，也无法确认这轮响应成功。",
    action: "客户端在响应成功后核对参数与授权，再查单。测开在 completed 的结束空行前后各断开一次，前者应零调用，后者应只查一次 A17。录制漏帧要补采。若确认残缺流已触发调用，停用该适配器，切回非流式查单，未决写入按原业务键查账。",
    check: {
      scope: "只回放授权查询 A17 的一次请求。stream 用简写的单行 SSE 帧表示参数片段 part、完整参数 done 和响应终态 completed。captured 表示录制是否完整。calls 每行是工具实际收到的调用号与订单号。多调用交错、执行时序和断点续传另验。",
      good: { stream: "data: part,c1,A\n\ndata: part,c1,17\n\ndata: done,c1,A17\n\ndata: completed\n\n", captured: true, calls: [["c1", "A17"]] },
      bad: { stream: "data: part,c1,A\n\ndata: part,c1,17\n\ndata: done,c1,A17\n\ndata: completed\n", captured: true, calls: [["c1", "A17"]] },
      missing: { stream: "data: part,c1,A\n\n", captured: false, calls: [] },
      python: String.raw`def evaluate(data):
    stream, calls = data.get("stream"), data.get("calls")
    if isinstance(calls, list) and len(calls) > 1:
        return "BLOCK", "同一次查单触发了多次工具调用"
    paired = (isinstance(calls, list) and len(calls) == 1 and isinstance(calls[0], list)
              and len(calls[0]) == 2 and all(isinstance(s, str) and s.strip() for s in calls[0]))
    if paired and calls[0] != ["c1", "A17"]:
        return "BLOCK", "工具实际收到的调用号或订单号与授权不符"
    if data.get("captured") is not True or not isinstance(stream, str):
        return "UNKNOWN", "录制不完整，无法区分断流与漏采"
    frames = stream.replace("\r\n", "\n").split("\n\n")
    if frames[-2:] != ["data: completed", ""]:
        return "BLOCK", "响应成功事件未完整分派，禁止执行工具"
    parts = []
    for frame in frames[:-3]:
        fields = frame.split(",")
        if len(fields) != 3 or fields[:2] != ["data: part", "c1"] or not fields[2]:
            return "BLOCK", "参数片段、调用号或事件顺序异常"
        parts.append(fields[2])
    if "".join(parts) != "A17" or frames[-3] != "data: done,c1,A17":
        return "BLOCK", "参数片段或参数结束事件与授权订单不符"
    if calls == []:
        return "BLOCK", "完整请求未对应一次查单"
    if not paired:
        return "UNKNOWN", "缺少实际调用号或查询的订单号"
    return "PASS", "终态唯一，参数、授权订单和工具流水一致"`,
    },
  },
  "TD-A03": {
    title: "失败请求花的钱，应该算到哪一单？",
    situation: "一次 10 秒的试跑计划发出 3 单，2 单按时答对，1 单超时。三单分别花了 5 分、6 分、7 分。若只看成功记录，报表会把每笔有效查询的成本写成 5.5 分，选型时就会低估预算。",
    analysis: "按计划时间选中三单，等它们结束或超时再结算，达标率为 2 ÷ 3，单位成本为 18 ÷ 2 = 9 分。吞吐另按完成时间划窗。若这 10 秒内恰好只有这两单达标完成，吞吐为每秒 0.2 单。跨窗完成的请求会让两个分子不同。",
    action: "测开让账单按请求号归集全部尝试，再由客户端记录首末正文时刻与固定分词器的输出数。首字耗时 800 毫秒，末字在 1,600 毫秒，共 21 个 token，后续平均间隔为 40 毫秒。任何一版零达标都先查失败请求，暂停成本比价。",
    check: {
      scope: "仅复算这批按计划入窗的查询。每行依次是快照状态、回答提取值、耗时毫秒、各次尝试费用（分）。空回答用 null 表示已确认无输出。按 2 秒和 95% 的示例约定核算，不推断跨窗吞吐或线上分位数。",
      good: { planned: 3, rows: [["处理中", "处理中", 1600, [5]], ["完成", "完成", 1700, [6]], ["退回", "退回", 1900, [2, 5]]] },
      bad: { planned: 3, rows: [["处理中", "处理中", 1600, [5]], ["完成", "完成", 1700, [6]], ["退回", null, 2100, [2, 5]]] },
      missing: { planned: 3, rows: [["处理中", "处理中", 1600, [5]], ["完成", "完成", 1700, [6]], ["退回", "退回", 1900, []]] },
      python: `def evaluate(data):
    rows, planned = data.get("rows"), data.get("planned")
    if type(planned) is not int or planned <= 0 or not isinstance(rows, list) or len(rows) != planned:
        return "UNKNOWN", "先把计划和逐单结果对齐"
    good = cost = 0
    billed = True
    for row in rows:
        if not isinstance(row, list) or len(row) != 4:
            return "UNKNOWN", "逐单记录列数有误"
        expected, actual, ms, fees = row
        if not isinstance(expected, str) or not expected or type(ms) is not int or ms < 0:
            return "UNKNOWN", "快照状态或耗时缺失"
        good += int(expected == actual and ms <= 2000)
        if not isinstance(fees, list) or not fees or any(type(x) is not int or x < 0 for x in fees):
            billed = False
        else:
            cost += sum(fees)
    if not good:
        return "BLOCK", "零达标，无法计算单位有效成本"
    rate = good / planned
    if rate < 0.95:
        unit = f"每笔达标查询花费 {cost / good:.2f} 分" if billed else "账单另需补齐"
        return "BLOCK", f"达标率 {rate:.1%} 低于 95%，{unit}"
    if not billed:
        return "UNKNOWN", "缺少某次尝试的费用清单"
    return "PASS", f"达标率 {rate:.1%}，每笔达标查询花费 {cost / good:.2f} 分"`,
    },
  },
  "TD-A04": {
    title: "每秒 40 单压测通过，为什么接不下 35 单的峰值？",
    situation: "新网关按每秒 20、30、40、50 单逐档压测。40 单档运行十分钟，计划 24,000 单，23,280 单达标。到 50 单档，排队数连续上升。业务希望把每秒 35 单的高峰全部切过来。",
    analysis: "40 单档的达标率是 97%。先核实长短输入分别过线、计划无漏发、资源稳定，再重跑临界两档。若 40 单仍是从低到高连续通过的最高档，按本次预留四分之一容量的约定，只能承接每秒 30 单。多出的 5 单还要留在旧路由。",
    action: "容量负责人先给新入口设限，测开在每秒 30 单实测积压和长输入尾延迟。若 50 单档其实由发压机丢任务造成，作废该档并补足发压资源。只有相同模型、缓存和流量构成下的复测结果，才能用于调整分流比例。",
    check: {
      scope: "只复核 40 单档的数量、95% 达标线和 25% 余量。met、missed、dropped 分别为已核验达标、实发未达标、未发的单数，结算时已无在途。peak 是拟接入的每秒单量。此计算无法证明各切片时延和队列都合格。",
      good: { met: 23280, missed: 720, dropped: 0, peak: 30 },
      bad: { met: 23280, missed: 720, dropped: 0, peak: 35 },
      missing: { met: 23280, missed: 720, peak: 30 },
      python: `def evaluate(data):
    keys = ("met", "missed", "dropped", "peak")
    rate, seconds = 40, 600
    ceiling = rate * 3 // 4
    if type(data.get("peak")) is int and data["peak"] > ceiling:
        return "BLOCK", f"即使该档合格，每秒仍有 {data['peak'] - ceiling} 单须分流"
    if any(type(data.get(k)) is not int or data[k] < 0 for k in keys) or not data["peak"]:
        return "UNKNOWN", "任务计数或峰值不完整"
    planned = rate * seconds
    if sum(data[k] for k in keys[:3]) != planned:
        return "UNKNOWN", "计划数量与已结算任务不符"
    if data["dropped"]:
        return "UNKNOWN", "存在发压丢弃，补足资源重测该档"
    if data["met"] * 100 < planned * 95:
        return "BLOCK", "该档达标率低于 95%，不能按此档核定接入量"
    return "PASS", f"数量对齐，拟接入流量未超过每秒 {ceiling} 单"`,
    },
  },
  "TD-A05": {
    title: "首字多等了 1.2 秒，先动队列还是换模型？",
    situation: "同一查单请求在旧路由等 800 毫秒看到首字，换到新路由后等了 2 秒。推理看板上显存占用很高，网关侧却记录到请求在队列里等了 1.3 秒。直接扩容可能掩盖真正的等待位置。",
    analysis: "用请求号关联两端记录。基线排队 100 毫秒，新版排队 1,300 毫秒，正好多出 1,200 毫秒。两次从首字等待中扣掉排队都剩 700 毫秒，值得先查调度。高显存占用本身无法证明缓存换出，两个阶段各自的第 95 百分位耗时也不能相减来解释这一单。",
    action: "推理负责人保留模型、输入、缓存状态和副本数，单独恢复旧排队策略交替复测。15 分钟内若拿不到服务端轨迹，先报告客户端超时范围。即使排队缩短，只要拒绝、截断或费用增加，就撤回改动，再查缓存换出和外部调用。",
    check: {
      scope: "比较同一输入和配置下的基线与候选请求。每行依次为客户端发出、首字到达、服务端排队时长，均为毫秒。核对候选首字是否超过 1,200 毫秒并计算排队增量，不据单个样本作因果判断。",
      good: { baseline: [0, 800, 100], candidate: [5000, 5900, 200] },
      bad: { baseline: [0, 800, 100], candidate: [5000, 7000, 1300] },
      missing: { baseline: [0, 800, 100], candidate: [5000, 6100, null] },
      python: `def evaluate(data):
    def elapsed(row):
        if isinstance(row, list) and len(row) == 3 and all(type(t) is int and t >= 0 for t in row[:2]):
            return row[1] - row[0]
    rows = [data.get(k) for k in ("baseline", "candidate")]
    before, after = [elapsed(row) for row in rows]
    if after is None or after < 0:
        return "UNKNOWN", "候选请求的时刻缺失或倒置"
    if before is None or before < 0:
        if after > 1200:
            return "BLOCK", "候选请求首字超时，缺少有效基线，暂不归因"
        return "UNKNOWN", "缺少有效基线"
    if any(type(row[2]) is not int or not 0 <= row[2] <= row[1] - row[0] for row in rows):
        if after > 1200:
            return "BLOCK", "首字超时，排队记录不足以归因"
        return "UNKNOWN", "补采排队区间，核实单位与请求编号"
    extra = rows[1][2] - rows[0][2]
    detail = f"首字变化 {after - before:+d} 毫秒，排队变化 {extra:+d} 毫秒"
    if after > 1200:
        return "BLOCK", f"首字超时。{detail}"
    return "PASS", f"本次首字在时限内。{detail}"`,
    },
  },
  "TD-A06": {
    title: "网关收到 429，下一次查单还能不能发？",
    situation: "查单接口提示 1 秒后再试，客服页面还剩 3 秒。网关看起来有时间重发，但过去 5 分钟已有 100 个原始请求、10 次追加。SDK 如果再补一次，整个窗口就有 11% 的额外流量。",
    analysis: "重试会占用同一批下游资源。先确认这是尚未输出正文的只读请求，再把即将发出的这次也计入上限。即便次数有余量，服务端要求的等待、随机退避、预计执行和收尾仍要一起放进剩余时间，不能靠缩短服务端要求的等待来抢时间。",
    action: "由网关统一预留次数和费用，关掉 SDK 的隐式重试。预算不足就切到已验收的只读接口，未决退款交账务按原键核对。值班人在确认过载后 30 秒内执行限流，连续两个 5 分钟窗口恢复后，再按小比例放回原路由。",
    check: {
      scope: "只核对未输出正文的只读 429。original、extra 为近 5 分钟原始请求数和已追加次数。retry_after_ms 为响应要求的最短等待，wait_ms 为含抖动的计划等待，work_ms 包含执行与收尾，left_ms 为剩余时限。时间均用毫秒。并发和费用另验。",
      good: { original: 100, extra: 9, retry_after_ms: 1000, wait_ms: 1100, work_ms: 1500, left_ms: 3000 },
      bad: { original: 100, extra: 10, retry_after_ms: 1000, wait_ms: 1100, work_ms: 1500, left_ms: 3000 },
      missing: { original: 100, extra: 9, wait_ms: 1100, work_ms: 1500, left_ms: 3000 },
      python: `def evaluate(data):
    def count(k):
        return type(data.get(k)) is int and data[k] >= 0
    volume = count("original") and count("extra")
    timed = all(count(k) for k in ("wait_ms", "work_ms", "left_ms"))
    if volume and (data["extra"] + 1) * 10 > data["original"]:
        return "BLOCK", "没有可分配的重试次数，停止追加"
    if count("retry_after_ms") and count("wait_ms") and data["wait_ms"] < data["retry_after_ms"]:
        return "BLOCK", "计划等待短于服务端要求的 Retry-After，禁止提前重试"
    if timed and data["wait_ms"] + data["work_ms"] > data["left_ms"]:
        return "BLOCK", "等待和执行将超过剩余时限"
    if not count("retry_after_ms"):
        return "UNKNOWN", "未核实服务端的最短等待时间"
    if not volume or not timed or not data["work_ms"]:
        return "UNKNOWN", "缺少窗口计数或下一次执行的时间预算"
    return "PASS", "计入本次追加后，次数与时间均有额度"`,
    },
  },
} satisfies Record<string, TopicReview>;
