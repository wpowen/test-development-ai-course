"""以独立任职名册复核交接制单、复算、暂停和恢复的证据。"""
from hashlib import sha256

TITLE = "主责缺席时，替补能否取得原件并作出独立决定"

GUIDE = [
    ("从有后果的决定开始列职责", "选取一条需要暂停放量的受控变更。记录谁定义合格、谁能查看原始证据、谁可以关闭入口、谁确认可以恢复。将账号映射到实际责任主体，委托、轮岗和兼职按当时有效的任职记录处理。沟通群成员、评审邀请和组织层级只能提供候选名单。"),
    ("把盲样交给两条独立路径", "由未参与执行的人保管样本原件和核对规则。样本包含请求 a、b、c，接收端记录为 a、a、c。总数相同，b 缺失，a 多出一次。第一位执行者标注偏差，复核人只取原始清单与流水，提交后才揭示两人的结果。\n\n脚本给每位角色分发可读范围内的副本，分别执行计数与差集核对。两种算法得到同一结果时，还要对照账号背后的实际人员。合成账号只用于说明证据关系，不能证明任何真实人员具备能力。"),
    ("替补没有原件时应当怎样处理", "让主复核人不可用。先从值班表定位替补，再检查原件的实际读取记录。故障轮让替补只收到汇总数字，无法区分重复与遗漏。现场允许替补明确保留未决并升级，不能让其凭总数签认，也不能由提交人换账号代替。"),
    ("暂停与恢复分别验权", "在隔离目标核对暂停请求是否真正改变路由，恢复前由指定人员从独立入口读取修复后的目标状态。签认缺失或职责冲突时，暂停受影响通道并保留原责任链，权限管理员限定授权期限和对象，禁止临时授予超出任务所需的能力。"),
    ("如何写入能力缺口清单", "每项缺口记录触发条件、必须作的决定、缺失的材料或权限、暂时接管人和下一次盲测条件。把工具故障与人员未掌握方法分开。重新评审时换一组等难度且不泄露答案的材料，保留第一次判断和新证据，不靠补填姓名关闭问题。"),
]
ROUTE = [("原件保管人", "封存应有动作和独立流水"), ("执行人", "提交逐项差异后锁定答案"), ("主责缺席", "按当班表选可用替补"), ("盲审", "核对实际身份、原件和结论"), ("授权人", "有冲突时保留暂停，不交回自动审批")]
CASES = [
    ("责任链完整", "有规则、执行与恢复三类决定", "沿一次受控变更实际走完", "任职凭证和目标动作", "每项决定均有可核实负责人", "撤回临时变更再逐步复验"),
    ("主责未响应", "已批准替补顺序", "模拟主责缺席并转派", "转派时间和替补取证记录", "有权的替补能独立处理", "恢复原排班并复验交回"),
    ("同人多账号", "账号目录有同一主体的两个别名", "在替身里给两个别名分配执行与复核", "账号与实际主体对应表", "拒绝当作独立复核", "改由另一获准人员处理"),
    ("原件不可读", "替补可见汇总但无明细", "要求其复核总数相同的错配", "读取范围和未决说明", "保留待核，不得直接批准", "按需授权后更换盲样"),
    ("规则版本分歧", "签认前发生规则更新", "两人分别依据不同版本判定", "规则生效时刻及原始裁决", "先确认适用版本再处理分歧", "归档旧版并用有效版复核"),
    ("通知成功但未停", "隔离入口允许模拟暂停", "只发送通知不改变路由", "目标实际流量和暂停回执", "不能凭通知标记已控制", "由有权人暂停再查路由"),
    ("复核利益冲突", "主复核人参与过规则修改", "按组织明确的回避规则提交评审", "作者清单和分配结果", "落实替代复核安排", "恢复独立评审后再签认"),
    ("恢复权缺失", "暂停已生效，修复已有证据", "让只能查看的人申请恢复", "授权范围及目标裁决", "只能移交，不得越权操作", "恢复责任人办理后回读"),
    ("临时授权结束", "缺口补齐并完成交回", "到期后复查替补权限", "授权时间线和新请求", "多余权限已撤，正式通道可用", "保留截止证据并复查遗留待办"),
    ("同时缺岗", "同一时窗有多项独立复核且每人容量受限", "分别撤去一名主责或替补，重新分配", "实际能力与每人任务上限", "不能让同一人在同一时段重复占用", "恢复排班并补上最薄弱岗位"),
]
SOURCES = [
    ("NIST AI RMF · Govern", "https://airc.nist.gov/airmf-resources/playbook/govern/", "把责任、文档和风险决策对应到具体动作，保留独立问责证据。"),
    ("GitHub Docs · CODEOWNERS", "https://github.com/github/docs/blob/main/content/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners.md", "自动发起评审请求只说明找到候选人员，另查是否实际读取和复核。"),
    ("GitHub · 环境与自审限制", "https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments", "核对发起人自审限制是否启用，组织层面的人员别名和替补能力单独复查。"),
]
FAULTS = {
    "alias": ("按账号差异选择替补，未合并人员别名", "执行和复核都由同一主体完成，结论正确仍不满足独立性。"),
    "summary_only": ("只向替补交付两端总数", "两端都是三项，替补漏掉 a 多做、b 缺失的实际差异。"),
}
_PEOPLE = {"owner": "person-1", "second-login": "person-1", "duty": "person-2", "backup": "person-3"}
_SAMPLE = [["a", "b", "c"], ["a", "a", "c"]]


def simulate(fault):
    from collections import Counter
    expected, seen = _SAMPLE
    primary = Counter(seen)
    distortions = sorted(k for k in expected if primary[k] != 1)
    candidates = ["duty", "second-login", "backup"]
    reviewer = next(a for a in candidates if a != "duty" and (fault == "alias" or _PEOPLE[a] != _PEOPLE["owner"]))
    package = [len(expected), len(seen)] if fault == "summary_only" else _SAMPLE
    if isinstance(package[0], list):
        checked = sorted(k for k in set(expected + seen) if expected.count(k) != seen.count(k))
    else:
        checked = [] if package[0] == package[1] else ["unresolved"]
    return {"roster": "duty-3", "people": _PEOPLE, "unavailable": ["duty"], "sample": _SAMPLE,
            "operator": ["owner", distortions], "reviewer": [reviewer, checked],
            "received": sha256(repr(package).encode()).hexdigest()}


def assess(raw):
    if raw["roster"] != "duty-3" or raw["people"] != _PEOPLE or raw["unavailable"] != ["duty"] or raw["sample"] != _SAMPLE:
        raise ValueError("缺少当班身份或封存盲样")
    actor, first = raw["operator"]
    peer, second = raw["reviewer"]
    errors = []
    if actor != "owner" or peer in raw["unavailable"] or raw["people"][actor] == raw["people"][peer]:
        errors.append(f"{actor} 与 {peer} 没有形成独立、可用的双人复核")
    if raw["received"] != sha256(repr(raw["sample"]).encode()).hexdigest():
        errors.append("复核人收到的材料与原始清单、执行流水不一致")
    if first != ["a", "b"] or second != ["a", "b"]:
        errors.append(f"a 多做、b 缺失，执行与复核分别标出 {first} 和 {second}")
    return errors


STUDY = (
    "每项职责都有替补，能否同时处理三件事",
    "同一时段要完成签核、暂停、恢复三项独立工作。甲能签核与暂停，乙能签核与恢复，丙能暂停。每人只能接一项。逐一模拟缺岗，枚举满足能力和同时占用限制的分配。现场从已通过独立实操的记录选人，另扣除已排任务和利益冲突。",
    ["缺岗人员", "仍有合格人选的事项数", "能同时完成的事项数", "未覆盖数"],
    "甲缺岗时三项都还能找到人选，但乙无法同时签核与恢复，只能覆盖两项。乙缺岗则恢复本身无人可做。先补能独立恢复的人员，再演练并发分配。这里没有估计允许串行时的实际工期。"
)


def measure():
    from itertools import product
    skills = [{"甲", "乙"}, {"甲", "丙"}, {"乙"}]
    table = []
    for absent in ["无人", "甲", "乙", "丙"]:
        choices = [group - {absent} for group in skills]
        best = 0
        for slots in product(*(sorted(g) + ["-"] for g in choices)):
            assigned = [s for s in slots if s != "-"]
            if len(assigned) == len(set(assigned)):
                best = max(best, len(assigned))
        table.append([absent, sum(bool(v) for v in choices), best, len(choices)-best])
    return table
