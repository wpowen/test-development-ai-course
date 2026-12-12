"""用盲样检查精度修复、独立定位与下游撤回。"""
from decimal import Decimal, ROUND_HALF_UP, ROUND_HALF_EVEN

TITLE = "公共组件修好之后，谁能说明第一处偏差并让下游独立撤回"

GUIDE = [
    ("给执行人材料，给复核人答案", "准备一个不会产生外部影响的数据转换任务。保管人给出输入、单位、舍入规则和受控的旧组件，不提供故障位置。另存一份手算标准，封存时把符号、精度、舍入发生在哪一层写清楚。独立执行、带提示完成和由维护人代做分别记载。"),
    ("用临界值分辨两种解释", "按十进制保留两位，正好一半时按绝对值向上。2.345 应得到 2.35，−2.345 应得到 −2.35。旧组件在临界值取偶，结果为正负 2.34，普通输入 2.341 两种方法都得到 2.34。\n\n本地使用字符串构造十进制数，保留解析后的值、舍入后的结果及下游实际显示。输入还没有变而首个差异在转换后出现，修复应落到共享转换逻辑。只改正数分支会让正样本通过，却保留负数偏差。"),
    ("把操作记录与能力结论分开", "观察员保存执行人的第一次定位说明、动过的配置、是否接受提示和撤销办法。独立人员再给出没有参与修复的临界值。脚本里的两端只代表演练组件，算法核对通过不能直接认定人员具备独立维护能力。"),
    ("验证下游不靠作者也能退回", "制品指针更新后，分别检查常驻调用方和重新加载的调用方。演练刻意恢复旧组件，在隔离环境用临界值观察旧行为重现，证明版本确实切回。真实回退必须指向已获准的安全版本，发现已知缺陷重现时不能开放业务入口。\n\n如撤回探针只选普通输入，两个版本看起来完全一样。交接时把有区分力的输入和实际加载标识一起给下游，等新旧版本均核清再结束临时权限。"),
]
ROUTE = [("封存盲样", "规则和责任范围另存"), ("分段读取", "区分输入、转换与显示"), ("公共修复", "保留正负两侧与普通值"), ("独立撤回", "读回常驻进程，未重载就暂停移交")]
CASES = [
    ("空白起点", "接手人只有操作说明和获准材料", "独立建临时目录并运行", "依赖、输入及提示记录", "能说明每个文件来源", "销毁临时目录后由替补重做"),
    ("正值临界点", "明确十进制舍入约定", "送入临界点上下及正中值", "转换前后原始字符串", "按批准方向处理半值", "恢复原数据再换新值"),
    ("负数留出样本", "初次修复只见过正值", "由复核人投放负半值", "公共输出和最终显示", "规则覆盖符号对称条件", "修复共用函数再盲测"),
    ("首次偏差定位", "可分别读原件、转换值和展示值", "只让展示层改变精度", "第一份定位说明和各段读数", "不误改正确的上游转换", "撤去展示差异重新检查"),
    ("未声明的提示", "有独立操作要求", "记录现场协助与具体时点", "协助前后解决的步骤", "独立能力与带提示完成分列", "换等价任务无提示重做"),
    ("共享调用方", "两个下游使用不同加载方式", "在临时副本更新组件", "两端加载标识和临界探针", "均按声明版本工作", "分别撤回并核对结果"),
    ("缓存保留", "常驻实例尚未重载", "只改变制品指针", "进程实际版本与路由目标", "不能把指针变化认作已回退", "重载该实例并重跑临界探针"),
    ("独立交回", "原维护者不能参与操作", "下游按预案切回隔离基线", "操作人、实际加载和验收签认", "未经确认不扩大维护范围", "归还临时权限并核查遗留实例"),
    ("探针区分力", "有普通值、正负半值和非半值", "依次扩大盲样集合并交给多个实现", "每种实现的偏差位置", "能区分取偶、漏修负值与截断", "封存能区分实现的最小集合再交接"),
]
SOURCES = [
    ("Google SRE · 值班演练", "https://sre.google/sre-book/accelerating-sre-on-call/", "用故障角色扮演观察判断和交接，不把完成说明阅读当成实操。"),
    ("Python 3.9 · Decimal 舍入模式", "https://docs.python.org/3.9/library/decimal.html#rounding-modes", "用同一十进制输入对照半值向外和半值取偶，排除二进制浮点转换干扰。"),
    ("pytest · 临时目录实现", "https://github.com/pytest-dev/pytest/blob/main/src/_pytest/tmpdir.py", "要求参与者分别在新目录复跑，检查是否依赖作者残留的文件。"),
]
FAULTS = {
    "positive_only": ("修复条件只覆盖正数", "负半值仍被舍入到 −2.34，公共逻辑没有修全。"),
    "cached_worker": ("撤回指针时保留常驻进程中的新组件", "普通输入仍正确，但下游实际加载版本和临界行为未撤回。"),
}
_TEXT = ["2.341", "2.345", "-2.345", "2.355"]


def simulate(fault):
    stages = []
    loaded = "base"
    for action, pointer in [("initial", "base"), ("fix", "patch"), ("restore", "base")]:
        if action != "restore" or fault != "cached_worker":
            loaded = pointer
        rows = []
        for text in _TEXT:
            number = Decimal(text)
            patched = loaded == "patch" and (fault != "positive_only" or number >= 0)
            mode = ROUND_HALF_UP if patched else ROUND_HALF_EVEN
            converted = number.quantize(Decimal("0.01"), rounding=mode)
            rows.append([text, str(number), str(converted), format(converted, ".2f")])
        stages.append([action, pointer, loaded, rows])
    return {"rule": "decimal-half-away", "inputs": _TEXT, "observations": stages}


def assess(raw):
    if raw["rule"] != "decimal-half-away" or raw["inputs"] != _TEXT:
        raise ValueError("独立规则或输入发生变化")
    stages = raw["observations"]
    if [s[0] for s in stages] != ["initial", "fix", "restore"]:
        raise ValueError("缺少初始、修复或撤回记录")
    errors = []
    for action, pointer, actual, rows in stages:
        if [r[0] for r in rows] != _TEXT:
            raise ValueError("盲样缺失或错序")
        expected = "patch" if action == "fix" else "base"
        if actual != expected or pointer != expected:
            errors.append(f"{action} 下游应加载 {expected}，指针为 {pointer}，进程为 {actual}")
        for text, parsed, value, display in rows:
            a = abs(int(text.replace(".", "")))
            q, rest = divmod(a, 10)
            q += int(rest > 5 or (rest == 5 and (expected == "patch" or q % 2 == 1)))
            ref = ("-" if text.startswith("-") else "") + f"{q // 100}.{q % 100:02d}"
            if parsed != text or value != ref or display != ref:
                errors.append(f"{action} 输入 {text} 应得到 {ref}，实读 {parsed}、{value}、{display}")
    return errors


STUDY = (
    "撤回探针能区分哪几种舍入实现",
    "从 2.341 开始，按顺序加入 2.345、负 2.345、2.349。以精确十进制半值向外为参照，对取偶、仅负数沿用取偶、直接截断分别统计不同结果数。现场从真实规则的精度单位推导等价边界，使用获准的合成值做盲测。",
    ["累计输入数", "取偶差异数", "漏修负数差异数", "截断差异数"],
    "一个普通值对三种实现都无区分力。加入负半值后才会发现只修正数的问题。第四个非半值使截断差异达到三项，能和取偶的两项分开。仅按差异数不能确诊，需复核每个输入的具体输出。"
)


def measure():
    from decimal import ROUND_DOWN
    values = [Decimal(v) for v in ["2.341", "2.345", "-2.345", "2.349"]]
    rows, diff = [], [0, 0, 0]
    unit = Decimal("0.01")
    for n, value in enumerate(values, 1):
        expected = value.quantize(unit, rounding=ROUND_HALF_UP)
        for i, mode in enumerate([ROUND_HALF_EVEN, ROUND_HALF_EVEN if value < 0 else ROUND_HALF_UP, ROUND_DOWN]):
            diff[i] += int(expected != value.quantize(unit, rounding=mode))
        rows.append([n] + diff[:])
    return rows
