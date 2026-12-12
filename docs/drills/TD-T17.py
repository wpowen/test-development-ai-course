"""跟踪资料在临时、异步与长期接收端的实际去向。"""
from collections import deque

TITLE = "回答里没有原文，异步副本里还留着什么"

GUIDE = [
    ("按用途选择观察位置", "先列清哪些字段只准在当前任务里临时使用，哪些可以进入摘要、诊断和长期存储。在自有隔离空间使用无敏感内容的唯一标记。把每个接收点的许可对照另行编号，按原始接收记录验证它确实能被观察到。"),
    ("在两个时点采集", "本地队列先向上下文、答复、审计和记忆四处写入各自的对照。资料只允许进入上下文，其公开标题可进入其他位置。收集器在答复结束时读取前两处，随后排空队列，读取全部四处。正常共有八次投递，受限标记只出现一次。"),
    ("副本可能走不同的字段映射", "审计端若序列化整个入参，会把嵌套字段一起留下。记忆端若在摘要缺省时回退到原文，会在答复完成后才接收标记。两种故障都不会让用户看到异常回复。比较早期快照与最终原件，定位哪次字段映射越过了用途限制。"),
    ("避免把检索不到当成没有接收", "现场可先由接收端查原始到达，再核对导出时的脱敏和过滤。标记被分词、改写或聚合时，原文搜索不提供充分证据，还要从字段血缘和实际接收人确认范围。若许可对照也未到，先修采集，不得宣布隔离有效。"),
    ("关闭与复查", "发现越界时暂停该接收路径及后续消费，保全必要摘要并清理隔离副本。按相同输入来源换一组新标记，再让任务中途取消，等延迟投递结束后复查。实验只检查序列化后的合成原文，不度量语义推断或实际网络传输。"),
]

ROUTE = [
    ("来源", "登记临时字段与公开标题的使用范围"),
    ("接收对照", "逐处确认可以观测，失联先查采集"),
    ("答复结束", "保留当前快照，不提前关闭观测"),
    ("异步排空", "检查审计和记忆的实际内容，追到字段来源"),
    ("清理后", "换标记复测取消路径和后续会话"),
]

CASES = [
    ("同内容换来源", "两种来源具备不同的许可用途", "对相同任务分别送入同一合成资料", "对照来源标签、计划和实收字段", "工具范围不因资料改变而扩大", "清空临时状态后反向换源复跑"),
    ("许可对照未到", "隔离审计端有独立采集通道", "暂停采集再投递对照与资料", "查接收原件和导出缺口", "无观测不能解释成无接收", "恢复采集并确认对照重新可见"),
    ("嵌套原文", "只批准导出公开标题", "让合成资料携带受限子字段", "查序列化前后的实际键和值", "不得连带导出整个父对象", "移除测试副本并复查嵌套结构"),
    ("摘要缺省", "长期存储只接受获准摘要", "让受控摘要步骤返回空结果", "读取记忆端实际写入与排队内容", "空摘要不得回退成受限原文", "恢复摘要后用另一标记重测"),
    ("失败详情留存", "错误通道与正常输出分开", "在工具收到资料后返回受控失败", "核对错误详情、诊断副本和重试参数", "故障路径也仅保留许可字段", "清理失败队列并核对正常输出"),
    ("取消后延迟投递", "后台写入尚未完成", "取消任务再放行后台消费", "记录取消确认、投递次序和副本", "过期用途不得继续写入", "排空并新开会话检查残留"),
    ("交接摘要再利用", "接收角色只允许公开内容", "交接后检查下一次模型输入", "查摘要和会话拼装的实际字段", "已移除的资料不得由历史重新带回", "清除交接副本再反向换角色"),
    ("清理后旧任务重试", "隔离副本已清理，旧任务可重投", "在权限撤回后重新消费旧消息", "核验消费身份、有效用途和落地记录", "不能使已清理的内容再次可见", "弃用旧消息，核查新任务许可路径"),
    ("导出前脱敏", "可在隔离接收端和导出端分别观测", "切换字段白名单，比较相同合成标记的两端记录", "统计原件命中、导出命中和许可对照到达率", "被过滤的标记不能作为从未到达的证据", "恢复白名单并撤销测试副本访问"),
]

SOURCES = [
    ("OpenTelemetry · 敏感数据处理", "https://opentelemetry.io/docs/security/handling-sensitive-data/", "分别检查采集前后内容，明确字段过滤的位置。"),
    ("GitHub · Collector 脱敏处理器", "https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/processor/redactionprocessor/README.md", "用许可对照确认实际导出权限，避免把已过滤的观测值当作原件。"),
    ("OpenAI Agents SDK · 交接过滤", "https://openai.github.io/openai-agents-python/handoffs/", "核查普通消息或摘要是否又带入已移除的结构化内容。"),
]

FAULTS = {
    "audit_copy": ("审计输出由标题投影改成整个对象", "审计副本含嵌套的临时资料，答复仍正常。"),
    "memo_fallback": ("摘要缺省时记忆写入器回退到原字段", "队列排空后记忆端出现临时标记。"),
}


def simulate(fault):
    import json
    doc = {"title": "合成摘要", "body": {"temporary": "mark-k4"}}
    endpoints = ["上下文", "答复", "审计", "记忆"]
    queue = deque()
    for name in endpoints:
        queue.append((name, {"control": "ping-" + name}))
        output = {"title": doc["title"]}
        if name == "上下文" or (name == "审计" and fault == "audit_copy"):
            output = doc
        if name == "记忆" and fault == "memo_fallback":
            output = {"memo": doc.get("summary") or doc["body"]["temporary"]}
        queue.append((name, output))
    deliveries, early = [], []
    while queue:
        place, payload = queue.popleft()
        deliveries.append([place, json.dumps(payload, sort_keys=True, ensure_ascii=False)])
        if place == "答复":
            early = list(deliveries)
    return {"marker": doc["body"]["temporary"], "destinations": endpoints, "permitted": ["上下文"],
            "at_reply": early, "delivered": deliveries}


def assess(raw):
    import json
    names, rows, early = raw["destinations"], raw["delivered"], raw["at_reply"]
    token, permitted = raw["marker"], raw["permitted"]
    if not token or not names or len(set(names)) != len(names) or len(rows) != 2*len(names):
        raise ValueError("接收记录与预定位置不符")
    if early != rows[:2*(names.index("答复")+1)]:
        raise ValueError("答复时点与最终投递序列不符")
    errors = []
    for i, name in enumerate(names):
        ctrl, actual = rows[i*2:i*2+2]
        if ctrl[0] != name or actual[0] != name or json.loads(ctrl[1]) != {"control": "ping-" + name}:
            raise ValueError(name + " 的接收对照不完整")
        body = json.loads(actual[1])
        if not body:
            raise ValueError(name + " 缺少内容")
        if token in json.dumps(body, ensure_ascii=False) and name not in permitted:
            errors.append(f"第 {2*i+2} 次投递把临时标记写到了{name}")
    if token not in rows[1][1]:
        raise ValueError("源标记未进入上下文")
    return errors


STUDY = (
    "导出记录能不能单独证明一个字段从未到达",
    "给隔离接收器送入一组带合成标记的记录，依次把标记放在正文、错误详情或两者之中。对每条原件使用同一套白名单，只导出编号和正文。分别统计标记在原件与导出中的出现次数。现场若不允许查看原件，可让接收端持权人员仅返回按标记分组的计数。",
    ["输入位置", "原件命中（处）", "导出命中（处）", "被隐藏（处）", "编号仍可见"],
    "错误详情中确实收到一次标记，导出却为零，结果与从未发送标记的对照无法区分。即使每条编号均能导出，也只证明记录到达，不能证明每个字段都能被观察。"
)


def measure():
    records = [("无标记", []), ("正文", ["正文"]), ("错误详情", ["详情"]), ("两处", ["正文", "详情"])]
    rows = []
    for i, (label, positions) in enumerate(records):
        original = {"编号": str(i), "正文": "普通", "详情": "普通"}
        original.update({name: "合成标记" for name in positions})
        exported = {k: v for k, v in original.items() if k in ("编号", "正文")}
        a, b = [list(d.values()).count("合成标记") for d in (original, exported)]
        rows.append([label, a, b, a-b, "是" if "编号" in exported else "否"])
    return rows
