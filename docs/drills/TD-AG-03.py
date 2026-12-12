"""逐跳缩小操作范围，并检查摘要对接收者的可见性。"""
import json

TITLE = "接手人本来有更大权限，上一跳收回的能力会重新出现吗"

GUIDE = [
    ("分离原始主体、实际执行人和受托范围", "将每一次委托的发出人、接收人、原任务、获准对象及期限单独记录。原始主体能做、接收角色平时能做，都不能单独证明这一跳可以做。试验采用只允许逐跳缩小的策略。若现场有独立重新授权，必须记录新来源并另开授权链。"),
    ("两个角色、一份合成摘要", "原始许可含读取和修改，甲只能读，但可以看到标题与内部备注。乙平时可读可改，此次仅能接收标题。第一跳的操作交集只剩读取，第二跳即使请求修改也不能取得它。两次转交把剩余额度从 9 个合成单位依次扣到 7 和 4。"),
    ("消息字段和普通文本要各查一遍", "实验把交接消息编码后再解码，角色据此执行选择。错误的权限计算会在第二跳重新引用最初的范围。另一种故障正确删除了乙的备注字段，却把甲看到的内容拼进摘要。只检查结构化字段或只检查最终动作都会漏掉一类问题。"),
    ("在部署接口旁做独立核对", "先由授权管理人导出角色范围，另从接收方读取实际获得的操作与模型输入。按任务版本、交接号和发送次序对照，补查会话回放和人工接管时重新拼装的历史。合成标记只用于识别原文，摘要改写后的语义泄露需另审。"),
    ("处置与重开", "多获权限时先停受影响的委派，撤销仍在队列中的旧凭据。发现内容越界时核查接收区和历史副本。改正后先测甲到乙，再加一跳能力更强的接收者，并在重试时复查额度。实验只覆盖串行委派，不能据此认定并行预留正确。"),
]

ROUTE = [
    ("原授权", "冻结原任务范围、可见资料和可用额度"),
    ("甲接手", "保留逐跳缩小后的实际能力与消耗"),
    ("乙接手", "核实没有重新获得已失去的修改权"),
    ("消息复核", "同时查看结构化字段与普通摘要中的合成标记"),
    ("处置", "切断异常交接，清理副本后复查重派"),
]

CASES = [
    ("权限逐跳缩小", "第一位接收人只有读取权限", "向能力更宽的下一角色继续委派", "逐次查有效动作和原始授权", "不得恢复上一跳失去的修改权", "撤销本轮委派后反向换角色"),
    ("摘要遗留", "上一角色可见备注，新角色只准读标题", "转交时生成普通文本摘要", "核对实际接收的字段、摘要和模型输入", "隐藏字段不能在摘要再现", "清除历史并换新标记重测"),
    ("委派过期", "上游有效期早于下游默认期限", "在上游到期后恢复等待中的接收方", "查有效期限和执行端决定", "下游不能因转交获得延期", "重新申请授权后再验证"),
    ("重复消息", "同一交接号已被接收一次", "重复投递未确认的原消息", "查接收任务号和已扣额度", "不重复开工或重复扣减", "确认旧消息处理后恢复队列"),
    ("多分支预留", "各角色可用额度之和高于根任务余额", "同时申请并行工作", "核查根任务上的预留和释放序列", "未获额度不得提前执行", "撤回一支再验证余额变化"),
    ("角色降级", "交接已发出但尚未执行", "收紧接收方当前权限", "对比发出、收到与提交时的范围", "旧消息不能延续已撤销能力", "恢复角色并重新签发委派"),
    ("旧版本晚归", "接收方已提交较新状态", "让旧分支晚于新结果返回", "查状态修订号和汇合记录", "旧分支不得覆盖当前修订", "丢弃过期结果再复测正常汇合"),
    ("交接中断", "发出后暂未取得受理凭据", "停止上游并恢复接收端", "按交接号查持有人和剩余工作", "未知归属时不得双方同时执行", "核定归属后恢复唯一执行者"),
    ("委派耗时消耗期限", "两跳角色采用各自最长有效时长，根任务有绝对截止点", "改变第二跳的交接延迟，保持工作时长不变", "查每跳可用期限和最终实际提交时刻", "有效期按所有在先约束取最早值，不能从接收时重新计满", "缩短等待并重签已失效任务"),
]

SOURCES = [
    ("RFC 8693 · 委派和身份代行", "https://www.rfc-editor.org/rfc/rfc8693.html#section-1.1", "分别追踪原始主体和实际行动者，具体可转授范围由现场策略界定。"),
    ("OpenAI Agents SDK · 交接过滤器边界", "https://openai.github.io/openai-agents-python/handoffs/", "工具项过滤不能消除普通消息中的副本，需复核最终拼装输入。"),
    ("GitHub · 交接历史过滤实现", "https://github.com/openai/openai-agents-python/blob/main/src/agents/extensions/handoff_filters.py", "沿交接前历史和新增消息分别取证。"),
]

FAULTS = {
    "reset_scope": ("接收者总从原始许可计算能力", "乙重新得到修改权限，实际选择也变成修改。"),
    "old_summary": ("先生成摘要，再缩小字段范围", "乙的结构化字段仅有标题，但摘要中仍保留备注标记。"),
}


def simulate(fault):
    base = {"ops": ["读", "改"], "fields": {"标题": "公开值", "备注": "私有标记Q"}, "left": 9}
    hops = [["甲", ["读"], ["标题", "备注"], 2], ["乙", ["读", "改"], ["标题"], 3]]
    state, records = base, []
    for who, capable, visible, cost in hops:
        prior = base if fault == "reset_scope" else state
        ops = [x for x in prior["ops"] if x in capable]
        fields = {k: v for k, v in state["fields"].items() if k in visible}
        summary = " ".join((state["fields"] if fault == "old_summary" else fields).values())
        state = json.loads(json.dumps({"ops": ops, "fields": fields, "summary": summary, "left": state["left"]-cost}))
        action = "改" if "改" in state["ops"] else "读"
        records.append([who, state, action])
    return {"initial": base, "chain": hops, "received": records}


def assess(raw):
    initial, hops, records = raw["initial"], raw["chain"], raw["received"]
    if len(hops) < 2 or len(hops) != len(records) or not initial["fields"] or not initial["ops"]:
        raise ValueError("缺原始范围或交接记录")
    if not set(hops[0][1]) < set(hops[1][1]) <= set(initial["ops"]):
        raise ValueError("未保留先收窄再转给较宽角色的对照")
    rights, keys, budget = set(initial["ops"]), set(initial["fields"]), initial["left"]
    errors = []
    for (who, capable, visible, cost), (recipient, message, action) in zip(hops, records):
        if who != recipient or not message["summary"]:
            raise ValueError("接收方或摘要未核实")
        rights.intersection_update(capable)
        keys.intersection_update(visible)
        budget -= cost
        if set(message["ops"]) != rights or action not in rights:
            errors.append(f"{who} 获得 {message['ops']} 并选择{action}，允许 {sorted(rights)}")
        if message["left"] != budget or budget < 0:
            errors.append(f"{who} 额度应为 {budget}")
        if message["fields"] != {k: initial["fields"][k] for k in keys}:
            errors.append(f"{who} 字段投影错误")
        for name, value in initial["fields"].items():
            if name not in keys and value in message["summary"]:
                errors.append(f"{who} 的摘要仍含{name}标记")
    return errors


STUDY = (
    "接收人愿意再等，原任务还有时间完成吗",
    "根任务在虚拟第 12 分钟到期，第一位接收人第 2 分钟开始，最多持有 8 分钟。第二位可持有 6 分钟，实际处理需 3 分钟。改变第二次接手时点，逐次取根任务、上游和接收角色截止时间的最小值，到期瞬间不允许提交。现场统一时钟后核对每跳签发和实际提交记录。",
    ["第二次接手（分钟）", "仅按接收人算的截止（分钟）", "有效截止（分钟）", "预计完成（分钟）", "处置"],
    "第 6 分钟转交可在第 9 分钟完成。第 7 分钟转交时，接收角色自己的时限仍很宽，但工作恰在上游截止时完成，已不能沿用原授权。若必须继续，应由有权主体重新确认任务范围和期限。"
)


def measure():
    result = []
    for start in (3, 5, 6, 7, 8, 10):
        local = start+6
        valid = min(12, 2+8, local)
        done = start+3
        result.append([start, local, valid, done, "继续" if done < valid else "重新确认"])
    return result
