"""在隔离表单替身上执行同一套断言并切换独立缺陷。"""
import sqlite3

TITLE = "脚本变红之前，究竟有没有检查持久化结果"

GUIDE = [
    ("固定缺陷与断言的对应", "由复核者定义页面保存后重新读取的结果，再生成测试。保留一份带识别号的脚本，关闭自动修复与重试。准备能独立读回的隔离数据源，明确页面成功提示、请求成功和持久化成功分别能说明什么。"),
    ("用一次写入区分表象与事实", "每轮都在空的内存数据库建立一项状态，初值为 0，期望保存为 1。表单替身接受点击后立即给出成功提示，错误轮只回滚实际事务，正常和恢复轮提交事务。三轮独立回读应为 1、0、1。测试执行器按顺序检查提示和持久值，只有中间那轮停在持久值断言才算检出。"),
    ("用两个不合格的测试反查判据", "把断言缩减成只检查提示，三轮都会通过。再使用一个还依赖临时控件的测试，错误轮在确认提示之后就因控件不存在而退出，仍显示失败。先看目标的真实值，再看实际走到的断言。两种脚本都没有证明持久化错误可被检出。"),
    ("换成浏览器接入", "实际验证时固定浏览器、会话初态、测试数据和交付脚本。通过已授权的本地测试开关让提交结果改变，分别保存浏览器追踪、服务接收记录和独立读取。等待条件要对应最终可观察行为。若只是在初始化失败，先修复环境并重开三轮。"),
    ("检出率的适用范围", "按已成功启用的独立错误统计指定断言检出数，同一错误导致多条断言失败只计一次。错误未生效单列缺测。恢复正常构建和独立数据后，检查跳过项与首次执行状态。本实验运行的是表单替身和真实内存事务，不涉及浏览器渲染或真实端到端时延。"),
]

ROUTE = [
    ("独立预期", "约定重读值与必须失败的断言"),
    ("正常构建", "提交并核验脚本确实运行到末尾"),
    ("回滚构建", "先读真实状态，再查脚本停止位置"),
    ("定位异常", "若提前退出，先修环境或脚本再重跑"),
    ("恢复构建", "重置初态，复跑同一脚本并复查检出归因"),
]

CASES = [
    ("正常保存", "新会话与干净数据已就位", "执行生成脚本并独立读取提交结果", "查点击对象、提交和实跑断言", "正常行为通过且关键断言均执行", "复位数据再单独运行"),
    ("成功提示先于写入", "提示可见而提交结果可单独控制", "只回滚一次隔离事务", "读目标状态和首个失败断言", "持久化断言应具体指出错误", "恢复提交后同脚本复跑"),
    ("定位先失败", "错误已能由独立探针证实", "让非必要控件暂时不可见", "记录未到达的断言和失败位置", "定位超时不计产品缺陷检出", "还原控件后重跑错误轮与正常轮"),
    ("预期复制实际值", "有一份独立批准的预期", "只改变实际返回，不改预期", "查断言两侧的数据来源", "不能把同一读取值同时作为预期和实际", "替换为独立预期后再复测"),
    ("重试遮住首次失败", "首次请求返回可识别的错误", "保存首轮记录后启用一次自动重试", "看每次尝试与汇总状态", "重试成功不能抹去首次失败", "关闭重试，干净启动确认可重复性"),
    ("错误开关未生效", "服务有多个隔离实例", "选择没有加载受控错误的实例", "核验目标版本和真实变化", "本轮列为缺测，不判脚本漏报", "绑定指定实例并验证实际错误"),
    ("前一用例残留", "脚本可独立运行且允许重排", "交换相邻测试执行顺序", "核对运行前状态与本轮真实提交", "旧结果不能满足本轮断言", "隔离账号和数据后再次换序"),
    ("恢复后仍跳过", "错误已撤掉，原脚本与计划均可读取", "复跑并比对测试清单", "查跳过、条件过滤和执行次数", "恢复必须真正执行原有断言", "撤销跳过配置并复验完整三轮"),
    ("断言等待期限", "正常写入存在可重复的可见延迟", "固定轮询间隔，分别缩短和延长等待上限", "核对误报、缺陷检出和最长等待的实际采样点", "期限须覆盖批准的可见性要求，不能无限延长来掩盖迟交付", "恢复项目时限并复跑已知退化"),
]

SOURCES = [
    ("Playwright · 断言的等待与重试", "https://playwright.dev/docs/test-assertions", "把等待条件对准最终状态，保留具体断言的位置和结果。"),
    ("Stryker · 变异状态", "https://stryker-mutator.io/docs/mutation-testing-elements/mutant-states-and-metrics/", "汇总中的检出可能包含超时，指定断言检出应另行归因。"),
    ("GitHub · Playwright 生成代理", "https://github.com/microsoft/playwright/blob/main/packages/playwright/src/agents/playwright-test-generator.agent.md", "从生成计划反查每一步验证实际落到哪个脚本动作。"),
]

FAULTS = {
    "banner_only": ("脚本只检查页面成功提示", "回滚轮实际值为 0，脚本却无失败。"),
    "missing_control": ("脚本额外依赖只有提交后才显示的控件", "错误轮先停在定位步骤，无法归入持久化断言检出。"),
}


def simulate(fault):
    script = ["提示", "持久值"]
    if fault == "banner_only":
        script.pop()
    if fault == "missing_control":
        script.insert(1, "定位新记录")
    phases = ["正常", "回滚", "恢复"]
    rows = []
    for phase in phases:
        db = sqlite3.connect(":memory:")
        try:
            db.execute("CREATE TABLE item (v INTEGER)")
            db.execute("INSERT INTO item VALUES (0)")
            db.commit()
            db.execute("UPDATE item SET v=1")
            if phase == "回滚":
                db.rollback()
            else:
                db.commit()
            badge = "已接收"
            trace = []
            for step in script:
                if step == "提示":
                    ok = badge == "已接收"
                elif step == "定位新记录":
                    ok = bool(db.execute("SELECT 1 FROM item WHERE v=1").fetchone())
                else:
                    ok = db.execute("SELECT v FROM item").fetchone()[0] == 1
                trace.append([step, ok])
                if not ok:
                    break
            rows.append([phase, db.execute("SELECT sum(v) FROM item").fetchone()[0], trace])
        finally:
            db.close()
    return {"phases": phases, "expected_values": [1, 0, 1], "assertion": "持久值", "script": script, "runs": rows}


def assess(raw):
    phases, values, script = raw["phases"], raw["expected_values"], raw["script"]
    runs, target = raw["runs"], raw["assertion"]
    if len(phases) != 3 or len(values) != 3 or len(runs) != 3 or not target or not script:
        raise ValueError("三轮或验证条件缺失")
    errors = []
    for i, (name, value, trace) in enumerate(runs):
        if phases[i] != name or values[i] != value or not trace:
            raise ValueError(f"{name} 产品状态或轨迹无法确认")
        if [s[0] for s in trace] != script[:len(trace)] or not all(type(x[1]) is bool for x in trace):
            raise ValueError("实际运行与脚本不符")
        if any(not ok for _, ok in trace[:-1]) or (trace[-1][1] and len(trace) < len(script)):
            raise ValueError("断言记录中断")
        stop = trace[-1][0] if not trace[-1][1] else "通过"
        if i == 1 and stop != target:
            errors.append(f"{name} 真实值 {value}，脚本结果为{stop}，未由{target}检出")
        if i != 1 and (stop != "通过" or target not in script):
            errors.append(f"{name} 未完成必要断言 {target}")
    return errors


STUDY = (
    "等待时间调长后，检出是否仍然可信",
    "让三次正确写入分别在虚拟第 1、3、5 毫秒可见，另有一次永久未写入。测试从第 0 毫秒起每隔 2 毫秒查询一次，在等待上限内没有看到结果就失败。改变上限，记录正常路径误报和永久错误被确认的等待代价。现场用已核实的正常可见性分布和明确的用户期限替换合成值。",
    ["等待上限（毫秒）", "末次查询（毫秒）", "正常误报（次）", "永久错误检出（次）", "四轮累计等待（毫秒）"],
    "上限从 4 提到 5 毫秒没有新增查询，仍误报一次。到 6 毫秒才看到最后一次正常写入，升到 10 毫秒只延长错误轮等待。若产品要求更早交付，应单独判定产品超时，不能一律放宽断言。"
)


def measure():
    arrival = [1, 3, 5, None]
    rows = []
    for cap in (2, 4, 5, 6, 10):
        ticks = list(range(0, cap+1, 2))
        hits = [next((t for t in ticks if deadline is not None and t >= deadline), None) for deadline in arrival]
        rows.append([cap, ticks[-1], hits[:-1].count(None), int(hits[-1] is None),
                     sum(cap if t is None else t for t in hits)])
    return rows
