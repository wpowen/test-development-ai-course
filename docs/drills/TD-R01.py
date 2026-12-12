"""离线读取同一批测试事件，检查升级时导出语义能否保留。"""
import json

TITLE = "升级报告解析器后，哪些任务从应测清单消失了"

GUIDE = [
    ("先决定靠哪几列作判断", "从有权管理流水线的人取到实际部署版本、启用参数和状态映射。冻结一份独立计划，逐项写明首轮、重试恢复、被跳过和未启动应如何处理。若只需回看最终成功，保留的字段较少。若要衡量稳定性或验证必测项，必须能恢复每次尝试和没有产生事件的任务。"),
    ("从运行事件重建结果", "合成计划要求执行 A 至 E。A 首次通过，B 失败后通过，C 连续失败，D 被跳过，E 没有执行事件。保留六条事件和完整五项清单。首次通过只有 A，最终通过有 A、B，不能把五项都算进实际首跑。\n\n旧版事件和新版报表按同一规则离线比较。只保留最后结果后，B 看起来首次成功。直接按已导出的名称建分母时，E 从报告消失。两种损失发生的位置不同，分别核对原始文件和汇总操作。"),
    ("现场做一次断开平台的复算", "在有权限的实例上用隔离任务导出逐次记录、退出状态和汇总。先断开托管连接，再由另一人在空目录还原。对照真实版本对应的文档和源代码，区分所有尝试与单次结果。若导出器根本不提供所需字段，保留上游采集或限制报告用途。"),
    ("升级失败后的回退成本", "留存升级前的只读原件及其解释程序。若仅解析规则变化，用相同事件重新汇总即可。若重试次数、分片或停止条件改变，须恢复执行配置并重跑。在确认历史与新增结果可比之前，暂停跨版本趋势和依赖旧口径的自动审批。"),
]
ROUTE = [("计划", "封存五个任务，保留未启动项"), ("执行事件", "按任务与尝试序号还原过程"), ("离线解析", "比较首跑和终态，缺失单列"), ("工具选择", "证据不可回收时保留原采集方式")]
CASES = [
    ("首次通过", "任务无重试", "从新旧导出取同一条记录", "首轮事件和最终结果", "均归为首次通过", "切换解析器复算"),
    ("重跑恢复", "首轮有明确断言失败", "第二次返回通过", "每次尝试号与原始结果", "首次失败仍可还原", "另跑持续失败检查分类"),
    ("执行中断", "启动后无终态", "模拟导出突然停止", "事件结束位置与运行退出码", "不能当作正常跳过", "补采终态或重新执行"),
    ("未收集任务", "计划里存在未触发用例", "只导出其余项", "计划与实跑差集", "遗漏保留在计划分母", "恢复收集条件后重跑"),
    ("主动跳过", "运行器允许标记跳过", "按配置排除一项", "跳过原因和批准范围", "与从未收集区分", "撤销跳过配置再测"),
    ("预期失败", "有已批准的特殊状态", "让目标意外通过", "预期值和实际退出结果", "按当前策略显式处理意外通过", "清除临时状态再测"),
    ("同名分片", "不同配置共用测试名", "同时产生异向结果", "完整配置键和任务汇总", "保留两种结果", "反转导出顺序重算"),
    ("脱离平台", "保留可转移的脱敏原件", "在空工作目录撤去服务连接", "本地复算和缺字段清单", "必需历史可还原或明确受限", "恢复原采集补齐缺口"),
    ("保留策略", "同一运行含多次尝试", "按全量、末次、仅成功分别导出", "可还原首轮数及导出行数", "截断的历史不冒充完整证据", "恢复全量后校准趋势"),
]
SOURCES = [
    ("Playwright · TestCase.outcome", "https://playwright.dev/docs/api/class-testcase#test-case-outcome", "汇总结果和单次状态分开定义，检查重试恢复的分类。"),
    ("Playwright · 测试对象实现", "https://github.com/microsoft/playwright/blob/main/packages/playwright/src/common/test.ts", "沿结果数组核对汇总入口，接入时锁定所装版本。"),
    ("Playwright · TestResult.retry", "https://playwright.dev/docs/api/class-testresult#test-result-retry", "从单次结果恢复原始尝试序号。将工具重试编号映射为演练中的首次和后续尝试。"),
]
FAULTS = {
    "overwrite": ("汇总时只保留最后一次结果", "B 由重试恢复误计为首次成功，C 失去一次失败。"),
    "observed_only": ("只按收到的事件建立任务清单", "未收集的 E 不在最终报告之中。"),
}
_PLAN = ["A", "B", "C", "D", "E"]
_EVENTS = [["A", 1, "pass"], ["B", 1, "fail"], ["B", 2, "pass"], ["C", 1, "fail"], ["C", 2, "fail"], ["D", 1, "skip"]]


def simulate(fault):
    wire = [json.dumps(row) for row in _EVENTS]
    groups = {} if fault == "observed_only" else {k: [] for k in _PLAN}
    for line in wire:
        key, n, state = json.loads(line)
        groups.setdefault(key, []).append([n, state])
        if fault == "overwrite":
            groups[key] = groups[key][-1:]
    rows = [[key, len(group), group[0][1] if group else "absent",
             group[-1][1] if group else "absent"] for key, group in groups.items()]
    return {"version": "events-1", "planned": _PLAN, "wire": wire, "rows": rows}


def assess(raw):
    if raw["version"] != "events-1" or raw["planned"] != _PLAN or [json.loads(x) for x in raw["wire"]] != _EVENTS:
        raise ValueError("输入与封存的事件或计划不符")
    if not raw["rows"]:
        raise ValueError("没有导出结果")
    expected = [["A", 1, "pass", "pass"], ["B", 2, "fail", "pass"], ["C", 2, "fail", "fail"],
                ["D", 1, "skip", "skip"], ["E", 0, "absent", "absent"]]
    issues = []
    for row in expected:
        seen = [x for x in raw["rows"] if x[0] == row[0]]
        if seen != [row]:
            issues.append(f"{row[0]} 应保留 {row[1:]}，实报 {seen}")
    if len(raw["rows"]) != len(expected):
        issues.append("报表任务数与计划不同")
    return issues


STUDY = (
    "用更少的导出记录，能还原多少次首轮执行",
    "同一份事件按全量、各任务末次、仅通过三种策略导出。按任务和原始尝试号计算能查到首轮且实际执行过的任务数，不把跳过当执行。现场在隔离样本上核对原件，并把行数换成实际存储字节评估费用。",
    ["保留方式", "导出行数", "可核首轮任务数", "可核首轮失败数"],
    "全量六行可以核实三项首轮，其中两项失败。末次四行和仅通过两行都只能核实 A 的首轮，均无法复原首轮失败。若稳定性需要可追溯，先保留失败时的原始事件，再评估压缩。行数不能直接代替存储费用。"
)


def measure():
    latest = {k: n for k, n, _ in _EVENTS}
    table = []
    for label, subset in [("全部", _EVENTS), ("末次", [v for v in _EVENTS if v[1] == latest[v[0]]]),
                          ("仅通过", [v for v in _EVENTS if v[2] == "pass"])]:
        first = [state for _, n, state in subset if n == 1 and state != "skip"]
        table.append([label, len(subset), len(first), first.count("fail")])
    return table
