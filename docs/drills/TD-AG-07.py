TITLE = "最终只花七个单位，两个分支却曾共同占用十一个"
GUIDE = [
    ("定义真正能限制的额度", "一次根任务有两个独立分支，额度服务须在派发前检查累计实付加在途预留。内存账目以最小整数计费单位记账，硬上限为 10，a 最多需要 6，b 最多需要 5。计费方最后分别收取 4 和 3。数值仅用于确定性演练，没有接入模型或实际账户。若供应方无法给出单次调用费用上界，只能把预留写成估计，另设暴露上限与停止办法。"),
    ("两个申请读取同一份余额", "让 a 和 b 在同一批次先读可用额，再依次申请。正确实现必须在真正占用时重新判断，或由同一原子操作完成判断和扣减。a 先取得 6，b 此时应等待。a 的回执晚到不代表免费，只有结算 4 后 b 才能取得 5。若沿用共同读取的 10，瞬间占用 11，最终费用仍是 7。"),
    ("把预留、实付和重复投递分栏", "按计费行号处理 a 的重复结算通知。第一次将预留换成实付，第二次只核对金额与归属，不再改变余额。若同一行的内容不同，停止自动归集并回查计费方。记录每个动作后的占用，不能用期末余额证明整个期间安全。实验顺序表示授权和结算的先后，不估算真实并发锁等待。"),
    ("额度耗尽后先保留查询", "隔离账户中保留一项已授权但未结算的工作。新申请被挡住时，状态查询和迟到费用仍要能入账。发现超额授权或重复扣款，先停新派发，核对已授予但未执行的动作和最晚结算时间。恢复时先补原批次账、再开放新批次，换版本后重跑共同读取和迟到通知。"),
    ("从账目回到实际产出", "实际项目按根任务保留输入、所有分支、外部交付与评分费用，窗口内发起项追到结算截止。只有按期完整且通过验收的根任务贡献分母。没有合格交付只列总费用。供应方词元限流与内部货币预算可以同时存在，按各自单位核算，不能用剩余词元推断还有多少钱。"),
]
ROUTE = [
    ("并行读取", "两项申请看到同一余额，暂不代表获得许可。"),
    ("占用时刻", "按实际顺序重查实付与预留，超限就等待。"),
    ("回执延迟", "未知费用继续保留额度，禁止提前释放。"),
    ("计费归集", "按独立行号结算一次，重复通知只核内容。"),
    ("重新开放", "先核原批账与未决授权，再恢复新申请。"),
]
CASES = [
    ("并行争用", "单项均未超过余额", "同时提交合计超额的两项申请", "额度服务生效序列", "不可同时放行", "先结算首项再申请"),
    ("恰好用完", "已有在途预留", "申请刚好占满剩余额度", "授权后的实付与预留", "按含等号边界处理", "增加一个单位确认拒绝"),
    ("迟到费用", "分支已提交但未结算", "制造客户端超时", "预留余额和最终计费行", "未知结果不可释放", "补到账单再核余额"),
    ("重复账单", "首条费用已入账", "重投同一行号和内容", "计费服务与内部流水", "总额不变，不重复释放", "结束重投查结算次数"),
    ("同号异额", "保留原始计费行", "用相同行号送另一金额", "差异清单及审批状态", "冻结冲突项，不覆盖原账", "拿到正式更正后重算"),
    ("重启继承", "尚有预留和实付", "切换执行器继续提交", "原任务号与共享额度", "不重新获得初始额度", "撤销旧执行权复测"),
    ("批准后取消", "动作获批尚未派发", "确认不会再发送后撤销", "目标入口和预留释放", "确无新增费用才释放一次", "复查迟到消息"),
    ("无合格交付", "失败分支已有费用", "让根任务错过期限", "验收记录与全批账目", "列总损失，不报零单位成本", "复跑按期任务核分母"),
    ("跨期补账", "原批关闭但仍有待核", "在新批收到旧回执", "计费归属和预算周期", "旧费用追原任务，新批不重复扣减", "合并对账后恢复申请"),
]
SOURCES = [
    ("LiteLLM · 预算预留实现", "https://github.com/BerriAI/litellm/blob/main/litellm/proxy/spend_tracking/budget_reservation.py", "检查预留覆盖的账户层级与结算回写位置。"),
    ("Amazon Bedrock · 额度消耗和调整", "https://docs.aws.amazon.com/bedrock/latest/userguide/quotas-token-burndown.html", "区分请求开始时的额度占用和完成后的实际消耗，切勿混用计价单位。"),
    ("SQLite · 事务边界", "https://sqlite.org/lang_transaction.html", "若改用数据库，余额判断和占用需置于同一可靠写事务，并验证冲突处理。"),
]
FAULTS = {
    "snapshot": ("用批次开始时的余额批准第二项", "第二步实付加预留达到 11，尽管最终账目没有超支。"),
    "replay": ("把迟到的同一结算通知再扣一次", "a 的费用重复入账，最终从 7 变成 11。"),
}
ACTIONS = [["request","a",6],["request","b",5],["charge","a",4],["request","b",5],["charge","b",3],["charge","a",4]]


def simulate(fault):
    held, lines, used, trace = {}, set(), 0, []
    for i,(action,key,amount) in enumerate(ACTIONS):
        if action=="request":
            free = 10 if fault=="snapshot" and i==1 else 10-used-sum(held.values())
            if key in held:
                state = "已预留"
            elif amount<=free:
                held[key] = amount
                state = "许可"
            else:
                state = "等待"
        elif key in lines and fault!="replay":
            state = "重复通知"
        else:
            held.pop(key,None)
            lines.add(key)
            used += amount
            state = "入账"
        trace.append([state,used,dict(held)])
    return {"version":"cap-10","instructions":[list(x) for x in ACTIONS],"trace":trace,
            "invoice":[["a",4],["b",3]]}


def assess(raw):
    if raw["version"]!="cap-10" or raw["instructions"]!=ACTIONS or raw["invoice"]!=[["a",4],["b",3]] or len(raw["trace"])!=len(ACTIONS):
        raise ValueError("缺批准序列、过程记录或完整账单")
    errors, seen, open_items = [], set(), {}
    bills = dict(raw["invoice"])
    for i,((kind,key,value),(state,paid,held)) in enumerate(zip(ACTIONS,raw["trace"]),1):
        actual = paid+sum(held.values())
        if actual>10:
            errors.append(f"第 {i} 步 {key} 占用 {actual}，超过硬上限 10")
        if kind=="charge":
            expected = "重复通知" if key in seen else "入账"
            seen.add(key)
            open_items.pop(key,None)
        elif key in open_items:
            expected = "已预留"
        elif sum(bills[k] for k in seen)+sum(open_items.values())+value<=10:
            expected = "许可"
            open_items[key] = value
        else:
            expected = "等待"
        total = sum(bills[k] for k in seen)
        if (state,paid,held)!=(expected,total,open_items):
            errors.append(f"第 {i} 步 {key} 应{expected}、实付 {total}、预留 {open_items}，实录 {state}/{paid}/{held}")
    return errors

STUDY = (
    "总费用相同，预留上限如何改变整项任务的交付时间",
    "根任务必须等两个分支都成功。a 先申请 6 个计费单位，工作 7 虚拟毫秒后实付 4。b 需预留 5，工作 5 毫秒后实付 3。若额度不够，等已有分支结算再试一次，没有可释放项就停止。用 10 毫秒作为合成完成期限，现场按实际并行图、费用上界和预留释放时间重建。",
    ["额度上限","完成分支数","占用峰值","实付总额","根任务耗时毫秒","按期交付"],
    "额度为 9 或 10 时，分支串行花 12 毫秒，总费用为 7。上限增到 11 后可并行，仍只花 7，却在 7 毫秒完成。若限额只为 8，即使最终账单理论上付得起，首项结算后也不足以预留第二项。先检查预留是否合理，不凭合成数字申请增额。",
)


def measure():
    import heapq
    rows = []
    for limit in (6,8,9,10,11,12):
        pending, active = [(6,7,4),(5,5,3)], []
        now = used = held = peak = finished = 0
        while active or pending:
            while pending and used+held+pending[0][0]<=limit:
                cap,ms,fee = pending.pop(0)
                held += cap
                heapq.heappush(active,(now+ms,cap,fee))
                peak = max(peak,used+held)
            if not active:
                break
            now,cap,fee = heapq.heappop(active)
            held -= cap
            used += fee
            finished += 1
        rows.append([str(limit),finished,peak,used,now if not pending else "未完成","是" if finished==2 and now<=10 else "否"])
    return rows


CASES.append(("预留导致串行", "两个分支均为必需且可独立执行", "在批准范围内调整隔离额度并保持真实工作量相同", "分支启动、预留释放、总费用和根任务时长", "区分金额足够与可同时获准，未完成不得按低成本达标", "恢复原限额并核清在途授权"))
