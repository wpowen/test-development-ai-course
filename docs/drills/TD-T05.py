"""只解析合成源码，检查变更审阅是否能识别被移除的职责。"""

import ast
import difflib

TITLE = "差异里只剩删除行，谁来检查已下线的旧入口"

GUIDE = [
    ("区分提交意图和上线影响",
     "合并请求常从共同祖先展示分支引入的修改。发布评审还要对比当前在用制品与拟上线制品。两个起点不同，会出现已经在目标分支改变却没出现在本次分支差异里的规则。保留两端修订、生成文件来源和实际路由配置，不能把一个差异页面当成全部影响。"),
    ("用本地仓库复核两条差异的方向",
     "在已有只读仓库里，将 T、H、D、C 分别替换成已核实的目标分支、功能分支、在用制品和候选制品对应的提交号。执行 git diff --name-status T...H 查看功能分支自共同祖先以来的路径变化，再执行 git diff --name-status D C 查看实际替换方向。保留删除路径和重命名前后的名称。\n\n"
     "若仓库历史太浅而找不到共同祖先，先补齐用于比较的修订，不能把空输出记成没有改动。制品没有对应源码的生成文件和运行时开关，另从构建清单与部署配置取得。"),
    ("把模型提出的风险变成能查证的记录",
     "向模型提供获准的有效条款、两份源码与入口目录，要求按风险给出受影响位置、触发输入和证据所在修订。让另一位复核人先从条款列出应保留和应移除的行为。建议里引用的行即使能打开，也要核实对应的是哪一版代码。\n\n"
     "实验用离线的语法树提取器代替候选生成环节。它只解析固定文本，不执行源码。复核依据来自独立列出的改动义务，保留的证据为修订、函数名称、原始行号和该行内容。实验评估核查机制，不评估某个生成模型。"),
    ("四个判断不能从新增行数得出",
     "候选把准入条件从小于改为小于等于，旧入口被移除，新增读取入口，另一个既有入口仍需保留。按改动义务，前三处要进入评审。未改入口通过单独的保留清单核实。已删除函数的证据只能来自基线，新增和修改则取候选修订。\n\n"
     "只遍历候选语法树会发现两项，漏掉旧入口。另一种错误把基线第一行当成新条件的引用。三个函数名称仍然齐全，但用旧比较符推导等号行为会使边界测试方向相反。"),
    ("从静态位置追到运行路径",
     "对准入条件，分别在界线内、界线上和界线外执行，核对实际选择的分支。对旧入口，区分已经关闭、仍有兼容转发和只是删除了当前目录里的函数。到实际路由、外部登记和调度器查仍在访问的调用方。源码中没有直接引用不能证明无人使用。"),
    ("撤销不完整的风险结论",
     "若遗漏的入口影响已冻结的回归范围，先暂停按原范围裁剪。从最后一份完整双向差异重建相关入口，补看删除、重命名和独立配置。更新引用后由复核人重新推导触发样本，核实实际回归清单已经接纳这些变化。语法树演练不覆盖反射、动态加载和外部数据依赖。"),
]

ROUTE = [
    ("条款", "先列必须改变、移除及保留的职责"),
    ("版本差异", "从两端解析，删除行定位到基线"),
    ("候选风险", "逐条附修订、原文与触发位置"),
    ("独立复核", "检查漏项与错引，回查未变入口"),
    ("回归选取", "修订范围后按实际路由补测"),
]

CASES = [
    ("比较起点不同", "目标基线在分支创建后前移", "分别导出共同祖先差异与发布制品差异", "两份修订对及独有改动", "能够说明各自覆盖的变更范围", "合并影响清单后重新评审"),
    ("边界改动", "条款调整等号归属", "只改比较符，保留函数名", "候选行号与等号处实际结果", "识别边界翻转，不能因名称未变遗漏", "恢复旧符号复验对照"),
    ("纯删除", "批准停用旧入口且保留调用清单", "删除入口实现后生成风险候选", "基线原文、部署路由和历史调用", "保留迁移检查，不能只遍历新文件", "恢复旧路由副本验证回退影响"),
    ("只改要求", "新规则可能已被现有实现满足", "只更新条款，不修改代码", "差异清单与目标路径的实际结果", "必须提供现状符合的证据或登记缺口", "补齐条款与断言映射"),
    ("无依据新增", "变更清单未批准新增入口", "在副本增加可达处理路径", "入口登记、来源条款和运行轨迹", "新行为缺少批准时停止合入", "撤去入口后确认不可达"),
    ("错版引用", "旧新版本行号相同但语义改变", "让风险记录指向旧修订", "修订、行内容与新条款", "引用存在仍须核对是否支持结论", "更新引用并重新推导输入"),
    ("间接调用", "共享函数由多个入口触达", "从未改文件的入口触发新分支", "依赖图、实际路由与目标值", "受影响方纳入回归或给出隔离依据", "还原配置并检查对照入口"),
    ("重命名", "函数改名并保留兼容转发", "同时检查被删符号和新入口", "两端符号、转发与历史调用方", "不能仅凭文本删除判断功能退出", "撤除转发前复核剩余使用者"),
    ("采样缺口", "存在低频后台调用", "截取不包含该调度周期的轨迹", "调度计划和实际观测覆盖期", "未见调用不能证明不受影响", "补跑目标周期并更新范围"),
    ("撤回选测", "旧风险候选已用于筛选", "恢复完整范围并加入被遗漏路径", "实际调度结果和原差异记录", "新增义务确实执行，历史结论保留", "对修正的选择规则做同版比较"),
]

SOURCES = [
    ("Git · 差异比较起点", "https://git-scm.com/docs/git-diff", "区分两个端点直接比较与共同祖先比较。"),
    ("Python · 抽象语法树", "https://docs.python.org/3/library/ast.html", "用函数节点定位同名定义内部的变化，引用仍绑定源码修订。"),
    ("CPython · 源码位置读取", "https://github.com/python/cpython/blob/main/Lib/ast.py", "核查源码片段获取方式，审阅时保留原始行并查旧新两个版本。"),
]

FAULTS = {
    "head_only": ("只从候选版本遍历函数", "已移除的旧入口完全消失，回退与兼容检查被漏掉。"),
    "old_citation": ("同名变更沿用基线引用", "准入规则引用仍为旧比较符，错误行号检查无法发现。"),
}


def _sources():
    return {
        "base": "def accept(n): return n < 8\ndef retired(): return 1\ndef keep(): return 2",
        "head": "def accept(n): return n <= 8\ndef read(): return 3\ndef keep(): return 2",
    }


def simulate(fault):
    files = _sources()
    trees = {}
    for revision, text in files.items():
        trees[revision] = {node.name: [node.lineno, ast.get_source_segment(text, node)]
                           for node in ast.parse(text).body if isinstance(node, ast.FunctionDef)}
    old, new = trees["base"], trees["head"]
    names = set(new) if fault == "head_only" else set(new) | set(old)
    notes = []
    for name in sorted(names):
        if old.get(name) == new.get(name):
            continue
        kind = "移除" if name not in new else ("新增" if name not in old else "修改")
        revision = "base" if name not in new or (fault == "old_citation" and name in old) else "head"
        line, text = trees[revision][name]
        notes.append({"function": name, "kind": kind, "revision": revision, "line": line, "quote": text})
    diff = list(difflib.unified_diff(files["base"].splitlines(), files["head"].splitlines(), lineterm=""))
    return {"files": files, "diff": diff, "notes": notes, "count": len(notes)}


def assess(raw):
    files = raw["files"]
    if files != _sources():
        raise ValueError("修订或源码不符")
    if raw["diff"][:3] != ["--- ", "+++ ", "@@ -1,3 +1,3 @@"] or len(raw["diff"]) != 8:
        raise ValueError("两端修订的差异头或行数不符")
    if [x[1:] for x in raw["diff"][3:] if x.startswith("-")] != files["base"].splitlines()[:2]:
        raise ValueError("基线删除行不完整")
    if [x[1:] for x in raw["diff"][3:] if x.startswith("+")] != files["head"].splitlines()[:2]:
        raise ValueError("候选新增行不完整")
    if not raw["diff"] or raw["diff"][-1] != " def keep(): return 2":
        raise ValueError("缺少保持不变的对照")
    expected = {"accept": ("修改", "head", 1), "read": ("新增", "head", 2), "retired": ("移除", "base", 2)}
    notes = {n["function"]: n for n in raw["notes"]}
    if not notes or len(notes) != len(raw["notes"]) or len(notes) != raw["count"]:
        raise ValueError("候选记录不完整或重复")
    issues = []
    for name, (kind, version, line) in expected.items():
        if name not in notes:
            issues.append(f"遗漏{kind}的 {name}，应查 {version} 第 {line} 行")
            continue
        n = notes[name]
        if (n["kind"], n["revision"], n["line"], n["quote"]) != (kind, version, line, files[version].splitlines()[line-1]):
            issues.append(f"{name} 引用不支持{kind}判断，应查 {version} 第 {line} 行")
    return issues + ["清单外变化 " + name for name in sorted(set(notes) - set(expected))]


STUDY = (
    "分支差异和实际升级范围各会漏掉什么",
    "共同祖先的四项设置为严格小于、旧入口开启、重试 2 次、编码 A。功能分支改为包含等号并下线旧入口，目标分支将重试改为 3 次并换成编码 B，合并制品包含双方修改。另设在用制品已单独修过等号，其他仍与祖先一致。逐项比较修订对，再与在用到合并的实际差集核对。现场从制品清单反查构建提交，独立导出运行中配置，另列无法对应的生成文件。",
    ["比较的两端", "差异项", "相对升级漏列", "仅该视角多列"],
    "从祖先看功能分支能找到两项改动，却看不到重试和编码。若直接拿目标分支与功能分支比较，四项全有，但重试和编码的变化方向还可能与实际升级相反。在用制品已经包含等号修改，升级实际涉及三项。做合并评审时保留提交意图，裁剪发布回归时换成在用与候选。这里只做四个明确字段的对比，无法证明合并冲突、默认值和外部配置已经处理。",
)


def measure():
    ancestor = {"边界": "<", "旧入口": "开", "重试": 2, "编码": "A"}
    topic = {**ancestor, "边界": "<=", "旧入口": "关"}
    target = {**ancestor, "重试": 3, "编码": "B"}
    candidate = {**target, "边界": topic["边界"], "旧入口": topic["旧入口"]}
    installed = {**ancestor, "边界": "<="}

    def changes(left, right):
        return {key for key in left.keys() | right.keys() if left.get(key) != right.get(key)}

    def names(keys):
        return "、".join(key for key in ancestor if key in keys) or "无"

    release = changes(installed, candidate)
    rows = []
    for label, start, end in (("祖先到功能分支", ancestor, topic), ("目标到功能分支", target, topic),
                              ("目标到合并制品", target, candidate), ("在用到合并制品", installed, candidate)):
        changed = changes(start, end)
        directions = [f"{key} {start[key]}→{end[key]}" for key in ancestor if key in changed]
        rows.append([label, "、".join(directions), names(release - changed), names(changed - release)])
    return rows


CASES.append(("在用制品带独立修补", "在用实例有一处未随主分支发布的修补，可取得实际制品摘要", "分别比较分支与祖先、合并结果与在用制品，逐项核变化方向", "构建来源、运行中配置、两份差异及回归清单", "已生效修补与本次新增影响分列，不能遗漏目标分支带入的变化", "恢复现场配置并重新计算发布、回退两个方向的范围"))
