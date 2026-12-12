"""从错序到达的观测中恢复最早偏差，再逐支纠正。"""
from graphlib import TopologicalSorter

TITLE = "汇合点先报错，最早的偏差却分布在两条支路"

GUIDE = [
    ("先定义这次检验的是谁", "这里评估定位程序，给它一份含已知偏差的盲样。对照合格表示定位正确，不能据此说原始任务成功。复核人独立保管分支规则、原始输入与节点依赖。每次重试展开成单独节点，只有真实采用的结果才作为下游输入。"),
    ("两条支路分别多算一份", "左支按 2 的平方应得 4，右支按 3 的平方应得 9。隔离处理器在两侧各多加 1，结果为 5 和 10，汇合后得到 15。三个异常结果中，汇合节点只是忠实相加。日志却先送达汇合节点，再送右支和左支。按到达顺序挑首错会错误归因。"),
    ("证明单点纠正不够", "恢复左支后汇总值仍是 14，单独恢复右支也是 14。两处共同纠正才回到 13。若只沿一条父链向前追，定位会停在一侧。完整定位应保留两个互不依赖的最早偏差，并把汇合结果列为受影响项。"),
    ("从真实轨迹构造可重放副本", "按运行、尝试和交接标识找出实际输入和采用值，区分共享来源与分支间依赖。复制检查点，断开真实写入，用同一份受控响应重放未改动分支。另把原异常交给下游，检查是否违反独立的拒绝或转交规则。"),
    ("哪些证据不足以定责", "依赖断链、存在未记录的共享状态或修改一处后其他输入同时变化时，先修复观测再推断。恢复诊断逻辑后改变日志到达顺序，核对首错集合不变。这里的计算完全确定，模型生成波动和外部状态变化仍需独立控制。"),
]

ROUTE = [
    ("独立规则", "从原始输入算出两侧正确值"),
    ("采集", "保留真实到达顺序和另外记录的依赖"),
    ("节点比对", "沿全部依赖确定没有更早错误的节点"),
    ("分支重放", "分别纠正左右节点，再同时纠正"),
    ("归责", "缺少依赖则补证，多个独立偏差分别交接"),
]

CASES = [
    ("下游最先到达", "原始输入和分支关系齐全", "只让汇合日志先送达", "查日志到达与实际输入依赖", "首错不能随采集顺序变化", "恢复正常送达顺序再比对"),
    ("双支同时出错", "并行分支互不依赖", "在两支分别置入已知偏差", "按节点比较原始输出与独立预期", "保留两个最早偏差，不只留其中一个", "逐支撤障后再同时撤障"),
    ("汇合本身异常", "两个上游都满足输入约束", "仅改变汇合运算", "核对汇合点收到的两份真实值", "应定位汇合逻辑，不误指上游", "还原汇合运算后重放"),
    ("错误互相抵消", "独立支路的结果可互相抵消", "一侧增量和另一侧减量相等", "查各节点原始结果和最终值", "终态相同仍保留两处过程偏差", "分别取消两项扰动观察变化"),
    ("单支修复仍失败", "已知多支存在独立偏差", "从检查点只替换一支输出", "比较重放前后汇合值和另一支输入", "部分改善不能消除另一处故障", "复原副本再换一支纠正"),
    ("无效结果被下游接受", "下游应拒绝不完整输入", "按原始失败副本喂入受控异常", "记录下游采用与拒绝依据", "异常处理失效应与上游错误分列", "恢复正确输入复验正常路径"),
    ("丢失父节点", "原始依赖中有两个父节点", "仅删除一侧原始记录", "查预定依赖和可观察节点差集", "缺边时不能指定唯一根因", "补回原件后重新定位"),
    ("重试记录串轮", "同一逻辑节点跨轮次运行", "对照副本混入旧尝试的返回", "查节点运行号和下游实用版本", "拒绝跨轮归因，旧记录单列", "改回本轮记录并复核定位"),
    ("观测精度不足", "最终值有舍入逻辑，独立保存各支精确值", "对同组异常分别按原始精度和显示精度复算", "查分支偏差、实际汇总及显示结果", "显示相同不能消除已知上游偏差", "恢复原始精度重跑并复验受影响分支"),
]

SOURCES = [
    ("Python · graphlib 依赖排序", "https://docs.python.org/3/library/graphlib.html", "把依赖顺序和日志到达分开，循环依赖须先澄清。"),
    ("LangGraph · 检查点回放", "https://docs.langchain.com/oss/python/langgraph/use-time-travel", "分叉重放时保留原失败状态，逐次改变单个节点。"),
    ("GitHub · OpenTelemetry Trace API", "https://github.com/open-telemetry/opentelemetry-specification/blob/main/specification/trace/api.md", "父子关系以外保留关联操作，再按实际采用值确认依赖。"),
]

FAULTS = {
    "arrival": ("从首条异常日志直接归因", "先到达的汇合记录被误作源头。"),
    "one_parent": ("反查时每个汇合点只保留第一条依赖", "右支也独立偏离，但定位程序只报告左支。"),
}


def simulate(fault):
    inputs = {"左": 2, "右": 3}
    edges = {"左": [], "右": [], "合": ["左", "右"]}
    order = list(TopologicalSorter(edges).static_order())
    expected = {k: n*n for k, n in inputs.items()}
    expected["合"] = sum(expected.values())

    def replay(fixed):
        values = {}
        for key in order:
            if edges[key]:
                values[key] = sum(values[k] for k in edges[key])
            else:
                values[key] = inputs[key]**2 + int(key not in fixed)
        return values

    values = replay([])
    arrival = [[k, values[k]] for k in ("合", "右", "左")]
    bad = [k for k, v in arrival if v != expected[k]]
    pending = bad[:1]
    found = []
    while pending:
        node = pending.pop()
        parents = [k for k in edges[node] if k in bad]
        if fault == "one_parent":
            parents = parents[:1]
        if parents and fault != "arrival":
            pending.extend(parents)
        else:
            found.append(node)
    return {"inputs": inputs, "dependencies": edges, "arrival": arrival, "reported": sorted(found),
            "replays": [[fix, replay(fix)["合"]] for fix in (["左"], ["右"], ["左", "右"])]}


def assess(raw):
    inputs, links, rows = raw["inputs"], raw["dependencies"], raw["arrival"]
    if set(inputs) != {"左", "右"} or set(links) != set(inputs) | {"合"} or set(links["合"]) != set(inputs):
        raise ValueError("汇合依赖未还原")
    if links["左"] or links["右"] or len(rows) != 3 or set(dict(rows)) != set(links):
        raise ValueError("节点缺失或支路不独立")
    values = dict(rows)
    correct = {k: x*x for k, x in inputs.items()}
    first = sorted(k for k in inputs if values[k] != correct[k])
    if not first or values["合"] != sum(values[k] for k in inputs):
        raise ValueError("受控异常或汇合关系未复现")
    errors = []
    if sorted(raw["reported"]) != first:
        errors.append(f"报告 {raw['reported']}，按独立支路应为 {first}")
    if [x[0] for x in raw["replays"]] != [["左"], ["右"], ["左", "右"]]:
        raise ValueError("纠正实验缺行")
    for fixed, total in raw["replays"]:
        wanted = sum(correct[k] if k in fixed else values[k] for k in inputs)
        if total != wanted:
            errors.append(f"纠正 {fixed} 后实得 {total}，应为 {wanted}")
    return errors


STUDY = (
    "只看最后的显示值会漏掉多少组偏差",
    "两条分支各允许注入负 1、0、正 1 个最小计量单位的偏移，穷举九种组合。基线总值为 100，比较逐支原值、汇总原值和量化到最接近的 5 个单位后的显示值。现场应先确认产品的真实舍入规则，再并排读取各环节未经格式化的数值。",
    ["偏移组合（左，右）", "合计偏移（单位）", "汇总原值（单位）", "显示值（单位）", "偏差支路（条）"],
    "九组中八组有支路偏差，两个一正一负的组合在汇总前后彼此抵消。显示结果更是九组都为 100。若合同约束的是分支原值，验收就必须在汇合之前留下可复核的独立记录。"
)


def measure():
    from itertools import product
    rows = []
    for left, right in product((-1, 0, 1), repeat=2):
        total = 100+left+right
        rows.append([f"（{left}，{right}）", left+right, total, round(total/5)*5, int(left != 0)+int(right != 0)])
    return rows
