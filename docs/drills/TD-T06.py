"""真实执行两套边界断言，逐变体对照新增和丢失的检出。"""

TITLE = "新增断言拦住了上界错误，却让原有下界检查消失"

GUIDE = [
    ("先用独立输入确认偏差真的存在",
     "合成规则允许从 0 开始且小于 8 的整数。评审人事先确认 −1 应拒绝、4 应接受、8 应拒绝。准备两个只改变一个条件的实现，一个把下界放宽到 −1，另一个把上界放宽到包含 8。对每个实现先直接记录三个输入的返回值。若错误实现没有改变目标行为，先查变体是否生效。"),
    ("比较原有组与实际合并组",
     "原有套件覆盖 −1 和 4。生成用例增加输入 8，预期来自已签认的边界。测试发现阶段按注册名组合套件，再逐个执行正确实现、单一变体、恢复实现。每组总计五个阶段。记录实际入选的断言编号、实测值、计算出的预期和比较结果，保留正确与恢复轮。\n\n"
     "原有组能检出一个变体，完整合并组应检出两个。若只运行新用例，无从知道它和原检查能否共存。变体被多个断言识别也只计一次，另有证据才能说明其中哪一项有独立贡献。"),
    ("两种生成缺陷都能通过正确版本",
     "第一种错误把新增用例注册在原下界用例的名称下。运行器实际装载两条断言，仍能检出上界错误，但原下界检查已消失。两组都检出一项，检出的却是不同故障。\n\n"
     "第二种错误用被测实现本身计算新增预期。上界变体把 8 判为有效，预期跟着变成有效，比较永远相等。此时有触发记录却没有检出，应先沿预期生成路径查共同依赖。"),
    ("把运行器状态还原到目标断言",
     "现场保留原始变异报告和独立断言日志。按变体、配置和套件修订连接两边，再核对首个失败的实际值。运行超时、编译异常、初始化崩溃或无关断言提前终止，都不能直接认作目标检出。若目标本身是耗时约束，另需可量测起止点及独立计时断言。"),
    ("变异报告中的空数组与缺字段",
     "读取 Mutation Testing Elements 格式时，先取变体编号、位置和状态，再分别看 coveredBy 与 killedBy。前者对应覆盖该变体的测试，后者标出触发检出的测试。工具未采集覆盖时可以省略字段。没有这份信息就不能推断所有断言都没到达。\n\n"
     "若配置首错即停，检出列表可能只留下第一条失败。要比较两个候选是否具有相同的检出能力，可先分别单跑，再关闭提前停止做合并复核。单跑要保留与合并组一致的输入、装载方式和环境。"),
    ("修好以后再证明归因",
     "修订注册方式后确认两端边界仍被收集。把新增断言临时移除，新增检出理应随之消失，原有能力仍在。再恢复候选并换一批未暴露给生成器的错误验证泛化。任一正确或恢复轮异常时先暂停计分，排除共享数据、缓存与变体残留。"),
]

ROUTE = [
    ("独立证据", "核准三个输入和两种可区分偏差"),
    ("注册", "读取合并后真正装载的断言"),
    ("对照", "各组跑正确实现、逐个变体和恢复"),
    ("比较", "核对预期是否随产品漂移，再求增减集合"),
    ("采纳", "原能力丢失时退回，修复后复跑两组"),
]

CASES = [
    ("确认变体", "已独立确定规则的有效域", "对正确与变异实现分别提交可区分输入", "两版原始结果和激活位置", "至少一项目标行为确实改变", "撤掉变体并确认原值恢复"),
    ("无效变体", "准备不能完成构建的隔离变更", "尝试在受控环境装载", "构建记录与测试启动信息", "构建异常单列，不得计为断言检出", "恢复可构建版本再试"),
    ("同名注册", "已有稳定边界检查", "让候选和旧检查使用相同注册键", "收集清单、注册顺序与命中记录", "旧检查不得静默消失", "改为独立键并交换注册顺序"),
    ("预期同源", "有独立签认值与自动生成预期", "只改变被测计算逻辑", "断言取值来源和实际比较值", "预期不随产品错误同步改变", "替换独立参照后重放故障"),
    ("替身越界", "目标逻辑可接隔离依赖", "把替身前移至待验决策位置", "目标分支到达和替身调用轨迹", "只检验替身时不认定产品偏差已覆盖", "移回依赖边界再测"),
    ("无关失败", "目标检查前还有前置断言", "使前置断言先失败再中止", "首次异常与实际执行断言", "不根据非零退出给目标计分", "修复准备条件并重跑原套件"),
    ("候选贡献", "已核实新增检出", "暂时移除单个新增检查再运行同一变体", "移除前后两组检出集合", "归因与真实增量一致", "恢复检查并重测全部必检偏差"),
    ("恢复污染", "变异实现已被加载", "恢复文件但暂缓刷新运行实例", "实装摘要与正确输入结果", "运行进程未恢复时暂停下一轮", "重载全部实例后再次核实"),
    ("未覆盖项", "有效偏差只能由特定配置触发", "在收集阶段排除该配置", "计划范围与实际达到位置", "非等价变体仍留在有效分母", "启用配置并补两组记录"),
    ("终审泄露", "调试材料和终审材料分开", "检查用于调试的错误是否进入最终报告", "访问记录和变体使用历史", "复用的错误只说明已知问题已修", "更换独立材料后重评"),
]

SOURCES = [
    ("Stryker · 变体状态和指标", "https://stryker-mutator.io/docs/mutation-testing-elements/mutant-states-and-metrics/", "保留工具原判，按预定断言重新核对超时与实际检出。"),
    ("Mutation Testing Elements · 报告结构", "https://github.com/stryker-mutator/mutation-testing-elements/blob/master/packages/report-schema/src/mutation-testing-report-schema.json", "区分到达记录、导致失败的测试与实际完成数。"),
    ("Meta Engineering · 变异引导的测试生成", "https://engineering.fb.com/2025/02/05/security/revolutionizing-software-testing-llm-powered-bug-catchers-meta-ach/", "以未检出的具体行为变化为目标增加测试，另保留未暴露的终审材料。"),
]

FAULTS = {
    "shadow": ("新增用例复用原下界检查的注册键", "合并后仍检出一个故障，但下界检出已经丢失。"),
    "self_reference": ("新增预期也经由被测实现计算", "上界故障令实际和预期同步变化，新增断言无法识别。"),
}


def simulate(fault):
    refs = {"下界": [-1, False], "内部": [4, True], "上界": [8, False]}
    logs = []
    for group in ("原有", "合并"):
        registry = {"left": "下界", "middle": "内部"}
        if group == "合并":
            registry["left" if fault == "shadow" else "right"] = "上界"
        for phase in ["正确", "放宽下界", "恢复甲", "放宽上界", "恢复乙"]:
            def accepts(x):
                low = -1 if phase == "放宽下界" else 0
                high = 9 if phase == "放宽上界" else 8
                return low <= x < high

            control = [accepts(x) for x in (-1, 4, 8)]
            probes = []
            for label in registry.values():
                value, ref = refs[label]
                actual = accepts(value)
                if fault == "self_reference" and label == "上界":
                    ref = accepts(value)
                probes.append({"name": label, "ref": ref, "value": actual, "pass": ref == actual})
            logs.append({"group": group, "phase": phase, "control": control, "probes": probes,
                         "registered": list(registry.values())})
    return {"reference": refs, "rounds": logs}


def assess(raw):
    refs = {"下界": [-1, False], "内部": [4, True], "上界": [8, False]}
    if raw["reference"] != refs or len(raw["rounds"]) != 10:
        raise ValueError("对照轮次或独立参考不完整")
    phases = ["正确", "放宽下界", "恢复甲", "放宽上界", "恢复乙"]
    targets = {"放宽下界": "下界", "放宽上界": "上界"}
    kills = {"原有": set(), "合并": set()}
    issues = []
    for i, row in enumerate(raw["rounds"]):
        group, phase = row["group"], row["phase"]
        if (group, phase) != (["原有", "合并"][i // 5], phases[i % 5]):
            raise ValueError("套件或变体顺序不符")
        control = [phase == "放宽下界", True, phase == "放宽上界"]
        if row["control"] != control or not row["registered"] or row["registered"] != [p["name"] for p in row["probes"]]:
            raise ValueError("变体未按预期激活或执行证据不足")
        for probe in row["probes"]:
            name = probe["name"]
            if probe["value"] is not control[list(refs).index(name)] or probe["pass"] is not (probe["ref"] == probe["value"]):
                raise ValueError("比较原件相互矛盾")
            if probe["ref"] is not refs[name][1]:
                issues.append(f"{group}组{phase}时{name}预期发生漂移")
            elif not probe["pass"] and name == targets.get(phase):
                kills[group].add(name)
    if kills["原有"] != {"下界"}:
        raise ValueError("原有组未复现已知检出")
    for label in sorted(kills["原有"] - kills["合并"]):
        issues.append(f"合并丢失{label}检出，检查注册清单")
    if "上界" not in kills["合并"]:
        issues.append("上界未形成新增检出")
    return issues


STUDY = (
    "每个错误都能检出，为什么还值得多加两个输入",
    "仍以 0 至 7 为合法整数，独立构造五个变体。它们分别多接受 −1、多接受 8、多接受 8 和 9、少接受 4、少接受 4 和 5。每个输入都与正确集合比较，记录每个变体具体在哪些输入失败，再比较已检出变体中失败集合完全相同的无序对。现场需关闭首次失败即停，为每个变体恢复相同初态，并排除原本就失败的断言。",
    ["实际输入", "断言求值（次）", "可检出变体（个）", "检出后仍不可区分（对）"],
    "加入 4 后，三个输入已经检出全部五个变体，却仍有两对错误产生完全相同的失败集合。再测 9 可分开上界放宽一格和两格，测 5 则能分开内部单点和连续缺口。三项检查适合快速拦截，完整五项能提供更细的定位线索，代价是从 15 次比较增加到 25 次。不同失败集合只对这批受控变体有辨识力，不能直接推断真实成因。",
)


def measure():
    from itertools import combinations

    valid = set(range(8))
    versions = [lambda n: -1 <= n < 8, lambda n: 0 <= n <= 8, lambda n: 0 <= n <= 9,
                lambda n: 0 <= n < 8 and n != 4, lambda n: 0 <= n < 8 and n not in (4, 5)]
    rows = []
    for inputs in [(-1, 8), (-1, 8, 4), (-1, 8, 4, 9), (-1, 8, 4, 9, 5)]:
        patterns = []
        comparisons = 0
        for implementation in versions:
            failures = set()
            for value in inputs:
                comparisons += 1
                if implementation(value) != (value in valid):
                    failures.add(value)
            if failures:
                patterns.append(failures)
        indistinguishable = sum(a == b for a, b in combinations(patterns, 2))
        rows.append(["、".join(map(str, inputs)), comparisons, len(patterns), indistinguishable])
    return rows


CASES.append(("同检出数的定位差异", "两种受控偏差都被原边界断言检出，已确认正确实现无失败", "关闭提前停止，增加能分开错误范围的相邻值并逐变体执行", "每个变体的完整失败输入集合及比较次数", "新增断言即使没有多检出变体，也应能独立解释是否改善定位", "恢复原执行策略，保留完整复核路径并重测正确实现"))
SOURCES.append(("pytest · 首次或多次失败后停机", "https://docs.pytest.org/en/stable/how-to/failures.html", "定位试验采集完整失败集合，先排除提前终止造成的观察截断。"))
