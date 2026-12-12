"""受控 SSE 字节回放。程序不创建连接。"""
import codecs
import json

TITLE = "已经拼出合法参数，最后一个事件却没有分派"
GUIDE = [
    ("先把工具入口换成记录器", "拷贝一份脱敏响应到内存回放器，保留真实客户端的读取、解码和回调代码。工具路由只接收参数并追加回执，不产生外部写入。用同一份内容分别走直连和隔离代理。先确认每个编号都能从字节偏移追到事件和工具入口，再改变分包。\n\n这里用简化协议表示两路调用。delta 携带参数片段，ready 才允许拿最终参数核验授权。只有收到分派后的 done 才算整条响应完成。真实协议若另有调用完成和授权时点，必须分别采集。"),
    ("把四种边界分开", "甲字的 UTF-8 编码占三个字节，第一处切点放在第一个字节之后，另一处切在回车和换行之间。增量解码器保留未完字符，事件解析器再识别行与空行。注释心跳既不产生正文，也不应触发参数检查。\n\n程序用回车换行作为合成帧的行尾。全量对照先按完整字节解码，再按事件空行切分。现场还要加单独回车、单独换行、多行 data 和空内容，不能把这段最小解析器当通用 SSE 实现。"),
    ("为什么工具顺序是 b、a", "两路先后收到甲和乙，参数片段本身就是合法 JSON。b 的完成事件先到，a 仍在等待。对照授权清单逐项核实参数与分派序号，正确送达次序为 b、a。若一见合法 JSON 就送出，入口会提前看到两次调用，即使最终参数完全相同也要叫停。序号只表示因果先后，不能换算成网络延迟。"),
    ("截断必须有正常参照", "完整流最后带一个空行，断流组只移除最后的回车换行。两组均已有两项工具回执，但后者只有四个分派事件。若关闭连接时强制冲出残段，断流组就会多出第五个事件。先查网关写出字节，再查客户端分派记录，排除采集端自己截短了文件。"),
    ("取消和重连的恢复边界", "在 ready 之前取消，查工具端没有该项送达。收到工具提交回执之后再取消，保留已生效记录并按原操作查询，不得把整条流重新执行。若支持断点续传，核实已确认位置和重复事件处理。出现串参、重复提交或假完成时停用该客户端组合，撤回代理规则后用同一切分位置和未切分对照各重跑一次。"),
]
ROUTE = [
    ("响应源", "冻结含两路调用的原始字节，同时保留末尾没有空行的副本。"),
    ("解码器", "跨包保留未完字符，出现替换字符时回查字节偏移。"),
    ("分派回调", "遇空行分派，连接关闭后不得送出残段。"),
    ("工具入口", "逐项核对调用号、授权参数和完成序号，抢先送达就停写。"),
    ("客户端", "将已显示内容、已执行操作和整条流的结束状态分别核清。"),
]
CASES = [
    ("完整单包", "代理缓冲关闭，工具为记录器", "一次送完整字节", "原始流、回调和工具回执", "回调与独立事件清单逐项一致", "保留字节摘要供切分复跑"),
    ("字符中断", "固定含多字节字符的调用", "在字符每个内部偏移分两次读取", "解码输出和目标端实参", "参数不多出替换字符", "恢复整包并逐字比较"),
    ("跨包行尾", "使用回车换行分隔的响应", "把回车与换行放进不同读取", "分派序号和空事件数", "不能增加一次空分派", "再以单独换行重放"),
    ("多行与注释", "准备多行 data 和独立注释", "交错发送注释及两行内容", "回调中原始文本", "数据行以换行连接，注释不入正文", "移除注释确认正文不变"),
    ("交错完成", "两路工具各有获准参数", "让后发项先完成", "调用号、实参和回填位置", "两路各执行一次，结果不串用", "互换完成顺序再核绑定"),
    ("片段可解析", "中途已有完整 JSON", "暂停在完成事件前", "隔离工具入口计数", "暂停期间该项应为零次", "恢复分派只允许最终获准值"),
    ("截掉空行", "工具已提交，正文已显示", "删最后事件的末尾空行", "分派列表和客户端状态", "保留已生效动作，响应标为未完成", "补回空行重放并核查终态"),
    ("取消后迟到", "目标已接收但回执未达", "取消客户端后放回回执", "原操作流水和连接归还记录", "禁止自动换号重做", "解除延迟后按原操作核清"),
    ("重复续传", "协议提供位置确认", "从已确认事件前一项恢复", "可见文本、回执与去重位置", "不重复展示或执行，不能续传则明确中止", "关闭重放，按原位置再试"),
    ("采集失步", "上游持有原始流", "只停掉一段回调采集", "字节摘要和客户端分派计数", "缺证时不判真实断流或完成", "补齐双侧采集后重跑"),
]
SOURCES = [
    ("WHATWG · 事件流解释", "https://html.spec.whatwg.org/multipage/server-sent-events.html#event-stream-interpretation", "只分派已用空行收束的数据，连接结束时丢弃待处理内容。"),
    ("Python · 增量解码器", "https://docs.python.org/3/library/codecs.html#incrementaldecoder-objects", "复用解码器状态处理分包，末次读取显式结束解码。"),
    ("OpenAI Python SDK · Responses 事件组装", "https://github.com/openai/openai-python/blob/main/src/openai/lib/streaming/responses/_responses.py", "对照所装版本核对增量的输出位置，并在工具入口另查实参。"),
]
FAULTS = {
    "flush_tail": ("连接关闭时给残段补空行", "截断组多分派 done，客户端误报完整。"),
    "eager": ("参数一能被 JSON 解析就送出", "两项实参虽然正确，仍会早于各自完成事件到达。"),
    "split_utf8": ("每次读取都重新解码", "甲跨包时出现替换字符，授权清单与实际参数不再相符。"),
}


def _source():
    events = [["delta", "a", '"甲"'], ["delta", "b", '"乙"'], ["ready", "b"], ["ready", "a"], ["done"]]
    return (": ping\r\n\r\n" + "".join("data: " + json.dumps(e, ensure_ascii=False) + "\r\n\r\n" for e in events)).encode()


def simulate(fault):
    runs = []
    for raw in (_source(), _source()[:-2]):
        cuts = [0, raw.index("甲".encode()) + 1, raw.index(b"\r\n", 12) + 1, len(raw)]
        decoder = codecs.getincrementaldecoder("utf-8")()
        pending, args, events, calls = "", {}, [], []
        for i, end in enumerate(cuts[1:]):
            part = raw[cuts[i]:end]
            pending += part.decode("utf-8", "replace") if fault == "split_utf8" else decoder.decode(part, final=end == len(raw))
            if fault == "flush_tail" and end == len(raw) and not pending.endswith("\r\n\r\n"):
                pending += "\r\n"
            while "\r\n\r\n" in pending:
                block, pending = pending.split("\r\n\r\n", 1)
                if block.startswith(":"):
                    continue
                event = json.loads(block.removeprefix("data: "))
                events.append(event)
                if event[0] == "done":
                    continue
                call = event[1]
                if event[0] == "delta":
                    args[call] = args.get(call, "") + event[2]
                if (event[0] == "ready") != (fault == "eager"):
                    calls.append([call, json.loads(args[call]), len(events)])
        runs.append({"bytes": raw.hex(), "cuts": cuts, "events": events, "calls": calls,
                     "complete": bool(events and events[-1][0] == "done")})
    return {"version": "sse-pair-1", "runs": runs}


def assess(raw):
    if raw["version"] != "sse-pair-1" or len(raw["runs"]) != 2:
        raise ValueError("需同版完整流和截断流")
    errors = []
    for label, row, wire in zip(("完整", "截断"), raw["runs"], (_source(), _source()[:-2])):
        cuts = row["cuts"]
        if bytes.fromhex(row["bytes"]) != wire or cuts != [0, wire.index("甲".encode())+1, wire.index(b"\r\n", 12)+1, len(wire)]:
            raise ValueError(label + "原始字节或切点不符")
        blocks = wire.decode().split("\r\n\r\n")[:-1]
        truth = [json.loads(x[6:]) for x in blocks if x.startswith("data: ")]
        if row["events"] != truth or row["complete"] is not (truth[-1] == ["done"]):
            errors.append(f"{label}流应分派 {len(truth)} 项，实见 {len(row['events'])} 项，核对字节内容与结束状态")
        target = [[e[1], {"a": "甲", "b": "乙"}[e[1]], i] for i, e in enumerate(truth, 1) if e[0] == "ready"]
        if row["calls"] != target:
            errors.append(f"{label}流工具应按完成序号收到 {target}，实收 {row['calls']}")
    return errors

STUDY = (
    "在哪些断点取消，必须继续查工具回执",
    "用同一份完整字节流，分别在两项增量、两项完成信号及最终事件后中断，再加一个只差最后空行的切点。按已分派的工具完成事件立即送往隔离记录器。现场将序号换成授权和实际送达时点，取消时先盘点已经离开客户端的动作。",
    ["取消位置","已读字节","分派事件数","须查工具","整条响应"],
    "第四项后两路均已送达，截在最后空行前仍须查 b、a 两项，尽管整条响应尚未完成。第三项后只查 b。这里假定授权同步生效，异步执行还要按入口收据区分未送达和在途。",
)


def measure():
    wire = _source()
    sep = b"\r\n\r\n"
    boundaries, offset = [], 0
    for part in wire.split(sep)[:-1]:
        offset += len(part)+len(sep)
        if part.startswith(b"data:"):
            boundaries.append(offset)
    cuts = [(f"事件 {i}",b) for i,b in enumerate(boundaries[:-1],1)]
    cuts += [("末尾空行前",len(wire)-2),("完整",len(wire))]
    result = []
    for name,cut in cuts:
        frames = [json.loads(part[6:]) for part in wire[:cut].split(sep)[:-1] if part.startswith(b"data:")]
        calls = [f[1] for f in frames if f[0]=="ready"]
        result.append([name,cut,len(frames),"、".join(calls) or "无","完成" if frames[-1]==["done"] else "未完成"])
    return result


CASES.append(("取消位置扫描", "已批准两路可查账的替身工具", "在每项完成事件前后逐次取消", "分派序号、授权、工具入口和提交回执", "仅追已送达项，响应未完成也要核实提交", "恢复连接并按原操作去重"))
