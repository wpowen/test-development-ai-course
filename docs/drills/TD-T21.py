"""仅读取内存中的 UTF-8 内容。评分配置是数据。"""
from hashlib import sha256
import json

TITLE = "分数没变，评分文件和逐题结论还能对上吗"
GUIDE = [
    ("从运行号还原三份原件", "复核人从只读登记簿取本次输入、原始输出、评分规则和各自的摘要，另取首轮逐项判定。实验采用紧凑、键名排序的 JSON，再按 UTF-8 计算 SHA-256。归档包字节、解压后的单个文件与重新序列化的对象是不同计算对象。现场先按原字节验证，再解析内容。"),
    ("验证原文件与同名文件的区别", "实验要求三个任务分别返回 A、B、C。评分时剔除首尾空白，保留大小写。原输出依次为带空格的 A、小写 b 和 C，因此只有第一、第三项合格。把规则换成大小写无关的同名文件，第二项也会通过。先查摘要冲突，不能将多出的一项归给模型。"),
    ("用同分反例试逐项复算", "当加载器按导出位置读取标签，却把判定写给另一行编号时，一次失败会移到别的任务。实验将判定编号循环右移，总数仍是 2。复核人按原始任务号连接响应和预期，重建哪一项应失败，避免汇总相等掩盖错位。"),
    ("把重评分和重新生成拆开", "在无生成端连接的干净工作区先完成固定输出重评。若通过后还要重跑生成，才恢复模型修订、输入渲染、知识快照和工具返回。保留随机轮次及波动区间。外部服务无法锁定时，将复现承诺限制在输入重建和原输出重评。"),
    ("原件过期时停止复用", "摘要由独立保管者提供。若文件和登记簿能被同时改写，自洽的摘要无法证实来源。现场复核签发权限、存储保留期和下载日志。失效后先撤销对应结论，恢复原文件或建立新基线，用新运行号重验，并保留原缺证轮。"),
]
ROUTE = [
    ("登记簿", "锁定输入、响应、规则三份字节摘要"),
    ("加载器", "读回实际装载内容，核实字符编码"),
    ("无网重评", "按原始编号重新判定每份输出"),
    ("差异追溯", "先处理摘要冲突，再找错位和漏项"),
    ("生成复验", "仅在原依赖可恢复时另测输出波动"),
]
CASES = [
    ("固定原输出", "原规则和响应可只读获取", "在无网络工作区重评", "保留原始字节、逐题分数和运行号", "无需重新生成便能复算确定性结论", "换空目录由第二人复验"),
    ("规则同名异版", "两个规则文件路径相同而内容不同", "让加载器优先读取新版副本", "比对登记摘要和运行时实际字节", "即使同分也不继承旧结论", "恢复原件并重新取摘要"),
    ("跨平台编码", "原件保留原始换行与编码", "经一次文本转换后再导入", "同时核对字节摘要和解析结果", "定位转换步骤，不能靠解析相同跳过原件校验", "改为按字节复制再复核"),
    ("编号错位", "不同任务分数有正有负", "调换分片顺序并按标识重评", "从任务索引复算失败清单", "顺序变化不应迁移判定", "重建按编号关联后乱序复测"),
    ("丢失单条", "原报告保留全部应评任务", "抽去一个失败响应", "比较原始任务集合和加载记录", "缺项须中止复用，不能缩小分母", "恢复缺失原件后全量重算"),
    ("人工覆盖", "留有原判和最终裁决", "先按自动规则重评再套用有效裁决", "查裁决时间、对象和签认人", "能解释原分与最终分的每项差异", "撤去过期裁决重新签认"),
    ("同名服务切版", "旧模型修订仅能从历史回执读取", "比较当前服务返回的修订", "保存路由、修订及原输入", "原输出可重评，当前生成仅作新基线", "锁定可用修订后重建对照"),
    ("保留期结束", "临时下载已过期，另有受控备份", "用独立账号尝试恢复", "核对访问回执和备份摘要", "只能恢复经授权且完全匹配的材料", "重建受控索引或标明不可复现"),
    ("转存重排", "原响应和摘要登记簿均已封存", "分别给副本增加换行、调整键序、改一个响应值", "在下载边界存原字节摘要，再按任务号重评", "前两项能得到相同对象但不能冒充原件，第三项须定位内容变化", "移除转存副本，用最初下载件重验摘要与逐题结论"),
]
SOURCES = [
    ("GitHub Actions · 制品下载校验", "https://docs.github.com/en/actions/tutorials/store-and-share-data", "摘要不符可只显示警告，验收应独立拦截。"),
    ("Python · hashlib 字节摘要", "https://docs.python.org/3/library/hashlib.html", "先界定摘要对应哪段字节，再决定能否比较。"),
    ("GitHub · MLflow 数据集来源和摘要", "https://github.com/mlflow/mlflow/blob/master/mlflow/data/dataset.py", "数据集标识不能代替本次加载的响应文件和评分文件。"),
]
FAULTS = {
    "fold": ("加载同名但忽略大小写的评分规则", "规则摘要冲突，任务 q 从失败变为合格。"),
    "shift": ("把判定写到前一条任务的编号下", "合格总数不变，但 p 与 q 的逐项结论互换。"),
}


def encode(value):
    return json.dumps(value, sort_keys=True, separators=(",", ":"))


def ledger():
    return {"expected": encode({"p": "A", "q": "B", "r": "C"}),
            "outputs": encode({"p": " A ", "q": "b", "r": "C"}),
            "policy": encode({"case_sensitive": True, "trim": True})}


def simulate(fault):
    files = ledger()
    registry = {k: sha256(v.encode()).hexdigest() for k, v in files.items()}
    if fault == "fold":
        files["policy"] = encode({"case_sensitive": False, "trim": True})
    rule, answers, ref = (json.loads(files[k]) for k in ("policy", "outputs", "expected"))
    def normalize(s):
        if rule["trim"]:
            s = s.strip()
        return s if rule["case_sensitive"] else s.casefold()
    keys = sorted(answers)
    scored = []
    for i, key in enumerate(keys):
        passed = normalize(answers[key]) == normalize(ref[key])
        scored.append({"id": keys[i-1] if fault == "shift" else key, "score": int(passed)})
    return {"version": "frozen-3", "registry": registry, "loaded": files,
            "scored": scored, "sum": sum(x["score"] for x in scored)}


def assess(raw):
    ref = ledger()
    if raw["version"] != "frozen-3" or set(raw["registry"]) != set(ref) or set(raw["loaded"]) != set(ref):
        raise ValueError("登记对象不完整")
    errors = []
    for name, content in ref.items():
        digest = raw["registry"][name]
        if sha256(content.encode()).hexdigest() != digest:
            raise ValueError(f"{name} 登记摘要不属于原运行")
        if sha256(raw["loaded"][name].encode()).hexdigest() != digest:
            errors.append(f"{name} 实际加载字节与登记摘要冲突")
    rows = raw["scored"]
    if (len(rows) != 3 or {x["id"] for x in rows} != {"p", "q", "r"}
            or any(type(x["score"]) is not int or x["score"] not in (0, 1) for x in rows)):
        raise ValueError("逐题判定缺失、重复或无效")
    wanted, outputs = json.loads(ref["expected"]), json.loads(ref["outputs"])
    for x in rows:
        key = x["id"]
        expected = int(outputs[key].strip() == wanted[key])
        if x["score"] != expected:
            errors.append(f"{key} 按原规则应为 {expected}，重评得到 {x['score']}")
    if raw["sum"] != sum(x["score"] for x in rows):
        errors.append("重评总数与逐项不符")
    return errors


STUDY = (
    "内容相同的两份响应能否互换归档",
    "从封存的三题响应导出三个副本。一个仅补行尾换行，一个只把字段倒序写出，最后一个把 q 的小写 b 改成大写。对每个文件先比较原字节的 SHA-256，再用完全相同的解析器按任务号比值和评分。现场应保留原下载件，在隔离副本上重现转存步骤。",
    ["响应文件", "长度（字节）", "原摘要吻合", "解析后相同", "合格（题）"],
    "补换行会多一个字节，倒序甚至保持长度，两者仍是 2 题合格，均无法通过原件校验。改 q 同样没有增加长度，却让 3 题全对。前两项优先追查下载和转存，后一项核查响应来源。若协议另有规范化签名，应按协议另验，保留字节校验结果。这里只比较键唯一、值为字符串的对象。",
)


def measure():
    files = ledger()
    original = files["outputs"]
    data, reference = json.loads(original), json.loads(files["expected"])
    reversed_keys = dict(reversed(list(data.items())))
    samples = [("原文件", original), ("补换行", original + "\n"),
               ("倒置键序", json.dumps(reversed_keys, separators=(",", ":"))),
               ("改变响应值", encode({**data, "q": "B"}))]
    rows = []
    for description, content in samples:
        wire = content.encode("utf-8")
        same = sha256(wire).digest() == sha256(original.encode("utf-8")).digest()
        obj = json.loads(wire)
        rows.append([description, len(wire), "是" if same else "否", "是" if obj == data else "否",
                     sum(obj[k].strip() == value for k, value in reference.items())])
    return rows
