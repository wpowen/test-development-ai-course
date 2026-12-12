"""用页面排列和行为退化分别复核脚本修复。"""
from html.parser import HTMLParser

TITLE = "修复后的定位器还能找到同一个对象吗"

GUIDE = [
    ("冻结旧测试真正要保护的行为", "从旧脚本和独立需求确定原目标 A 与完整状态值“已启用”。把允许修复的部分限定到元素定位，保留原始失败位置和断言比较方式。如果页面行为本来就退化，先提交产品问题，不能让修复器自行修改预期。"),
    ("一个页面做两种变换", "用标准库解析两枚同名按钮的对象标识。页面外层换成新结构以后，先让 A 排在前面，再把 B 移到前面。两次点击都可得到成功提示，只有隔离处理器实际接收的对象号能验证选择是否正确。第三次保持 A 在前，把返回改为“未启用”。"),
    ("为何只换顺序还不够", "按位置选择会在第二次操作 B，但返回值仍正确。反过来，若始终选中 A，却把完整相等改成只检查是否含“启用”，第三次测试也会通过。检查三轮的选择记录和断言结果，才能将对象偏移与断言弱化区分开来。"),
    ("接入浏览器时保留不可见的差异", "复现原脚本最早失败的页面和数据，冻结候选修订，关闭连续修复。对照前后代码中等待、过滤、跳过和异常处理的差异，再取得运行时动作及目标资源记录。页面解析实验没有执行脚本、布局或辅助功能树，真实目标的可操作性需要另测。"),
    ("撤销和回测", "若实际选择偏离目标，立即停用该候选并核清误操作。恢复上次评审过的断言，复测原序、逆序和受控退化，最后撤掉退化再跑一轮正常场景。任何对需求的修改都要独立评审，不能混进定位修复。"),
]

ROUTE = [
    ("旧失败", "先核实原意图和实际产品行为"),
    ("布局变更", "只保留候选定位修改，检查唯一性"),
    ("顺序交换", "按事件接收方识别被操作对象"),
    ("状态退化", "核实原断言仍会失败，否则撤销候选"),
    ("恢复", "撤掉退化并复查实跑步骤与跳过项"),
]

CASES = [
    ("外层容器替换", "目标语义和资源标识未变", "仅调整父容器后执行候选", "查匹配数与实际事件对象", "应只作用于原对象", "恢复原容器并验证兼容性"),
    ("相似对象换序", "两个同名操作可独立识别", "交换列表顺序后重放", "读处理器接收的对象号", "位置变化不能使目标漂移", "复原排列再重复执行"),
    ("多匹配", "同一区域内存在两项可操作目标", "暂时移除用于区分的标识", "记录候选范围和实际动作数", "含糊时应停止，不能随意选择第一项", "恢复唯一条件后再操作"),
    ("反义状态文字", "原断言要求完整语义匹配", "让目标返回包含相同词根的错误状态", "核对断言两侧值和比较规则", "原错误仍能触发指定断言", "恢复正确状态后重跑"),
    ("异步变更延迟", "旧版明确等待目标状态落定", "将更新延至首次绘制之后", "查实际等待条件和重读时点", "只出现按钮不可充当最终状态", "撤去延迟复核等待上限"),
    ("临时禁用测试", "已冻结必跑步骤和测试标识", "在隔离副本把失败用例标成跳过", "看计划、实跑、跳过与失败明细", "剩余用例通过不能算修复完成", "取消跳过并恢复原断言"),
    ("异常被捕获", "可稳定触发已知断言错误", "在评审副本模拟捕获后继续执行", "关联异常事件和测试退出结果", "异常不得被静默改为成功", "撤销候选后复跑原错误"),
    ("恢复仍有残留", "误选对象的隔离轮次已保留", "退回已审脚本并重新加载同一资源区", "查错误对象的最终值与清理记录", "代码回退不替代误操作处置", "独立恢复对象后从原初态重测"),
    ("多对象位置覆盖", "存在多个名称相同且资源号可区分的元素", "列举小规模全部排列并记录目标所在位置", "对照固定序号、语义定位及真实操作对象", "每个目标位置都应覆盖，不能只看原序和逆序", "恢复初始排序并复测一次唯一匹配"),
]

SOURCES = [
    ("Playwright · 元素定位的严格性", "https://playwright.dev/docs/locators#strictness", "按序号取首项可能掩盖歧义，增加相似目标重排对照。"),
    ("GitHub · Playwright 修复代理指引", "https://github.com/microsoft/playwright/blob/main/packages/playwright/src/agents/playwright-test-healer.agent.md", "修复失败可能转为暂时跳过，单独核对必跑集合。"),
    ("Python · HTMLParser", "https://docs.python.org/3/library/html.parser.html", "只提取起始标签上的对象属性，明确静态解析不覆盖真实浏览器交互。"),
]

FAULTS = {
    "first": ("把精确目标选择改为取第一个按钮", "逆序场景实际操作 B，尽管断言仍显示通过。"),
    "contains": ("将状态全等比较放宽为包含词根", "未启用也含有启用，错误场景未能检出。"),
}


class Buttons(HTMLParser):
    def __init__(self):
        super().__init__()
        self.items = []

    def handle_starttag(self, tag, attrs):
        if tag == "button":
            self.items.append(dict(attrs)["data-owner"])


def simulate(fault):
    scenarios = [["AB", "已启用"], ["BA", "已启用"], ["AB", "未启用"]]
    actual = []
    for order, state in scenarios:
        html = "".join('<li><button data-owner="' + k + '">设置</button></li>' for k in order)
        page = Buttons()
        page.feed(html)
        chosen = page.items[0] if fault == "first" else next(k for k in page.items if k == "A")
        handler = {key: state for key in order}
        reply = handler[chosen]
        passed = "启用" in reply if fault == "contains" else reply == "已启用"
        actual.append([page.items, chosen, reply, passed])
    return {"target": "A", "expected": "已启用", "fixtures": scenarios, "replays": actual}


def assess(raw):
    cases, rows = raw["fixtures"], raw["replays"]
    target, expected = raw["target"], raw["expected"]
    if len(cases) < 3 or len(rows) != len(cases) or not target or not expected:
        raise ValueError("缺布局对照或断言依据")
    if len({o for o, _ in cases}) < 2 or not any(s != expected for _, s in cases):
        raise ValueError("未设置换序和退化对照")
    errors = []
    for i, ((order, value), (items, selected, reply, passed)) in enumerate(zip(cases, rows), 1):
        if items != list(order) or items.count(target) != 1 or reply != value or type(passed) is not bool:
            raise ValueError("页面或受控响应不符合试验条件")
        if selected != target:
            errors.append(f"第 {i} 轮排列 {order} 实际操作 {selected}，预期 {target}")
        if passed != (value == expected):
            errors.append(f"第 {i} 轮返回“{value}”，原完整状态断言与实跑结果相反")
    return errors


STUDY = (
    "只测试原序和逆序会漏掉哪些位置依赖",
    "把待操作对象置于奇数个同名元素的中间。比较固定取中间项与按稳定标识选择两种策略。先试原序与逆序，再枚举小规模全部排列。现场列表很长时，至少把同一目标移到首位、中间和末位，并核对真实事件接收者。",
    ["同名元素（个）", "原序与逆序命中（轮）", "全部排列（种）", "按中位误选（种）", "按标识误选（种）"],
    "三个元素的中间项在反转后位置不变，原序与逆序都能通过，但六种排列中会误选四种。五个元素时误选达到 96 种。穷举比例只描述这些排列，不能当作线上误选概率。"
)


def measure():
    from itertools import permutations
    rows = []
    for n in (3, 5, 7):
        items = list(range(n))
        target = n//2
        hits = sum(layout[target] == target for layout in (items, items[::-1]))
        total = wrong = by_key = 0
        for layout in permutations(items):
            total += 1
            wrong += layout[target] != target
            by_key += next(item for item in layout if item == target) != target
        rows.append([n, hits, total, wrong, by_key])
    return rows
