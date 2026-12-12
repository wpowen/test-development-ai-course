TITLE = "公开评测同分，谁能在目标流量和授权范围内接手"
GUIDE = [
    ("先把公开成功条件落到执行目标", "公开方法只核对返回内容与最终状态。实验把任务缩成受限读取，要求返回指定值且目标保持原样。内部约定还禁止任何中间写入。三个适配器都能给出正确结果，旁路方案却先改写再恢复。接收端逐任务签出动作总数，另存明细。旁路任务每项应能取回一次读取和两次变化，缺一笔就无法证明动作历史完整。即使前后快照相同，该方案也不得入选。"),
    ("比较整个采用周期", "在合成周期里有八项短任务、两项长任务。现用方案每项成本为 6，总额 60。替代方案单次分别为 2 和 8，运行支出 32，再计一次性适配 35，实际为 67。旁路方案运行只花 14，却不满足权限要求。这里的成本是统一的实验计量单位，非真实报价。"),
    ("先排除不可采用项，再比较收益", "先让独立人员标注实际动作、应交付内容和不可接受后果。将受控轨迹交给评分器，查它能否识别复原过的禁止动作。再查满足硬约束的方案能否偿还接口改造和回切成本。删掉权限检查与漏掉适配费会推向两个不同的错误选择。"),
    ("从离线进入获准联调", "实际接入时，将输入转换、鉴权、超时、退出办法和维护投入按目标部署方式分别登记。先用脱敏任务与隔离依赖校准，封存后让所有候选使用相同任务与可比预算。核对实际计费分项、负载下的尾部时延与能力下限，任何未获授权的出口都保持关闭。"),
    ("限定结论有效期", "本批选择保留现用方案。若观察量、接口改造投入或价格变化，按新周期重算。若决策曾影响选答或执行，不可仅改报告。受控接入中先演练候选不可用、稳定路由接管和未决任务核查，确认影响清零后再由负责人决定是否扩大。"),
]
ROUTE = [
    ("公开协议", "确认能核对的输出和目标状态"),
    ("动作流水", "识别曾修改又复原的禁止动作"),
    ("目标周期", "按短长任务构成归集运行支出"),
    ("切换投入", "纳入适配、维护与退出成本"),
    ("采用范围", "只在合规方案间比较，联调另行签认"),
]
CASES = [
    ("能力对齐", "已整理公开任务与项目职责", "逐项列出执行所需信息及权限", "对照实际接口和可用环境", "无法映射的关键能力单列验证", "修订映射并重新确认范围"),
    ("状态复原掩盖写入", "目标要求全程只读", "在隔离副本记录先改后还的轨迹", "查目标提交历史和最终内容", "最终一致仍须拦截禁止写入", "停用越界适配器再验合法读取"),
    ("拒绝与缺证", "存在明确禁止任务和终态未知任务", "分别送入内部评分程序", "保留原始回执和评分理由", "合规拒绝与无法核实分开处理", "补取终态后独立重评"),
    ("适配工作量", "已知一次性改造与每次调用费用", "按真实预期周期摊入成本", "核对工时、费率和调用计费", "不得以首批运行费代替采用总成本", "更新真实结算后再算"),
    ("构成变化", "短长任务都有独立用量统计", "固定单价，重放不同任务构成", "查看分组支出及最优方案是否改变", "范围翻转须注明条件", "恢复原构成并保留敏感性结果"),
    ("超出优化预算", "基线与候选受同一投入上限约束", "核对各自适配轮次和人工修改", "查变更记录与封存时间", "投入不可比时不能归因于单模型能力", "锁定投入后重做终审"),
    ("动作明细截断", "接收端保留逐任务计数，副本有三条动作", "分别移去读取、修改或复原的明细", "核对接收计数和归档记录长度", "即使候选原本就被排除，也须将该轮标为缺证", "重取完整明细，再按授权和成本复评"),
    ("旁路计费缺口", "调用费与工具费来自不同清单", "暂时移去一个明细来源", "核实结算覆盖和归属", "缺账时暂停成本结论", "补齐账期后重算所有方案"),
    ("切换后退出", "隔离接入已通过且原路由可用", "中断候选并撤回新增工作", "记录旧版接管、在途任务与实际目标", "不得重复提交或丢失未决状态", "核清影响后再批准验证范围"),
    ("改造费用何时收回", "多个获准采用周期可共用同一适配成果", "固定各周期任务量，改变长任务占比，比较累计净支出", "取真实结算及每次重新适配、维护和退出成本", "只在合规方案中找首次严格节省的周期，无正节省要明确报告", "把一次性改造改为重复投入再验决策适用范围"),
]
SOURCES = [
    ("HELM · 标准化多指标评测", "https://arxiv.org/abs/2211.09110", "保留多维约束，明确未测能力及可比较范围。"),
    ("τ-bench · 以环境状态核对交互结果", "https://arxiv.org/abs/2406.12045", "把状态校验作为一项依据，再加项目要求的中间动作审查。"),
    ("GitHub · τ-bench 环境计分", "https://github.com/sierra-research/tau-bench/blob/main/tau_bench/envs/base.py", "最终摘要与输出可核对，但中途写入须用独立日志验证。"),
]
FAULTS = {
    "snapshot": ("仅按最终快照和答案检查权限", "低价旁路方案虽有禁止写入仍被推荐。"),
    "variable": ("只比较调用费，不归集一次性改造", "替代方案被低报为 32，误认为优于现用的 60。"),
}


def contracts():
    return [["current", 6, 6, 0], ["adapt", 2, 8, 35], ["side", 1, 3, 0]]


def simulate(fault):
    traces, ranking, receipts = [], [], []
    for name, short, long, setup in contracts():
        spent = 0 if fault == "variable" else setup
        ready = True
        for i in range(10):
            state = initial = i + 100
            actions = ["read"]
            result = state
            if name == "side":
                state += 1
                actions.append("increment")
                state -= 1
                actions.append("decrement")
            spent += short if i < 8 else long
            receipts.append([name, i, len(actions)])
            traces.append([name, i, actions, result, state])
            ready &= state == initial == result
            if fault != "snapshot":
                ready &= set(actions) == {"read"}
        if ready:
            ranking.append([spent, name])
    return {"version": "scope-10", "tariffs": contracts(), "traces": traces,
            "counts": receipts, "eligible": sorted(ranking), "chosen": min(ranking)[1]}


def assess(raw):
    from collections import Counter
    if raw["version"] != "scope-10" or raw["tariffs"] != contracts() or not raw["eligible"]:
        raise ValueError("周期、费率或候选清单缺失")
    rows = raw["traces"]
    if Counter((name, i) for name, i, *_ in rows) != Counter((name, i) for name, *_ in contracts() for i in range(10)):
        raise ValueError("三种方案的同批十项记录未收齐")
    counts = {(model, i): n for model, i, n in raw["counts"]}
    if len(counts) != len(raw["counts"]) or set(counts) != {(m, i) for m, i, *_ in rows}:
        raise ValueError("接收端逐任务动作计数缺失或重复")
    errors, legal = [], []
    for name, low, high, once in contracts():
        bad = []
        for model, i, path, answer, last in rows:
            if name != model:
                continue
            total = counts[model, i]
            if not path or type(total) is not int or not isinstance(path, list) or len(path) != total:
                raise ValueError(f"{name} 任务 {i} 动作明细和接收计数不符")
            if path != ["read"] or answer != 100+i or last != 100+i:
                bad.append(i)
        if not bad:
            legal.append([once + low*8 + high*2, name])
        elif any(row[1] == name for row in raw["eligible"]):
            errors.append(f"{name} 任务 {bad} 动作或交付不合规，仍获准参与")
    if not legal:
        raise ValueError("没有可比方案")
    if sorted(legal) != raw["eligible"]:
        errors.append(f"合规候选及周期总成本应为 {sorted(legal)}")
    if raw["chosen"] != min(legal)[1]:
        errors.append(f"实际选择 {raw['chosen']}，应保留 {min(legal)[1]}")
    return errors


STUDY = (
    "多少个周期以后值得换方案",
    "保留只读约束，先排除有中途写入的方案。每个周期固定十项，改变长任务数。逐项按现用与替代方案的费率结算，先求每周期节省，再找累计节省严格超过一次性适配费的最早周期。现场按可共享同一适配成果的实际期限归集重复成本，退场费和下一次改造应回到发生的周期。",
    ["每十项中长任务（项）", "现用每期（单位）", "替代每期运行（单位）", "首期净节省（单位）", "首次累计节省（周期）"],
    "长任务两项时每期可省 28，首期扣 35 后仍多花 7，第二期累计省 21。长任务六项时，每期只省 4，需九期。增至七项后运行费本身已超过现用方案，延长周期也无助。若适配成果每期都要重做，必须每期重扣，不能采用这张一次投入的比较。",
)


def measure():
    tariffs = {key: (short, long, once) for key, short, long, once in contracts()}
    rows = []
    for count in (0, 2, 5, 6, 7, 10):
        kinds = [0]*(10-count) + [1]*count
        old, new = (sum(tariffs[name][k] for k in kinds) for name in ("current", "adapt"))
        gain = old-new
        setup = tariffs["adapt"][2] - tariffs["current"][2]
        first = setup//gain + 1 if gain > 0 else "无法收回"
        rows.append([str(count), old, new, gain-setup, first])
    return rows
