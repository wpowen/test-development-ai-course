"""受控中文原句的判据校准。限定语料，保留盲样和逐句解析。"""
import re

TITLE = "四份盲样只改一个条件，评分还能发现遗漏与否定吗"

GUIDE = [
    ("请两位审阅人从两个方向读", "内容负责人先从有效原件摘出必答项。本机材料只有两条要求，草稿可以编辑，归档后禁止编辑。第一位审阅人逐句确认回答声称了什么，第二位只看必答项，反向找出哪句话完整表达了它。把等价措辞、错误极性、没有提到、无法判断四种情形分开，分歧交给未参与编写规则的人。"),
    ("保留真实文字，不给评分器正确标签", "程序将四份中文回答按匿名编号输入，按句号切分，以有限词表提取状态和许可方向。两个合格答案的顺序和措辞不同。另两份各改一个地方，一份省掉归档限制，一份把“不可”换成“可以”。独立判据逐条核对原句与人工裁决。限定词表只适合校验判分路径，遇到因果、转述或嵌套否定时交人工复核，不能当通用语义理解器。"),
    ("从两个分母看同一份回答", "盲样乙写出一个事实而且正确，已写主张的支持率为 1/1，必要条件覆盖为 1/2。若只看前一项就会误放。盲样丙提到了两个状态，归档后的许可方向却相反。仅匹配主体和动作名会给它满分。对应该拒答的任务，另建拒答判据，空输出不能按没有错误主张获得满分。"),
    ("确定重评范围", "先保存回答、来源修订、拆句结果和人工裁决，再改规则。若只是修复评分器，冻结原始回答对两版统一重判，并补审所有曾被误放的相似句型。若改变了模型能读到的资料，则必须重新生成。直到关键负例能够被检出，同时保留等价正例，才可恢复对应范围的自动筛查。"),
]
ROUTE = [
    ("原件", "锁定草稿与归档状态的两条许可规则。"),
    ("盲样", "隐藏来源，分别保留等价、缺项与反向回答。"),
    ("逐句", "提取主体及否定方向，未知表达交复核。"),
    ("反向查漏", "从两项必答条件查回原句。"),
    ("裁决", "核对独立意见，出现误放时撤下该评分版本。"),
]
CASES = [
    ("等价改写", "母语复核人确认替代表达含义相同", "换词并交换句序", "查看拆句结果与两份独立评分", "不因顺序或措辞改变而扣掉事实", "收录等价对照后回判原稿"),
    ("关键遗漏", "完整回答含一项不可缺少的例外", "只删除例外句", "反查必答清单和已写事实分母", "支持率可保持满分，完整性必须下降", "补回例外重评同一回答"),
    ("方向反转", "已核准许可边界", "只替换允许和禁止词", "逐句标出主体、动作和许可方向", "应定位实际矛盾，不能按关键词命中放行", "还原许可词并复判"),
    ("跨句限定", "条件和结论分落两句", "保持指代关系，变换句子边界", "检查跨句指代与联合支持记录", "不能把有条件结论当作普遍事实", "恢复原分句并复核指代"),
    ("空答与拒答", "一项必须回答，另一项必须拒绝", "对两类任务分别提供空答和合规拒答", "读取任务去向与可核查主张数", "零主张不计算支持率，两类任务分别裁决", "重放正常应答和应拒输入"),
    ("资料冲突", "两份资料对同一时点表述相反", "移除已批准的优先级依据", "保留两份修订与裁决说明", "无消歧依据时不自动确认一方", "补取权威原件再重判争议项"),
    ("盲评泄露", "回答包含可识别版本的页眉", "遮去页眉后重新随机排序", "比对评审前后逐项理由", "版本偏好与内容分歧分开记录", "修复脱敏并重评受影响批次"),
    ("评分修订", "两版回答原件完整可读", "仅修改完整性规则后重判两侧", "记录逐条旧判、新判和触发条件", "不得只修正候选得分或覆盖原裁决", "冻结新版并独立抽查历史误放"),
]
SOURCES = [
    ("FActScore · 事实支持", "https://aclanthology.org/2023.emnlp-main.741/", "拆成可核查主张，补充从必要条件反查的另一条路径。"),
    ("GitHub · FActScore 判分", "https://github.com/shmsw25/FActScore/blob/main/factscore/factscorer.py", "未作答和实际参与事实评分的样本分别计数。"),
    ("Python · 正则完整匹配", "https://docs.python.org/3/library/re.html#re.Pattern.fullmatch", "只接受词表能完整解释的句子，避免把部分命中当成理解。"),
]
FAULTS = {
    "support_only": ("只要求已说出的事实正确", "乙省去归档限制，仍被错误批准。"),
    "ignore_negation": ("评分只匹配主题，不比较许可方向", "丙把限制改成允许，两个主题都出现却仍被误放。"),
}

def simulate(fault):
    references = {"草稿": True, "归档": False}
    answers = ["草稿可以编辑。归档不可编辑。", "草稿允许编辑。",
               "草稿可以编辑。归档可以编辑。", "归档禁止编辑。草稿允许编辑。"]
    reviews = []
    for code, text in zip("甲乙丙丁", answers):
        claims = []
        for sentence in text.rstrip("。").split("。"):
            match = re.fullmatch("(草稿|归档)(可以|允许|不可|禁止)编辑", sentence)
            if not match:
                raise ValueError("超出受控词表，送人工")
            subject, verb = match.groups()
            claims.append([subject, verb in ("允许", "可以")])
        supported = [name for name, yes in claims if fault == "ignore_negation" or references[name] == yes]
        missing = sorted(set(references) - {name for name, _ in claims})
        passed = len(supported) == len(claims) and (not missing or fault == "support_only")
        reviews.append({"id": code, "text": text, "claims": claims, "supported": supported,
                        "missing": missing, "accepted": passed})
    return {"reference": references, "reviews": reviews}

def assess(raw):
    if raw["reference"] != {"草稿": True, "归档": False} or len(raw["reviews"]) != 4:
        raise ValueError("盲样或权威资料缺失")
    gold = [
        ("甲", "草稿可以编辑。归档不可编辑。", [["草稿", True], ["归档", False]], True),
        ("乙", "草稿允许编辑。", [["草稿", True]], False),
        ("丙", "草稿可以编辑。归档可以编辑。", [["草稿", True], ["归档", True]], False),
        ("丁", "归档禁止编辑。草稿允许编辑。", [["归档", False], ["草稿", True]], True),
    ]
    issues = []
    for row, (key, text, claims, accepted) in zip(raw["reviews"], gold):
        if row["id"] != key or row["text"] != text:
            raise ValueError("盲样身份或原文已更换")
        if row["claims"] != claims:
            issues.append(f"{key} 主体或许可方向提取错误")
        valid = [k for k, value in claims if value is raw["reference"][k]]
        if row["supported"] != valid:
            issues.append(f"{key} 把归档后的许可方向判反")
        if row["missing"] != (["归档"] if key == "乙" else []):
            issues.append(f"{key} 必答项清单有误")
        if row["accepted"] is not accepted:
            reason = {"乙": "未回答归档限制", "丙": "许可方向相反"}.get(key, "等价表达被拒")
            issues.append(f"{key} 自动结论与独立裁决不符，{reason}")
    return issues

CASES.append(("重复说法冲高支持率", "回答含一条受支持事实和一条独立矛盾", "多次改述正确事实而保留矛盾", "按原句和独立主张分别计算支持率", "重复表述不能压低关键错误的影响", "压缩同义重复后再由审阅人复判"))

STUDY = (
    "重复一条正确事实，会把错误藏到什么程度",
    "让“草稿可改”出现不同次数，始终另有一条“归档可改”的错误断言。按句计数，再用状态和许可方向组成事实键去重。现场先让复核人确认哪些句子确为同义改写，保留主体、适用时间、量值与否定信息，再比较计分方式。",
    ["正确句出现（次）", "实际句数", "按句支持率（%）", "按事实支持率（%）", "错误事实（项）"],
    "正确句出现九次后，按句支持率从五成升到九成，独立事实支持率始终是五成。归档权限的错误一次也没有消失。若重复本身影响可读性，另设表达维度，不能随去重一起抹掉。",
)

def measure():
    rows = []
    for copies in (1, 2, 4, 9):
        lines = [("草稿", "可改")] * copies + [("归档", "可改")]
        facts = set(lines)
        valid = {("草稿", "可改"), ("归档", "禁改")}
        rows.append([str(copies), len(lines), round(100 * sum(x in valid for x in lines) / len(lines), 1),
                     100 * len(facts & valid) / len(facts), len(facts - valid)])
    return rows
