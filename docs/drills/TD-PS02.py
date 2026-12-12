"""让两个解析器经由版本协商取回同一份物理量。"""

import json

TITLE = "结构都能解析，旧端为什么少了一条、时长却放大了千倍"

GUIDE = [
    ("把支持范围写成真的能相遇的组合",
     "先收集线上仍会发请求的客户端构建和网关路由。区分客户端实现、实际提供服务的版本、双方最终选中的表示格式。同一台新服务可以同时输出两种格式。只列客户端与服务的发布号，看不出网关是否把旧客户端也转到了新表示。\n\n"
     "实验约定旧端仅识别格式 1，新端可以退回 1，旧服务不懂 2，新服务同时支持两者。四种组合中只有新端访问新服务时选 2。现场替换成真实协商头和回退路径。无法得到仍受支持的旧端构建时，可以先核传输差异，保留旧端行为未证实这一项。"),
    ("让输入能分辨排序和表示两种变化",
     "固定五行源数据，按采集时刻、记录键升序读取，取页大小为 2。第一行 A 的时长为 1250 毫秒。B 和 C 的时刻同为 20，刚好落在页边界两侧。原表故意打乱插入顺序，避免稳定的写入次序掩盖排序问题。\n\n"
     "源表以整数毫秒记录，格式 1 原样传输，格式 2 以整数微秒传输，两代消费端最终都换算到微秒。比较器不走服务侧的格式转换，直接用源表算出每个键应有的消费值。现场应优先选择独立的物理测量或原始计时记录，不能拿另一次同版本响应充当依据。"),
    ("先比较收到的字节，再看消费行为",
     "若新服务把内部微秒数填进格式 1 的旧字段，A 的线上数值就从 1250 变为 1250000。旧端识别为毫秒，又乘 1000，内部得到 1250000000 微秒。字段名和整数类型全部合法，只有旧调新这一格受损。先回看协商结果，再检查序列化前后单位，能把服务错误与客户端换算错误分开。\n\n"
     "接入真实系统时同时保留脱敏后的原始响应、解析出的值和实际参与显示或计算的值。只有展示文案无法判别中间值是否已溢出。换算出非整数时额外确认截断位置和舍入方向，另找刚跨精度边界的输入。"),
    ("续页标记必须能定位到同一时刻的下一行",
     "正确的第一页返回 A、B，续页从组合键 (20, B) 之后继续。若下一次仅筛选时刻大于 20 的记录，C 就消失，后面仍能返回 D、E，结束标记也很正常。两种访问新服务的组合都会出现缺口。查出第一个不相等的键，比比对最终页数更容易定位。\n\n"
     "实验由服务端保存位置，客户端只回传不透明标记。对照源按固定快照重排。生产协议若允许中途空页，应看标记判断结束。标记重复或请求数超出独立边界时先停止追页并保留现场，不能在收集时悄悄丢掉重复项。"),
    ("回退也可能改变判断",
     "先解除有问题的表示或路由，在干净快照上逐格重跑，再让新端拿着已缓存的标记切到旧服务。按协议验证继续读取、重新开始或明确拒绝的分支。新建会话恢复正常，不足以说明已经发出去的标记都可继续使用。\n\n"
     "将稳定读取与活跃数据分开验证。稳定快照可以逐键比较全量，实时列表要明确更新会不会引起重排、是否承诺看见中途加入的行。契约若只保证最终可刷新，另测刷新路径，不能擅自把新插入的每一行都判为旧游标漏读。"),
]

ROUTE = [
    ("版本入口", "固定客户端和提供方，核对最终协商的表示"),
    ("源快照", "独立换算单位，按时刻和键排序，选跨页同值组"),
    ("响应原文", "逐页记录请求标记、表示编号、数值和下一标记"),
    ("消费结果", "先找第一个缺失或重复的键，再按键对齐实际微秒数"),
    ("回退窗口", "保留旧标记切换实例，验证续读或重启分支"),
]

CASES = [
    ("旧版基准", "旧端旧服务仍可运行，快照已冻结", "按默认请求走到最后一页", "协商头、完整键序列和消费端单位", "与独立快照相符，差异先列为既存问题", "清应用缓存并换快照复跑"),
    ("旧端访问候选服务", "保留原客户端和一条非整秒读数", "只切换服务版本，复用旧端请求", "线上整数、约定单位与客户端计算值", "同一物理量在消费端保持一致", "切回旧路由，复查受影响记录"),
    ("新端回退", "新端宣告可接受两种格式", "把新端固定到旧服务实例", "实际协商格式、解析器和缺省分支", "采用旧单位并保留原行为，不得沿用新格式解析", "恢复新实例，清除协商缓存重试"),
    ("双新精度", "候选支持更细单位且旧端不参与", "输入跨过旧精度边界的相邻两值", "源计时、编码原文及运算前结果", "在新契约精度内可区分且无整数溢出", "换回原精度对照并恢复输入"),
    ("同刻跨页", "至少两条相同时刻的记录被页界分开", "逐页回传原标记，保持过滤条件不变", "快照排序、相邻页首尾键和标记链", "同刻行按次键各出现一次，不得跳行", "改页大小移动边界后复测"),
    ("合法空页", "服务允许空页且空页之后仍有记录", "让中间页返回空数组及有效续页标记", "客户端下一次请求及最终聚合值", "继续取完后续记录，禁止把空页当终点", "取消空页干预，检查满页结尾"),
    ("循环标记", "在替身设置可识别的循环及请求上限", "令两页相互引用并观察客户端终止", "连续请求标记、终止原因和已显示内容", "有限停止且标明不完整，不得展示为已读全", "移除循环，清续页状态后重读"),
    ("回退时持有未用标记", "新服务已发标记且有旧实例可切换", "在第二次请求前切换到旧实例", "路由、标记版本、错误类型和恢复动作", "按约定继续或明确重启，不能静默漏页", "切回原版本并清理缓存标记"),
    ("过滤参数变化", "标记绑定筛选范围", "首屏后修改过滤条件并尝试复用原标记", "新旧参数、后端校验与界面提示", "旧标记不得混入新范围，按协议拒绝或重新开始", "恢复原筛选并重新获取标记"),
    ("字段缺省变化", "旧端对缺省、零和显式空值分支不同", "让候选分别发出这三种响应", "响应原文与客户端最终操作", "逐项遵循已发布语义，不能用结构合法代替行为检查", "关闭覆盖，回测正常值"),
    ("网关改写错误", "网关按类型决定是否允许重试", "分别返回永久拒绝与短时不可用", "源响应、网关输出及客户端尝试次数", "永久拒绝不触发无界重试，临时故障遵守重试约定", "恢复正常上游并排除挂起任务"),
]

SOURCES = [
    ("Google AIP-180 · 兼容性", "https://google.aip.dev/180", "把表示含义、默认行为和分页变化都交给仍在使用的客户端验证。"),
    ("Google AIP-158 · 分页", "https://google.aip.dev/158", "保持其他参数不变，客户端只回传标记，允许空页时由续页标记决定终止。"),
    ("PostgreSQL · LIMIT 与 OFFSET", "https://www.postgresql.org/docs/current/queries-limit.html", "在重复主排序值上增加能确定唯一顺序的次键，独立核对跨页顺序。"),
    ("Django REST framework · CursorPagination", "https://github.com/encode/django-rest-framework/blob/main/rest_framework/pagination.py", "参考重复排序值下定位下一页的处理，另用唯一组合键实现可观察的边界实验。"),
]

FAULTS = {
    "wire_unit": ("候选服务在旧表示中也发送微秒", "仅旧调新组合多乘了一次 1000，首条记录的线上数值就能定位。"),
    "time_only": ("候选服务续页只比较时间，忽略同刻的次键", "两种客户端访问候选服务时都跳过 C，仍会正常读到最后一页。"),
}


def _source():
    return [["D", 30, 6], ["C", 20, 8], ["E", 40, 0], ["A", 10, 1250], ["B", 20, 21]]


def simulate(fault):
    source, sessions = _source(), []
    for client in (1, 2):
        for server in (1, 2):
            version = min(client, server)
            token, positions, pages, readings = "", {}, [], []
            for step in range(len(source) + 1):
                start = positions.get(token)
                remaining = sorted(source, key=lambda row: (row[1], row[0]))
                if start is not None:
                    if server == 2 and fault == "time_only":
                        remaining = [row for row in remaining if row[1] > start[0]]
                    else:
                        remaining = [row for row in remaining if (row[1], row[0]) > start]
                items, more = remaining[:2], ""
                if len(remaining) > len(items):
                    more = "p" + str(step + 1)
                    positions[more] = (items[-1][1], items[-1][0])
                factor = 1000 if version == 2 or (server == 2 and fault == "wire_unit") else 1
                payload = {"format": version, "items": [[key, ms * factor] for key, _, ms in items], "next": more}
                wire = json.dumps(payload, separators=(",", ":"))
                pages.append({"sent": token, "response": wire})
                decoded = json.loads(wire)
                for key, val in decoded["items"]:
                    readings.append([key, val * (1000 if decoded["format"] == 1 else 1)])
                token = decoded["next"]
                if not token:
                    break
            sessions.append({"client": client, "server": server, "pages": pages, "readings": readings})
    return {"source": source, "sessions": sessions}


def assess(raw):
    if raw["source"] != _source():
        raise ValueError("源快照不完整")
    versions = {(1, 1): 1, (1, 2): 1, (2, 1): 1, (2, 2): 2}
    pairs = [(run["client"], run["server"]) for run in raw["sessions"]]
    if len(pairs) != len(versions) or set(pairs) != set(versions):
        raise ValueError("跨版本会话缺失或重复")
    values = {key: ms * 1000 for key, _, ms in raw["source"]}
    keys = [key for key, _, _ in sorted(raw["source"], key=lambda r: (r[1], r[0]))]
    issues = []
    for run, pair in zip(raw["sessions"], pairs):
        fmt = versions[pair]
        pages = run["pages"]
        if not pages or not run["readings"]:
            raise ValueError(f"{pair} 缺少交互或消费结果")
        token, sent, received = "", set(), []
        for i, page in enumerate(pages, 1):
            if page["sent"] != token or token in sent or (i > 1 and not token):
                raise ValueError(f"{pair} 第 {i} 页的请求标记无法衔接")
            sent.add(token)
            body = json.loads(page["response"])
            if body["format"] != fmt:
                issues.append(f"{pair} 第 {i} 页应使用格式 {fmt}")
            for key, value in body["items"]:
                received.append(key)
                if type(value) is not int or key not in values or value * (1000 if fmt == 1 else 1) != values[key]:
                    issues.append(f"{pair} 第 {i} 页 {key} 的格式 {fmt} 线上值 {value} 与源时长不符")
            token = body["next"]
            if not isinstance(token, str):
                raise ValueError("缺少可核对的结束标记")
        if token:
            raise ValueError(f"{pair} 仍有未取的后续页")
        if received != keys:
            issues.append(f"{pair} 服务实际键序列 {received}，按源表应为 {keys}")
        if [row[0] for row in run["readings"]] != received:
            issues.append(f"{pair} 客户端没有按收到的顺序消费每条记录")
        for key, observed in run["readings"]:
            if key not in values or observed != values[key]:
                issues.append(f"{pair} 消费端 {key} 取到 {observed} 微秒，源表应为 {values.get(key)} 微秒")
    return issues


STUDY = (
    "翻到第二页前有人改了列表，哪种承诺还能兑现",
    "按排序值 10、20、30、40、50 依次放入 A 至 E，每页两行。读完 A、B 后仅改一次数据。分别用实时行号偏移、实时组合键续读和冻结快照续读，保留客户端看到的全部键及重复项。插入的 X 排在 15 或 25，删除移走 A，改序则让 D 移到 5 或 A 移到 45。现场应让两次请求命中同一过滤范围，记录更新提交点及每页看到的数据版本。",
    ["第一页后的变化", "实时偏移", "实时组合键", "冻结快照"],
    "前插 X 后，偏移读取会重复 B。删除 A 后，偏移读取会跳过 C。组合键在这两种变化下保住了尚未读取的原行，但当 D 移到 5，它也找不回 D。若承诺按首次查询读全，需固定快照或冻结成员和次序，并评估长时间持有快照的成本。实时列表可选择重新刷新，须明确中途新行和改序行的可见范围。这组比较只改变一次数据，没有覆盖持续写入。",
)


def measure():
    original = {name: rank for rank, name in enumerate("ABCDE", 1)}
    base = {key: rank * 10 for key, rank in original.items()}
    results = []
    for label, key, change in (("无变更", "", 0), ("前插 X", "X", 15), ("后插 X", "X", 25),
                               ("删除 A", "A", None), ("D 前移", "D", 5), ("A 后移", "A", 45)):
        live = base.copy()
        if change is None:
            del live[key]
        elif key:
            live[key] = change
        outputs = []
        for strategy in ("offset", "cursor", "snapshot"):
            read, last = [], None
            while True:
                view = base if not read or strategy == "snapshot" else live
                ordered = sorted((rank, item) for item, rank in view.items())
                if strategy == "cursor" and last:
                    remaining = [pair for pair in ordered if pair > last]
                else:
                    remaining = ordered[len(read):]
                page = remaining[:2]
                if not page:
                    break
                read.extend(name for _, name in page)
                last = page[-1]
            outputs.append("".join(read))
        results.append([label] + outputs)
    return results


CASES.extend([
    ("首屏后插入或删除", "页大小固定，已知接口承诺的快照范围", "在第一页返回后分别于页首插入一行、另起一轮删除已读行", "首屏末键、变更提交点、后续所有键和重复记录", "逐轮按约定识别漏读与重读，不能先去重再核对", "复位数据并在冻结快照中复跑"),
    ("排序字段改变", "支持修改排序值且客户端要求读全", "分页间将一条未读行移到游标前，再独立把已读行后移", "更新前后组合键、完整响应和最终消费列表", "检查是否满足读全承诺，允许实时变动时另核刷新能否补齐", "恢复原排序和会话，重新建立快照"),
])
