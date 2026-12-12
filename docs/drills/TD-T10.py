"""两路文本检索、倒数排名融合与证据装配。"""
from collections import defaultdict

TITLE = "首条命中没有变化，例外条款却在两处消失"

GUIDE = [
    ("按原件标记必要条件", "先让内容复核人写出能决定答案的最小事实集合，给每条事实标上修订和原文范围。几种说法都能独立作答时列为同一组。主规则和例外必须同时成立时分成两组。换了切片策略，先用原文位置重建对应关系。否则新的片段编号会让旧标注看起来全部失效。\n\n实验用三个已分词片段，A 给出归档期限，C 给出冻结例外，B 只是相关背景。问题含“保留”和“期限”。标题、正文各用命中的不同词数排序，同分按编号排列。空格用于明确分词边界，现场替换成检索端实际分析后的词项。"),
    ("把两路名次接到同一张表", "标题检出 A、B，正文检出 C、A。每路从第一名开始，按 1 ÷（名次加 2）给分再相加。因此 A 得 1/3 加 1/4，C 得 1/3，B 得 1/4。前两名应为 A、C。常数 2 是便于手算的实验选值，分路候选数、融合保留数和这个常数要分别记录。\n\n现场先固定索引代次、查询改写、授权和排序规则。让检索工程师分别导出每路裁剪前后的原始名次，保留过滤原因。向量检索可另取同一语料上的精确近邻结果，区分近似搜索漏检和文本本身不相关。"),
    ("看首名倒数会漏掉什么", "正文若把整段当作单个词，标题仍能找出 A、B。首个相关结果始终是第一名，名次倒数保持 1。但按必需出处 A、C 复算，前两位的召回从 2/2 变成 1/2。先查分词与索引字段，再考虑增加候选深度。未命中任何词项时，单纯放大窗口不会让正文结果回来。"),
    ("截断线后还有一层预算", "A 与 C 各占三个分词位置。装配按名次逐段放入，余量容不下整段就跳过。总预算从六个位置减到五个，前两位仍齐全，模型却只收到 A。核查最终发出内容，不能拿入选列表充当输入。实际分词还要计入消息包装和出处标记，保留完整条件往往比塞进更多段落更重要。"),
    ("恢复原路，再判断能否推广", "确认关键限定缺失时先停止该路径的确定性回答，保留可用的原文查询。恢复已审分词配置或装配规则，在相同查询上逐级比对，再跑同义问法、边界预算和无权对照。增加候选或上下文的修复要重新核对尾部时延与费用。没有完整授权快照时先补证，不把合法过滤归成检索退化。"),
]
ROUTE = [
    ("原件", "按查询时点确认 A 和 C 同时有效。"),
    ("分路", "标题与正文各留原排名，空路先查分词。"),
    ("融合", "复算各路贡献，确认 C 能进入前两位。"),
    ("装配", "查剩余空间，追到实际送出的原文。"),
    ("复测", "缺限定时暂停确定性回答，修复后核查两路和最终输入。"),
]
CASES = [
    ("生效修订", "原件存在相邻两次修订且有生效记录", "分别在切换前后以同一身份检索", "从原件库和候选列表读取修订与时点", "只把当时有效的出处计入相关集", "还原测试时钟，重新验证当前修订"),
    ("分词改变", "冻结标题与正文索引，保存已审词项", "只改变正文分析方式，重建隔离索引", "逐词对照查询端与建库端分析结果", "必要出处消失能追到具体字段和缺失词项", "恢复分析器后重建并跑原问题"),
    ("近似召回", "同一批向量可在隔离副本上精确计算", "保持距离定义不变，分别执行精确和近似检索", "读取近邻编号、距离与并列名次", "按约定并列规则核算差集，单列近似漏检", "恢复搜索参数并复测漏检查询"),
    ("融合截断", "一项必需条件只由一路命中", "把该路窗口分别截在目标名次之前和之后", "从融合器读取实际候选与分数贡献", "未进入窗口的片段无法贡献名次分", "恢复原窗口并检查共享检索路径"),
    ("重复占位", "相同原文有多份切片，另有单独例外", "增加相邻重复片段，保持最终深度不变", "对照原文范围、排名和去重时点", "同一出处不能代替另一项必要条件", "撤去重复副本并复测混合查询"),
    ("整段预算", "已记录所有输入片段和实际词元数", "将余量调整到刚够及刚少一个词元", "从最终消息读回条件与装配拒绝原因", "保留完整条件或按约定降级，禁止留下误导性半句", "恢复预算并验证长短输入"),
    ("过滤对照", "同题有获准和未获准主体", "同一索引下交错请求两种身份", "核对授权快照、筛除记录与出站片段", "受限资料不能进入未授权上下文，授权侧仍可命中", "清除隔离会话并复测缓存命中"),
    ("标注遗漏", "候选版返回从未标注的新出处", "隐藏来源版本后交独立人员补审", "记录原件定位、支持范围与争议", "未审条目不能直接判无关，两版用同一新标注重算", "封存新标注，保留旧结果适用范围"),
    ("回退后混用", "旧索引和新装配器曾并存", "在隔离副本切回原组合并触发缓存刷新", "按实例核对索引、片段编号及最终消息", "恢复后读到正确修订且必要组齐备", "撤下过期副本，复测原查询和相邻条件"),
]
SOURCES = [
    ("Elastic · RRF 检索器", "https://www.elastic.co/guide/en/elasticsearch/reference/current/rrf.html", "保留每路窗口和最终截断深度，分开定位窗口外与融合后掉出的结果。"),
    ("Microsoft Learn · 混合检索排名", "https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking", "用各路名次复算倒数贡献，不把原始词频分数直接相加。"),
    ("GitHub · NIST trec_eval 首个相关项的名次倒数", "https://github.com/usnistgov/trec_eval/blob/main/m_recip_rank.c", "首个相关项只能反映首次命中，必要条件齐备性另查。"),
]
FAULTS = {
    "whole_body": ("正文索引不再按空格分词", "正文通路无命中，标题仍找到 A。C 在融合前就已丢失。"),
    "short_context": ("把装配容量从六个分词位置降到五个", "排序保留 A、C，但装入 A 后只余两个位置，C 无法进入请求。"),
}

def simulate(fault):
    docs = [
        {"id": "A", "title": "保留 期限", "body": "归档 期限 三十日"},
        {"id": "B", "title": "保留", "body": "查询 操作 指南"},
        {"id": "C", "title": "冻结", "body": "保留 期限 冻结例外"},
    ]
    query = "保留 期限"
    streams, scores = [], defaultdict(float)
    for field in ("title", "body"):
        hits = []
        for doc in docs:
            value = doc[field]
            terms = [value] if fault == "whole_body" and field == "body" else value.split()
            count = len(set(query.split()).intersection(terms))
            if count:
                hits.append((-count, doc["id"]))
        order = [key for _, key in sorted(hits)]
        streams.append({"field": field, "order": order})
        for pos, key in enumerate(order, start=1):
            scores[key] += 1 / (2 + pos)
    top = sorted(scores, key=lambda key: (-scores[key], key))[:2]
    limit = 5 if fault == "short_context" else 6
    sent = []
    for key in top:
        body = next(d["body"] for d in docs if d["id"] == key)
        if len(sent) + len(body.split()) <= limit:
            sent.extend(body.split())
    return {"query": query, "docs": docs, "streams": streams, "top": top,
            "limit": limit, "sent": sent}

def assess(raw):
    if raw["query"] != "保留 期限" or len(raw["docs"]) != 3:
        raise ValueError("原问题或原件不完整")
    parts = {d["id"]: (d["title"], d["body"]) for d in raw["docs"]}
    if parts != {"A": ("保留 期限", "归档 期限 三十日"), "B": ("保留", "查询 操作 指南"),
                 "C": ("冻结", "保留 期限 冻结例外")}:
        raise ValueError("原件与标注批次不符")
    order = {x["field"]: x["order"] for x in raw["streams"]}
    if len(raw["streams"]) != 2 or set(order) != {"title", "body"}:
        raise ValueError("缺少分路导出")
    issues = []
    for field, expected in (("title", ["A", "B"]), ("body", ["C", "A"])):
        if order[field] != expected:
            issues.append(f"{field} 原排名应为 {expected}，实为 {order[field]}")
    if raw["top"] != ["A", "C"]:
        issues.append(f"前两位为 {raw['top']}，未按名次贡献保留 A、C")
    if raw["sent"] != "归档 期限 三十日 保留 期限 冻结例外".split():
        for key in ("A", "C"):
            if parts[key][1] not in " ".join(raw["sent"]):
                stage = "入选后装配丢失" if key in raw["top"] else "排序前后未入选"
                issues.append(f"{key} {stage}，装配容量 {raw['limit']}，实发 {len(raw['sent'])} 个词")
        issues.append(f"最终请求原文或次序不符，收到 {raw['sent']}")
    if len(raw["sent"]) > raw["limit"]:
        issues.append("实发词数超过标明的装配预算")
    return issues

CASES.append(("跨段切分", "同一条必要关系跨越切片边界", "固定切片长度，逐档改变相邻片段重叠量", "核对可完整定位的关系数和实际入库词元总量", "按必需条件而非仅按词项命中选择切分方案", "重建候选索引，复核重复片段占位与权限"))

STUDY = (
    "增加切片重叠，能否保住跨边界的限定关系",
    "原件含十二个编号词元，两个必要关系分别跨第 4 至 5 位和第 8 至 9 位。按每片四词切分，逐档增加重叠，最后一片到达原文末尾就停止。现场从已审原件抽取需要同段展示的主体与限定，逐个核对覆盖，汇总重复入库开销。",
    ["重叠（词元）", "片段（个）", "写入（词元）", "完整关系（组）", "额外写入（词元）"],
    "零重叠时两组关系都被拆开。重叠一个位置便能保全这两组，写入从十二个词元增加到十五个。重叠三个位置要写入三十六个词元，关系覆盖没有继续提高。换一种分词或更长的必要关系时要重新取样，这张表也没有测量检索排名。",
)

def measure():
    tokens = list(range(1, 13))
    rows = []
    for overlap in range(4):
        chunks = []
        for start in range(0, len(tokens), 4 - overlap):
            chunks.append(tokens[start:start+4])
            if start + 4 >= len(tokens):
                break
        total = sum(map(len, chunks))
        complete = sum(any(pair.issubset(c) for c in chunks) for pair in ({4,5}, {8,9}))
        rows.append([str(overlap), len(chunks), total, complete, total - len(tokens)])
    return rows
