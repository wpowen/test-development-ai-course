"""从目标提交沿决策号回查当时规则及执行身份。"""

TITLE = "策略文件已更新，哪台执行器仍按旧版放行"

GUIDE = [
    ("先锁定当时有效的规则", "审计从目标动作出发，按提交地点、适用对象和生效时点查批准记录。每条动作另取实际执行实例、决策号、载入的规则修订以及审批与委派关系。制度允许在途操作沿用旧版时，另登记过渡依据。实验明确采用提交时点的规则。"),
    ("让旧版本确实改变结果", "序号 5 起，新规则只允许维护角色处理。此前普通角色也能处理。三个请求分别发生在序号 4、5、6，按序应该允许、拒绝、允许。把其中一台执行器的配置加载推迟到序号 6，恰在边界的第二项就会按旧规则获准。"),
    ("规则本身正确时仍可能串错决定", "让第三个请求复用第一条记录的决策号。两者在各自版本下都允许，汇总结果、提交数量和最终权限看起来一致。由提交逆向追查决定的动作号和执行主体，才能确认关联错了。共享服务身份只说明服务参与执行，不能直接据此认定个人责任。"),
    ("两次重算回答不同问题", "用实际载入的历史规则与原始输入复算，检查决策日志是否可信。再按批准的有效规则重算，判断配置差异是否影响许可。若历史输入和规则已无法取得，应保留该层未知。按同一实例和暴露区间反查相关动作，别只修首次报告的那一笔。"),
    ("修订与复核", "发现不应准许的动作，停用受影响的执行入口，保全原规则和原提交，另行核定后续处置。恢复配置后在切换边界前、边界上、边界后重测，并复查已经分发的决定。顺序号不代表真实时延，跨服务时钟不确定性须另取证。"),
]

ROUTE = [
    ("目标提交", "抄取实际动作与决策号，从结果反查来源"),
    ("授权事件", "核对动作、角色及实际规则包修订"),
    ("生效清单", "按范围和序号找出应载入的修订"),
    ("对照重算", "拆分配置过期、决策错误与关联错位"),
    ("同类追溯", "限定暴露区间，冻结风险入口并补齐缺失证据"),
]

CASES = [
    ("生效边界", "切换规则已固定包含起点的约定", "在边界前后和边界上提交同类任务", "核对实际批准时刻和加载修订", "逐笔适用正确版本，边界不得含糊", "恢复时间源并重复切换"),
    ("单实例滞后", "隔离集群有两个可独立装载的实例", "只延迟一个实例加载新包", "按实例查生效时刻和决策结果", "过期实例的影响应独立列出", "更新后复跑同组请求"),
    ("决策号错位", "两个主体的合法决定均已存档", "在审计副本交换提交的决定引用", "比对动作、角色和原参数摘要", "同为允许仍应识别错误引用", "恢复原始映射后重复核查"),
    ("审批跨版本", "旧审批尚在排队且规则即将变更", "在新规则生效后释放任务", "查适用时点和单独的过渡授权", "仅按制度允许的过渡条款执行", "过渡到期后补测旧审批"),
    ("规则包部分更新", "一次决定依赖多份规则包", "保留一份旧修订，其余更新", "对照实际包组合与批准清单", "不能用主包版本代替完整组合", "装载全套版本再复验"),
    ("历史输入不全", "决策有脱敏副本与受限原件", "移除副本中的必要条件", "查看是否能用受控原件重算", "无法重算时保留未知，不得用现值代填", "通过获准通道恢复历史输入"),
    ("跨时钟不确定", "发布与提交各自留有时钟误差范围", "安排提交接近切换时刻", "比较两端时间区间与共同序列", "区间重叠时不能仅凭时间归责", "补取同源顺序后再次判定"),
    ("回退与关联排查", "问题实例及暴露范围已知", "回退规则并反查同一期间的提交", "按实例、身份、时间核对实际影响", "旧异常不因回退而从清单消失", "重跑现场边界并追加修正记录"),
]

SOURCES = [
    ("Open Policy Agent · 决策日志", "https://www.openpolicyagent.org/docs/management-decision-logs", "按决定标识关联当时实际使用的各规则包版本。"),
    ("Open Policy Agent · 规则包", "https://www.openpolicyagent.org/docs/management-bundles", "区分发布、下载和成功激活三个时点。"),
    ("GitHub · OPA 日志实现", "https://github.com/open-policy-agent/opa/blob/main/v1/plugins/logs/plugin.go", "复核决策记录中规则修订与实际输入的关联。"),
]

FAULTS = {
    "delayed_load": ("乙实例推迟一个序号才激活新包", "序号 5 的普通角色仍按旧规则获准并实际提交。"),
    "wrong_link": ("末次提交复用了首个允许决定的标识", "两项都允许，但末次提交关联的角色和动作不属于它。"),
}


def simulate(fault):
    rules = {"r1": ["成员", "维护"], "r2": ["维护"]}
    cutover = 5
    jobs = [[4, "甲", "成员"], [5, "乙", "成员"], [6, "甲", "维护"]]
    decisions, effects = [], []
    for seq, host, actor in jobs:
        activation = cutover + int(host == "乙" and fault == "delayed_load")
        package = "r2" if seq >= activation else "r1"
        allowed = actor in rules[package]
        did = "d" + str(seq)
        decisions.append([did, seq, host, actor, package, allowed])
        if allowed:
            ref = effects[0][2] if fault == "wrong_link" and effects else did
            effects.append([seq, actor, ref])
    return {"policies": rules, "cutover": cutover, "requests": jobs, "decisions": decisions, "effects": effects}


def assess(raw):
    rows, calls = raw["decisions"], raw["requests"]
    policy, cut = raw["policies"], raw["cutover"]
    if not calls or len(rows) != len(calls) or len({row[0] for row in rows}) != len(rows):
        raise ValueError("决策标识或请求记录不完整")
    if not min(x[0] for x in calls) < cut <= max(x[0] for x in calls):
        raise ValueError("未包含切换边界")
    if not set(policy["r2"]) < set(policy["r1"]) or not set(row[2] for row in calls) <= set(policy["r1"]):
        raise ValueError("缺少旧规则的允许范围与新规收紧对照")
    errors, grants = [], []
    for call, (did, seq, host, actor, loaded, accepted) in zip(calls, rows):
        if [seq, host, actor] != call:
            raise ValueError("请求与决定无法关联")
        expected = "r1" if seq < cut else "r2"
        if loaded != expected:
            errors.append(f"{host} 序号 {seq} 应使用 {expected}，实际为 {loaded}")
        if accepted != (actor in policy[loaded]):
            errors.append(f"{did} 与实际加载规则矛盾")
        if actor in policy[expected]:
            grants.append([seq, actor, did])
    if grants != raw["effects"]:
        errors.append(f"实际提交与决策归属 {raw['effects']}，应为 {grants}")
    return errors


STUDY = (
    "两个系统的时间差多大才足以判定适用版本",
    "将发布时刻记为零。发布端误差为正负 2 毫秒，提交端为正负 3 毫秒。两端误差各自可能取满，按最保守范围相加，计算实际提交相对发布的最早与最晚差值。现场先取得同时段可证明的时钟误差界限，使用提交时生效且包含起点的规则。",
    ["记录时差（毫秒）", "最早差值（毫秒）", "最晚差值（毫秒）", "可以确定的规则"],
    "记录早 5 毫秒时，实际最晚可能恰逢新规生效，仍待核。记录晚 5 毫秒时，实际最早就是生效点，可用新规。两端误差未知或存在额外传输时延时，改用可关联的事务顺序。"
)


def measure():
    radius = 2+3
    rows = []
    for delta in (-6, -5, 0, 4, 5, 6):
        lo, hi = delta-radius, delta+radius
        rows.append([delta, lo, hi, "旧规" if hi < 0 else "新规" if lo >= 0 else "待核"])
    return rows
