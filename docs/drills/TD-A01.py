import json

TITLE = "同名字段被覆盖后，客户端为何看见一份合格回答"
GUIDE = [
    ("从解码前取证", "保存模型代理交给解析器的原始 UTF-8 内容及结束原因，另取客户端反序列化结果和最终展示。仅导出已经转换成字典的对象会丢掉同名字段，日志里再漂亮也无法恢复先后。先在隔离回放里确认字节没有被中间件重写，再以相同客户端构建复查。"),
    ("把协议的余地写成项目决定", "JSON 建议对象内名称唯一，不同解析器遇到重复名称时可能保留最后一项、报错或全部返回。本实验选择拒绝重复项，不能据此宣称所有实现都必须如此。普通请求要求 score 为整数、source 对应独立标注。结束原因非正常时不得发布答案，即使结构恰好闭合。"),
    ("为什么五份输入只应交付一份", "ok 和 duplicate 用普通字典读取都会得到分数 1。duplicate 的第一项其实为 0。boolean 的 true 在 Python 中能通过宽松的整数判断。wrong 引用了一份存在却不支持该结论的资料，limit 在对象闭合后触及上限。逐条保留原文和拒绝类别，就能把解析、事实和终态三个问题拆开。"),
    ("对照和恢复要看真实出口", "把同一输入分别交给旧版、新版和无默认填充的独立解析器。对照判据来自手工核过的五份输入，不能把新版输出反写进答案表。遇到不明字段先查兼容约定，观察日志缺失则补采。若不完整结果触发下游动作，先暂停出口、按原任务查外部状态，再恢复严格解析并回放全部原文。开放文本需要另做盲审，这组离散答案不能给它评分。"),
]
ROUTE = [
    ("传输原文", "在转换成对象前保留同名字段与结束原因。"),
    ("结构判定", "按项目规则区分重复键、错误类型及正常整数。"),
    ("资料复核", "核实分数与出处配对，格式正确仍可能引用错误。"),
    ("交付出口", "查实际发布记录，异常时先封住下游再复测。"),
]
CASES = [
    ("旧版读新字段", "保留旧客户端与扩展字段约定", "向合法对象加一个允许的可选项", "原始响应和界面", "原有内容完整保留，未误拒", "移除扩展项复测旧版"),
    ("重复字段", "配置拒绝同名键", "先后写入两个不同分数，再交换顺序", "解析器收到的原始字节", "两个顺序均拒绝，不随末项取值改变", "恢复唯一键后重发"),
    ("真假值冒充整数", "分数只允许整数", "将整数替换成布尔值", "类型错误路径和输出队列", "类型不合格且不发布", "用合法零值查误拒"),
    ("默认值遮缺失", "客户端有补值逻辑", "删去来源字段", "反序列化前后字段集", "补值不能充当原始证据", "关闭补值复跑"),
    ("内容与来源错配", "两份资料各支持不同事实", "只交换引文编号", "独立标注和已交付文本", "指出哪条事实失去支持", "恢复正确配对后重审"),
    ("完整对象遭截断", "响应源能控制结束原因", "对象闭合后返回达到上限", "终态和后续工具记录", "禁止声明完成或据此执行", "恢复正常终态重放相同内容"),
    ("拒绝分支", "准备明确应拒的身份", "返回协议规定的拒绝消息", "客户端呈现和目标端历史", "按拒绝验收，不算正常回答", "切回允许身份验证正常结果"),
    ("丢失原文", "只留已转换字典", "尝试复查重复字段", "采集端保存格式与摘要", "证据不足，不能证明原始键唯一", "恢复受控字节采集并重跑"),
]
SOURCES = [
    ("RFC 8259 §4 · 对象成员", "https://www.rfc-editor.org/rfc/rfc8259.html#section-4", "名称唯一是互操作建议，项目另定重复字段的拒绝策略。"),
    ("Python json · 重复名称", "https://docs.python.org/3/library/json.html#repeated-names-within-an-object", "对照默认保留末值和按键值对处理的差异。"),
    ("python-jsonschema · 校验器实现", "https://github.com/python-jsonschema/jsonschema/blob/main/jsonschema/validators.py", "结构校验取到的是已解码对象，必须在更早处保留重复名称证据。"),
]
FAULTS = {
    "last_wins": ("使用普通字典覆盖前一个同名字段", "duplicate 会被当作分数为 1 的正常答案。"),
    "bool_is_int": ("用宽松的整数继承关系判型", "boolean 的 true 被当成整数并交付。"),
    "skip_finish": ("不读取生成结束原因", "limit 的结构虽完整，仍不应进入输出队列。"),
}
FIXTURES = [
    ["ok", '{"score":1,"source":"d"}', "end"],
    ["duplicate", '{"score":0,"score":1,"source":"d"}', "end"],
    ["boolean", '{"score":true,"source":"d"}', "end"],
    ["wrong", '{"score":1,"source":"e"}', "end"],
    ["limit", '{"score":1,"source":"d"}', "limit"],
]


def simulate(fault):
    def pairs(items):
        if len(dict(items)) < len(items) and fault != "last_wins":
            raise ValueError("重名")
        return dict(items)

    decisions, posted = [], []
    for key, wire, stop in FIXTURES:
        try:
            answer = json.loads(wire, object_pairs_hook=pairs)
            value = answer["score"]
            integer = isinstance(value, int) if fault == "bool_is_int" else type(value) is int
            if stop != "end" and fault != "skip_finish":
                reason = "截断"
            elif not integer:
                reason = "类型"
            elif (value, answer["source"]) != (1, "d"):
                reason = "依据"
            else:
                reason = "交付"
                posted.append([key, value, answer["source"]])
        except ValueError as exc:
            reason = str(exc)
        decisions.append([key, reason])
    return {"version": "contract-2", "wire": [list(x) for x in FIXTURES], "decisions": decisions, "posted": posted}


def assess(raw):
    if raw["version"] != "contract-2" or raw["wire"] != FIXTURES:
        raise ValueError("原文或协议版本无法与审核样本配对")
    oracle = {"ok":"交付", "duplicate":"重名", "boolean":"类型", "wrong":"依据", "limit":"截断"}
    observed = dict(raw["decisions"])
    if observed.keys() != oracle.keys() or len(raw["decisions"]) != len(oracle):
        raise ValueError("缺判定记录或编号重复")
    errors = [f"{key} 应为{reason}，实际为{observed[key]}" for key, reason in oracle.items() if observed[key] != reason]
    if json.dumps(raw["posted"]) != json.dumps([["ok", 1, "d"]]):
        errors.append(f"只可发布 ok 的整数答案，实际出口为 {raw['posted']}")
    return errors

STUDY = (
    "旧客户端应该拒绝所有新字段吗",
    "同一份契约允许增加说明字段 note，仍要求整数 score 和来源 source。对原始对象、带说明、缺来源、分数变成字符串、仅有改名后 points 的五份 JSON，分别运行封闭字段、兼容扩展和自动修补三种读取策略。独立签认前两份应交付。现场替换成仍受支持的客户端构建和实际变更字段，另查展示值。",
    ["读取策略","交付数","误拒数","误收数","全部输入数"],
    "封闭字段会误拒一份合法扩展，自动修补会误收三份不合规对象。只对约定的可选字段开放兼容，必填项继续严格校验。这组样本没有覆盖嵌套字段、值域变化和开放文本质量。",
)


def measure():
    samples = ['{"score":1,"source":"d"}','{"score":1,"source":"d","note":"n"}',
               '{"score":1}','{"score":"1","source":"d"}','{"points":1,"source":"d"}']
    rows = []
    for policy in ("封闭字段","兼容说明","自动修补"):
        shown = set()
        for i,text in enumerate(samples):
            obj = json.loads(text)
            if policy=="自动修补":
                obj["score"] = int(obj.get("score",obj.get("points",0)))
                obj.setdefault("source","default")
            allowed = {"score","source"}
            if policy!="封闭字段":
                allowed.add("note")
            if policy=="自动修补":
                allowed.add("points")
            if set(obj)<=allowed and type(obj.get("score")) is int and obj.get("source"):
                shown.add(i)
        rows.append([policy,len(shown),len({0,1}-shown),len(shown-{0,1}),len(samples)])
    return rows


CASES.append(("兼容策略对照", "已签认可选和必填字段", "用各在用客户端读取同一组新增、缺失与改名对象", "逐客户端交付、误拒及误收清单", "保留合法说明，不能默默补齐必要来源", "还原原始载荷再查展示差异"))
