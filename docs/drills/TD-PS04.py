"""以两次筛选交错和浏览器渲染轨迹检验断言时点。"""
import heapq

TITLE = "第二版曾经显示过，最后留下的却是第一版"
GUIDE = [
    ("把短暂命中和最终状态分开",
     "页面连续发出两次筛选。后一次查询先返回，列表短暂显示新结果，较早发出的旧响应最后到达，又把列表覆盖。等待文本出现的断言会在中途成功。失败在用户准备点击下一项时才显现。\n\n"
     "先让产品负责人确定这类组件的取舍。此处约定最后一次选择决定显示内容，旧请求可以结束，不能再修改当前结果。追加列表、并行分区和历史快照有不同的合并规则，需要给每个区块另定归属。"),
    ("固定响应顺序，保留第一次尝试",
     "把故障缩到一张表和两个请求。为每次选择分配递增序号，记录用户动作、发出、响应到达、提交给组件和可见内容。请求拦截器按序号持有第一份响应，第二份完成后再释放第一份。把服务端版本与 DOM 中真正可读到的版本分开存。\n\n"
     "本地模型用虚拟毫秒。第 0 毫秒选 A，第 5 毫秒选 B。B 在第 15 毫秒完成，A 在第 50 毫秒完成。若检查在第 15 毫秒结束，35 毫秒的风险窗口没有覆盖。检查要到所有相关请求均已终结、组件已提交最后一帧为止。保活和后台轮询不属于这组请求。"),
    ("同时观察组件和测试进程",
     "执行包的 assets/workbench.html 在浏览器中重放两个受控的 Promise。点击“放行新响应”后先读结果，再放行旧响应。观察页面显示、断言关闭的时机和末次渲染。页面不访问网络，操作日志只表示先后顺序。换到真实页面时用应用事件或测试探针标记本批完成，收起探针后再跑生产构建。\n\n"
     "Playwright 项目先关闭用例重跑，保留所有尝试的跟踪。下方命令需在已有 Playwright Test 的项目内执行，文件名换成实际测试。若首次失败才重跑并且只在重跑时录制，最早那张错误快照就丢了。",
     "npx --no-install playwright test tests/filter.spec.ts --workers=1 --retries=0 --trace=on"),
    ("三种表象分别查哪条记录",
     "旧响应晚到且写入当前区，查提交前是否仍比对选择序号。旧响应正确丢弃、最终内容也正确，但测试提前宣告完成，查断言覆盖的时间段。正常模式与这两种故障都保留 B 的原始响应，故意替换绑定数据则用来检查页面是否正确消费了 B。\n\n"
     "浏览器取消请求只能证明该调用端做了取消处理。若后端会写入，还要另查接收端的最终次数。服务工作线程或本地缓存可能让网络拦截失去作用，先确认两个请求的观察点真实命中，再解释结果。若同时注册了通用路由和精确路由，给两个处理器各记一个标记。相同请求只能在预定放行点结束，先核对命中的处理器和响应体，再查界面。"),
    ("用运行次序辨别共享污染",
     "保存首次失败的制品、上下文、跟踪和数据命名空间。按单独运行、前置用例后运行、交换顺序、独立账号并发四组比较。只在并发时失败就同步两组的关键动作，检查共享键和清理顺序。只在旧会话失败就比对存储和缓存，不能直接判成环境问题。\n\n"
     "修脚本时保留会晚到的旧响应。先确认已知缺陷仍能使新断言失败，再在修复版重复相同顺序和反向顺序。发现跨账号内容或重复写入，立即停掉共享测试，封存最早的轨迹并核对影响范围。"),
]
ROUTE = [("选择", "为 A、B 分配不同序号，B 代表最后意图"), ("响应", "先完成 B，保留 A 的待处理状态"),
         ("第一次命中", "记录 B 可见，继续观察相关请求"), ("迟到", "释放 A，核对它是否改写当前区"),
         ("结束", "将脚本结束时点与最终内容分别对照，不符就定位哪个动作提前")]
CASES = [
    ("同序基线","两个筛选返回可辨认的结果","逐个发起并等前一项完成","保存交互顺序和两个区域的可读文本","每次都显示本次内容，空态不能混入上一项","清除选择，再换顺序执行"),
    ("逆序完成","两个响应由拦截器分别持有","后发先回，等新内容显示后放行旧响应","查接收日志、序号和最后一帧","旧响应不能覆盖当前选择","解除拦截，用相反到达次序复查"),
    ("同文不同记录","两条结果的显示名称相同，明细编号不同","从第二项进入明细","导航参数和服务读回按记录号核对","只匹配名称的定位不能作为通过依据","还原名称后重复明细操作"),
    ("短暂成功","先展示正确内容，终帧由受控旧版本替换","运行修复前后两套断言","比对首次命中和脚本结束时刻","修复后应能报告终帧过期","恢复正确提交逻辑并重放错序"),
    ("首轮丢证","保留第一轮报告，移走其跟踪副本","重跑并比较两个进程标识","查迭代编号、制品和轨迹清单","第二次成功不能补写第一次原因","找回首轮证据或标为待复现"),
    ("会话隔离","两份测试上下文共用浏览器进程","在一端修改筛选记忆，另一端刷新","读各自存储和页面初始条件","独立会话不能继承另一端的敏感条件","销毁测试上下文后交换角色"),
    ("慢渲染","请求已结束，组件提交受控暂停","在交互可用前尝试下一步","记录按钮可操作状态和提交事件","不会在未绑定新数据时对旧记录生效","释放暂停后验证只完成一次"),
    ("缓存命中","为首个查询准备旧缓存","切到新条件后返回缓存页，再前进","对照缓存版本及重新验证请求","按约定刷新，标记过期时不可提交错误数据","移除测试缓存，冷启动再查"),
    ("共享数据清理","两个执行进程使用独立数据键","在一个进程结束清理时读取另一份记录","查仓库删除范围和进程归属","清理不得影响仍在运行的用例","撤销共享租约后并行回归"),
    ("离开页面","新旧请求待返回，目标视图允许卸载","导航到其他页面后再释放两个响应","检查目标页状态与未处理异常","卸载组件不再改写新页面或重复通知","重新进入并核实加载次数"),
    ("请求失败后的可重试性","第二次筛选得到明确失败","保留旧响应到最后，手动重试第二项","查看错误说明、重试参数及目标版本","只能重试新意图，不可静默显示旧结果","恢复端点后核对错误提示消失"),
    ("无障碍定位遇到重名","可见区和隐藏区有同名动作","分别用键盘和辅助技术定位操作","读可访问名称、焦点和实际命中元素","不得依赖 DOM 顺序点中隐藏副本","移除隐藏副本并重复同样选择"),
]
SOURCES = [
    ("Microsoft Playwright · 路由匹配回归测试","https://github.com/microsoft/playwright/blob/main/tests/page/page-route.spec.ts","保留每次拦截命中的处理器和响应内容，先确认故障确实落在预定请求上。"),
    ("Playwright · 网络拦截","https://playwright.dev/docs/network","固定返回先后前，先验证目标请求能被拦截。"),
    ("Playwright · 自动重试断言","https://playwright.dev/docs/test-assertions","首次满足条件就能通过的断言，还需在批次结束时检查最终状态。"),
    ("MDN · AbortController","https://developer.mozilla.org/en-US/docs/Web/API/AbortController/abort","区分停止客户端等待和下游已经完成的操作。"),
]
FAULTS = {
    "stale_commit": ("取消提交前的选择序号检查","B 已经显示，A 却在最后改写了结果。两次响应都成功，问题出在组件提交。"),
    "early_exit": ("断言在首次匹配时结束","结果最终仍为 B，但测试关闭得太早。此时换成迟到覆盖的产品版本，断言也可能放过。"),
    "bad_binding": ("新响应误用旧缓存的内容","B 正常到达，最后一帧的值却来自 A。对照响应和组件写入可以把排查范围缩到数据绑定。"),
}


def simulate(fault):
    actions = [[0, "A", 50], [5, "B", 10]]
    queue = [(at, "send", name, delay) for at, name, delay in actions]
    heapq.heapify(queue)
    pending, frames, receive = set(), [], []
    current = closed = None
    while queue:
        at, action, name, delay = heapq.heappop(queue)
        if action == "send":
            pending.add(name)
            current = name
            heapq.heappush(queue, (at+delay, "reply", name, 0))
            continue
        pending.remove(name)
        receive.append([at, name, "v"+name])
        if current == name or fault == "stale_commit":
            payload = "vA" if fault == "bad_binding" else receive[-1][2]
            frames.append([at, name, payload])
        if closed is None and (not pending or (fault == "early_exit" and frames[-1][2] == "vB")):
            closed = at
    return {"choices": actions, "replies": receive, "writes": frames, "checked_until": closed}


def assess(raw):
    intents, replies, writes, end = (raw[k] for k in ("choices","replies","writes","checked_until"))
    if intents != [[0, "A", 50], [5, "B", 10]] or replies != [[15,"B","vB"],[50,"A","vA"]] or not writes or type(end) is not int:
        raise ValueError("未形成约定的错序响应或没有观察到提交")
    issues = []
    if end < max(t for t,_,_ in replies):
        issues.append(f"第 {end} 毫秒停止检查，尚有响应未到达")
    for t, key, value in writes:
        latest = max((x for x in intents if x[0] <= t),key=lambda x:x[0])[1]
        if key != latest or value != "v"+latest:
            issues.append(f"第 {t} 毫秒意图为 {latest}，却由 {key} 写入 {value}")
    if writes != [[15,"B","vB"]] and not issues:
        issues.append("提交次数或提交时机与唯一有效响应不符")
    return issues

STUDY = (
    "把等待时间从 10 调到 80 毫秒，能修掉竞态吗",
    "后发的 B 固定在第 15 毫秒呈现，A 分别在第 8、20、50、90 毫秒完成。对照两种提交规则，均在第 15 毫秒起再等待表中时长后取一次快照。每行分别计算四次操作的末帧与脚本报告。实际项目用同一批已脱敏的响应间隔替换这四档，固定浏览器与执行槽。",
    ["额外等待（毫秒）", "旧逻辑末帧错误（次）", "快照漏报（次）", "带序号检查的末帧错误（次）"],
    "等 10 毫秒仍会放过两次晚到覆盖，等到 80 毫秒能在这四组里全部检出，但三次错误依然发生。序号保护解决这项提交冲突。批次终结断言负责发现回归。样本最大延迟不能拿来设全站休眠时间。"
)


def measure():
    rows = []
    for wait in (0, 10, 40, 80):
        wrong = skipped = fixed = 0
        for old_time in (8, 20, 50, 90):
            events = sorted([(old_time, 1, "A"), (15, 2, "B")])
            screen = sampled = guarded = None
            for at, index, value in events:
                screen = value
                if at <= 15 + wait:
                    sampled = value
                if index == 2:
                    guarded = value
            wrong += int(screen != "B")
            skipped += int(screen != "B" and sampled == "B")
            fixed += int(guarded != "B")
        rows.append([wait, wrong, skipped, fixed])
    return rows
