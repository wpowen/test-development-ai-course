"""沿模态窗口实际可走的路径检查焦点、内容重排和关闭后的返回。"""
from html.parser import HTMLParser

TITLE = "弹窗能打开，键盘用户却回不到原来的位置"

GUIDE = [
    ("按任务选断点，记录两种视口",
     "从真正要交付的操作走一遍。表单报错时，用户要能读到原因、改完输入、关闭弹窗并返回发起控件。每一步记下窗口宽度、实际可视高度、页面缩放和焦点。只看首屏截图会漏掉错误提示增高后的布局。\n\n"
     "桌面从布局断点左右各走一次，再放大页面。以内容区宽 1280 CSS 像素为起点，400% 缩放通常会得到约 320 CSS 像素的重排宽度，最终仍以浏览器读数为准。手机软键盘可能只压缩可视视口，不能只读文档布局高度。"),
    ("先约定谁应该获得焦点",
     "弹窗由“编辑”打开，短表单先进入第一个字段。正向依次到提交和关闭，再回字段。反向从字段回关闭。Escape 关闭后回到编辑按钮。如果触发者已被操作删除，应回到能继续任务的合理位置。本实验的触发者始终存在。\n\n"
     "执行包中的 assets/workbench.html 提供可直接操作的本地界面。选择一种行为后用键盘打开弹窗，实际按 Tab、Shift+Tab 和 Escape。再选错误行为，看焦点落回哪里。这份页面用来复现实例，完整验收还要在支持矩阵中走原产品。"),
    ("把可达性和命名分开验",
     "实验用 Python 标准库解析一段只含原生控件的极小表单，重建已启用控件的 DOM 顺序，再执行按键序列。独立清单规定三个控件和错误文本的引用关系。若提交被意外禁用，焦点仍能在另外两个控件间循环。仅检查它有没有跑出弹窗会误判通过。\n\n"
     "模型处理原生 input 与 button，以及显式的错误说明引用。它不实现浏览器的无障碍名称算法、跨窗口导航或读屏器播报队列。真实页面应把焦点事件与可访问树、人工听读和屏幕录制按步骤对齐。"),
    ("在浏览器里留下同一帧的证据",
     "在授权测试页打开开发者工具，先把键盘焦点放到要检查的元素，再从控制台读取页面当前焦点和视口。某些工具打开时会改变布局，优先用分离窗口或自动化执行同一段只读脚本。下列结果只有几何信息，浮层实际覆盖顺序还需截图核对。不要把个人输入或整页内容带出测试环境。",
     """(() => {
  const el = document.activeElement, rect = el.getBoundingClientRect();
  const v = window.visualViewport;
  return {id: el.id, focus: rect.toJSON(), layout: document.documentElement.clientWidth,
          visual: v && [v.offsetLeft, v.offsetTop, v.width, v.height, v.scale]};
})()"""),
    ("怎样决定不通过还是待复核",
     "聚焦元素被页面作者内容完全挡住，按适用的 WCAG 2.2 焦点未被遮挡最低要求核对。部分可见还要检查焦点标识、文字和可操作范围。应用自身固定栏与系统键盘分别登记，不把操作系统覆盖直接归成页面违反该条款。\n\n"
     "若自动化通过但人工操作中断，保留第一次中断的按键和状态。换同一系统的另一个内核，保持文字大小和内容一致。移开固定栏后恢复只说明遮挡可疑，修复要在未手动改样式的制品上复验。"),
]
ROUTE = [("入口","保留发起控件、视口和打开前草稿"),("弹窗","记录首焦点与对话框名称"),("正反向导航","逐键保存焦点落点，漏控件先查禁用和顺序"),
         ("校验错误","查错误关联与实际播报，再测键盘弹出后的可见范围"),("关闭","原触发点仍存在时应归还焦点，接着完成下一步")]
CASES = [
    ("断点两侧","准备长标题和最大长度的校验反馈","从断点前一个 CSS 像素跨到后一个，再反向返回","对照工具栏、正文和末项按钮位置","相同功能不能随断点切换消失或出现重叠","恢复默认字号，换长文本复测"),
    ("缩放与重排","支持桌面页面放大","按实际读数减至 320 CSS 像素的等效宽度并完成表单","查正文行尾、表单和局部滚动区域","垂直阅读任务无需整页左右来回滚动，二维例外另核","缩回后复查内容与焦点"),
    ("文本单独放大","允许调节系统字体","仅提高文字比例，再触发双行错误信息","检查按钮文字、行高和错误区域","必要文字不能被固定高度截掉","恢复字号，比较相邻比例"),
    ("键盘正向一周","页面含一个模态短表单","打开后连续按 Tab 直至回到起点","逐步记录可见焦点和可访问名称","必要控件均可达，焦点不进入背景区","取消弹窗后换入口重做"),
    ("从首项反向","首控件已获焦点","按 Shift+Tab，再向前移动","录制焦点首尾与隐藏控件状态","反向回最后可用项，顺序可理解","在中间控件隐藏条件下复查"),
    ("错误关联失效","必填字段为空","提交后修正输入，再次提交","读可访问树的说明关系和实际播报","错误与正确字段关联，纠正后不继续报旧错","恢复初始表单并交换出错字段"),
    ("移动键盘遮挡","长表单末尾有固定操作栏","真机唤起输入法，在错误项间切换","同帧记录可视视口、焦点框和固定栏位置","能滚到可见位置，输入和提交动作都可达","收键盘后切换输入法复验"),
    ("打开者被移除","提交成功会删除触发项","提交并关闭，继续按下一次导航键","查关闭后的焦点和顺序","新位置能继续原任务，不跳到无关区","重置列表后从最后一项再试"),
    ("退出不提交","修改输入但不保存","用 Escape 关闭，随即重新进入","核对焦点、草稿政策和服务写入记录","焦点归还，未授权提交次数为零","清理草稿，改用可见关闭按钮"),
    ("模态内再次确认","有嵌套确认步骤","在内层取消后继续编辑外层","逐层记录焦点与底层不可操作状态","每次只关闭当前层，不能误触业务动作","逐层关闭并从原按钮重进"),
    ("局部二维数据","表格确实需要横向对应","进入局部区，滚到末列再退出","核对标题对应、键盘退出和外层正文","末列内容可得，页面无需整体横向平移","还原方向后复测首末列"),
    ("切方向时保留错误","移动端已有输入与报错","横竖屏切换，再修正提交","对照窗口变化、草稿和接收方记录","错误仍可定位，内容未丢，提交只生效一次","清除数据并反向旋转"),
]
SOURCES = [
    ("WAI-ARIA · 模态对话框","https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/","选取首焦点、循环导航和关闭后的继续位置。"),
    ("MDN · VisualViewport","https://developer.mozilla.org/en-US/docs/Web/API/VisualViewport","把键盘出现后的实际可见范围与布局尺寸分开记录。"),
    ("axe-core","https://github.com/dequelabs/axe-core","自动规则结果与实际按键及人工听读分开验收。"),
]
FAULTS = {
    "no_submit": ("提交控件错误地保留禁用属性","循环没有逃逸，实际能停靠的控件却从三个减到两个。"),
    "wrong_return": ("关闭时直接把焦点移到页首","窗内顺序完全正确，退出以后仍需从头导航。"),
    "stale_description": ("重绘错误文本后沿用旧 ID","视觉提示在场，输入字段引用的却是已经不存在的节点。"),
}


class Targets(HTMLParser):
    def __init__(self):
        super().__init__()
        self.stops = []
        self.description = None
        self.labels = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in {"input", "button"} and "disabled" not in a:
            self.stops.append(a["id"])
        if tag == "input":
            self.description = a.get("aria-describedby")
        if tag == "p":
            self.labels.append(a["id"])


def simulate(fault):
    markup = '<input id="name" aria-describedby="error"><p id="error">必填</p><button id="save">提交</button><button id="close">关闭</button>'
    if fault == "no_submit":
        markup = markup.replace('id="save"', 'id="save" disabled')
    if fault == "stale_description":
        markup = markup.replace('p id="error"', 'p id="updated"')
    dialog = Targets()
    dialog.feed(markup)
    stops = dialog.stops
    i, trace = 0, [stops[0]]
    for move in [1, 1, 1, -1]:
        i = (i + move) % len(stops)
        trace.append(stops[i])
    trace.append("heading" if fault == "wrong_return" else "edit")
    return {"start": "edit", "trace": trace, "description": dialog.description, "labels": dialog.labels, "form": markup}


def assess(raw):
    trace, markup = raw["trace"], raw["form"]
    if len(trace) != 6 or raw["start"] != "edit" or not raw["labels"] or not markup:
        raise ValueError("首尾或按键记录不全")
    if any('id="' + key + '"' not in markup for key in raw["labels"]):
        raise ValueError("错误节点与表单快照不符")
    issues = []
    for n, (expected, seen) in enumerate(zip(["name","save","close","name","close","edit"],trace)):
        if expected != seen:
            issues.append(f"第 {n+1} 个落点应为 {expected}，实际为 {seen}")
    if raw["description"] not in raw["labels"]:
        issues.append("找不到输入字段引用的错误说明 " + raw["description"])
    return issues


STUDY = ("固定栏要让出多少空间",
         "在键盘弹出的同一帧读到可视区高度 380 CSS 像素、页面底栏高度 72 像素。控件顶部原在 320，底部在 364。分别上移几个距离，求控件与未遮挡纵向区间的交集。假定横向完全重合且只受底栏遮挡。现场要用实测尺寸重算。",
         ["上移（CSS 像素）","可见高度（CSS 像素）","控件完整可见"],
         "上移 12 像素只让边界相接。上移 13 像素可见 1 像素，仍不足以辨认内容。控件要完全露出至少需上移 56 像素，若还要求显示外侧焦点环，须再计入环宽。")


def measure():
    rows = []
    for dy in (0, 12, 13, 32, 56):
        visible = max(0, min(364-dy,380-72) - max(0,320-dy))
        rows.append([dy,visible,"是" if visible==44 else "否"])
    return rows
