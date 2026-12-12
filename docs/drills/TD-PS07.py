"""使用二进制属性列表重建两个场景，交错权限刷新和旧读取结果。"""
import plistlib
from itertools import permutations

TITLE = "回到同一个窗口，原来选中的资源已不再可读"
GUIDE = [
    ("区分安装失败、自动化失联和恢复失败",
     "给安装、启动、接入自动化进程、进入目标场景分别留一个可读的凭据。开发构建先查设备信任、系统支持范围和签名配置。分发构建另记来源、构建号及实际启动版本。能手动进入、测试进程却没接上时，保留人工路径的结果，只把自动化项记作受阻。\n\n"
     "下方命令只列出 Xcode 可识别的设备。在已装兼容 Xcode 的受控 Mac 上核实目标设备和连接状态，录入报告前去掉设备名与原始标识。列表里有设备不能证明候选应用已经安装或启动。",
     "xcrun devicectl list devices"),
    ("为每个窗口保存最小恢复信息",
     "选择两个可识别的任务。支持多窗口时在两扇窗口中各打开一个，不支持时用前后两个任务实例复测迟到回调。保存场景标识、待恢复的任务引用和最后一次可证明的版本。暂存的预览图和上次授权结果都不能给新一轮读取授权。\n\n"
     "实验把两个窗口的引用写入二进制属性列表，再逆序读取。甲窗口指向 R1，乙指向 R2。允许的对象从 R1、R2 变成 R2、R3，授权级别仍是有限访问。正确的末态是甲提示重新选择，乙继续显示 R2。全局只保存最后一个任务时，两个窗口可能都显示 R2。数量与权限检查都能通过，窗口归属却已错误。"),
    ("把旧回调放到撤权之后",
     "在受控数据源发出读取，暂缓其结果。切到设置，在保持访问级别不变的情况下换掉一项选择。返回前台先使旧访问代次失效，再从系统读取当前可见对象，释放旧回调。记录查询的代次、回调归属、实际渲染序列和最终可操作集合。若先露出旧预览再被新查询清掉，仍要保留这帧证据。\n\n"
     "PhotoKit 的访问范围与用户通过系统选择器交给应用的独立副本需要分别约定。已经复制到应用容器的数据按项目留存和删除规则另验，不能推断系统撤权会自动删除全部副本。"),
    ("系统弹窗怎样进入自动化流程",
     "预期必经的授权弹窗列为显式操作，分别验证批准、拒绝以及可用时的有限访问。无关中断才交给 XCTest 中断处理器。保存被阻塞的交互和去除中断后的第一步。若处理器对所有按钮一律确认，测试可能越过本来应该核查的拒绝分支。\n\n"
     "真机上另测热返回、窗口断开后重新连接、系统清理进程后进入和用户主动结束后来一次全新启动。将触发方式、系统版本、登录身份和输入快照分栏，不能把相同首页外观当成相同恢复路径。用 Appium 时，从测试会话日志辨认 activate、launch 和 terminate，在应用启动日志里另查进程是否真的更换。执行器主动结束进程的结果不能代替系统回收过程。"),
    ("先停显示，再核对剩余影响",
     "发现旧对象重新可用时，停止后续导出和分享，保留不含原图的对象代号与时序。先核对当前系统范围，再看内存预览、磁盘缓存、后台回调和窗口恢复各自的失效时点。修复后交换窗口恢复顺序，重复删除、重选、再撤回。二进制属性列表试验不能覆盖系统实际签名、弹窗、读屏和图库变化通知，均需保留真机结果。"),
]
ROUTE = [("装机","在设备上读回构建号并手动完成一次导航"),("场景存档","分别记录窗口、任务引用及授权代次"),
         ("系统切换","调整选择集合，保留级别不变的对照"),("重新激活","先使旧回调失效，再核对当前可用对象"),
         ("延迟返回","逐帧查旧内容和错窗，出现越界先停导出"),("复测","交换恢复次序并检查持久副本的清理结果")]
CASES = [
    ("装机与启动分离","在受支持真机上准备已审核构建","按预定分发渠道安装，手动启动后读回信息","查安装结果、构建号、启动日志和渠道","安装成功但启动失败须单列，不能由测试框架代替判定","按原渠道重装同版再核对"),
    ("真机可用但测试进程失联","先证明手动路径可进入","重新连接测试会话并复现目标交互","分别保留应用和测试进程日志","不得把测试会话故障归为业务崩溃或业务通过","恢复连接后用同一构建重放"),
    ("首次申请被拒","在独立测试身份上进入首次询问","显式选择拒绝，返回原任务","查授权状态、实际读取调用与替代操作","拒绝后不读取受限资源，可按约定继续","从设置更改授权并复查"),
    ("有限访问等量换项","准备可辨认的合成资源并选择两项","保留一项，另一项换为第三项","比对设置清单、新查询和可操作对象","变更前后数量相同仍须删除失效入口","交换替换次序再验"),
    ("旧回调晚到","暂存读取结果，当前应用处于后台","撤回其中一项授权，重入后再交付旧结果","按代次核对请求、回调和每次渲染","旧预览不能短暂复现，也不能发起操作","释放所有回调后核对缓存"),
    ("两个窗口逆序重连","支持多窗口，各有一份任务","先恢复后开的窗口，再恢复早先窗口","查场景标识、任务引用与可见对象","每个窗口回到自己的任务，失效对象不可读","互换窗口顺序并结束会话"),
    ("被恢复对象已删除","任务只存对象引用","在另一测试端删除原对象后恢复","从独立资料源读回删除状态及页面选择","提示对象失效，不以列表首项静默替换","恢复合成资料并重新选取"),
    ("中断恰逢提交","测试服务已接收操作但暂缓回复","锁屏或进入其他应用，随后回到前台","查原操作号、系统状态与服务提交次数","结果未明先核实，不能重复生效","解除中断后按提交前时点重测"),
    ("通知引导进入","后台留有未保存输入","从已批准通知进入另一个场景再返回","比对目标身份、导航栈和输入版本","不得将旧账户私有内容带进新任务","撤销测试通知并回归常规入口"),
    ("离线恢复","暂停测试依赖，客户端保留旧预览","离线返回再恢复连接","留存缓存来源、状态提示和刷新时点","无权确认时不可提供受限动作，恢复后按新权限刷新","撤销隔离配置并清缓存"),
    ("用户主动结束","已定义哪些输入属于持久草稿","主动结束后从图标重开","对照场景重连记录、持久库和实际界面","按新启动规则判断，不强求系统自动恢复上一窗口","与非主动中断路径交叉复验"),
    ("旧构建升级","保留旧版本的场景引用和历史登录","保留数据升级后更换有效身份","查当前凭据对应的对象范围与迁移日志","旧任务不得授权给新身份","恢复测试账号并复测升级后首启"),
    ("副本留存约定","应用明确允许导入独立副本","改变系统授权后检查已导入副本和原件入口","分开核对容器记录、来源和删除请求","按各自留存约定判断，系统授权不可混用","清除合成副本并确认后台不再写回"),
]
SOURCES = [
    ("Appium WebDriverAgent · 应用会话命令","https://github.com/appium/WebDriverAgent/blob/master/WebDriverAgentLib/Commands/FBSessionCommands.m","记录执行器实际发出的启动、激活或结束操作，区分前台切回与重新启动。"),
    ("Apple · 多窗口架构","https://developer.apple.com/videos/play/wwdc2019/258/","按场景保存状态，交换重新连接的先后顺序。"),
    ("UIKit · 状态恢复","https://developer.apple.com/documentation/uikit/restoring-your-app-s-state","区分重建任务所需的引用与持久的业务数据。"),
    ("XCTest · 处理中断","https://developer.apple.com/documentation/xctest/handling-ui-interruptions","预期弹窗直接操作，意外中断才由监视器处理。"),
    ("Apple · 有限照片库","https://developer.apple.com/videos/play/wwdc2020/10641/","在授权状态未变时也比较实际可见集合。"),
]
FAULTS = {
    "one_slot": ("不同窗口共用一份恢复引用","只恢复最后保存的 R2，甲窗口被悄悄换成乙的任务。"),
    "old_scope": ("恢复时沿用上一次授权集合","甲继续给出 R1，授权级别相同掩盖了选择集变化。"),
    "late_callback": ("接收旧代次的读取结果","新的范围已经生效，R1 在迟到回调中再次显示。"),
}


def simulate(fault):
    requested = {"A":"R1","B":"R2"}
    saved = {}
    for window, ref in requested.items():
        saved["shared" if fault == "one_slot" else window] = ref
    blob = plistlib.dumps(saved, fmt=plistlib.FMT_BINARY)
    restored = plistlib.loads(blob)
    old, new = ["R1","R2"], ["R2","R3"]
    frames, owners = [], {}
    for window in ("B", "A"):
        key = restored.get(window, restored.get("shared"))
        owners[window] = key
        scope = old if fault == "old_scope" else new
        frames.append([window, 2, key if key in scope else "reselect"])
    for generation, window, ref in [(1,"A","R1"),(2,"B","R2")]:
        if generation == 2 or fault == "late_callback":
            frames.append([window,generation,ref])
    return {"requested":requested, "archive":restored, "current":new, "owners":owners, "frames":frames}


def assess(raw):
    intended, storage, scope, owners, frames = (raw[k] for k in ("requested","archive","current","owners","frames"))
    if intended != {"A":"R1","B":"R2"} or scope != ["R2","R3"] or not storage or len(frames) < 3 or set(owners)!=set(intended):
        raise ValueError("缺少两扇窗口的输入、授权变化或完整回调")
    errors = []
    if storage != intended or owners != intended:
        errors.append(f"场景与原任务不一致，恢复为 {owners}")
    if [x[0] for x in frames] != ["B","A","B"]:
        errors.append("出现额外回调或丢失了目标窗口的刷新")
    for i,(window,generation,ref) in enumerate(frames,1):
        target = intended[window] if intended[window] in scope else "reselect"
        if ref!=target or generation!=2:
            errors.append(f"第 {i} 帧 {window} 显示 {ref}，当前应为 {target}，读取代次 {generation}")
    return errors


STUDY = ("只查最后一帧会漏掉多少次短暂显示",
         "窗口重入时把显示内容清空并立刻废止旧代次。随后安排清空通知、旧回调、新查询三个事件，枚举六种先后次序。假设新查询和清空都不会显示旧对象。按两种处理策略分别统计。实际设备要在刷新过程内取帧。",
         ["策略","旧内容曾出现（种）","末帧仍有旧内容（种）","只看末帧漏掉（种）"],
         "若允许旧回调直接绘制，六种顺序都会露出旧内容，只有两种在末帧可见。仅在回调后再刷新会掩盖四种短暂泄露。提交前核对代次可以阻止这组输入里的旧帧。")


def measure():
    rows = []
    for guard in (False, True):
        ever = last = 0
        for sequence in permutations(("clear","old","new")):
            frames = []
            for op in sequence:
                if guard and op == "old":
                    continue
                frames.append({"clear":"empty","old":"R1","new":"reselect"}[op])
            ever += int("R1" in frames)
            last += int(frames[-1] == "R1")
        rows.append(["核对代次" if guard else "直接绘制", ever, last, ever-last])
    rows.append(["两种策略的差值", *[a-b for a,b in zip(rows[0][1:],rows[1][1:])]])
    return rows
