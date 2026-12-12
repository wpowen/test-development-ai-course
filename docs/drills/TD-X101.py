"""只解析合成 Python 源码，不导入或执行其中任何模块。"""
import ast
import hashlib

TITLE = "两个合法入口之间，是否多了一条绕过公开接口的依赖"

GUIDE = [
    ("以允许引用的入口定义边界", "架构负责人提供组件归属、允许的引用方向和公开入口。先在基线上确认已有例外，再比较新增边。合成源码只有界面、适配层和存储三个模块，允许界面引用适配层，适配层引用存储。界面间接使用存储原本就合法，不能把所有传递可达都判成跨层违规。"),
    ("只读解析，不运行候选代码", "演练用 Python 语法树提取导入，包括别名和从指定模块导入对象。故障轮加一条带别名的直接引用。逐行搜索固定文字会漏掉这种变化。另一轮在存储模块加入对上层的引用，形成闭环，复核时列出能回到自身的实际路径。\n\n现场先比对解析器涵盖的目录、目标语言版本、生成文件和未解析模块清单。配置驱动的装载、条件分支和插件清单需单独检查。静态导入关系不能直接证明运行时必然调用。"),
    ("候选正确与检查对象正确要一起满足", "演练按有序模块名及文件内容计算摘要，模拟检查器读取候选文件与生成报告。若检查器选择基线，报告可能完全正常，却无法证明当前提交。接入时另取工作区实际修订、合并队列生成的候选修订、制品摘要和经验证的构建声明。源码摘要不能替代制品来源证明。"),
    ("检查真正阻止了什么", "在隔离仓库让受控差异触发规则，核对保护目标能否继续。检查被跳过、上游作业失败、合并结果重建时都要重新验证。依赖引入还须从实际解析日志和封装内容独立核对版本、来源与许可证，静态图只回答模块关系。"),
    ("修复时如何选择复测范围", "按反向依赖找出直接和间接受影响的调用端。先恢复公开入口，移除仅为演练添加的内部引用，再验证原有正常路径与已知违规。保留旧版本证据和规则差异，到期例外须重新裁定，不能直接复制到新修订。"),
]
ROUTE = [("候选工作区", "固定模块边界和实际源码摘要"), ("静态解析", "分开比较新增直接引用和传递闭环"), ("规则复核", "列出完整违规路径与未解析范围"), ("合并检查", "版本错配或违规时暂停"), ("复测", "沿反向依赖找受影响调用方")]
CASES = [
    ("公开入口", "正常基线经适配层调用存储", "只修改适配层内部实现", "解析出的直接边与调用方探针", "合法间接使用不误报", "还原实现后核查基线"),
    ("带别名引用", "规则禁止界面直连存储", "向合成源码加带别名导入", "语法树和受检模块名", "目标仍解析为存储", "撤去直接边再复测"),
    ("反向闭环", "三个组件已可依次到达", "让底层反向引用上层", "形成闭环的完整路径", "报告环路，停止合并", "恢复方向并复查环中各节点"),
    ("未解析模块", "可控制搜索根", "暂时移走一个必要解析根", "输入清单和未处理模块数", "缺扫描范围时不判无违规", "恢复路径再生成图"),
    ("动态装载", "插件由配置选择", "只变更获准的合成插件映射", "配置、静态图与独立装载清单", "静态图不变也要查运行时依赖", "还原配置重验"),
    ("基线误用", "当前分支有新增引用", "使报告仅针对旧修订", "实际候选和报告摘要", "即使旧版通过也暂停", "重取合并候选后执行"),
    ("传递包变更", "直接依赖版本不变", "在隔离锁文件中变更间接组件", "解析差异与实际打包清单", "新增来源单独审查", "恢复锁定并复核封装结果"),
    ("检查跳过", "候选需要强制检查", "让上游作业受控中止", "下游状态和目标许可", "没有实检结果不能放行", "恢复任务重新检查"),
    ("例外边界", "例外限定单个模块和期限", "改另一模块并越过失效时间", "例外适用范围与审批原件", "不得自动延伸", "移除临时例外再复验"),
    ("复测影响范围", "一项底层能力被多个入口共用", "按直接引用和传递引用各列复测清单", "反向路径与实际调用登记", "间接受影响入口没有遗漏", "复查动态装载的额外调用方"),
]
SOURCES = [
    ("Python 3.9 · 抽象语法树", "https://docs.python.org/3.9/library/ast.html", "只读提取 Import 与 ImportFrom，明确静态解析覆盖范围。"),
    ("dependency-cruiser · 依赖规则", "https://github.com/sverweij/dependency-cruiser/blob/main/doc/rules-reference.md", "分开检查禁止的直接关系和闭环，不把所有传递路径一律禁止。"),
    ("SLSA 1.2 · 制品验证", "https://slsa.dev/spec/v1.2/verifying-artifacts", "源码检查结果另与构建来源和制品绑定，最终验签交独立验证器。"),
]
FAULTS = {
    "direct_edge": ("界面增加一条带别名的内部引用", "新增 ui 到 store 的禁止边。"),
    "cycle": ("存储模块反向引用界面", "store、ui、adapter 三者形成闭环。"),
    "old_checkout": ("候选已修改，扫描器仍读取旧版工作区", "依赖关系合法，但报告摘要不属于当前候选。"),
}
_BASE = {"ui": "from adapter import read", "adapter": "import store", "store": "value = 0"}


def _digest(files):
    return hashlib.sha256(repr(sorted(files.items())).encode()).hexdigest()


def _edges(files):
    result = []
    for key, text in sorted(files.items()):
        for n in ast.walk(ast.parse(text)):
            if isinstance(n, ast.Import):
                result.extend([[key, x.name] for x in n.names])
            if isinstance(n, ast.ImportFrom):
                result.append([key, n.module])
    return sorted(result)


def simulate(fault):
    candidate = dict(_BASE)
    candidate["store"] = "value = 1"
    if fault == "direct_edge":
        candidate["ui"] += "\nimport store as backing"
    if fault == "cycle":
        candidate["store"] += "\nimport ui"
    selected = _BASE if fault == "old_checkout" else candidate
    return {"policy": "layers-1", "candidate": candidate, "checked": _digest(selected), "graph": _edges(selected)}


def assess(raw):
    files = raw["candidate"]
    if raw["policy"] != "layers-1" or set(files) != set(_BASE) or not raw["graph"]:
        raise ValueError("策略、模块清单或扫描证据不全")
    if any(not isinstance(t, str) or not t or len(t) > 256 for t in files.values()):
        raise ValueError("超出本次合成源码的范围")
    try:
        expected = _edges(files)
    except (SyntaxError, RecursionError) as exc:
        raise ValueError("无法解析静态输入") from exc
    issues = []
    if raw["checked"] != _digest(files) or raw["graph"] != expected:
        issues.append("扫描结果与待合并文件不对应")
    for a, b in expected:
        if [a, b] not in [["ui", "adapter"], ["adapter", "store"]]:
            issues.append(f"禁止的直接依赖 {a} → {b}")
    if all(edge in expected for edge in [["ui", "adapter"], ["adapter", "store"], ["store", "ui"]]):
        issues.append("闭环 ui → adapter → store → ui")
    return issues


STUDY = (
    "只测直接调用方，会遗漏几个间接入口",
    "用反向依赖逐层展开影响范围。除演练中的三个模块，另有 batch 引用 adapter、report 引用 batch、help 独立存在。分别改变底层、适配层和叶子模块。现场用实际依赖快照核对被影响的构建目标与动态插件。",
    ["变更模块", "直接调用方数", "全部上游数", "只看一层会漏掉"],
    "存储变更只有一个直接调用方，但上游共四个，少算了三个。修改界面没有其他静态调用方，仍要验证界面自身。该范围只反映这份静态图的可达性。"
)


def measure():
    graph = _edges(_BASE) + [["batch", "adapter"], ["report", "batch"]]
    rows = []
    for changed in ["store", "adapter", "batch", "ui"]:
        direct = {a for a, b in graph if b == changed}
        found = set(direct)
        while True:
            extra = {a for a, b in graph if b in found} - found
            if not extra:
                break
            found |= extra
        rows.append([changed, len(direct), len(found), len(found - direct)])
    return rows
