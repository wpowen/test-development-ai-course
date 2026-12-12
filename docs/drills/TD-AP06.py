import sqlite3
from contextlib import closing

TITLE = "目标端只提交了一次，下游却可能已收到四次写入"
GUIDE = [
    ("断点选在提交之后", "隔离目标先写入流水并提交，故意不把成功结果带回编排器。恢复工作从尚未记录成功的进度开始。按原始动作查询目标端，而非按某次尝试查客户端日志。真实系统若是异步复制，查不到时仍要冻结重发，直到权威记录足以判明。"),
    ("两张记录回答不同问题", "SQLite 内存库以幂等键去重，另存根任务、原动作与独立提交序号。工具入口单独记录所有写尝试。a 第一次提交后丢失回执，正常恢复先查询并复用它。b 是同一根任务下另一个获准动作，必须保留。查询不算写尝试，但应计入依赖总流量。"),
    ("换键和多层重试的代价不同", "若恢复时换键，唯一约束保护不了同一动作，a 会留下两笔不同提交。若编排层和客户端各给两次机会，a 最坏收到四次同键写入，库中仍只有一笔。实验为每个动作设置两次写尝试上限，另有 b 的一次正常调用，全批放大为 5 ÷ 2。时序用调用序号表达，不推断实际退避耗时。"),
    ("遇到重复先停哪一层", "立即停掉受影响的写分支，保留状态查询。按原操作检查所有幂等键和提交号，确认旧执行器是否仍有许可，再由数据负责人决定如何修正。不能用删掉第二条测试流水来代替修复。重跑时创建全新内存库，现场则使用新的隔离副本保留失败轮历史。"),
    ("把延迟回执也纳入复测", "恢复后的旧回执要关联回原尝试，不可触发第二次推进。逐层核对重试权、总截止和剩余预算是否跨重启继承。最后在保留期边界两侧重放同键请求。内存 SQLite 证明的是去重粒度和调用放大，不能证明多副本冲突、复制时延或真实工具的原子性。"),
]
ROUTE = [
    ("原操作", "先分配稳定动作号，正常并行不算重试。"),
    ("目标提交", "按数据库提交顺序记录流水，截住第一份回执。"),
    ("执行器恢复", "查原动作，结果未知就冻结写入。"),
    ("尝试复核", "按每层调用号分辨放大，未重复提交也查次数。"),
    ("对账", "跨键清点真实提交，违规先停写再修复。"),
]
CASES = [
    ("相同参数的两项动作", "两项各自获准", "并行送出相同载荷", "原动作号与提交号", "两项独立生效，不按载荷合并", "回收隔离对象复跑"),
    ("受理前中断", "入口可确认尚未接收", "在目标受理前终止发送", "网关出口及目标接收记录", "有重放资格才按剩余预算继续", "解除中断查一次提交"),
    ("提交后断回执", "独立查询可读提交", "扣留首条回执并重启执行器", "目标端历史和恢复查询", "复用原结果，不新增写入", "放回旧回执验证不再推进"),
    ("同键并发", "支持幂等写入", "两执行器同时请求同一动作", "入口尝试和提交历史", "按约定至多生效一次", "收回旧执行权后重跑"),
    ("跨键重放", "已有提交但进度未保存", "让新执行器重建请求身份", "按原动作跨键查询", "发现重复立即停写", "修复身份继承并重演"),
    ("同键内容变化", "原动作内容已冻结", "改变参数但保留键", "目标端拒绝原因及原内容", "不得把异义请求认作同一结果", "恢复原参数核查"),
    ("双层预算", "两层都支持重试", "延迟多次回执", "每层出口与目标实收数", "总次数不突破共享预算", "明确单层责任后复跑"),
    ("查询滞后", "目标副本延迟可控", "先让查询返回未见", "主记录和副本进度", "未见不等于未提交", "追平后按原动作核清"),
    ("保留期后迟到", "知道去重记录期限", "在到期前后分别恢复旧任务", "持久操作流水", "期限外先查原动作，不能盲目新建", "清空测试投递并查残留"),
]
SOURCES = [
    ("AWS · 幂等请求语义", "https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/", "核对迟到请求及同标识不同意图。"),
    ("AWS · 退避与重试", "https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/", "独立测量调用层叠加造成的放大。"),
    ("LangGraph · 节点重试", "https://github.com/langchain-ai/langgraph/blob/main/libs/langgraph/langgraph/pregel/_retry.py", "对照部署版本的重试资格，再查工具端实际尝试。"),
]
FAULTS = {
    "new_key": ("恢复时基于新尝试生成幂等键", "a 出现两条真实提交，只查旧键会漏掉后者。"),
    "stacked": ("内外两层都重试至两次并延后回执", "a 收到四次写入，目标端虽仅生效一次也已突破共享尝试上限。"),
}


def simulate(fault):
    sends, reads = [], []
    with closing(sqlite3.connect(":memory:")) as db:
        db.execute("CREATE TABLE journal(seq INTEGER PRIMARY KEY, op TEXT, token TEXT UNIQUE)")

        def send(op, token, outer, inner):
            sends.append([op, token, outer, inner])
            with db:
                db.execute("INSERT OR IGNORE INTO journal(op,token) VALUES(?,?)", (op,token))

        def reconcile(op):
            commits = [x[0] for x in db.execute("SELECT seq FROM journal WHERE op=? ORDER BY seq", (op,))]
            reads.append([op,commits])
            return commits

        for outer in range(2):
            for inner in range(2 if fault=="stacked" else 1):
                token = "ka2" if fault=="new_key" and outer else "ka"
                send("a",token,outer,inner)
            if fault not in ("new_key","stacked") and reconcile("a"):
                break
        send("b","kb",0,0)
        ledger = [list(x) for x in db.execute("SELECT * FROM journal ORDER BY seq")]
    return {"version":"ledger-1","writes":sends,"queries":reads,"commits":ledger}


def assess(raw):
    from collections import Counter
    writes, receipts, queries = raw["writes"], raw["commits"], raw["queries"]
    if raw["version"]!="ledger-1" or not writes or not receipts:
        raise ValueError("缺写入记录或最终流水")
    if len({s for s,op,key in receipts})!=len(receipts) or len({(op,i,j) for op,k,i,j in writes})!=len(writes):
        raise ValueError("提交号或尝试号重复")
    for op in ("a","b"):
        positions = [(i,j) for name,token,i,j in writes if name==op]
        if not positions or positions[0]!=(0,0):
            raise ValueError(f"{op} 缺少起始尝试")
        for (i,j),(next_i,next_j) in zip(positions,positions[1:]):
            if (next_i,next_j) not in ((i,j+1),(i+1,0)):
                raise ValueError(f"{op} 内外层尝试号不连续")
    # 本库没有删除，首次插入新键才分配下一条提交号。
    inserted = {}
    for op,token,i,j in writes:
        inserted.setdefault(token,op)
    journal = [[n,op,key] for n,(key,op) in enumerate(inserted.items(),1)]
    if journal!=receipts:
        raise ValueError("目标流水的提交号和首次写入顺序不符")
    expected = {("a","ka"),("b","kb")}
    actual = Counter(op for _,op,k in receipts)
    attempts = Counter(op for op,k,i,j in writes)
    errors = []
    for op in sorted(set(actual)|set(attempts)|{"a","b"}):
        if actual[op]!=int(op in ("a","b")):
            errors.append(f"动作 {op} 实际提交 {actual[op]} 笔，查流水 {receipts}")
        if not 1<=attempts[op]<=2:
            errors.append(f"动作 {op} 入口收到 {attempts[op]} 次，预算两次，全批放大 {len(writes)}/2")
    if {(op,k) for _,op,k in receipts}!=expected or {(op,k) for op,k,i,j in writes}!=expected:
        errors.append("提交或发送使用了原动作清单之外的幂等键")
    if queries!=[["a",[1]]]:
        errors.append("a 丢失回执之后没有完成对原提交的独立查询")
    return errors

STUDY = (
    "把重试权集中到一层，会少发多少请求",
    "让十二项可安全重放的独立读操作按固定次序访问替身。前六项首次成功，随后三项第二次成功，最后三项始终失败。分别改变外层和内部客户端的最大尝试次数，或给两层加同一上限。每次成功立即终止。现场用逐依赖尝试清单替换这三类响应序列，并核对截止时间。",
    ["外层×内层","共享上限","下游请求数","成功操作数","单项最多尝试","放大倍数"],
    "双层各两次会向下游送出 24 次，单层两次只需 18 次，成功操作同为 9 项。额外六次全落在持续失败的输入上。若依赖可能在第三次恢复，应以实际恢复分布复核，不能把本组相同的成功数推广到所有策略。",
)


def measure():
    rows = []
    for outer,inner,cap in [(1,1,1),(1,2,2),(2,2,4),(2,2,2),(3,2,6)]:
        attempts, completed = [], 0
        for need in [1]*6+[2]*3+[None]*3:
            n, success = 0, False
            for _ in range(outer):
                for _ in range(inner):
                    if n>=cap or success:
                        break
                    n += 1
                    success = n==need
                if success or n>=cap:
                    break
            attempts.append(n)
            completed += int(success)
        label = f"{outer}×{inner}" + (" 共享限次" if cap<outer*inner else "")
        rows.append([label,cap,sum(attempts),completed,max(attempts),sum(attempts)/len(attempts)])
    return rows


CASES.append(("恢复概率与额外尝试", "可重放读操作具有多种恢复轮次", "固定响应序列比较单层和双层重试", "实际下游请求、完成数和最晚时刻", "分别列新增成功与额外依赖消耗", "恢复单层策略重放同序列"))
