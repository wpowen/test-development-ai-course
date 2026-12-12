"""用十进制累加器与有理数参考值交叉检查验收断言。"""

from decimal import Decimal, ROUND_HALF_EVEN, localcontext
from fractions import Fraction

TITLE = "偏差只有一格，换一种比较函数为什么就通过了"

GUIDE = [
    ("先把误差用在哪一步写清楚",
     "同一批读数经过归一化、求和、舍入和比较，每一步都可能改变结论。先向规则负责人确认输入的最小单位、什么时候截取精度、正负中点如何处理。再查验收规则究竟要求接近一个已知参考值，还是判断两次地位相同的测量是否接近。两种问题用的误差基数可能不同。\n\n"
     "实验选用十进制读数。约定先求和，保留两位小数，中点取相邻的偶数格。误差恰好落在限值上仍算合格。相对误差以参考值绝对值为基数，与绝对容差取较宽的一项。参数只为暴露差异，生产项目应从误差分配或已签认的精度要求取得。"),
    ("让两套计算真正走不同的路",
     "被测断言使用十进制运算。独立复核器把输入文本直接读成分数，用商和余数判断离哪一格更近。正中点先看商的奇偶，再还原符号。若两边先把原数转成同一个浮点值，就可能在分流前已经丢失关键信息。\n\n"
     "现场从进入计算前的原始记录取值，绕开被测格式化函数。另一端读取与执行器相同的断言日志，至少保留目标值、实测值、采用的容差和比较结果。仅有四舍五入后的展示值时，不能推断偏差出在哪一步。"),
    ("用两条读数定位第一次精度损失",
     "合成读数各为 0.005，先求和得到 0.010，保留两位得到 0.01。若逐项先舍入，两次都落在偶数格 0.00，合计仍为零。两轮实测输出始终是 0.01，改变的是断言计算的预期。此时先修复测试，不能要求产品去匹配错误参照。\n\n"
     "另留负数中点测试。−1.235 应落在 −1.24。只用正样本，无法排除实现总朝一个方向截断。用零附近的绝对容差对照，防止修正相对误差时把零点验收一并改坏。"),
    ("已知错误也必须按预定方式失败",
     "参考值 100，实测值 111，相差 11。若约定按参考值的十分之一比较，限值为 10，断言应当拒绝。若改用两者绝对值中较大的一项计算，限值会扩大到 11.1。单看断言成功次数，错误实现反而表现更好。\n\n"
     "正常轮有一项专门准备的越界读数。产品值被拒绝，说明断言完成了任务。复核器报告的是断言和独立判断之间的差异，因此正常轮仍可通过。"),
    ("替换线上断言之前",
     "先在只读副本对历史原值进行双算，按数值量级、符号、接近零和中点分组。出现方向相反的判定时，暂停自动采用新断言，回查哪些候选版本可能被误放或误拒。原始值已经缺失的任务另行补测。\n\n"
     "撤销比较器变更后，先跑曾经误判的读数，再测等号、越过一格和相邻合法值。保留错误轮与修复轮的全精度记录。若项目比较对象本身都带测量误差，需要重新确定对称判据，不能照搬本实验的单边基数。"),
]

ROUTE = [
    ("原始读数", "保留十进制文本与单位，失去原值先补采"),
    ("规则路径", "独立按分数求和，按中点规则落格"),
    ("执行路径", "从断言端取预期、实测、容差与决定"),
    ("逐项比对", "先找目标值差异，再查基数和等号"),
    ("恢复", "撤销改动，重放越界、零点与中点"),
]

CASES = [
    ("基准核算", "已签认单位和参考数据", "绕开产品函数手算一组精确读数，再送入断言", "输入原文、预期与比较日志", "两条计算路径输出一致且确实执行比较", "换另一组精确读数复查来源"),
    ("中点舍入", "明确最小精度和中点策略", "在正中点及其两侧各提交一个可表示值", "舍入前全精度值与最终格号", "只有规则允许的边界处翻转", "以负数镜像重跑，恢复输入"),
    ("逐项偏差累积", "允许多条读数合并", "保持总量不变，改变拆分方式", "逐项值、汇总值与首次舍入点", "要求汇总后舍入时两种拆分同判", "还原聚合设置，再交换输入顺序"),
    ("相对基数", "以独立参考值定义相对容差", "选择超出参考限值但落在对称限值内的读数", "参考值、实测值和实际采用的限值", "参考值固定时不得因实测增大而放宽", "回退比较器并重放两侧数据"),
    ("零点绝对误差", "参考值为零且有明确绝对容差", "依次提交等于和超过绝对容差的值", "差值、绝对阈值和断言结果", "按签认等号规则分判，不得以除零退出", "复测接近零的非零参考值"),
    ("异常数输入", "规则仅允许有限读数", "向隔离解析器传入非数和无穷表示", "解析日志、比较调用次数", "非法表示不得绕过比较直接合格", "恢复有限数，确认能够正常求值"),
    ("共享计算缺陷", "产品和断言共用转换组件", "在副本改变转换比例，独立参考维持原单位", "转换前数值与第三方结果", "两边同时算错仍能被独立路径识别", "撤销替换并复核受影响历史结果"),
    ("取证不足", "仅保留展示精度的汇总副本", "移除比较前原值，要求复算中点", "原件索引和复算状态", "不能凭展示值确认精度合格", "补齐原始读数后重算"),
    ("规则换版", "已有旧断言及签认范围", "更换舍入规则并尝试复用旧结果", "规则摘要、执行时间和修订记录", "不同口径的结果不能混用", "重算受影响批次并复核差异"),
    ("撤回中断", "两批执行器已加载不同版本", "中途停止回退，只更新部分进程", "各进程实际版本与断言明细", "旧新结果分开，未收敛前暂停自动判定", "完成切回后逐实例复测已知偏差"),
]

SOURCES = [
    ("Python · 十进制运算与舍入", "https://docs.python.org/3/library/decimal.html", "在局部上下文中明确中点规则，保留转换前的十进制文本。"),
    ("Python · 分数构造", "https://docs.python.org/3/library/fractions.html", "复核器直接从字符串构造有理数，不与被测侧共用二进制浮点转换。"),
    ("PEP 485 · 对称性取舍", "https://github.com/python/peps/blob/main/peps/pep-0485.rst", "区分已知参考与地位相同的两次测量，专门构造两种基数结论相反的读数。"),
    ("pytest · 近似比较", "https://docs.pytest.org/en/stable/reference/reference.html#pytest.approx", "核对参考参数的方向和显式绝对容差的影响，不能只迁移函数名。"),
]

FAULTS = {
    "round_parts": ("将舍入从合计后移到每个分项", "拆分组的目标值由 0.01 变成零，断言错误拒绝正确结果。"),
    "widen_scale": ("比较时改用两数中更大的绝对值", "超界组的容差被放大，原本需要拒绝的 111 被接受。"),
}


def _readings():
    return [
        {"name": "拆分", "parts": ["0.005", "0.005"], "read": "0.01", "abs": "0", "rel": "0"},
        {"name": "超界", "parts": ["100"], "read": "111", "abs": "0", "rel": "0.10"},
        {"name": "零点", "parts": ["0"], "read": "0.01", "abs": "0.01", "rel": "0.10"},
        {"name": "负中点", "parts": ["-1.235"], "read": "-1.24", "abs": "0", "rel": "0"},
    ]


def simulate(fault):
    source, log = _readings(), []
    with localcontext() as ctx:
        ctx.rounding = ROUND_HALF_EVEN
        ctx.prec = 28
        for row in source:
            values = [Decimal(x) for x in row["parts"]]
            step = Decimal("0.01")
            if fault == "round_parts":
                values = [x.quantize(step) for x in values]
            target = sum(values).quantize(step)
            actual = Decimal(row["read"])
            scale = abs(target)
            if fault == "widen_scale":
                scale = max(scale, abs(actual))
            limit = max(Decimal(row["abs"]), scale * Decimal(row["rel"]))
            log.append({"name": row["name"], "target": str(target), "tolerance": str(limit),
                        "accepted": abs(actual - target) <= limit})
    return {"readings": source, "comparisons": log}


def assess(raw):
    if raw["readings"] != _readings():
        raise ValueError("原始读数与封存输入不符")
    log = raw["comparisons"]
    if [x["name"] for x in log] != [x["name"] for x in raw["readings"]]:
        raise ValueError("断言记录不全或错位")
    issues = []
    for row, observed in zip(raw["readings"], log):
        exact = sum(Fraction(x) for x in row["parts"]) * 100
        base, remain = divmod(exact.numerator, exact.denominator)
        if 2 * remain > exact.denominator or (2 * remain == exact.denominator and base % 2):
            base += 1
        ref = Fraction(base, 100)
        bound = max(Fraction(row["abs"]), abs(ref) * Fraction(row["rel"]))
        expected = abs(Fraction(row["read"]) - ref) <= bound
        if not isinstance(observed["accepted"], bool):
            raise ValueError("缺少有效比较决定")
        if Fraction(observed["target"]) != ref:
            issues.append(f'{row["name"]} 参考值应为 {ref}，实取 {observed["target"]}')
        if Fraction(observed["tolerance"]) != bound:
            issues.append(f'{row["name"]} 限值应为 {bound}，实取 {observed["tolerance"]}')
        if observed["accepted"] != expected:
            issues.append(f'{row["name"]} 应{"接受" if expected else "拒绝"}实测值 {row["read"]}')
    return issues


STUDY = (
    "只拿到两位小数的显示结果，能否反推精度合格",
    "选 1.000 与 1.010 两个参考值，分别在上下 0.006 范围以 0.001 为步长取 13 个读数。界面按中点取偶显示两位小数。用未截断的整数千分格计算独立绝对误差，再比较仅要求显示相等会漏掉多少越限、误拒多少合格。现场将采集精度、显示格式及签认容差分别带入，不从截屏猜测原始值。",
    ["参考值及容差（千分格）", "显示相等（项）", "真实越限却同显（项）", "实际合格却异显（项）"],
    "允许偏差为两格时，以 1.000 为中心有 6 个越限值仍显示相同，以 1.010 为中心则有 4 个。放宽到五格后，1.010 两侧的中点都舍到相邻偶数格，反过来会误拒 2 项。要求展示正确时核对格式，要求数值合格时必须另取原值。表中相邻格等距枚举，计数不代表真实测量的发生概率。",
)


def measure():
    def display(thousandths):
        raw = Decimal(thousandths).scaleb(-3)
        return raw.quantize(Decimal("0.01"), rounding=ROUND_HALF_EVEN)

    rows = []
    with localcontext() as context:
        context.prec = 20
        for center in (1000, 1010):
            nearby = range(center - 6, center + 7)
            same = {v for v in nearby if display(v) == display(center)}
            for tolerance in (2, 5):
                valid = {v for v in nearby if abs(v - center) <= tolerance}
                rows.append([f"{Decimal(center).scaleb(-3)}，允许 {tolerance} 格", len(same),
                             len(same - valid), len(valid - same)])
    return rows


CASES.append(("显示舍入掩盖偏差", "可同时获取未截断结果和界面展示，已知显示中点策略", "选相邻奇偶格，分别送入中点和紧贴容差两侧的读数", "原始值、显示文本、独立差值和判断分支", "数值断言以原值为准，显示一致与数值合格分别出结论", "恢复原始样本并复查历史上只凭展示通过的记录"))
