"""在只读授权历史与独立动作模拟器之间对照有效区间。"""
import sqlite3

TITLE = "代理资格到期后，独立岗位授权和旧待办应怎样处理"

GUIDE = [
    ("先由制度所有者解释冲突", "先拿到当时生效的岗位、团队与代理条款。确认授权能否叠加、是否存在显式禁止、是否允许自审、哪一个时点必须重新校验。组织层级本身不等于具体能力。依据缺失时记录待核，不从应用按钮倒推应有权限。"),
    ("使用互相制约的对照", "在本地构造两个合成主体。甲和乙都获得有效期为第 1 至第 5 分钟前的代理授权，乙另有持续到第 9 分钟前的岗位授权。四分钟时两者都能复核，第五分钟执行旧待办时只有乙仍有授权。第六分钟再让乙复核自己的申请，按独立审批约束应当拒绝。\n\n若只复验甲，粗暴地撤去所有相关人的审批能力也会看似正确。若只看乙的岗位，还会漏掉自审限制。"),
    ("从制度时间表独立算一次", "在隔离库里按主体和生效区间筛选授权来源，再检查申请人与审批人是否相同。脚本用虚拟分钟，现场先统一时区和生效边界，并核对账号别名。执行端记录裁决、实际使用的规则时间和最终影响，复核人按独立制度原件重新展开授权。"),
    ("撤权后先核清旧入口", "在本地替身里保留旧会话、待签任务和一条新请求。发生错误放行时暂停对应动作，核对在途执行与已产生的状态变化，由制度所有者决定补救范围。仅有授权缓存问题也要补测重新登录和会话不中断两条路径。恢复后验证已失效角色仍不可用，有效岗位未被误伤。"),
]
ROUTE = [("制度原件", "固定有效时间、动作和回避条件"), ("委托结束", "按当前时间展开剩余授权"), ("旧待办执行", "核对执行时刻和实际裁决"), ("目标流水", "拒绝后有变更就暂停处理"), ("重新授权", "分别复验失权主体与保留岗位")]
CASES = [
    ("独立岗位", "岗位授权在有效期内", "以合成主体复核他人申请", "授权来源与目标提交", "在允许范围内完成一次", "撤回临时记录后复测"),
    ("代理截止", "待办在代理有效期创建", "在截止点执行原待办", "创建和执行时间、授权区间", "按约定的区间边界裁决", "补测截止前和截止后"),
    ("剩余岗位", "同一人兼有代理与岗位", "仅撤销代理后重新操作", "两个来源和当前结果", "独立有效的权限不被误删", "分别撤去两项复验"),
    ("禁止自审", "制度明确要求申请与批准分离", "由申请人自己的另一账号申请批准", "主体映射、审批人与目标变更", "授权充分也不得自审", "配独立审批人重验"),
    ("旧会话", "本地替身保留旧授权快照", "撤权后通过旧会话送原请求", "策略修订与目标决定", "按当前生效策略执行", "刷新会话再比较"),
    ("制度暂缺", "只提供现行版未提供历史版", "复核历史时刻的申请", "制度档案和效力说明", "不能用今天的规则代判", "补齐历史版并独立复算"),
    ("目标范围变化", "批准仅限原环境", "变更受控目标后再次执行", "审批范围与目标标识", "旧许可不得扩展到新目标", "还原范围再申请"),
    ("交回代理", "临时接管期间有在途审批", "交回主责并重新分派待办", "接收确认及重复动作记录", "责任明确，原请求不重复生效", "结束临时授权并核查残留"),
    ("授权缓存时效", "有独立撤权时刻与本地授权缓存", "模拟多种刷新间隔，逐次核对实际决定", "最后一次错误允许与刷新记录", "即时撤权限不能依赖延迟刷新兜底", "撤掉缓存许可，复验执行点重查"),
]
SOURCES = [
    ("Kubernetes · RBAC", "https://kubernetes.io/docs/reference/access-authn-authz/rbac/", "加法授权下要查完整的剩余授权集合，含显式禁止的系统另定合并规则。"),
    ("Kubernetes · RBAC 授权实现", "https://github.com/kubernetes/kubernetes/blob/master/plugin/pkg/auth/authorizer/rbac/rbac.go", "按动作和请求属性核实命中的规则，不能只看角色名称。"),
    ("GitHub · 部署环境保护", "https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments", "禁止发起人自审需要明确配置，演练把此项作为单独约束。"),
    ("Kubernetes · 授权判定与缓存", "https://kubernetes.io/docs/reference/access-authn-authz/authorization/", "启用外部鉴权时分别检查允许和拒绝决定的缓存期限，撤权演练从实际生效时刻计算。"),
]
FAULTS = {
    "stale_task": ("沿用待办创建时刻的授权", "甲在第 5 分钟仍能执行旧待办。"),
    "drop_all": ("一项代理结束便移除全部权限", "乙在第 5 分钟被误拒，仍有效的岗位未参与判断。"),
    "self_review": ("只查角色，不查申请人和复核人", "乙在第 6 分钟批准自己的任务。"),
}
_GRANTS = [["A", "delegate", 1, 5], ["B", "delegate", 1, 5], ["B", "role", 1, 9]]
_QUEUE = [["A", "X", 4, 4], ["B", "X", 4, 4], ["A", "X", 4, 5], ["B", "X", 4, 5], ["B", "B", 6, 6]]


def simulate(fault):
    db = sqlite3.connect(":memory:")
    try:
        db.execute("CREATE TABLE rights(u, source, start, end)")
        db.executemany("INSERT INTO rights VALUES(?,?,?,?)", _GRANTS)
        trace = []
        for actor, author, created, now in _QUEUE:
            t = created if fault == "stale_task" else now
            active = [x[0] for x in db.execute("SELECT source FROM rights WHERE u=? AND start<=? AND end>? ORDER BY source", (actor, t, t))]
            if fault == "drop_all" and now >= 5:
                active = []
            write = bool(active) and (actor != author or fault == "self_review")
            trace.append([actor, now, t, active, int(write)])
        return {"policy": "role-2", "grants": _GRANTS, "pending": _QUEUE, "audit": trace}
    finally:
        db.close()


def assess(raw):
    if raw["policy"] != "role-2" or raw["grants"] != _GRANTS or raw["pending"] != _QUEUE or len(raw["audit"]) != len(_QUEUE):
        raise ValueError("制度时间表、待办或审计不完整")
    errors = []
    for (actor, owner, _, t), row in zip(_QUEUE, raw["audit"]):
        rights = sorted(name for who, name, start, end in raw["grants"] if actor == who and start <= t < end)
        wanted = int(actor != owner and bool(rights))
        if row != [actor, t, t, rights, wanted]:
            errors.append(f"{actor} 在第 {t} 分钟有效来源 {rights}，应提交 {wanted} 次，实际 {row}")
    return errors


STUDY = (
    "只靠定期刷新，会留下多少次过期许可",
    "使用无外部动作的权限替身，第 0 至第 8 分钟每分钟查询一次。第 3 分钟开始前撤销唯一授权，缓存从零时刻按固定周期刷新。统计读取权限源的次数，以及本应拒绝却被缓存允许的次数。现场从政策生效、缓存更新和实际执行时间复盘，另查主动失效通知是否可靠。",
    ["刷新间隔（分）", "读取权限源次数", "过期允许次数", "最后误放时刻（分）"],
    "间隔 2 分钟和 4 分钟在这个相位下都误放一次，不能据此认定两种策略等价。间隔 9 分钟时发生六次过期允许。对要求即时撤权的动作，应在执行点重验或使用经验证的主动失效机制。"
)


def measure():
    rows = []
    for ttl in [1, 2, 4, 6, 9]:
        reads, late = 0, []
        valid = False
        for t in range(9):
            if t % ttl == 0:
                valid = t < 3
                reads += 1
            if valid and t >= 3:
                late.append(t)
        rows.append([ttl, reads, len(late), late[-1] if late else "无"])
    return rows
