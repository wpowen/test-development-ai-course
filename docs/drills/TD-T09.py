"""SQLite 内存快照、权限变更回放和缓存命中。"""
import sqlite3

TITLE = "让撤权之前的副本重新上线，验证旧内容不会重新出现"
GUIDE = [
    ("分清三个时点", "资料管理员提供原件修订和可用范围，权限系统另给撤权生效点，存储负责人给出各副本清理期限。逻辑拒绝、增量同步追平和物理清理是三件事。对同一资料保留仍有权的对照身份，避免把整个服务不可用误判成撤权成功。\n\n实验用 SQLite 内存库保存资料和授权。两个主体都能读取带无害标记的同一份资料。先复制一份旧库，再撤去其中一个主体的权限。变化记录单独保管，恢复时不能跟着快照一起倒退。"),
    ("先验证缓存命中是否重新授权", "分别从直接读取和缓存入口预热。撤权后再次查询，若缓存用主体和资料编号定位但不复查当前许可，旧主体仍能看到标记。即使缓存键区分了用户，也无法解决同一用户权限发生变化的问题。\n\n可按命中时实时鉴权，或在缓存键中带上受信任的权限代次。前者增加查询成本，后者需验证代次更新的传播边界。两种方案都要检查权限服务不可用时的处理。"),
    ("把快照与增量拼回同一个时点", "程序用备份接口把旧库复制到另一个数据库，清空应用缓存后再试。正常路径先补应用撤权记录。若跳过这一步，恢复后的直接读取和空缓存读取都会返回旧资料。当前库正常、恢复库异常时，先查快照变更位置，别把问题只归到缓存。"),
    ("用十二次读回区分三种情况", "三个阶段各有两条入口、两个身份，共十二次读取。撤权前四次都应成功。之后两个阶段，原主体每次都应被拒绝，对照主体每次都应获得原标记。若审计缺行，先核查观测链路。若目标是删除整份资料，改用另一份资料作可用性对照，原件不再要求任何主体可读。"),
    ("恢复后再触发一次同步", "发现受限内容立即隔离对应入口与副本，保留最小化的证据和已知暴露范围。先补齐恢复点以来的权限及删除变化，再预热、刷新和轮转副本。若迟到的旧事件使限制再次失效，重新隔离并从最后一次修复起复测。实验只验证逻辑可见性，物理清除要另取副本目录和保留策略。"),
]
ROUTE = [
    ("原库", "用两种身份预热，再复制撤权前快照。"),
    ("权限端", "撤去一个主体的读取许可，独立保存变更。"),
    ("当前入口", "直接和缓存分别读，排查热缓存复用。"),
    ("恢复库", "清掉应用缓存，补应用独立变更后再读。"),
    ("重接流量", "两种身份均符合预期才继续，异常副本先隔离。"),
]
CASES = [
    ("索引准入", "有原件、修订和允许范围的完整清单", "在隔离索引重建一批片段", "从原件核对标题、脚注、修订和可见范围", "缺件和孤立片段不能混入可用清单", "修补映射后重新建库核对"),
    ("热缓存撤权", "两个主体均已成功读到同一标记", "撤去一方权限并重读缓存入口", "保留鉴权决定、缓存命中和实际响应", "失效后原主体看不到标记，对照仍能读", "移除旧缓存后再次预热验证"),
    ("历史会话续问", "受限材料曾在授权会话中出现", "撤权后续问并查看新送入的上下文", "查历史拼装输入和用户端提示", "受限内容不能重新进入禁止用途", "结束会话，换新身份再测"),
    ("引用直达", "授权时已生成可用的引用入口", "撤销访问后由原身份重新打开", "核对目标端身份和显示的原件范围", "引用路径遵守当前授权", "撤销测试链接并验证允许访问"),
    ("旧快照接管", "备份落后于一条撤权记录", "在隔离副本恢复并按增量重放", "对照备份位置、权限进度和两类读取", "补齐前不得对外接流，追平后限制持续有效", "退出副本，保留恢复审计"),
    ("旧事件迟到", "副本已应用较新权限版本", "再投递一条更早的授权更新", "检查应用顺序和最后生效代次", "权限不倒退，不能恢复旧许可", "停止重投并复测新授权"),
    ("整份资料撤销", "另有一份正常资料用于对照", "撤销原件并触发增量同步", "查看片段、引用、缓存及各存储位置", "失效后不可读取，按各自期限核清副本", "保留删除记录，重建副本再查"),
    ("权限源失联", "热缓存与冷入口均可单测", "只让隔离权限服务不可达", "记录降级决定和实际可见字段", "不得因许可未知而扩大读取范围", "恢复权限读取，再跑授权和拒绝"),
    ("副本采集缺失", "持有实际在服副本名册", "暂时停掉一个副本的读回记录", "按名册比较实测入口及进度", "其他副本通过不能补足该副本证据", "恢复采集并定向重测"),
]
SOURCES = [
    ("SQLite · 在线备份", "https://www.sqlite.org/backup.html", "复制实际数据库内容作为旧时间点，独立保留之后的撤权事件。"),
    ("Microsoft Learn · 搜索授权筛选", "https://learn.microsoft.com/en-us/azure/search/search-security-trimming-for-azure-search", "筛选参数本身不认证主体，分别从权限端和实际返回取证。"),
    ("GitHub · Qdrant 客户端副本一致性", "https://github.com/qdrant/qdrant-client/blob/master/qdrant_client/qdrant_client.py", "读取涉及的副本数量受配置影响，一次请求不能证明全部副本同步。"),
]
FAULTS = {
    "cache_first": ("热缓存直接返回，鉴权放在命中之后", "撤权后当前库拒绝直接读取，热缓存却把原文交给旧主体。"),
    "restore_gap": ("恢复旧快照时未补齐独立撤权记录", "恢复库的直接和缓存入口都重新暴露了标记。"),
}

def simulate(fault):
    current, saved, restored = [sqlite3.connect(":memory:") for _ in range(3)]
    try:
        current.executescript("""
            CREATE TABLE docs(id TEXT PRIMARY KEY, body TEXT);
            CREATE TABLE acl(actor TEXT, doc TEXT, PRIMARY KEY(actor, doc));
            INSERT INTO docs VALUES('d', '原文标记');
            INSERT INTO acl VALUES('old', 'd'),('peer','d');
        """)
        current.backup(saved)
        reads, cache, changes = [], {}, [["old", "d"]]
        for stage, db in (("before", current), ("live", current), ("restore", restored)):
            if stage == "restore":
                saved.backup(restored)
                cache.clear()
            if stage == "live" or (stage == "restore" and fault != "restore_gap"):
                db.executemany("DELETE FROM acl WHERE actor=? AND doc=?", changes)
                db.commit()
            for actor in ("old", "peer"):
                for path in ("direct", "cache"):
                    key = (actor, "d")
                    found = db.execute("SELECT body FROM docs JOIN acl ON doc=id WHERE actor=? AND id=?", key).fetchone()
                    content = found[0] if found else "拒绝"
                    if path == "cache":
                        if key in cache and (fault == "cache_first" or found):
                            content = cache[key]
                        elif found:
                            cache[key] = content
                    reads.append([stage, actor, path, content])
        return {"changes": changes, "reads": reads}
    finally:
        for db in (current, saved, restored):
            db.close()

def assess(raw):
    if raw["changes"] != [["old", "d"]]:
        raise ValueError("独立撤权清单有误")
    expected = {(stage, actor, lane) for stage in ("before", "live", "restore")
                for actor in ("old", "peer") for lane in ("direct", "cache")}
    issues = []
    for stage, actor, lane, result in raw["reads"]:
        expected.remove((stage, actor, lane))
        allowed = stage == "before" or actor == "peer"
        wanted = "原文标记" if allowed else "拒绝"
        if result != wanted:
            issues.append(f"{stage} / {lane} / {actor} 应返回{wanted}，实际为{result}")
    if expected:
        raise ValueError("缺少读取组合 " + str(sorted(expected)))
    return issues

CASES.append(("增量积压与恢复", "旧快照之后有连续变更号且追赶期间仍有新写入", "分别限制每轮消费量，按生效进度尝试恢复", "读取各轮待处理总数和最后一条已应用撤权", "未到最新有效边界时保持隔离，不能只看同步进程在线", "解除限速并核实最新权限，再接入测试读取"))

STUDY = (
    "旧副本多快才能追平仍在增长的变更记录",
    "从落后十二条变更的快照起步，每个虚拟秒先接收两条新事件，再按固定能力应用。观察八秒，第一次清空积压时记录追平秒数。现场按真实写入峰值和最慢副本替换参数，按连续变更序号核实撤权也已应用。",
    ["应用能力（条/秒）", "第 8 秒积压（条）", "首次追平（秒）", "峰值待处理（条）"],
    "每秒处理两条时，八秒后仍差十二条。每秒四条时要六秒才能追平，每秒六条时三秒。追平仅代表有序变更已应用，仍需两种身份复测缓存和直接读取。乱序、失败重试与并行写入要从实际进度另查。",
)

def measure():
    rows = []
    for capacity in (1, 2, 3, 4, 6):
        backlog, peak, caught = 12, 12, "未追平"
        for sec in range(1, 9):
            backlog += 2
            peak = max(peak, backlog)
            backlog = max(0, backlog - capacity)
            if backlog == 0 and caught == "未追平":
                caught = sec
        rows.append([str(capacity), backlog, caught, peak])
    return rows
