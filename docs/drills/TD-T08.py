"""用可重复干预区分相似错误、被遮蔽的故障和错误关闭。"""

TITLE = "修好共同依赖后，原来没走到的断言开始失败"

GUIDE = [
    ("先找各成员最早的偏差",
     "同一条失败信息可能由不同环节产生。先保全准备、调用、比较与清理各自的原始事件，再归组。把失败文案作为检索线索时，保留入口、依赖修订、原始输入、流程阶段和首次偏差。清理阶段最后出现的错误不能覆盖之前已经确认的业务断言。"),
    ("做一次可以反向重复的干预",
     "实验有两个共用索引的入口甲、乙，以及不经该索引的正常对照丙。输入都为 3，按独立规则结果应为 6。索引不可用时，甲乙都停在取数阶段。只恢复索引，甲返回 6，乙的转换额外加一，首次出现比较失败。再断开索引，乙的计算错误又被遮住。\n\n"
     "最后同时恢复索引和转换，确认三条入口都完成。检验的是从失败轨迹推导关闭结论的工作流。正常实验必须在中间轮保留乙的独立问题，不要求中间每项产品检查都成功。"),
    ("原组只重测一条会怎样",
     "若只抽甲复测，修复后它确实成功，系统可能把两名成员一起关闭。另一条错误路径虽然运行了全部成员，却只关心最初的取数错误是否消失，乙的比较失败不再被算入原问题。复核时分别检查成员是否真正启动、首次偏差是否改变以及未关闭项流向哪里。"),
    ("在执行器里区分失败、未执行和清理报错",
     "使用 pytest 时，按用例标识、参数和尝试次序收集每个阶段的报告，分别保留 setup、call、teardown 的状态和原始异常。准备失败后通常不会进入调用阶段。准备通过但没有调用报告时，再查是否只执行了准备、进程中断或上报丢失，不能把缺失的断言当成通过。\n\n"
     "若比较失败后清理也失败，为清理故障另留记录，并检查它是否污染下一名成员。先按原顺序重演，再交换相邻成员。只有错误确实跟随残留状态移动，才把关联范围扩展到下一项。"),
    ("现场怎样选择对照",
     "选同一时段、同一资源池里正常的入口，再找经过同一依赖但参数不同的成员。若健康对照也随干预变坏，先排除环境扩大影响。真实系统不能安全地重新引入故障时，用可控回放重建输入和依赖返回，明确回放没有验证网络与调度。"),
    ("修复后不丢掉新线索",
     "按成员逐项复查关键断言都已触发。保留原组与新故障之间的关联，给被遮蔽的错误独立负责人。若修复让后续阶段执行次数增加，不能只看新错误数量就断言引入了回归。先在原制品上恢复前置条件，用相同输入证明偏差是否本来就存在。"),
]

ROUTE = [
    ("首次记录", "按调用顺序保留各成员第一个偏差"),
    ("恢复索引", "观察此前被挡住的计算与比较"),
    ("重新中断", "检查故障分布能否随条件还原"),
    ("分派", "缺成员先补跑，后续故障另立记录"),
    ("完全修复", "核对原组全体和组外对照"),
]

CASES = [
    ("同文案不同阶段", "准备与断言均可产生相同消息", "分别触发两处错误并归组", "阶段、首个偏差与原始日志", "不同阶段不能凭文案直接合并", "恢复两处条件再跑"),
    ("共同依赖", "两个入口使用同一测试依赖", "只中断依赖并保留组外入口", "请求轨迹与各入口首次错误", "两入口同时受影响且对照正常", "恢复依赖逐项复测"),
    ("独立错误被遮挡", "后续计算存在单独偏差", "先让前置失败，再仅恢复前置", "两轮到达位置与实测值", "后续错误单列，不随原组关闭", "修复后续环节并重测"),
    ("抽样替代全量", "原组包含不同输入类型", "让代表项通过，暂缓其余运行", "成员清单与关闭状态", "抽样只支持初步定位", "补跑全部成员后重新裁决"),
    ("清理异常", "业务比较已明确失败", "使清理也产生独立异常", "准备、比较与清理原件", "两个问题都保留，先前异常不丢失", "恢复清理后重验业务断言"),
    ("组外受损", "共享环境存在正常对照", "替换范围较大的依赖配置", "组外指标与调用修订", "出现新异常时暂停共同归因", "缩小干预范围重新试验"),
    ("分组规则换版", "保留同一批脱敏失败", "更换指纹规则并重新归组", "成员迁移与组数差异", "分组变化不能直接解释为缺陷增减", "回放确认过的同因和异因成员"),
    ("二次故障", "初次恢复已完成", "在隔离副本重新中断同一环节", "两次故障与中间恢复轨迹", "同一干预的影响可复查", "撤销干预并追踪后续断言"),
    ("错过复测记录", "全体复测结果均可定位", "从副本删除一名成员的复测原件", "原组索引与结果清单", "证据缺口不能作为已修复", "重新导出同一尝试或按原条件补跑"),
]

SOURCES = [
    ("Sentry · 问题归组", "https://docs.sentry.io/concepts/data-management/event-grouping/", "把相同指纹视为候选关系，保存成员以支持修复后拆分。"),
    ("pytest · 测试运行协议", "https://docs.pytest.org/en/stable/reference/reference.html#pytest.hookspec.pytest_runtest_protocol", "保留不同阶段的检查结果，不以最后异常代替首个偏差。"),
    ("pytest · 运行器实现", "https://github.com/pytest-dev/pytest/blob/main/src/_pytest/runner.py", "准备失败可能阻止执行进入调用阶段，恢复后单独验证之前未触发的断言。"),
]

FAULTS = {
    "representative": ("恢复公共依赖后只复测原组第一项", "乙根本没有复测，工作流却关闭全部原成员。"),
    "same_message": ("只保留和首轮阶段一致的错误", "乙已触发比较偏差，但因原取数错误消失而被误关。"),
}


def simulate(fault):
    stages = [("初始", False, False), ("仅恢复索引", True, False),
              ("再次中断", False, False), ("完全恢复", True, True)]
    records = []
    for phase, online, fixed in stages:
        members = ["甲", "乙", "丙"]
        if fault == "representative" and phase == "仅恢复索引":
            members.remove("乙")
        observations, pending = [], []
        for member in members:
            if not online and member in ("甲", "乙"):
                result, value = "取数", "未执行"
            else:
                value = 3 * 2 + int(member == "乙" and not fixed)
                result = "比较" if value != 6 else "完成"
            observations.append({"member": member, "first": result, "value": value})
            if result != "完成" and (fault != "same_message" or result == "取数"):
                pending.append(member)
        records.append({"phase": phase, "index_online": online, "conversion_fixed": fixed,
                        "events": observations, "started": len(members), "open": pending})
    return {"members": ["甲", "乙", "丙"], "records": records}


def assess(raw):
    controls = [("初始", False, False), ("仅恢复索引", True, False),
                ("再次中断", False, False), ("完全恢复", True, True)]
    observed = [(r["phase"], r["index_online"], r["conversion_fixed"]) for r in raw["records"]]
    if raw["members"] != ["甲", "乙", "丙"] or observed != controls:
        raise ValueError("未收齐原组、对照和干预各轮")
    issues = []
    for record in raw["records"]:
        phase = record["phase"]
        events = {x["member"]: x for x in record["events"]}
        if not events or len(events) != record["started"] or len(events) != len(record["events"]):
            raise ValueError("成员启动记录和明细不符")
        if set(events) - set(raw["members"]):
            raise ValueError("复测中混入原清单以外的成员")
        unresolved = []
        for member in raw["members"]:
            if member not in events:
                issues.append(phase + " 未复测" + member)
                unresolved.append(member)
                continue
            row = events[member]
            if member != "丙" and not record["index_online"]:
                expected_value = "未执行"
            elif member == "乙" and not record["conversion_fixed"]:
                expected_value = 7
            else:
                expected_value = 6
            if row["value"] != expected_value:
                raise ValueError("未复现预定的独立偏差或对照")
            stage = {6: "完成", 7: "比较", "未执行": "取数"}[row["value"]]
            if row["first"] != stage:
                raise ValueError(f"{member} 的首次偏差与实测值相互矛盾")
            if row["value"] != 6:
                unresolved.append(member)
        if record["open"] != unresolved:
            issues.append(f'{phase} 后仍应跟踪 {unresolved}，实际 {record["open"]}')
    return issues


STUDY = (
    "把失败归为同一组，合错与拆错各有多少",
    "另取六条失败。甲乙丙经单处修复证实同属索引问题，丁戊同属换算问题，己为独立精度问题。甲乙丁戊都报超时，丙报不可用，己报偏差。前三条位于取数阶段的索引，后三条位于比较阶段的转换器。枚举不含自身、不分方向的成员对，对比每种分组键与单处修复对照。现场由不了解分组输出的复核人先确定可确认的同因关系，未知关系另列。",
    ["分组依据", "实际分组（个）", "正确合并（对）", "不同原因误合（对）", "相同原因拆散（对）"],
    "六条记录共有 15 对，其中 4 对确属同因。只按文案会误合 4 对，还会拆散 2 对。阶段加依赖能找全 4 对，却会把独立精度问题也合进去，形成 2 对误合。再加文案虽消除了误合，又拆散 2 对。若分组决定批量关闭，应优先复核误合风险。若只是辅助排查，可保留更宽的候选组。大组贡献的成员对更多，还要逐组抽查罕见但影响严重的个案。",
)


def measure():
    from itertools import combinations

    events = {
        "甲": ("超时", "取数", "索引"), "乙": ("超时", "取数", "索引"),
        "丙": ("不可用", "取数", "索引"), "丁": ("超时", "比较", "转换器"),
        "戊": ("超时", "比较", "转换器"), "己": ("偏差", "比较", "转换器"),
    }
    verified = ("甲乙丙", "丁戊", "己")
    same = {frozenset(pair) for group in verified for pair in combinations(group, 2)}
    rows = []
    for label, fields in (("仅文案", (0,)), ("阶段加依赖", (1, 2)), ("阶段、依赖和文案", (1, 2, 0)),
                          ("各自独立", ())):
        groups = {}
        for name, record in events.items():
            key = tuple(record[i] for i in fields) if fields else (name,)
            groups.setdefault(key, []).append(name)
        linked = {frozenset(pair) for group in groups.values() for pair in combinations(group, 2)}
        rows.append([label, len(groups), len(linked & same), len(linked - same), len(same - linked)])
    return rows


CASES.extend([
    ("归组依据误合", "两处独立偏差在同一组件、同一阶段产生不同结果", "先分开恢复核实原因，再按候选键归组并尝试只关闭一个原因", "独立恢复记录、被归入同组的成员对和未修项", "未修原因不能随同组成员关闭，误合按可确认的成员对登记", "复原分组和关闭状态，修复两处后分别复测"),
    ("同因文案漂移", "同一依赖错误经两套客户端产生不同文案", "先在单处恢复验证共同原因，再切换分组键", "原始消息、近端失败点、已验证的同因关系及拆组差集", "分散在多个组的同因记录仍可追到同一修复与各自复测", "撤销消息变换并核对无成员遗失"),
])
SOURCES.append(("scikit-learn · 成对比较聚类", "https://scikit-learn.org/stable/modules/generated/sklearn.metrics.cluster.pair_confusion_matrix.html", "借用逐对检查同组关系的思路。这里每个无序对只计一次，与按方向分别计数的矩阵区分。"))
