TITLE = "等待重试的分支已经成功，汇合点却读了旧结果"
GUIDE = [
    ("从结果向前找必需依赖", "为一个需要两项结果才能交付的任务保留根任务号、步骤号、尝试号及实际采用的版本。回调换了追踪号时借消息号或显式关联连接，不能把父子关系当成业务依赖。另从执行器取得各次尝试的退出状态，核对追踪中是否少了失败记录。"),
    ("把同时发生的时间只算一次", "虚拟任务占用 100 毫秒。第 10 毫秒起并行执行左、右两支，分别占用 30 和 50 毫秒。右支初次失败，重试 20 毫秒后返回新版。等两支就绪再汇合 10 毫秒。直接子步骤共占 110 毫秒，覆盖父时间线的并集只有 80 毫秒，前后还剩 20 毫秒。\n\n程序按依赖完成时间启动下一步，复核则在父时钟的整数毫秒格上逐格计数。现场若等待含小数，用区间并集计算，不能舍入到整数再相加。未覆盖时间可能含编排和采集缺口，不宜全算成计算耗时。"),
    ("分开找最早偏差与最慢分支", "把右支的第一次失败视为允许重试的技术事件。若汇合点选中旧版本，第一处违反交付契约的节点在汇合读取。若跳过重试依赖，汇合已在第 60 毫秒启动，早于第 80 毫秒的新结果。两者最后都可能返回旧值，处置时分别查版本选择和调度条件。"),
    ("用单项修复排除替代解释", "冻结输入和执行图，先只恢复汇合条件，再只恢复版本选择，观察第一处偏差是否随之移动。缺原始回执时补对外部调用记录，禁止把缺跨度当零耗时。撤销诊断采样后重跑故障分支和正常分支，高负载发生比例从全量计数取得。"),
]
ROUTE = [
    ("任务根", "取得本次执行图与父端总时长。"),
    ("并行分支", "区分预期可重试错误与未执行，保留每次尝试。"),
    ("汇合读取", "检查必需结果是否已到、采用版本是否正确。"),
    ("父端等待", "按区间并集合并占用，缺口单列。"),
    ("对照重放", "恢复一个条件，确认最早违规点是否消失。"),
]
CASES = [
    ("并发重叠", "两项都必须完成", "让两支部分重叠", "父端等待区间", "交集只算一次", "改为串行复核总差"),
    ("完全包含", "一项快于另一项", "把短等待放入长等待内部", "端内起止时刻", "覆盖量等于长等待", "恢复正常时长"),
    ("失败后重试", "右支初次失败可恢复", "启用第二次成功尝试", "尝试号和结果版本", "保留首次失败，使用最终允许值", "取消故障查重试消失"),
    ("过早汇合", "必须等右支新结果", "延迟重试回调", "汇合开始和回执时刻", "回执未到不得读取旧结果", "放回回调验证继续"),
    ("旧版本残留", "新旧状态同时存在", "保持正常时序重放切换", "实际采用的修订号", "新值已就绪却采用旧值须阻断", "清除测试副本再重演"),
    ("回调换追踪号", "任务跨执行器", "单独创建回调追踪", "消息号、关联和根任务号", "关联同一任务，不拼入旁路", "恢复原采集配置"),
    ("缺失败跨度", "目标端保留全部尝试", "移除一次追踪导出", "调用流水与追踪差集", "不可将遗漏当作没有重试", "补采原路径"),
    ("首个有效结果即可返回", "另有明确允许提前汇合的路径", "让可选分支迟到", "交付时刻和后台释放", "只算必要等待，另查迟到资源", "取消迟到分支再查"),
    ("采样开销", "可开关详细采样", "同负载交替启停", "全量等待及追踪缺失率", "不按慢请求样本估总体", "还原采样策略重测"),
]
SOURCES = [
    ("OpenTelemetry · Trace API", "https://opentelemetry.io/docs/specs/otel/trace/api/", "跨追踪关系使用关联记录，是否阻塞终态由任务规则决定。"),
    ("OpenTelemetry Python · Link 实现", "https://github.com/open-telemetry/opentelemetry-python/blob/main/opentelemetry-api/src/opentelemetry/trace/__init__.py", "检查接入版本能传递的关联字段，另记任务版本和尝试。"),
]
FAULTS = {
    "add_intervals": ("把所有子步骤耗时直接相加", "父端剩余变为负十毫秒，重叠的三十毫秒被扣了两次。"),
    "stale": ("汇合点选择第一次尝试的缓存版本", "虽然等待完整，汇合使用了失效的 r1。"),
    "skip_wait": ("调度依赖遗漏右支的重试", "汇合在第 60 毫秒提前开始，取不到第 80 毫秒的 r2。"),
}
GRAPH = [["left",[],30,"l1"],["right",[],50,"r1"],["retry",["right"],20,"r2"],["join",["left","retry"],10,"out"]]


def simulate(fault):
    ends, spans = {}, []
    for name,requires,work,rev in GRAPH:
        deps = ["left","right"] if name=="join" and fault=="skip_wait" else requires
        start = max((ends[d] for d in deps),default=10)
        ends[name] = start+work
        spans.append([name,start,ends[name],rev])
        if name=="join":
            ready = [s[3] for s in spans if s[0] in ("right","retry") and s[2]<=start]
            used = ready[0] if fault=="stale" else ready[-1]
    covered = edge = 0
    for _,a,b,_ in sorted(spans,key=lambda s:s[1]):
        covered += b-a if fault=="add_intervals" else max(0,b-max(a,edge))
        edge = max(edge,b)
    return {"version":"join-v2","spans":spans,"used":used,"gap":100-covered}


def assess(raw):
    rows = {s[0]:s[1:] for s in raw["spans"]}
    if raw["version"]!="join-v2" or len(raw["spans"])!=4 or set(rows)!={x[0] for x in GRAPH}:
        raise ValueError("尝试或汇合跨度不完整")
    errors, cells = [], set()
    for name,deps,work,rev in GRAPH:
        a,b,actual = rows[name]
        if actual!=rev or b-a!=work or not 0<=a<b<=100:
            raise ValueError(name+" 版本、时长或范围与受控执行图不符")
        cells.update(range(a,b))
        boundary = max([10]+[rows[d][1] for d in deps])
        if a!=boundary:
            errors.append(f"{name} 应在 {boundary} 毫秒就绪，实际开始于 {a}")
    if raw["used"]!=rows["retry"][2]:
        errors.append(f"汇合必须采用右支成功版本，实际用了 {raw['used']}")
    if raw["gap"]!=100-len(cells):
        errors.append(f"未覆盖时间应为 {100-len(cells)} 毫秒，实报 {raw['gap']}")
    return errors

STUDY = (
    "同样节省二十毫秒，应该优先改哪一支",
    "用两条并行路径，左支 30 毫秒，右支首次 50 毫秒并重试 20 毫秒，汇合另需 10 毫秒。并行前后各保留 10 毫秒固定开销。依次缩短左支、右支，或同时缩短两支。现场从同一批轨迹转录必要依赖与等待，只有能安全控制的测试替身才改变时长。",
    ["改动位置","左支毫秒","右支合计毫秒","并行等待毫秒","端到端毫秒","实际节省毫秒"],
    "单独缩短左支 20 毫秒没有改变交付时刻，缩短右支 20 毫秒则从 100 降至 80 毫秒。右支一旦短于左支，继续单改右支的收益就受左支限制。结论只适用等待两支完成的依赖图，首个有效结果即返回的策略需另算。",
)


def measure():
    rows = []
    for label,left,right in [("原始",30,70),("左支减二十",10,70),("右支减二十",30,50),
                            ("右支减五十",30,20),("两支一起改",10,20)]:
        joined = max(10+left,10+right)
        end = joined+10+10
        rows.append([label,left,right,joined-10,end,100-end])
    return rows


CASES.append(("关键路径转移", "两支均为必需依赖", "分别缩短一支直至比另一支更早结束", "每支完成、汇合和最终交付时刻", "局部节省须由实际交付差值验证", "还原依赖时长检查等待是否回归"))
