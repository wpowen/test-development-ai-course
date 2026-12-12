"""把同一批原始字节分段交给被测流式解析器。"""
import codecs
import json

TITLE = "原始返回还是交付转换出错，先把同一串字节再读一遍"
GUIDE = [
    ("先把一次尝试接完整", "从调用端拿一次失败、一次成功的请求编号。把路由、服务返回的修订、首个字节、原始事件和最终交付串起来。备用请求要另编号。若记录来自两次尝试，把首次失败的开头和重试成功的结尾拼到一起，就会制造一条根本没有发生的完整回答。\n\n实验留存两次相同模型修订的响应。每个数据块由 data 行和空行组成，正文事件携带一段文本，终止事件携带结束原因。这是为隔离故障缩小的事件格式，实际接口还要映射拒答、工具请求和独立的错误事件。"),
    ("把分包位置移进一个汉字", "字符“界”编码后占三个 UTF-8 字节。第一次读取只拿到其中一个，第二次拿到剩余两个。增量解码器等到字符完整再输出。若对每段单独替换坏字节，正文里会出现替换字符，但 JSON 仍然可以解析。将同一次返回的字节串完整解码作对照，能把问题定位在从传输分块到字符的转换。"),
    ("最后一行完整，事件却还没结束", "第二次响应有完整的终止数据行，但只收到一个换行就断开。按事件分隔规则，末尾没有空行的块不能交付。错误实现把连接关闭当作空行，界面因此提前报完成。对解析器同时喂完整和缺尾返回，可以排除模型修订变化。若采集自身中断，先查发送端是否写出了事件边界，不能凭日志文件到尾推断网络中断。"),
    ("把定位结论交给真正能修复的一层", "固定返回就能复现时，保留分块偏移与原字节，回退转换组件并查下游是否消费过错误结果。两版解析器都忠实转换而原文已错时，改用同一出站消息交替请求不同部署，核实路由和生成波动。不能取得上游原件时只圈定可见边界。恢复后再跑真实客户端的正常结束、半途取消与备用路径。"),
]
ROUTE = [
    ("请求出口", "核对同次尝试的消息、实际路由和修订。"),
    ("字节记录", "固定原字节，只改变读取边界。"),
    ("事件边界", "等待空行，检查未结束的数据块是否被丢弃。"),
    ("交付", "逐字核对原文，完成状态另查终止事件。"),
    ("定位", "相同返回仍出错先查转换，原文已错再查上游。"),
]
CASES = [
    ("完整响应基准", "已保留有明确终止事件的原始响应", "整段和分段各读一次", "将字节摘要与两次交付原文并列", "分段方式不改变字符或完成状态", "恢复原读取策略再跑客户端"),
    ("多字节切分", "正文包含不同编码长度的字符", "逐一移动读取边界到字符内部", "记录每次偏移、解码结果及替换字符位置", "合法字节不因切分损坏", "修正解码缓冲后复测全部断点"),
    ("半个结束事件", "终止数据完整但空行尚未到达", "关闭隔离发送端输出", "分别核实末尾字节和调用端终态", "保留已确认片段且不能宣告完整", "重新建立连接回放完整尾部"),
    ("长度终止", "返回结构已齐但服务报告长度用尽", "把原事件交给两版后处理", "查看服务结束原因和最终状态", "按协议标出未完成，不能只看结构是否合法", "恢复正常结束并检查解析分支"),
    ("身份串用", "主路与备用路由均有独立请求号", "让主路返回半段后启用备用输出", "逐段核对尝试号和交付来源", "不得把不同尝试拼作同一答案", "结束悬挂读取，分别复跑两条路"),
    ("转换器改版", "原始响应和旧版转换器可取", "固定原字节只替换转换器", "对比实际字段、异常和最终显示", "首次差异可落到具体转换步骤", "切回旧转换器并重放差异输入"),
    ("版本别名漂移", "同名入口可回查实际服务修订", "交替发送相同消息并按修订归组", "比对入口名、服务修订和原始输出", "修订不可核时不把差异归到权重", "锁定修订后重复相同请求"),
    ("采集断尾", "发送端和接收端都有独立计数", "只中断旁路记录，保持响应正常", "对比两端长度与采集文件尾部", "旁路缺证不能算作客户端断流", "恢复记录后复测正常与断流路径"),
]
SOURCES = [
    ("WHATWG · 事件流解析", "https://html.spec.whatwg.org/multipage/server-sent-events.html#event-stream-interpretation", "终止连接时丢弃尚未完成的事件，不能自动补一个分隔空行。"),
    ("GitHub · OpenAI Python 流处理", "https://github.com/openai/openai-python/blob/main/src/openai/_streaming.py", "核对传输读取与事件解码分属不同边界，保留分包位置用于回放。"),
    ("Python · 增量解码", "https://docs.python.org/3/library/codecs.html#incrementaldecoder-objects", "逐段保留未完整编码的字节，在最后一次读取明确结束。"),
]
FAULTS = {
    "split_utf8": ("每次读取单独解码并替换无法识别的字节", "完整响应的首个汉字被破坏，交付状态却仍为完成。"),
    "flush_tail": ("连接关闭时补空行", "断尾响应里未交付的结束事件被误认成完整结果。"),
}

def simulate(fault):
    prefix = 'data: {"part":"界面"}\n\n'
    frames = []
    for attempt, tail in (("ok", "\n\n"), ("cut", "\n")):
        wire = (prefix + 'data: {"end":"stop"}' + tail).encode()
        j = wire.index("界".encode()) + 1
        chunks = [wire[:j], wire[j:-1], wire[-1:]]
        decoder = codecs.getincrementaldecoder("utf-8")()
        buf, text, reasons = "", "", []
        for i, chunk in enumerate(chunks):
            last = i == len(chunks) - 1
            buf += chunk.decode(errors="replace") if fault == "split_utf8" else decoder.decode(chunk, last)
            if last and fault == "flush_tail":
                buf += "\n"
            while "\n\n" in buf:
                block, buf = buf.split("\n\n", 1)
                event = json.loads(block[6:])
                text += event.get("part", "")
                if "end" in event:
                    reasons.append(event["end"])
        frames.append({"id": attempt, "model": "m7", "chunks": [c.hex() for c in chunks],
                       "text": text, "reasons": reasons, "complete": reasons == ["stop"]})
    return {"source": "m7", "attempts": frames}

def assess(raw):
    if raw["source"] != "m7" or [x["id"] for x in raw["attempts"]] != ["ok", "cut"]:
        raise ValueError("请求对照不全或修订未锁定")
    errors = []
    for row in raw["attempts"]:
        name = row["id"]
        wire = b"".join(bytes.fromhex(c) for c in row["chunks"])
        if row["model"] != raw["source"] or len(row["chunks"]) != 3:
            raise ValueError(f"{name} 修订或读取分块不符")
        original = 'data: {"part":"界面"}\n\ndata: {"end":"stop"}\n'
        if wire.decode() != original + ("\n" if name == "ok" else ""):
            raise ValueError(f"{name} 原始返回不完整")
        if row["text"] != "界面":
            detail = row["text"].replace("\ufffd", "〔替换字符〕")
            errors.append(f"{name} 原字节可还原“界面”，分段后变成 {detail}")
        expected = ["stop"] if wire.endswith(b"\n\n") else []
        if row["reasons"] != expected or row["complete"] is not bool(expected):
            errors.append(f"{name} 完整结束事件应有 {len(expected)} 个，实际交付完成={row['complete']}")
    return errors

STUDY = (
    "在哪些读取边界上必须保留解码状态",
    "对 ASCII、汉字和图标三段已知文本，遍历每个可能的单一字节切点。比较两段分别解码和用同一个增量解码器连续读取的结果。现场在脱敏响应的正文和参数中抽取不同字符，使用真实编码和客户端读取方法逐个移动边界。",
    ["原文", "字节数", "切点（个）", "独立解码损坏（处）", "连续解码损坏（处）"],
    "ABC 的两个切点都安全，A界B 的四个切点中有两个落在汉字内部，A📄B 则有三个。只在纯英文响应上检验会漏掉问题。这里穷举的是切点，不能把损坏占比解释为真实连接的损坏率。",
)

def measure():
    rows = []
    for text in ("ABC", "A界B", "A📄B", "界面"):
        data = text.encode()
        bad, streaming = 0, 0
        for cut in range(1, len(data)):
            first, rest = data[:cut], data[cut:]
            bad += first.decode(errors="replace") + rest.decode(errors="replace") != text
            decoder = codecs.getincrementaldecoder("utf-8")()
            streaming += decoder.decode(first) + decoder.decode(rest, final=True) != text
        rows.append([text, len(data), len(data) - 1, bad, streaming])
    return rows
