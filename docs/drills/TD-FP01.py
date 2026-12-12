"""按虚拟时钟推进模板缓存、晚到刷新与单次渲染。"""
from string import Template
import json

TITLE = "切回后才到达的刷新结果，能不能改写线上消息"

GUIDE = [
    ("把标签、缓存和发出的字节分列", "从发布端导出每次切换的代次、允许的修订和生效点。缓存命中的请求可能根本不查发布端，所以同一验证请求还要带上实例、实际取出的模板和出站消息。平台团队负责提供时间线，应用团队负责在最后一道消息转换之后取样。原件在授权环境内比对角色、顺序与内容，外部报告只留脱敏差异。"),
    ("制造一个乱序窗口", "本机以虚拟毫秒排列事件。第 10 毫秒切到候选，常驻实例发出刷新。第 12 毫秒已经切回，新的刷新在第 13 毫秒写入。延后的旧请求到第 16 毫秒才完成。若按返回先后覆盖，第一次验证读到稳定修订，第二次却读到候选。新实例只经历切回后的读取，可用来排除标签本身仍指向候选。\n\n代次必须描述发布动作。相同的稳定模板被再次启用时，内容修订可以相同，生效代次却已经改变。现场可以让缓存写入比较代次，或为每次切换创建独立缓存空间。前者要验证并发写入原子性，后者要核对旧空间何时释放。"),
    ("变量里也有占位符", "原始输入包含字面量 $role。按一次替换的约定，消息应当保留这五个字符。错误渲染器把已替换的消息再当模板展开，导致内容改变，所有实例的修订号却仍正确。对外发送前还做一次 JSON 编解码，避免把传输转义误认成用户文本变化。实验使用标准库模板，不模拟厂商的控制标记或网络延迟。"),
    ("先止住错误，再恢复缓存", "看到切回后重新发出候选内容，立即停止对应实例接流，冻结异常缓存和在途刷新记录。在隔离副本恢复生效代次，先让延迟请求全部结束，再让新请求重建缓存。逐实例通过原输入、缺值和正常输入，随后触发一次新的后台刷新。若只是清空缓存，旧任务还可能在清空后重新写入。"),
]
ROUTE = [
    ("发布端", "记录候选启用和稳定版重新启用的代次。"),
    ("常驻实例", "阻塞候选刷新，先完成回退刷新。"),
    ("消息出口", "用含占位符的变量比对单次渲染结果。"),
    ("迟到更新", "释放挂起的刷新，再读常驻和新实例。"),
    ("故障隔离", "版本偏差查写入代次，内容偏差查渲染次数。"),
]
CASES = [
    ("冷启动取版", "发布标签已生效且新实例无缓存", "定向发送一条固定输入", "保留首次版本查询及出站消息", "修订和依赖均在批准组合内", "销毁测试实例，再用常驻实例对照"),
    ("到期首读", "旧提示词已预热，刷新期限可控", "跨过期限连续读两次并记录刷新完成时点", "缓存命中、获取开始和结束时刻", "处在容许窗口内的旧值与超期旧值分列", "等待队列排空，再查稳定版本"),
    ("回退乱序", "候选刷新已发出但尚未写缓存", "先完成回退刷新，再释放候选结果", "同一实例两次出站修订和写入代次", "旧任务不得覆盖回退后的内容", "撤去延迟，跨下一轮刷新重测"),
    ("定界符保真", "变量允许包含普通文本符号", "输入另一变量名、引号和换行", "解码出站消息后对照原字符串", "只展开获批模板中的变量，角色数量不变", "恢复一般文本并再测多轮历史"),
    ("必填与空值", "变量约定已区分缺省和显式空值", "分别省略必填字段和传合法空值", "查看渲染异常和真实出口计数", "拒绝分支没有请求，允许分支不误填旧数据", "清空会话后复测另一组变量"),
    ("引用独立升级", "主模板不变，引用片段有两份修订", "只修改片段绑定并触发刷新", "比对主模板摘要和展开后的片段", "未经批准的混合组合无法对外服务", "恢复依赖清单，验证新旧实例"),
    ("配置读取失败", "准备允许沿用的缓存及无缓存实例", "隔离配置读取，分别发起请求", "读取备用内容来源、有效期和拒绝记录", "只在批准范围内沿用，不能默认读到最新草稿", "恢复读取并重建两类缓存"),
    ("实例漏采", "有独立调度名册和存活探针", "让一台在服实例的出口采集暂停", "以名册核对实际取样实例", "缺失实例保留待核，不能用其余请求补数", "恢复采集后对该实例重跑切换全过程"),
]
SOURCES = [
    ("Langfuse · 后台刷新", "https://langfuse.com/docs/prompt-management/features/caching", "把到期时返回的内容与刷新完成后使用的内容分开查。"),
    ("GitHub · Langfuse Python 缓存队列", "https://github.com/langfuse/langfuse-python/blob/main/langfuse/_utils/prompt_cache.py", "从刷新任务队列找在途时序，乱序故障由本机替身制造，不推断特定版本存在缺陷。"),
    ("Python · 字符串模板", "https://docs.python.org/3/library/string.html#template-strings", "用一次显式变量替换与二次解释做对照，缺值处理另按项目约定验证。"),
]
FAULTS = {
    "late_write": ("缓存按到达先后覆盖", "第 16 毫秒的旧刷新污染常驻实例，第 17 毫秒发出候选模板。"),
    "expand_twice": ("再次展开已填好的用户文本", "字面量 $role 被替换为内部变量，版本读回仍为稳定版。"),
}

def simulate(fault):
    templates = {"S": "摘要 $text", "C": "速记 $text"}
    values = {"text": "保留 $role", "role": "审阅人"}
    updates = [(13, "warm", 3, "S"), (13, "cold", 3, "S"), (16, "warm", 2, "C")]
    cache, writes, wire = {}, [], []
    for t in range(10, 18):
        for when, node, epoch, rev in updates:
            if when != t:
                continue
            if fault == "late_write" or epoch >= cache.get(node, (0,))[0]:
                cache[node] = epoch, rev
            writes.append([t, node, epoch, rev, cache[node][0]])
        if t in (14, 17):
            for node in ("warm", "cold"):
                epoch, rev = cache[node]
                text = Template(templates[rev]).substitute(values)
                if fault == "expand_twice":
                    text = Template(text).substitute(values)
                encoded = json.dumps([{"role": "user", "content": text}], ensure_ascii=False)
                wire.append({"ms": t, "node": node, "epoch": epoch, "rev": rev, "json": encoded})
    return {"switches": [[10, 2, "C"], [12, 3, "S"]], "input": values, "writes": writes, "wire": wire}

def assess(raw):
    if raw["switches"] != [[10, 2, "C"], [12, 3, "S"]] or raw["input"] != {"text": "保留 $role", "role": "审阅人"}:
        raise ValueError("切换脚本或输入版本不匹配")
    if [w[:4] for w in raw["writes"]] != [[13, "warm", 3, "S"], [13, "cold", 3, "S"], [16, "warm", 2, "C"]]:
        raise ValueError("刷新记录不全")
    expect = {(t, n) for t in (14, 17) for n in ("warm", "cold")}
    errors = []
    for t, node, _, _, after in raw["writes"]:
        if after != 3:
            errors.append(f"{t} 毫秒 {node} 缓存退回代次 {after}")
    for event in raw["wire"]:
        key = event["ms"], event["node"]
        expect.remove(key)
        if (event["epoch"], event["rev"]) != (3, "S"):
            errors.append(f"{key} 出站修订为 {event['rev']}，应为 S")
        if json.loads(event["json"]) != [{"role": "user", "content": "摘要 保留 $role"}]:
            errors.append(f"{key} 消息与单次渲染原稿不符，收到 {event['json']}")
    if expect:
        raise ValueError("缺少实例或刷新后取样")
    return errors

STUDY = (
    "刷新间隔越短，旧内容暴露就一定越少吗",
    "隔离实例从第 0 到 18 毫秒每两毫秒读取一次，第 5 毫秒切换版本。按需刷新完成后才返回内容，刷新结果按有效期复用。现场取真实请求时间与发布时间，在副本上重放不同有效期，同时记录读取次数、切换后旧回复数及最大等待。这里把版本库读取耗时设为零，只比较取版次数和过期窗口。",
    ["有效期（毫秒）", "版本库读取（次）", "切换后旧回复（次）", "首次新回复时刻（毫秒）"],
    "有效期 4 和 8 毫秒都在第 8 毫秒才读到新版，前者访问版本库五次，后者三次。有效期 6 毫秒恰好在第 6 毫秒刷新。请求与发布时间的相对位置会改变结果，选策略前应轮换发布时间并复核后台刷新耗时。",
)

def measure():
    rows = []
    for ttl in (2, 4, 6, 8, 12):
        refresh_at, reads, seen = 0, 0, []
        for now in range(0, 20, 2):
            if now >= refresh_at:
                version = "new" if now >= 5 else "old"
                refresh_at, reads = now + ttl, reads + 1
            seen.append((now, version))
        rows.append([str(ttl), reads, sum(t >= 5 and v == "old" for t, v in seen),
                     min(t for t, v in seen if v == "new")])
    return rows
