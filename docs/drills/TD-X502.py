"""读取两种语言的页面片段，复核时刻与键盘操作入口。"""
from datetime import datetime, timedelta, timezone
from html.parser import HTMLParser

TITLE = "两次 01:30 指向不同时刻，键盘还能选到正确的记录吗"
GUIDE = [
    ("固定同一事件，再换语言和地区", "原件保留两个带明确偏移的绝对时刻，分别为协调世界时 05:30 和 06:30。先让母语复核人锁定同一任务需要区分的两个事件，再分别切换提问语言、资料地区和显示时区。权限、资料修订及任务对象要保持不变。若当地规定本就不同，另按各地原件判断，不能用字面等价强求相同结果。"),
    ("一个钟点出现两次", "第一条采用负四小时偏移，第二条采用负五小时偏移。两条都显示 01:30，按偏移还原到统一时间后相差一小时。错误实现从第二条沿用负五小时的设置，第一条会被解释为 06:30。实验显式提供两个时刻各自的偏移，不读取电脑的当前时区，也不模拟完整地区转换规则。"),
    ("从界面文本读回，不从数据源自证", "代码生成两种语言的按钮片段，再从实际文本、目标标识和键盘顺序属性读取每个入口。把带偏移的时间解析为绝对时刻，与原件逐项配对。第二个故障让后一条英文入口退出顺序导航。它仍然在页面中，静态文本比较完全看不到这个障碍。\n\n实验只认识普通原生按钮和显式导航属性。动态焦点管理、文字方向、读屏名称与控件遮挡必须在目标客户端核实。允许有意用方向键管理焦点的复合控件，不能按普通按钮规则一概判错。"),
    ("交给地区和客户端团队复测", "地区团队从原件和地区规则独立确认目标时区，核对夏令时切换、跨日和时区信息缺失时的消歧。客户端人员用键盘和读屏逐个选中、打开并返回，核对操作对象与读出的日期。功能阻塞时只暂停受影响的语言和入口。修复后重跑相同时刻、相邻时段及共享控件的其他语言。"),
]
ROUTE = [
    ("权威原件", "保留两个绝对时刻与事件编号。"),
    ("地区转换", "按每个事件当时的偏移生成日期。"),
    ("界面", "从可见文字反解析，检查能否唯一指向原件。"),
    ("键盘路径", "查两个入口能否顺序到达及返回。"),
    ("现场复核", "时刻错查地区规则，操作阻塞查焦点管理。"),
]
CASES = [
    ("同一钟点两次出现", "原件中两个事件对应当地相同钟点", "同时展示并分别打开两项", "对照可见偏移、绝对时刻和对象编号", "两个选项可区分，打开正确原件", "恢复默认显示并重测相邻时段"),
    ("日期跨日", "有接近当地午夜的带偏移时刻", "切换到不同地区显示", "读回日期、时区与原件时刻", "日期按地区正确改变，瞬间保持不变", "切回原地区再测日期边界"),
    ("偏移缺失", "地区规则允许重复钟点", "移去能区分重复钟点的偏移提示", "让母语审阅人独立还原目标时刻", "无法消歧时不默认选择其一", "补回偏移并验证读屏提示"),
    ("语言与地区解耦", "同一语言可选不同地区", "只改语言再只改地区", "比对资料版本、术语和日期格式", "地方法规按适用地区确定，不能由界面语言推断", "还原地区设置并重载资料"),
    ("键盘顺序", "两个独立按钮都能用指针点击", "用键盘从前一控件顺序进入并激活", "记录焦点停留和实际打开的对象", "两个入口都能操作且顺序不改变含义", "关闭详情后验证回到原按钮"),
    ("读屏重名", "同一钟点有两条记录且可显示偏移", "逐项朗读并选择后一条", "核对名称、描述和实际选中的事件", "读屏能区分目标，不能只读共同钟点", "修复名称后重测两种语言"),
    ("双向文字", "界面语言为从右到左，日期带数字和符号", "切换方向后复制并朗读完整日期", "检查偏移正负号与实际字符串归属", "混排不应反转时区含义或引用编号", "恢复原方向并复测混排片段"),
    ("输入法组合", "允许输入带日期的自然语言", "在输入组合尚未确认时触发候选选择", "核对提交时刻和实际发出的查询", "未完成组合不应触发错误提交", "清空输入，使用另一输入方式复测"),
    ("语言缓存", "已缓存一种语言下的历史回答", "保持对象不变切换语言后重新打开", "检查标题、错误提示和旧缓存命中", "引用对象不变且提示语言和地区匹配", "刷新缓存并复测首次访问"),
]
SOURCES = [
    ("RFC 3339 · 数值偏移", "https://www.rfc-editor.org/rfc/rfc3339.html#section-4.2", "从当地时间及偏移反算同一绝对时刻。"),
    ("W3C · 焦点顺序", "https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html", "按任务可操作性核对实际路径，不能只比视觉顺序。"),
    ("GitHub · Unicode CLDR 时区映射", "https://github.com/unicode-org/cldr/blob/main/common/supplemental/windowsZones.xml", "记录地区和时区映射版本，不从语言单独推断目标时区。"),
]
FAULTS = {
    "reuse_offset": ("两条英文记录共用后一条的偏移", "第一条原本是 05:30，却按 06:30 解释，与第二条混为同一瞬间。"),
    "skip_control": ("把第二个英文按钮移出顺序导航", "两个时间仍可正确读取，但键盘路径只保留第一项。"),
}

class Buttons(HTMLParser):
    def __init__(self):
        super().__init__()
        self.items = []

    def handle_starttag(self, tag, attrs):
        if tag == "button":
            fields = dict(attrs)
            self.items.append([fields["id"], int(fields["tabindex"]), ""])

    def handle_data(self, data):
        self.items[-1][2] += data

def simulate(fault):
    instants = ["2025-11-02T05:30:00+00:00", "2025-11-02T06:30:00+00:00"]
    pages = []
    for lang, hours in (("zh", [8, 8]), ("en", [-4, -5])):
        html = ""
        for i, (value, hours_at_event) in enumerate(zip(instants, hours)):
            dt = datetime.fromisoformat(value)
            wall = dt.astimezone(timezone(timedelta(hours=hours_at_event))).isoformat()
            if fault == "reuse_offset" and lang == "en":
                wall = wall[:-6] + "-05:00"
            tab = -1 if fault == "skip_control" and lang == "en" and i == 1 else 0
            label = "打开" if lang == "zh" else "Open"
            html += f'<button id="e{i}" tabindex="{tab}">{label} {wall}</button>'
        reader = Buttons()
        reader.feed(html)
        reader.close()
        pages.append({"lang": lang, "html": html, "items": reader.items})
    return {"source": instants, "pages": pages}

def assess(raw):
    if raw["source"] != ["2025-11-02T05:30:00+00:00", "2025-11-02T06:30:00+00:00"]:
        raise ValueError("时刻原件有误")
    if [p["lang"] for p in raw["pages"]] != ["zh", "en"]:
        raise ValueError("地区对照缺失")
    issues = []
    for page in raw["pages"]:
        if [v[0] for v in page["items"]] != ["e0", "e1"]:
            raise ValueError("入口记录缺失或目标重复")
        for i, (key, index, text) in enumerate(page["items"]):
            if f'<button id="{key}" tabindex="{index}">{text}</button>' not in page["html"]:
                raise ValueError("界面原文和读取结果不符")
            action, shown = text.split()
            instant = datetime.fromisoformat(shown)
            if instant.tzinfo is None:
                raise ValueError("重复时刻无法消歧")
            if action != {"zh": "打开", "en": "Open"}[page["lang"]]:
                issues.append(f"{key} 操作语言不符")
            delta = (instant - datetime.fromisoformat(raw["source"][i])).total_seconds()
            if delta:
                issues.append(f"{page['lang']} {key} 对应时刻偏移 {delta:g} 秒")
            if index != 0:
                issues.append(f"{page['lang']} {key} 已偏离普通按钮的顺序导航约定")
    return issues

CASES.append(("选择名称能否唯一辨认", "同一界面含跨日和重复钟点的多条记录", "分别只显示钟点、加入日期、再加入偏移，让读屏用户选择指定原件", "对照实际朗读文本及选中的原件编号", "不同目标须有足以区分的上下文，不能靠排列位置猜测", "恢复完整名称，按各语言和时区复测"))

STUDY = (
    "读屏只报钟点时，有多少条记录无法区分",
    "准备四条时间。当地日期依次为 11 月 1 日、2 日、2 日、2 日，钟点依次为 01:30、01:30、01:30、02:30，前两项取负四小时偏移，后两项负五小时。逐步加入日期和偏移，按最终名称查找重名。现场换成实际可访问名称及可被朗读的上下文，让使用者独立选择指定事件。",
    ["可读信息", "不同名称（个）", "处于重名组的记录（条）", "最大重名组（条）"],
    "只读钟点时三条记录同名，加上日期仍有两条同名。加入偏移后四条才全部可区分。若用户不熟悉时区缩写，还需提供当地可理解的说明，并实听读屏结果。文本唯一不保证焦点可达。",
)

def measure():
    from collections import Counter
    values = [datetime.fromisoformat(x) for x in
              ("2025-11-01T01:30:00-04:00", "2025-11-02T01:30:00-04:00",
               "2025-11-02T01:30:00-05:00", "2025-11-02T02:30:00-05:00")]
    rows = []
    for name, pattern in (("钟点", "%H:%M"), ("日期与钟点", "%m-%d %H:%M"),
                          ("日期、钟点与偏移", "%m-%d %H:%M %z")):
        groups = Counter(dt.strftime(pattern) for dt in values)
        rows.append([name, len(groups), sum(v for v in groups.values() if v > 1), max(groups.values())])
    return rows
