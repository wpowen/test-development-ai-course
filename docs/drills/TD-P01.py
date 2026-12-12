"""把部分更新契约拆成可区分的请求语义。"""

import json

TITLE = "字段没有传、明确清空、传入只读值，三份文件能否同时成立"

GUIDE = [
    ("找出结构校验回答不了的问题",
     "部分更新中，请求体缺少某个字段和字段值为 null 可以走向完全不同的结果。先到网关和服务两端保存真实媒体类型与原始请求体，再查客户端序列化设置。若客户端先丢掉空值，服务端永远收不到清空意图。\n\n"
     "实验只讨论采用 JSON Merge Patch 的对象更新，并约定只读字段出现时拒绝整次修改。前一条来自协议，后一条来自合成项目的签认规则。其他接口若采用覆盖写、操作列表或允许忽略只读字段，先重建预期表。"),
    ("按方向确定谁需要兼容谁",
     "按请求方向摘出调用方能发送的状态，按响应方向列出消费方实际依赖的字段。把生效版本、调用身份、初始对象和协商结果放在同一行。旧端仍会回传完整资源时，增加只读字段可能使原本成功的更新被整次拒绝。\n\n"
     "评审人先不看代码，分别从需求和协议写下输入后的应有字段集合，再同设计中的解析和持久化分支核对。只写了可选或只读而没有规定忽略、拒绝与提交范围的条款，转交负责人裁决。"),
    ("用最少的输入分开三种解释",
     "每次从带有标签和归属的同一快照开始。空对象应保持原样，显式空值应移除标签，普通字符串应替换标签。第四份输入同时包含新标签和只读归属。只有混合输入能区分整次拒绝与忽略只读项后继续写入，两者都可能保住归属。\n\n"
     "程序保留请求原文、实际解析出的键、响应结果及最终快照。先让解析器丢弃空值，恢复后再单独过滤只读字段。前者清空失败，后者不该提交的标签生效。四次输入均为合法 JSON，语法通过无法识别任何一种问题。"),
    ("空值在哪里失去含义",
     "保留 Content-Type 为 application/merge-patch+json 的请求，再用相同字节但未声明这种补丁的请求作对照。先按接口约定判断第二种媒体类型应被拒绝，还是走另一条解析路径。把两者放进同一张结果表时列出实际命中的解析器，不能只标为 JSON。\n\n"
     "若对象要长期保存一个值为 null 的成员，现有合并补丁里的 null 却指向删除，两种意图已经无法单靠这个写法区分。需要先明确额外操作或另一种受支持的补丁表示，再要求客户端实现。"),
    ("从第一个分歧处修订",
     "记录发送端原文、服务端收到的键、更新语句涉及的字段和另一路读取结果。收到的键就不对时先查中间转换，键齐全但结果错误时再查合并逻辑。若只在读副本看到旧值，应确认副本进度，避免把延迟当作冲突。"),
    ("裁决落地还要走一遍兼容期",
     "冲突未决时停止给出符合验收的结论，保留差异样本供双方复核。批准调整后同步修订客户端约定、服务端校验和替身。把旧端、新端与可能遇到的服务版本逐格复测，先隔离确实不能兼容的组合。恢复旧规则前核清新规则期间已经写入的值。"),
]

ROUTE = [
    ("调用端", "保存媒体类型与请求原文"),
    ("解析端", "核对字段是否存在，分开空值与遗漏"),
    ("规则裁决", "只读项与可写项混合时明确提交范围"),
    ("权威存储", "比较字段集合、值和响应，不一致即查首个分歧"),
    ("兼容期", "修订后逐格重放，新旧端都取证"),
]

CASES = [
    ("省略可写字段", "目标已有非空标签", "从真实客户端仅修改另一字段", "请求原文与提交后的字段集", "未提及的标签按合并规则保留", "还原对象并从旧客户端复验"),
    ("同一请求体改媒体类型", "接口按声明的补丁类型选用解析器", "保持正文不变，只切换补丁媒体类型与普通 JSON", "入口与服务出口的类型头、解析分支及写后字段", "仅在约定补丁语义下按空值删除，其他类型按各自规则判断", "恢复正确类型并核查代理转换"),
    ("明确清空", "约定空值删除已有成员", "发送含显式空值的更新", "客户端序列化、网关出口和权威读回", "空值意图传到服务端，目标成员消失", "补回成员后绕过转换层对照"),
    ("只读与可写混合", "已签认整次拒绝规则", "在同一请求同时修改两种字段", "响应类别、写入历史与下游动作", "两处均不得改变，不能仅屏蔽只读项", "核清历史后恢复副本，重试纯可写更新"),
    ("空串与零值", "字段允许相应的有效取值", "分别提交空串或数字零", "解析后的类型与落库值", "有效值不因真假判断被丢弃", "还原原值再测字段缺失"),
    ("嵌套更新", "嵌套对象有多个独立子项", "只清空一个子项", "父对象及相邻子项的前后快照", "删除范围不扩展到其他成员", "恢复原快照并交换子项位置"),
    ("数组替换", "采用合并补丁且数组可写", "发送只含部分原成员的新数组", "接收字节和数组完整顺序", "按约定整体替换，不在原数组上追加", "重建数组并测空数组"),
    ("兼容期切换", "在用旧端会回传只读信息", "固定旧端操作，分别接入两个服务版本", "实际协商版本与用户可见结果", "按批准的兼容范围处理，未说明的行为差异交裁决", "撤掉试验路由，复测最低支持版本"),
    ("缺少原文", "留有响应和最终状态", "在副本移除接收端输入记录", "导出的证据索引与处理分支", "无法区分删除和漏传时保留待核", "补采同一输入后再定位"),
    ("切回旧契约", "新规则曾产生写入", "隔离旧客户端并恢复原解析规则", "新旧数据快照和读取轨迹", "原有数据可读，已清空字段未意外恢复", "处理不兼容数据，再开放旧入口"),
]

SOURCES = [
    ("RFC 7396 · 合并补丁处理规则", "https://www.rfc-editor.org/rfc/rfc7396.html#section-2", "固定对象内空值的删除语义，另外保留省略与数组替换。"),
    ("OpenAPI 3.1.1 · 读写方向", "https://spec.openapis.org/oas/v3.1.1.html#validating-readonly-and-writeonly", "只读注解允许不同处理方式，混合请求能否部分生效由项目单独签认。"),
    ("json-patch · 合并实现", "https://github.com/evanphx/json-patch/blob/master/merge.go", "查合并时如何处理成员删除，采集原始键和值以识别提前丢弃。"),
]

FAULTS = {
    "drop_null": ("解析后滤掉空值", "清空请求退化为无操作，原标签残留。"),
    "keep_writable": ("只过滤只读项，允许其他项继续提交", "混合请求被接受，标签改变，归属不变掩盖了越界提交。"),
}


def _vectors():
    return [
        {"id": "省略", "wire": "{}", "status": 200, "tag": "old"},
        {"id": "清空", "wire": '{"tag":null}', "status": 200, "tag": "absent"},
        {"id": "修改", "wire": '{"tag":"new"}', "status": 200, "tag": "new"},
        {"id": "混合", "wire": '{"tag":"new","owner":"other"}', "status": 422, "tag": "old"},
    ]


def simulate(fault):
    plan, observed = _vectors(), []
    for sample in plan:
        state = {"owner": "origin", "tag": "old"}
        data = json.loads(sample["wire"])
        if fault == "drop_null":
            data = {k: v for k, v in data.items() if v is not None}
        received = sorted(data)
        if fault == "keep_writable":
            data.pop("owner", None)
        status = 422 if "owner" in data else 200
        if status == 200:
            for key, value in data.items():
                if value is None:
                    state.pop(key, None)
                else:
                    state[key] = value
        observed.append({"id": sample["id"], "parsed": received, "status": status, "after": state})
    return {"contract": plan, "observed": observed}


def assess(raw):
    if raw["contract"] != _vectors():
        raise ValueError("签认用例缺失或已变更")
    rows = raw["observed"]
    if [x["id"] for x in rows] != [x["id"] for x in raw["contract"]]:
        raise ValueError("需按独立初态保留每条请求的结果")
    issues = []
    for item, row in zip(raw["contract"], rows):
        expected = {"owner": "origin"}
        if item["tag"] != "absent":
            expected["tag"] = item["tag"]
        name = item["id"]
        if row["parsed"] != sorted(json.loads(item["wire"])):
            issues.append(f"{name} 的解析键与请求原文不同")
        if row["status"] != item["status"]:
            issues.append(f'{name} 应返回 {item["status"]}，实际 {row["status"]}')
        if row["after"] != expected:
            issues.append(f'{name} 字段读回为 {row["after"]}，预期 {expected}')
    return issues


STUDY = (
    "并行编辑不同成员，哪种补丁会覆盖别人的更新",
    "甲乙从同一份配置读取两个初值为 0 的成员，甲只想把左项改为 1，乙只想把右项改为 2。分别构造只含改动键的对象补丁、带上旧同级值的对象补丁和整个数组。按两个提交顺序执行 JSON 合并补丁，不设版本条件。现场从真实编辑器导出请求原文，检查序列化时是否把未改动字段也带回。",
    ["载荷表示", "先甲后乙的左右值", "先乙后甲的左右值", "完整保留两次意图（种顺序）"],
    "仅传变动键时，两种顺序都得到 1、2。发送完整对象或整段数组时，两种顺序都丢掉先提交的一次修改。对象按键递归并不意味客户端提供的旧值会被忽略。若数组需要按成员合并，可改用稳定标识的对象或明确的成员操作。若必须整段替换，则需版本条件和冲突处理。这里不处理两人同时修改同一键时的裁决。",
)


def measure():
    def merge(target, patch):
        if not isinstance(patch, dict):
            return patch
        result = dict(target) if isinstance(target, dict) else {}
        for name, value in patch.items():
            if value is None:
                result.pop(name, None)
            else:
                result[name] = merge(result.get(name), value)
        return result

    base = {"left": 0, "right": 0}
    forms = [
        ("对象仅传改动", base, {"left": 1}, {"right": 2}),
        ("对象带旧值", base, dict(base, left=1), dict(base, right=2)),
        ("完整数组", [0, 0], [1, 0], [0, 2]),
    ]
    rows = []
    for name, start, a, b in forms:
        outcomes = []
        for first, last in ((a, b), (b, a)):
            state = {"fields": start}
            for part in (first, last):
                state = merge(state, {"fields": part})
            value = state["fields"]
            outcomes.append([value["left"], value["right"]] if isinstance(value, dict) else value)
        rows.append([name] + ["、".join(map(str, result)) for result in outcomes] + [outcomes.count([1, 2])])
    return rows


CASES.append(("并行编辑相邻字段", "两个编辑器持有同一版对象且要改动不同成员", "交换提交顺序，分别用变动键、完整对象和数组表示提交", "两份请求原文、初始版本、每次写后值与冲突提示", "要求保留两项意图时应合并或显式冲突，不能以成功响应掩盖覆盖", "重新读当前版本合并后提交，并还原两项初值"))
