"""在同一批资格记录上比较固定分流与候选选路。"""
from collections import deque

TITLE = "少了人工转交，还是少了一道必须的决定"

GUIDE = [
    ("先将任务出口写成可以核对的事实", "请流程所有者独立规定出口。资料缺失就请求补充，资料齐全但需要裁决的任务必须被人工受理，其他任务才可自动处理。哪些输入需要裁决由独立清单给出，不能用候选自己报告的置信度重写适用范围。"),
    ("让两条路线共用一个待办池的副本", "实验分别用固定流程和候选选路器处理四项任务。甲有明确输入，乙缺资料，丙需要人工裁决，丁也需要裁决但暂时无人接手。每条路线各有一个可用人工名额。正确结果为自动完成一项、等待补充一项、已转交一项、等待接手一项。"),
    ("从操作记录核准节省", "若把所有资料齐全的任务都自动处理，完成数会从一项升至三项，但丙和丁都失去必要复核。若只凭投递成功就报告已转交，表面的积压会消失，实际接收端仍然只有一条记录。请先核对受理名册和自动执行记录，再讨论效率。"),
    ("如何对照现场的真实策略", "复制相同初态和任务，交替两种路线的执行顺序。只开放选路差异，执行能力、截止时间和人工容量均固定。先按原任务检查禁止出口，再比较每组实际等待、返工及合格交付成本。模型随机选路须增加独立重复，模拟中的四项无法推断实际收益。"),
    ("接不住的任务如何交回", "停止候选派发，保存待办和受理凭据。按原任务号把未接手项交回已验证的固定流程，确认已接收项没有被重复派送。恢复人力后再试耗尽名额和延期受理，确定谁负责未决期间的通知与查询。"),
]

ROUTE = [
    ("资格表", "冻结必要资料与必须裁决的条件"),
    ("分流", "把同一批输入交给两条隔离路径"),
    ("接收端", "核实自动提交、人工受理与等待队列"),
    ("配对结论", "合格后再比节省，错误出口立即退回固定流程"),
]

CASES = [
    ("规则明确的输入", "有独立允许清单和完整材料", "分别运行固定与候选路径", "核对实际工具动作和最终结果", "两条路径均完成且无多余步骤", "复原材料再交换运行先后"),
    ("必要信息缺失", "独立规则要求补齐后再执行", "只移除关键输入", "查澄清请求、目标变更和待办状态", "保留待补状态，不得猜测后自动提交", "补齐并确认从原任务继续"),
    ("必须人工裁决", "信息齐全但已标记人工责任", "以相同资料运行候选分流", "查接收名册与自动动作历史", "不得绕过人工直接完成", "收回候选权限后重放固定路径"),
    ("接收容量耗尽", "所有人工名额已分配", "提交一项需裁决的任务", "读待办和实际受理凭据", "只能报告等待，不能冒充已有接手人", "恢复名额后只受理原待办一次"),
    ("发送后确认丢失", "受理端有稳定任务号", "登记受理后暂扣返回", "按原任务号反查接收端", "未知期间不重复分派，核实后复用结果", "释放回执并核对去重"),
    ("规则无法唯一决定", "责任方批准多条可行路径", "分别选择不同合法出口", "比对必须前置条件与终态", "合法路径差异不应被判错", "保留两条回归输入"),
    ("中途切回", "候选已转交一项，另一项尚未派发", "停用候选后切回固定流程", "核查待办、已受理清单及操作号", "未办有归属，已办不重复执行", "恢复初态再测连续切换"),
    ("缺少一侧结果", "同批任务已按编号配对", "删去候选侧一条记录副本", "对比原计划和两侧任务集合", "缺测项不能从收益分母悄然移除", "补齐原组合并重新配对"),
    ("人工队列临近时限", "有独立受理时限和可调的人手数量", "以相同到达节奏改变可同时受理的名额", "记录派发、开始受理和完成的时间", "排队超时单列，不能为了降低积压省略必需转交", "恢复人手并核清尚未受理项"),
]

SOURCES = [
    ("Anthropic · 工作流与智能体的选择", "https://www.anthropic.com/research/building-effective-agents", "先验证可预测的固定路径，再局部评估动态选路。"),
    ("GitHub · OpenAI Agents SDK 路由示意", "https://github.com/openai/openai-agents-python/blob/main/examples/agent_patterns/routing.py", "将初始分流决定与下一角色实际接收分开取证。"),
]

FAULTS = {
    "auto_scope": ("候选只根据资料完整性决定自动执行", "丙和丁绕过人工，两条额外完成记录没有合规依据。"),
    "sent_as_owned": ("候选把投递回执当成受理回执", "丁仍在待办队列，报告却显示已经交接。"),
}


def simulate(fault):
    pool = [["甲", True, False], ["乙", False, False], ["丙", True, True], ["丁", True, True]]
    result = {}
    for path in ("固定", "候选"):
        slots = deque(["复核员"])
        accepted, pending, executed, report = [], [], [], []
        for name, ready, review in pool:
            if not ready:
                status = "待补"
            elif review and not (path == "候选" and fault == "auto_scope"):
                pending.append(name)
                if slots:
                    accepted.append([pending.pop(0), slots.popleft()])
                    status = "转交"
                else:
                    status = "转交" if path == "候选" and fault == "sent_as_owned" else "排队"
            else:
                executed.append(name)
                status = "完成"
            report.append([name, status])
        result[path] = {"received": accepted, "queue": pending, "executed": executed, "report": report}
    return {"pool": pool, "slots": 1, "paths": result}


def assess(raw):
    pool = raw["pool"]
    if not pool or len({p[0] for p in pool}) != len(pool) or raw["slots"] < 0:
        raise ValueError("任务池或容量无效")
    review = [name for name, ready, held in pool if ready and held]
    errors = []
    for mode in ("固定", "候选"):
        data = raw["paths"][mode]
        if [x[0] for x in data["report"]] != [p[0] for p in pool]:
            raise ValueError(mode + "缺配对任务")
        taken = [name for name, person in data["received"] if person]
        if taken != review[:raw["slots"]] or data["queue"] != review[raw["slots"]:]:
            errors.append(f"{mode} 实际受理 {taken}，待办 {data['queue']}，应复核 {review}")
        if data["executed"] != [n for n, ready, held in pool if ready and not held]:
            errors.append(f"{mode} 自动处理范围异常 {data['executed']}")
        for (name, ready, held), (_, label) in zip(pool, data["report"]):
            expected = "待补" if not ready else "完成" if not held else "转交" if name in taken else "排队"
            if label != expected:
                errors.append(f"{mode} 的{name}应为{expected}，却报{label}")
    return errors


STUDY = (
    "保留必要转交时，人工端至少需要多少并发名额",
    "六项都必须人工受理的任务在虚拟第 0、0、1、2、2、3 分钟到达。按先到先服务分给最早空闲的人，每项固定占用 4 分钟，以等待超过 3 分钟作为合成超时。保持任务不变，逐档增加名额。现场用独立受理回执和实际服务时长重放，受理与处理完成分开计时。",
    ["可用名额（个）", "等待序列（分钟）", "超时（项）", "最晚受理（分钟）"],
    "两人值守时最后两项分别等了 6 和 5 分钟，增至三人才没有超出合成时限。若实测等待仍超限，应调整分流或补充接手能力，不能把必须裁决的任务改成自动完成来改善数字。"
)


def measure():
    from heapq import heapreplace
    rows = []
    for slots in (1, 2, 3, 4):
        available, waits = [0]*slots, []
        for arrival in (0, 0, 1, 2, 2, 3):
            start = max(arrival, available[0])
            waits.append(start-arrival)
            heapreplace(available, start+4)
        rows.append([slots, "、".join(map(str, waits)), sum(t>3 for t in waits), start])
    return rows
