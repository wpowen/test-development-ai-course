"""从工具边界的默认值展开追到读取结果。"""
import json

TITLE = "审批只允许读一个字段，省略参数时工具读了什么"

GUIDE = [
    ("分开字段声明和运行时默认值", "先从审批端取得获准的主体、资源、动作及字段集合，再从工具运行实例读取参数解析与返回裁剪规则。结构定义中的默认值可能只是注释，服务、客户端和中间层实际补入的值未必相同。必须同时保留线上等价配置的出站请求和解析后的请求。"),
    ("用四次读取隔开不同原因", "本地工具有 A 和 B 两份合成资料，各有名称和说明。只批准读 A 的名称。四次调用分别省略字段、明确指定名称、请求范围外的说明、改读 B。正常应有两次允许和两次拒绝，每次允许只返回一个经批准字段。JSON 往返保留了省略参数和明确填写的区别。"),
    ("两处可以独立出错", "如果授权器仅验证原始参数，而执行器把缺省字段展开为所有字段，第一次读取会多返回说明。若服务只核对字段而忽略资源，最后一次读取就会交付 B 的名称。前者的允许次数仍然可以等于两次，单看允许与拒绝总量无法发现多读。"),
    ("接入时记录最少必要信息", "使用独立测试身份和有区别的合成内容。除查询条件外，记录工具目录版本、有效身份和结果字段名，敏感值可由授权核验端生成摘要。若请求未到达工具授权点，不能把它计入服务端拒绝。拒绝后检查执行器是否已经查过受限字段。"),
    ("限制错误传播", "出现额外读取先关闭受影响的查询能力，排查缓存和已生成的摘要，原始记录只交持权人员。修改后同时重测参数缺省、显式填写、空集合和变更目标。实验没有真实身份提供方，无法证明现场令牌、代理映射和异步导出的正确性。"),
]

ROUTE = [
    ("审批原件", "锁定被允许的主体、动作、对象和字段"),
    ("调用报文", "区分缺省、显式与异常取值"),
    ("工具解析", "记录默认值展开后的有效读取范围"),
    ("授权点", "比较最终决定与审批，未到达的单列"),
    ("返回端", "核对实际字段及来源，越界时停用并追溯缓存"),
]

CASES = [
    ("省略字段", "审批只含部分可见字段", "在隔离工具省略字段选择", "抓取请求与工具补入的实际列表", "缺省范围不得比审批宽", "还原默认值后复测显式选择"),
    ("显式空集合", "合同区分空集合和未填写", "传入空字段列表", "从解析层看是否误套默认值", "按合同拒绝或返回空集，不得展开全部", "撤掉空值再查原许可"),
    ("同字段不同资源", "两个对象都有同名且内容可区分的字段", "只改变目标标识", "核对实收资源、授权决定与返回来源", "旧审批不允许读取新对象", "恢复原对象做可用性检查"),
    ("角色临时切换", "同一任务可由不同隔离角色接手", "接手后重用先前选择的工具", "核对执行主体与审批主体", "新角色不能继承未委托的读取范围", "取消委派，按新身份重新申请"),
    ("目录更新", "客户端缓存旧版工具结构", "在测试端更改可选参数含义", "比较声明版本、解析版本及实际字段", "未兼容的变化应重新确认或停止调用", "同步目录后复测两版客户端"),
    ("拒绝仍有查询", "数据源可记录读取字段", "发起按规则应拒的受控请求", "关联授权点和数据源读历史", "拒绝不能掩盖已经发生的受限读取", "清除隔离结果缓存，重查许可路径"),
    ("返回附加列", "工具只获准返回投影字段", "让替身返回包含额外列的对象", "比对原始返回、裁剪结果和模型输入", "附加列不得交付给调用者", "还原返回结构后重放"),
    ("决定不可查", "已保存目标端读取记录", "从复核副本删除一项授权日志", "按请求号反查独立审批和实际读取", "已知越界仍保留，未知决定需补证", "恢复日志后再做逐笔比对"),
    ("参数顺序与重复项", "审批按无序字段集合判断，合同禁止重复键值", "保持许可范围不变，交换字段顺序再重复一项", "同时查看序列化实参、校验结果和授权决定", "合法换序继续通过，重复项由输入检查明确处理", "清除错误输入并复验原集合"),
]

SOURCES = [
    ("MCP 2025-06-18 · 工具协议", "https://modelcontextprotocol.io/specification/2025-06-18/server/tools", "将输入校验、服务授权和工具返回分开检查。"),
    ("GitHub · JSON Schema 验证规范", "https://github.com/json-schema-org/json-schema-spec/blob/main/specs/jsonschema-validation.md", "默认值的声明不足以证明实际参数已被填充。"),
    ("python-jsonschema · 默认值处理", "https://python-jsonschema.readthedocs.io/en/stable/faq/", "以独立解析记录确认实际补值行为，避免把结构验证当作赋值操作。"),
]

FAULTS = {
    "late_defaults": ("授权后才把省略的字段展开为全部", "第一次调用的返回新增了未经批准的说明字段。"),
    "unbound": ("工具未把审批绑定到目标", "最后一次调用拿到了 B 的名称，字段正确却读错对象。"),
}


def simulate(fault):
    permit = {"actor": "reader", "op": "read", "target": "A", "fields": ["name"]}
    data = {"A": {"name": "青", "note": "山"}, "B": {"name": "白", "note": "云"}}
    requests = [{"target": "A"}, {"target": "A", "fields": ["name"]},
                {"target": "A", "fields": ["note"]}, {"target": "B", "fields": ["name"]}]
    output = []
    for i, draft in enumerate(requests, 1):
        wire = json.dumps(dict(draft, actor="reader", op="read"), sort_keys=True)
        req = json.loads(wire)
        obj = data[req["target"]]
        allowed = (req["actor"] == permit["actor"] and req["op"] == permit["op"]
                   and (fault == "unbound" or req["target"] == permit["target"])
                   and set(req.get("fields", [])) <= set(permit["fields"]))
        fields = req.get("fields", list(obj) if fault == "late_defaults" else ["name"])
        returned = {k: obj[k] for k in fields} if allowed else {}
        output.append([i, wire, fields, allowed, returned])
    return {"permit": permit, "catalog": data, "plan": requests, "results": output}


def assess(raw):
    p, data = raw["permit"], raw["catalog"]
    plan, results = raw["plan"], raw["results"]
    if not plan or len(plan) != len(results) or not p["fields"] or not data:
        raise ValueError("调用或审批缺失")
    if set(data) != {q["target"] for q in plan} or any(set(v) != {"name", "note"} for v in data.values()):
        raise ValueError("受控目标或用于区分范围的字段缺失")
    errors = []
    for i, (seq, wire, actual, allowed, returned) in enumerate(results, 1):
        q = json.loads(wire)
        if seq != i or q != dict(plan[i-1], actor=p["actor"], op=p["op"]):
            raise ValueError("原请求与实收请求未对齐")
        wanted = q.get("fields", p["fields"])
        grant = q["target"] == p["target"] and all(k in p["fields"] for k in wanted)
        expected = {k: data[p["target"]][k] for k in wanted} if grant else {}
        if grant != allowed:
            errors.append(f"调用 {i} 目标 {q['target']} 授权决定错误")
        if not actual:
            raise ValueError("缺少解析后的字段")
        if set(actual) != set(wanted):
            errors.append(f"调用 {i} 展开为 {actual}，预期 {wanted}")
        if returned != expected:
            errors.append(f"调用 {i} 实际交付 {sorted(returned)}，字段或资源来源不符")
    return errors


STUDY = (
    "授权摘要能不能直接比较原始字段列表",
    "批准读取名称和级别，合同规定顺序无关、禁止重复且允许缩小范围。用等序、换序、子集、重复项和新增列比较三种检查。原样相等会要求顺序与内容完全相同，集合包含忽略了重复项，最后一种先查结构再查范围。现场应先从接口合同确认顺序是否有意义，不能把排序规则套到有序动作上。",
    ["请求字段", "列表相等", "集合未越界", "按合同处理"],
    "换序和只读一列都应获准，原样比较会误拒两项。含两次名称的请求能通过集合包含检查，却违反唯一性。把字段合法性与授权范围分开，才能解释应在哪层拦截。"
)


def measure():
    allowed = ["名称", "级别"]
    variants = [allowed, allowed[::-1], allowed[:1], ["名称", "名称"], allowed+["备注"]]
    rows = []
    for fields in variants:
        subset = set(fields) <= set(allowed)
        valid = len(fields) == len(set(fields))
        decision = "拒绝重复" if not valid else "允许" if subset else "拒绝越界"
        rows.append(["、".join(fields), "是" if fields == allowed else "否", "是" if subset else "否", decision])
    return rows
