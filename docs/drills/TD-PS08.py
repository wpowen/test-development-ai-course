"""两座内存库分别接收增量和回切写入。"""
import sqlite3

TITLE = "切回旧库后，能否找回接管期间的修改与删除"

GUIDE = [
    ("把可逆边界画到第一笔新写入",
     "数据负责人先标出旧入口停写、源事务提交完成、增量应用结束、新入口接管四个位置。接管前可以恢复旧路由，接管后要先列出只在新库存在的变化。回退会丢掉什么，由这份清单和旧版可表达的字段决定。\n\n从源日志取稳定的事务顺序，另留目标提交回执。多分区系统要按分区保存位置和跨分区事务对应关系。消费端读到日志末尾，不代表目标已经提交。"),
    ("在两个库里保留三次读数",
     "本地实验用两个独立的 SQLite 内存库，先以连接备份建立副本。原表只有键 1 和 2，值分别为 8 和 12。源端删除 1、把 2 改为 14、再新增值为 6 的键 3。源端合计仍为 20，和旧快照相等，逐键比较才能确认目标真的追平。\n\n接管后新库把 2 改为 17、删除 3、插入值为 3 的键 4。此时总量仍为 20。复核人不调用复制代码，直接在纸上按原始操作顺序重建两个边界应有的键和值。"),
    ("区分没追到、追错了和回写丢失",
     "一轮只应用第一批变化便报告追平，另一轮保留完整位置却错用旧键值。先按应用序号判断是否已到同一边界，再做双向差集。现场只有未追平时应补齐快照，不凭异时差异宣称永久丢失。演练里提前开写属于可单独确认的错误。\n\n切回时故意忽略一条删除。旧库同时拥有恢复后的新值和一条已不存在的旧记录，不能靠检查新插入行发现。重放前先查幂等记录和补偿审批，避免再创建一份副作用。"),
    ("接入迁移作业时分开核验结构与内容",
     "只读导出源快照、目标可比视图、变更序号与目标事务提交位置，按签认的键映射建立可比对象。空值、时间精度、字符排序和一对多拆分分别抽取边界。对无法在旧结构表示的值，保留新端权威副本，限制写入并交数据负责人批准向前修复。\n\n用实际引擎检查唯一约束、外键及下一主键分配。实验只用一个主键表，不覆盖数据库原生复制、锁等待、异构转换或实际恢复用时。"),
    ("恢复后再交给旧客户端",
     "暂停两端冲突写入，按接管点提取新端独有变化。回填并对齐后，先用旧客户端读已删除键和修改键，再在隔离副本做一次新增。记录停止服务、恢复可用和最后一项差异核清的时间。保留失败副本与原始位置，新轮次从相同备份重新建立。"),
]
ROUTE = [
    ("源端备份", "固定可见事务和起始键值"),
    ("正向应用", "未追到指定位置就暂停接管"),
    ("切换读写", "对齐键值，验证只有一处可写"),
    ("新端提交", "按顺序保留修改、删除和新增"),
    ("反向恢复", "从旧入口查残留键，失败则保持隔离"),
]
CASES = [
    ("快照跨长事务", "源端有未提交修改", "备份后再提交并启动增量", "快照可见值及提交序号", "变化从增量生效一次", "重建副本，换成撤销事务"),
    ("增量未落地", "目标应用器可暂停", "让读取进度领先提交进度，申请接管", "目标提交回执和路由记录", "读到末尾仍不得提前切换", "恢复提交，重新申请"),
    ("同量换键", "有相同总量的两份快照", "替换逻辑键并维持合计", "双向明细差集", "同时查出旧键残留和新键缺失", "按映射重做转换"),
    ("舍入边界", "已签认小数规则与空值语义", "迁移正负临界值、空值和零", "源原件及目标字段", "逐值满足规则，空值不变为零", "重建受影响分区并复验"),
    ("序列接管", "目标已有复制来的显式键", "隔离写入口执行下一次自动编号", "序列状态及实际插入键", "新键无冲突，原记录不变", "撤销临时数据并复查分配器"),
    ("回写丢删除", "接管后目标删除一行", "反向同步中断后恢复", "源端删除证据、旧库查询与缓存", "旧入口读不到已删对象", "补齐删除并复验旧版读取"),
    ("新值不可逆", "新字段超出旧结构表达范围", "在副本申请回切", "新端原始值与回退决定", "停止切回且保留完整值", "按批准的转换方案重演"),
    ("回放重复", "目标已提交，进度未持久化", "从上个位置重启应用器", "操作号、提交历史和下游动作", "不会重复改变结果或再次派发", "排查防重期限后重复中断"),
    ("控制面缺证", "跨分区提交含多个键", "撤去一个分区的应用位置", "快照清单、位置缺口与切换许可", "缺证阻止切换，已确认差异仍保留", "补采位置，统一截止点重比"),
    ("切回后的第一次写", "旧入口重新接管且新入口关闭", "用旧客户端读写同一对象", "路由、提交序号与独立回查", "仅旧端接受新写，旧缓存不复活", "清理探针，重新测新旧客户端"),
    ("追平能力不足", "已知初始积压和新增提交范围", "在隔离副本逐档改变增量应用预算", "分窗新增与目标实际提交数", "未排空时保持旧入口，不因进程存活就切换", "恢复计划速度并复核最老待处理事务"),
]
SOURCES = [
    ("Python 3.9 · sqlite3.Connection.backup", "https://docs.python.org/3.9/library/sqlite3.html#sqlite3.Connection.backup", "用连接备份建立隔离基线，之后让两个库独立接收写入。"),
    ("PostgreSQL 17 · 逻辑复制限制", "https://www.postgresql.org/docs/17/logical-replication-restrictions.html", "行数据与序列、结构变更分开验收，补做接管后首次写入。"),
    ("GoogleCloudPlatform · Data Validation Tool", "https://github.com/GoogleCloudPlatform/professional-services-data-validator/blob/develop/README.md", "汇总与行级校验有不同适用范围，先还原逻辑键再选比较方式。"),
]
FAULTS = {
    "early_open": ("只应用前两笔变化就让新库接管", "目标缺少键 3，实际提交位置只到 2，路由已经开放。"),
    "wrong_value": ("正向更新误取修改前的字段", "位置已经追平，但键 2 仍为 12，后续新写入会掩盖这次差异。"),
    "lost_delete": ("反向恢复只处理写入，略过删除", "旧库中多出已删除的键 3，切回后新键 4 却可以正常读到。"),
}

_START = [[1, 8], [2, 12]]
_FORWARD = [[1, "delete", 1, 0], [2, "put", 2, 14], [3, "put", 3, 6]]
_REVERSE = [[4, "put", 2, 17], [5, "delete", 3, 0], [6, "put", 4, 3]]


def simulate(fault):
    def read(db):
        return [list(row) for row in db.execute("SELECT k,v FROM items ORDER BY k")]

    def apply(db, changes):
        applied = []
        for seq, action, key, value in changes:
            with db:
                if action == "delete":
                    db.execute("DELETE FROM items WHERE k=?", (key,))
                else:
                    db.execute("INSERT OR REPLACE INTO items VALUES (?,?)", (key, value))
            applied.append(seq)
        return applied

    old, new = sqlite3.connect(":memory:"), sqlite3.connect(":memory:")
    try:
        old.execute("CREATE TABLE items(k INTEGER PRIMARY KEY,v INTEGER NOT NULL)")
        old.executemany("INSERT INTO items VALUES (?,?)", _START)
        old.commit()
        old.backup(new)
        baseline = read(old)
        apply(old, _FORWARD)
        changes = [x[:] for x in _FORWARD]
        if fault == "early_open":
            changes.pop()
        if fault == "wrong_value":
            changes[1][3] = baseline[1][1]
        copied = apply(new, changes)
        cut = [read(old), read(new)]
        apply(new, _REVERSE)
        restored = apply(old, [x for x in _REVERSE if not (fault == "lost_delete" and x[1] == "delete")])
        return {"basis": "keys-v1", "initial": baseline, "source_log": _FORWARD,
                "applied": copied, "at_open": cut, "new_log": _REVERSE,
                "returned": restored, "at_return": [read(new), read(old)]}
    finally:
        old.close()
        new.close()


def assess(raw):
    if (raw["basis"], raw["initial"], raw["source_log"], raw["new_log"]) != ("keys-v1", _START, _FORWARD, _REVERSE):
        raise ValueError("缺少可复原的快照或变更依据")
    expected = dict(raw["initial"])
    errors = []
    for log, ack, phase in (("source_log", "applied", "at_open"), ("new_log", "returned", "at_return")):
        if not raw[ack] or len(raw[phase]) != 2 or not all(raw[phase]):
            raise ValueError("缺少该阶段的应用记录或新旧库读数")
        if raw[ack] != [x[0] for x in raw[log]]:
            errors.append(f"{phase} 实际提交序号 {raw[ack]} 未覆盖源变化")
        for _, action, key, value in raw[log]:
            if action == "delete":
                expected.pop(key)
            else:
                expected[key] = value
        for role, rows in zip(("当前写库", "拟接管库"), raw[phase]):
            if rows != [[k, expected[k]] for k in sorted(expected)]:
                errors.append(f"{phase} {role} 应有 {sorted(expected.items())}，读到 {rows}")
    return errors


STUDY = (
    "允许的切换窗口里，增量应用能否追平",
    "初始有 18 笔未应用事务。每分钟新增按 4、6、5、5、4、6 循环两次，先入队再按容量提交。到第 12 分钟或首次清空即停止。现场按源提交和目标实际落库逐窗取数，按分区复算，记录慢事务与重试。",
    ["可提交笔数/分钟", "观察分钟", "期末未应用笔数", "首次清空"],
    "每分钟能提交 5 笔时积压仍有 18 笔。提高到 6 笔有改善却仍欠 6 笔，只有 8 笔这一档在第 6 分钟追平。要切换还需核对数据差异和后续写入，清空一次不能保证持续追平。"
)


def measure():
    table = []
    for capacity in [4, 5, 6, 8]:
        pending = 18
        for minute, entered in enumerate([4, 6, 5, 5, 4, 6] * 2, 1):
            pending = max(0, pending + entered - capacity)
            if pending == 0:
                break
        table.append([capacity, minute, pending, f"第 {minute} 分钟" if not pending else "观察期内未清空"])
    return table
