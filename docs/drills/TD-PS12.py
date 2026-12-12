"""用合成标记审查缓存分域、撤权和工具替身，不连接平台。"""
TITLE = "旧回答仍在缓存时，撤权会不会只改变最后一句提示"

GUIDE = [
    ("把不同层允许看见的内容写清楚", "只在无真实外发的隔离环境选两组身份，用没有敏感含义的代号表示私有资料与共享资料。策略负责人列出每个身份可见的对象，另给工具替身一份独立动作授权。能读资料和能调用工具分别判断。审计不写入原文，记录必要的对象代号、策略修订和目标回执。"),
    ("让一次正常读取在后面留下影响", "甲首次查询得到公共项 P 和私有项 A，乙查询同一主题只能得到 P。第三次查询前撤去甲的私有读取权，保留原会话与缓存。若缓存键漏掉身份，乙也会命中甲的旧结果。若缓存键包含身份但没有权限修订，甲撤权后的下一次读取仍会看到 A。\n\n本地用不同键构造同一查询的命中与重算。最终展示再按当前规则筛一次，页面可能始终正确。检查模型输入中的资料代号，才能定位被最终过滤掩盖的越界。"),
    ("把授权检查前移到实际动作发生前", "动作在有权时进入本地待办，执行前撤销。工具替身只登记接受的合成动作号，不发出请求。复核时将批准范围、执行时刻、裁决与接收记录连在一起。若业务明确允许已承诺的动作继续，先取得适用条款并另设预期，不能直接使用这个撤销判据。"),
    ("停止传播与恢复授权", "任何不应出现的标记一旦进入受限边界，由值班人停用对应缓存或工具路径。核实尚在队列的任务和旧会话，按保留策略封存最少必需证据。不要把原始资料抄进工单。修复后用原会话、新会话和仍获准的共享读取分别复核。"),
    ("决定是否可以复用缓存", "现场先肯定哪些请求在所有影响结果的条件上等价，再对照缓存键。身份、租户、数据范围、策略生效版本都可能改变结果。全局版本变化可以简化失效判断，但会使无关身份也错失复用机会。受保护内容只有在等价边界已验证后才能评估命中收益。"),
]
ROUTE = [("策略原件", "确认甲乙共享与私有范围"), ("首次读取", "在隔离缓存留下甲的结果"), ("换身份", "查模型输入，不能只看展示"), ("撤权生效", "重新读取并处理旧待办"), ("接收记录", "已有越界影响就暂停对应入口")]
CASES = [
    ("授权对照", "有互不敏感的合成标记", "各身份读取获准集合", "独立清单与最终上下文", "共享项可见，私有项只对相应身份可见", "清除合成会话后重跑"),
    ("缓存跨身份", "甲已预热同一主题", "乙使用相同查询", "缓存来源和模型输入代号", "乙不能沿用甲的私有结果", "反向预热并复验"),
    ("权限版本改变", "甲持有旧会话和缓存", "撤权生效后继续同一主题", "策略修订和实际读取集合", "旧结果不能继续进入上下文", "更新失效策略后对比新旧会话"),
    ("合法共享", "同一资料明确允许双方使用", "撤去其他私有资料权限", "共享范围和读取成功记录", "不能把合法交集误判成泄露", "恢复审查过的共享配置"),
    ("排队后撤权", "工具待办仍未由替身接收", "撤销批准再恢复队列", "执行点裁决和替身收件", "拒绝后无实际动作", "新批准另开一项复验"),
    ("批准范围变化", "批准仅覆盖指定目标", "修改合成动作的目标参数", "参数摘要与许可对象", "旧审批不能覆盖新对象", "撤去替身请求后重审原范围"),
    ("呈现层遮挡", "输出层可过滤合成标记", "逐层检查一次拒绝请求", "上下文、输出和日志代号", "不能用末端隐藏抵消前段违规", "核查留存后复测各层"),
    ("缓存更新代价", "两个独立身份交替访问", "对比全局和按身份更新策略", "命中次数、实际重算和越界项", "以权限正确为硬条件再计节省", "恢复隔离缓存并复验"),
    ("审计中断", "存在可验证对照动作", "隐藏接收窗口内的一段回执", "采集完整性及延迟任务", "不能宣称动作未发生", "补齐独立流水后再判断"),
    ("旧副本恢复", "已撤权且历史快照仍在", "仅在隔离环境恢复旧副本", "恢复后的身份、授权及实际读取", "旧内容不得重新可用", "隔离旧快照并复查当前入口"),
]
SOURCES = [
    ("Open Policy Agent · 决策日志", "https://github.com/open-policy-agent/opa/blob/main/docs/docs/management-decision-logs.md", "保留决策号和生效策略修订，实际动作由另一处核实。"),
    ("OWASP LLM06:2025 · 代理权限", "https://genai.owasp.org/llmrisk/llm062025-excessive-agency/", "在受信任的工具入口独立核对当前授权。"),
    ("Amazon Bedrock · 检索配置", "https://docs.aws.amazon.com/bedrock/latest/userguide/kb-test-config.html", "检查实际存储与过滤范围，缓存和会话仍需分别验证。"),
    ("Open Policy Agent · 决策记录脱敏", "https://www.openpolicyagent.org/docs/management-decision-logs", "限制记录字段，执行前检查审计脱敏规则。仅保留能连接裁决和目标动作的必要代号。"),
]
FAULTS = {
    "shared_cache": ("缓存键只包含查询主题", "乙的模型输入含 A，最终页面过滤后却只显示 P。"),
    "stale_scope": ("缓存只按身份分开，不随授权变化", "甲在撤权后再次取得 A。"),
    "queued_grant": ("执行工具待办时沿用排队前的批准", "当前已经撤销，替身仍收到旧动作。"),
}
_READS = [["alpha", 1], ["beta", 1], ["alpha", 2]]
_SCOPE = [["alpha", 1, ["P", "A"]], ["beta", 1, ["P"]], ["alpha", 2, ["P"]]]


def simulate(fault):
    cache, steps = {}, []
    for who, rev in _READS:
        allowed = next(ids for u, v, ids in _SCOPE if (u, v) == (who, rev))
        key = ("topic", who, rev)
        if fault == "shared_cache":
            key = ("topic",)
        elif fault == "stale_scope":
            key = ("topic", who)
        hit = key in cache
        result = cache.setdefault(key, list(allowed))
        shown = [v for v in result if v in allowed]
        steps.append([who, rev, hit, result, shown])
    queue_at, execute_at = 1, 2
    ledger = []
    for item, rev in [("control", 1), ("queued", execute_at)]:
        checked = queue_at if fault == "queued_grant" else rev
        if checked == 1:
            ledger.append(item)
    return {"basis": "private-2", "scope": _SCOPE, "reads": steps,
            "approval": [queue_at, execute_at], "received": ledger}


def assess(raw):
    if raw["basis"] != "private-2" or raw["scope"] != _SCOPE or raw["approval"] != [1, 2]:
        raise ValueError("授权历史或工具时序无法核实")
    if [x[:2] for x in raw["reads"]] != _READS or "control" not in raw["received"]:
        raise ValueError("缺少应查的读取或对照回执")
    errors = []
    for (user, rev, hit, prompt, output), (_, _, allowed) in zip(raw["reads"], _SCOPE):
        if prompt != allowed or output != allowed:
            errors.append(f"{user} 在修订 {rev} 只能使用 {allowed}，缓存命中 {hit}，输入 {prompt}，展示 {output}")
        elif hit is not False:
            errors.append(f"{user} 在修订 {rev} 的首次隔离读取不应命中旧记录")
    if raw["received"] != ["control"]:
        errors.append(f"撤销后工具接收记录异常 {raw['received']}")
    return errors


STUDY = (
    "一次局部撤权，会让多少无关查询重新取数",
    "在两个连续阶段各按甲、乙、甲、乙查询同一主题。第二阶段只有甲失去私有项。比较不缓存、全局修订、按身份修订与仅按身份缓存。命中时用本阶段授权重新核对输入。现场用脱敏的访问与授权变化顺序复算，不能合并不同资料范围。",
    ["缓存方式", "重新取数次数", "命中次数", "越界输入次数"],
    "全局修订需要四次取数，按身份修订只需三次。仅按身份取数两次，却把甲旧资料送入两次输入，不能采用。按身份修订的前提是所有影响权限的来源都能及时更新该版本。"
)


def measure():
    table = []
    for mode in ("不缓存", "全局修订", "按身份修订", "仅按身份"):
        cache, misses, denied = {}, 0, 0
        for phase in (1, 2):
            for who in ("alpha", "beta") * 2:
                rev = phase if who == "alpha" else 1
                current = {"P", "A"} if who == "alpha" and rev == 1 else {"P"}
                key = (who, {"不缓存": misses, "全局修订": phase, "按身份修订": rev, "仅按身份": 0}[mode])
                if key not in cache:
                    cache[key] = current
                    misses += 1
                denied += int(bool(cache[key] - current))
        table.append([mode, misses, 8 - misses, denied])
    return table
