import json

TITLE = "总分提高后，把候选留下的半成品交回旧版本"
GUIDE = [
    ("选一批能暴露反转的任务", "在隔离环境冻结五份由独立规则标注的任务。每份材料列出若干修订和是否获准使用，要求返回最新获准修订。稳定版沿用首份获准材料，候选会比较修订号。程序用确定性选择器代替模型，复现版本评审的决策风险，不测真实模型推理。"),
    ("逐题重建变化的方向", "稳定版在多份合法修订并存的 q、r 上失分，得到 3/5。正常候选修复两项，达到 5/5。若候选错误地先取最新再忽略资格，必保任务 p 改用了未获准的内容，仍有 4/5，比稳定版多一项。此时净提升 20 个百分点不足以支持放行。\n\n现场交错运行两版，盲审反转项，按独立来源成对估计区间。这里五个任务是功能对照，不能拿它们作非劣性推断。"),
    ("把切回当成一次跨版本读写", "候选在处理完每项后把修订号保存为检查点。旧读取器需要整数字段 rev，允许附加新字段。演练先用同一份快照验证候选能接收旧数据，再把新产生的检查点交给稳定版实际继续。仅验证新程序能读旧数据，方向正好相反。"),
    ("将格式问题与质量问题分开", "若新写入只保留嵌套字段，候选得分不受影响，旧程序却无法接管任何一项。现场保留真实序列化字节、读回版本、处理进度和下游生效记录。不要用专门为测试转换过的副本替代旧版会实际读取的数据。"),
    ("决定暂停范围", "确认必保退化就停用该候选能力，单换模型、模板或索引重跑反转项。若接管失败，先冻结新增写入，隔离在途任务，用已核验的兼容读写或受控转换恢复。逐笔核对已完成标记，防止重放。撤掉测试数据后再开全新轮次，包含版本回切中断与重启。"),
]
ROUTE = [
    ("独立标注", "固定五份材料和必保任务 p"),
    ("交错执行", "读取两版实际选择的修订"),
    ("逐项反转", "列出新增错误与修复，不用总分抵消"),
    ("交还状态", "旧读取器继续处理候选生成的检查点"),
    ("退出判断", "必保错误停用候选，读取失败先隔离在途数据"),
]
CASES = [
    ("双基线", "两条执行路径已复位", "在两边装载同一稳定包", "读取真实修订、缓存和逐项输出", "先排除环境差异，再比较候选", "修正差异后重复基线"),
    ("新增与修复并存", "已标注必须保持的条件", "用同一批任务交错运行候选和基线", "保留两个方向的逐项反转", "必保失效不能被其他修复抵消", "回切原版并对反转项重新盲审"),
    ("服务别名变化", "部署记录使用别名", "在受控环境切换别名目标", "按时段读取实例实际修订", "不能把两个修订合成一次候选结果", "重新锁版并对照复跑"),
    ("组合影响", "模型与提示同时改变", "固定提示只换模型，再交换提示", "查真实渲染输入与逐题结果", "差异仅随组合出现时限制归因", "恢复原组合复查正常组"),
    ("新写旧读", "有旧程序可读取的历史快照", "让候选继续写入，再让旧程序加载", "保存写出字节和接管游标", "旧程序可正确处理新状态或按预案隔离", "恢复兼容写法再验两个方向"),
    ("合法空值", "旧版对缺值和空集合有不同语义", "分别生成缺值和空状态后切回", "核对旧版实际选择及后续动作", "不能把未完成误作已完成", "修正映射后复测边界"),
    ("已撤权任务", "操作开始后撤销一项访问", "恢复旧包并继续未完成任务", "读回执行端当前授权和目标历史", "回退不能恢复已撤销权限", "隔离旧任务并复验合法对照"),
    ("接管再中断", "候选已有部分结果生效", "切回时中断一次检查点保存并重启", "查原操作号、实际提交和恢复位置", "不漏做未完成项，不重复已生效项", "恢复队列并核清在途状态"),
    ("同源多轮", "少量来源各有多份改写", "平衡顺序重复对照", "按来源记录各轮反转及缺测", "重复生成不扩大独立任务数", "按计划补充独立来源再估计"),
    ("净提升相同的两次评审", "备好多个来自不同来源的配对任务，预先登记必保清单", "在净增量相同的批次分别列旧错新对与旧对新错", "核对独立来源号、两版逐项标签、反转方向和严重度", "保留全部新错项，不能把同一净增量解释为同等可靠或自动放行", "盲审新错，换未参与选版的独立批次复验"),
]
SOURCES = [
    ("Confluent · 兼容性方向", "https://docs.confluent.io/platform/current/schema-registry/fundamentals/schema-evolution.html", "切回时检验旧读取器能否处理新写入，另查语义兼容。"),
    ("GitHub · Schema Registry 兼容检查", "https://github.com/confluentinc/schema-registry/blob/master/client/src/main/java/io/confluent/kafka/schemaregistry/CompatibilityChecker.java", "区分前向、后向与覆盖多个历史修订的检查。"),
    ("statsmodels · 配对列联表", "https://www.statsmodels.org/stable/generated/statsmodels.stats.contingency_tables.mcnemar.html", "保留两个方向的不一致对，按严重性复核。"),
]
FAULTS = {
    "newest": ("候选只按修订号选取，忽略获准条件", "p 误选修订 4，总分仍比稳定版多一项。"),
    "schema": ("候选只写新的嵌套结构", "候选输出全部正确，旧版读不到任何继续处理所需的修订号。"),
}


def tasks():
    return [["p", [[2, True], [4, False]], 2], ["q", [[1, True], [3, True]], 3],
            ["r", [[2, True], [5, True]], 5], ["s", [[6, True]], 6], ["t", [[7, True]], 7]]


def simulate(fault):
    runs, handoff = [], []
    for i, (key, docs, _) in enumerate(tasks()):
        permitted = [n for n, ok in docs if ok]
        selected = max(n for n, ok in docs if ok or fault == "newest")
        pair = [["stable", key, permitted[0]], ["candidate", key, selected]]
        runs.extend(pair if i % 2 == 0 else pair[::-1])
        state = {"selection": {"id": selected}}
        if fault != "schema":
            state["rev"] = selected
        wire = json.dumps(state, sort_keys=True)
        old_reader = json.loads(wire).get("rev", "unreadable")
        handoff.append([key, wire, old_reader])
    return {"version": "bundle-5", "tasks": tasks(), "runs": runs, "handoff": handoff}


def assess(raw):
    if raw["version"] != "bundle-5" or raw["tasks"] != tasks():
        raise ValueError("封存任务或评审包版本不符")
    seen = {(model, key): rev for model, key, rev in raw["runs"]}
    back = {key: (wire, result) for key, wire, result in raw["handoff"]}
    ids = {x[0] for x in tasks()}
    if (len(raw["runs"]) != 10 or len(raw["handoff"]) != 5 or set(back) != ids
            or set(seen) != {(v, k) for v in ("stable", "candidate") for k in ids}):
        raise ValueError("配对或接管记录缺失、重复或版本不符")
    errors, changes = [], []
    for key, docs, ref in tasks():
        base, new = seen["stable", key], seen["candidate", key]
        if base != next(n for n, ok in docs if ok):
            raise ValueError(f"{key} 稳定版未复现")
        changes.append(int(new == ref) - int(base == ref))
        if key == "p" and new != ref:
            errors.append(f"必保 p 应选 {ref}，实际选 {new}")
        wire, result = back[key]
        obj = json.loads(wire)
        if obj["selection"]["id"] != new or obj.get("rev") != new or result != new:
            errors.append(f"{key} 候选选中 {new}，旧读取器接管为 {result}")
    if sum(changes) < 0:
        errors.append(f"候选比稳定版少通过 {-sum(changes)} 项")
    return errors


STUDY = (
    "同样净增六项，通过和退化如何分布",
    "另取 40 组相互独立的配对任务，逐次增加两个方向的反转数，保持候选净增六项。对反转方向等可能的假设，枚举二项分布不超过较小计数的概率，再取双侧精确值。现场按来源先去重，并在查看结果前指定比较和必保项，不能把同一材料的多次输出算成独立对。",
    ["反转总数（对）", "修复（项）", "新增错误（项）", "净增（百分点）", "双侧精确 p 值"],
    "六项全是修复时 p 为 0.03125。八项修复、两项新增错误时净增仍为 15 个百分点，p 已变为 0.109375。后者需要追查两个退化原因，并依据预先约定补充独立样本。这个比较针对两版边际正确率相等的假设，不能替代非劣界限、关键项验收或旧版接管试验。",
)


def measure():
    from math import comb
    rows = []
    for lost in (0, 2, 7, 12):
        gained = lost + 6
        pairs = [(0, 1)]*gained + [(1, 0)]*lost + [(1, 1)]*(40-gained-lost)
        plus = sum(old < new for old, new in pairs)
        minus = sum(old > new for old, new in pairs)
        n = plus + minus
        tail = sum(comb(n, i) for i in range(min(plus, minus)+1)) / (2**n)
        rows.append([str(n), plus, minus, 100*(plus-minus)/len(pairs), round(min(1, 2*tail), 6)])
    return rows
