"""在两份独立投递队列中比较全量快照与可交换增量。"""

from collections import deque

TITLE = "同一条迟到事件，快照应跳过，累加器却必须补上"

GUIDE = [
    ("先问一条事件究竟表达什么",
     "源记录初值为 10。E1 使它增加 4，携带第 1 版完整值 14。E2 随后减去 3，携带第 2 版完整值 11。两条消息各带变更量和变更后的完整值，两个订阅方分别使用其中一种。另有一笔加 6 的源事务撤销，不能出现在任一正常订阅里。\n\n"
     "先从事务提交记录重建源序列，再与路由配置配对。若只能从已发出的队列反推应发集合，发布前丢失的消息永远不会进入分母。保留一个撤销事务和一个合法过滤样本，分别验证事务边界与订阅条件。"),
    ("故意让新版本先到",
     "用隔离调度器扣住 E1，先放 E2。维护镜像的订阅可直接落下第 2 版的 11，随后确认已识别 E1，不能把值写回 14。按增量累加的订阅先从 10 变成 7，再补 4 得到 11。两边最终相同，中间路径不同。\n\n"
     "这里的加减是可交换操作，允许短暂看到未补齐的和。若读者不能接受中间值，或单步结果依赖前序条件，就要缓存缺口后的消息、请求补发或重取权威快照。不能把这组算术结论推广为任意事件都能交换。"),
    ("丢掉消费确认，保留已经提交的写入",
     "仅在增量订阅第一次写完 E2 后阻断确认。调度器把它放回队尾，重启处理进程，同时保留目标数据。完整轨迹中，镜像收到两次投递，累加器收到三次。后者只应有两笔有效增量，重放的 E2 仍须有可查的处理结论。\n\n"
     "现场应先确认去重依据在进程内、持久化收件表还是目标资源本身。用事件来源和事件号标识一项变更，按订阅作用域分开保存。重投可变的投递编号不能代替原事件号。若去重记录与实际写入分开提交，需在两种先后顺序之间都安排一次中断。"),
    ("怎样区分三种都能正常确认的错误",
     "累加器照搬镜像的版本过滤，就会确认 E1 却少加 4，停在 7。若重启时遗失去重记录，重复的 E2 还会再减一次，结果变为 8。镜像若按到达顺序覆盖，迟到的 E1 则把 11 改回 14。检查每次写入前后的实际值、原事件号与对应的终态，能区分这些原因。\n\n"
     "本实验使用逐条确认队列。换用日志分区时要另查每个订阅组已持久化的下次读取位置，不能把进程刚刚拉取的位置当成提交证明。发布确认、消费确认与目标提交也应分别取证，一处计数相等不能证明其他两处齐全。"),
    ("只重放受损的范围",
     "出现缺口就固定受影响的来源、实体、分区和订阅，先暂停该范围的自动重放。核出已经生效的事件号和最早缺口，查隔离区、重试时间及去重记录的剩余寿命。若无法确认旧写入是否生效，先从源重建一份旁路结果逐项对账，避免盲目补发。\n\n"
     "恢复后先检查旧订阅没有再次执行，再送一条新版本验证能够前移。收齐延迟和隔离记录、核实每个已提交事件都有相应处理结论后再关闭故障。终值碰巧相同仍需查执行明细，正负增量可能互相抵消。"),
]

ROUTE = [
    ("源事务", "列出提交、撤销及各订阅实际需要的事件"),
    ("独立队列", "扣住前一版，让两个订阅先收到后一版"),
    ("目标写入", "仅在累加器落地后丢确认，重启并保留目标状态"),
    ("重新投递", "以原事件号关联新投递号，核对是否再次执行"),
    ("逐步对账", "镜像取最新完整值，累加器按不同事件求和，发现偏差就隔离受损订阅"),
]

CASES = [
    ("事务撤销", "已配置事务发件箱且源表可查", "分别提交一笔变更和回滚一笔变更", "事务记录、同库发件行及各订阅入口", "已提交项可追到目标，撤销项不进入正常投递", "清完隔离样本并换号复测"),
    ("过滤边界", "两组订阅范围部分重合", "提交只命中甲、只命中乙及同时命中的事件", "版本化路由规则和各组收件记录", "按事件和订阅配对核对，禁止用甲的重复回执补乙", "恢复过滤配置后重算应收集合"),
    ("待发布积压", "源提交不依赖发布器在线", "停发布器，连续提交两笔再恢复", "源序号、待发时间、发布确认和消费流水", "暂停期间可追到待发项，恢复后两笔都有去向", "恢复发送速率并核最老未结项"),
    ("发布成功未记发送", "发送端可在发布确认后停住", "确认后中断发送标记保存，再重启发送器", "两次发送携带的事件号与消费者执行号", "重复发布仍归属同一变更，不产生第二次效果", "去除中断，检查未发标记可收敛"),
    ("完整快照逆序", "对象有可区分的相邻两版完整值", "先送新版再送旧版", "每次目标版本、值及旧版处理说明", "旧版有处置结论且不能覆盖新版", "恢复顺序并验证第三版可正常推进"),
    ("增量迟到", "两个允许交换且不互相抵消的增量", "先放后项再释放前项，期间读取目标", "每次加减明细和来源事件号", "最终等于初值加两笔增量，不能按较小版本丢前项", "按原顺序重算并比较终值"),
    ("不可交换更新", "后项需要前项产生的基准，配置缺口处理", "扣住前项直到后项到达，再放开", "缓冲区、补读请求和实际执行次序", "未补齐前不得把后项直接作用于错误基准", "撤销扣留，验证缓冲与补读收尾"),
    ("确认前重启", "写入可独立验证且仅暂停一个订阅", "目标提交后断开确认并重启工作进程", "重投标记、持久去重键与目标变动次数", "重投有结论但不多写，其他订阅照常前进", "恢复确认并再查原实体"),
    ("去重范围碰撞", "两个合法来源可能生成相同局部编号", "分别向同一订阅送入同号不同来源的变更", "来源、事件号、实际去重键及两次写入", "按约定区分不同事件，不能误吞另一来源", "再重发其中一条验证仍能去重"),
    ("隔离后过期重放", "可推进测试时钟，已确认一笔成功写入", "令其副本进入隔离区，跨过去重保留期再申请重放", "去重过期点、持久唯一记录和重放授权", "缺少可靠依据时先对账，禁止无条件再执行", "恢复时钟并核实隔离记录已处置"),
    ("抵消掩盖重写", "两项增量大小相同符号相反", "将两项都重投一次，保留每笔写入证据", "目标终值、各事件执行行及投递号", "即便终值没变，每项也仅允许一次有效写入", "撤销重投并用不抵消的两值再测"),
]

SOURCES = [
    ("RabbitMQ · 发布确认与消费确认", "https://www.rabbitmq.com/docs/confirms", "拆开两个通道的确认，专门在消费者落地和确认之间留下可重投窗口。"),
    ("Debezium · 发件箱事件路由", "https://github.com/debezium/debezium/blob/main/documentation/modules/ROOT/pages/transformations/outbox-event-router.adoc", "保留事件唯一标识及同一实体的路由键，区分重复事件和同一实体的不同更新。"),
    ("Kafka · 消费位置和提交位置", "https://kafka.apache.org/41/javadoc/org/apache/kafka/clients/consumer/KafkaConsumer.html", "分区上另查重启位置与处理缺口，避免用已拉取的最大位置证明全部完成。"),
    ("CloudEvents · 来源与标识", "https://github.com/cloudevents/spec/blob/v1.0.2/cloudevents/spec.md#id", "用来源和事件号共同辨认重复投递，跨来源同号留作独立用例。"),
]

FAULTS = {
    "drop_late": ("累加器只接受比最高版本更新的事件", "E1 被确认却未加 4，累加器停在 7。"),
    "volatile_seen": ("把增量去重集合放在随进程消失的内存中", "重启后第二份 E2 又执行一次减 3，累加器从 11 变为 8。"),
    "last_arrival": ("镜像按到达次序直接覆盖", "迟到的 E1 将第 2 版的 11 覆盖成第 1 版的 14。"),
}


def _transactions():
    return [
        {"event": "E1", "version": 1, "delta": 4, "full": 14, "commit": True},
        {"event": "E2", "version": 2, "delta": -3, "full": 11, "commit": True},
        {"event": "E3", "version": 3, "delta": 6, "full": 17, "commit": False},
    ]


def simulate(fault):
    source, logs = _transactions(), []
    published = [row for row in source if row["commit"]]
    for target in ("镜像", "累加"):
        queue = deque(reversed(published))
        seen, value, version, generation = set(), 10, 0, 1
        attempts, writes = [], []
        while queue:
            msg = queue.popleft()
            key = msg["event"]
            fresh = msg["version"] > version
            if target == "镜像":
                apply = fresh or fault == "last_arrival"
            else:
                apply = key not in seen and (fault != "drop_late" or fresh)
            if apply:
                value = msg["full"] if target == "镜像" else value + msg["delta"]
                version = msg["version"] if target == "镜像" else max(msg["version"], version)
                writes.append([key, value])
            seen.add(key)
            ack = not (target == "累加" and not attempts)
            attempts.append({"event": key, "process": generation, "ack": ack, "value": value, "version": version})
            if not ack:
                queue.append(msg)
                generation += 1
                if fault == "volatile_seen":
                    seen.clear()
        logs.append({"target": target, "deliveries": attempts, "writes": writes})
    return {"initial": 10, "source": source, "published": [row["event"] for row in published], "logs": logs}


def assess(raw):
    if raw["initial"] != 10 or raw["source"] != _transactions():
        raise ValueError("事务基线有缺口")
    source = {r["event"]: r for r in raw["source"] if r["commit"]}
    if raw["published"] != list(source):
        raise ValueError("未能按提交记录建立本轮投递条件")
    if [log["target"] for log in raw["logs"]] != ["镜像", "累加"]:
        raise ValueError("订阅记录缺失或重复")
    issues = []
    for log in raw["logs"]:
        target, deliveries = log["target"], log["deliveries"]
        schedule = [["E2", 1, True], ["E1", 1, True]]
        if target == "累加":
            schedule = [["E2", 1, False], ["E1", 2, True], ["E2", 2, True]]
        if [[d["event"], d["process"], d["ack"]] for d in deliveries] != schedule:
            raise ValueError(f"{target} 缺少规定的逆序、重启或确认记录")
        arrived, expected = set(), []
        for number, row in enumerate(deliveries, 1):
            key = row["event"]
            prior = max((source[k]["version"] for k in arrived), default=0)
            first = key not in arrived
            arrived.add(key)
            latest = max((source[k] for k in arrived), key=lambda r: r["version"])
            if target == "累加":
                ref = raw["initial"] + sum(source[k]["delta"] for k in arrived)
                required = first
            else:
                ref = latest["full"]
                required = latest["version"] > prior
            if required:
                expected.append([key, ref])
            if row["value"] != ref or row["version"] != latest["version"]:
                issues.append(f'{target} 第 {number} 次投递 {key} 后应为 {ref}、最高版本 {latest["version"]}，实见 {row["value"]}、版本 {row["version"]}')
        if not log["writes"]:
            raise ValueError(f"{target} 缺少目标写入明细")
        if log["writes"] != expected:
            issues.append(f'{target} 应写入 {expected}，目标执行记录为 {log["writes"]}')
    return issues


STUDY = (
    "同一分区并发处理时，进度可以提交到哪里",
    "换用一段位置连续的隔离日志，位置 18 至 22 均需处理，下次读取的起点是 18。五笔目标事务按 18、20、21、19、22 的次序完成。每完成一笔就模拟一次重启，比较把最大完成位置加一与只越过连续完成前缀。分别统计前者会跳过的未完成记录、后者会再次投递的已完成记录。接入现场时从实际拉取清单和目标提交记录配对，按分区分别推算。",
    ["刚完成的位置", "最大值法下次位置", "连续完成后下次位置", "最大值法漏处理（条）", "连续法重投（条）"],
    "21 已完成时，直接提交 22 会跳过尚未落地的 19。守在 19 重启会重投两笔已完成记录，因此要保留 20、21 的去重依据。待 19 完成，安全位置可一次推进到 22。若某一项长期失败，应按约定暂停分区或持久移交隔离队列。真实日志可能存在压缩、事务过滤或位置空洞，应沿实际可消费记录推进，不得把每个整数都当作应有消息。",
)


def measure():
    batch = list(range(18, 23))
    done, results = set(), []
    for offset in (18, 20, 21, 19, 22):
        done.add(offset)
        optimistic = max(done) + 1
        safe = next((point for point in batch if point not in done), batch[-1] + 1)
        skipped = sum(point < optimistic and point not in done for point in batch)
        replay = sum(point >= safe and point in done for point in batch)
        results.append([offset, optimistic, safe, skipped, replay])
    return results


CASES.append(("分区内并行完成", "同一分区已有连续的待处理记录，提交策略可观测", "扣住中间一项，让后两项先完成后重启，再补齐被扣项", "拉取清单、目标事务、已提交的下次位置及重投号", "不得越过未持久处置的缺口，已完成后项重投也不再次生效", "解除扣留，确认进度跨过已补齐前缀并恢复原并发度"))
