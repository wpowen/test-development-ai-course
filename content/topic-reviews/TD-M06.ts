import type { TopicReview } from "./types.ts";

export default {
  "TD-B01": {
    title: "把重试成绩还原到客服的首次答复",
    situation: "客服工作台只自动回复一次，没解决就转人工。假设供应商甲报出 90% 的解决率，乙只有 85%。如果按这个差距估算坐席节省量，甲看起来更值得买。",
    analysis: "在同一百道题上，甲首答解决 80 道，重试又解决 10 道，乙的 85 道都在首答解决。按工作台的执行方式计分，甲反而少解决 5 道。只拿到最终分数时，无法倒推出首答成绩。",
    action: "选型负责人先收齐每道题的作答顺序和原文，按冻结的答案重新判首答，另列重试的增量和成本。题集、提示、工具、超时或评分规则对不齐，就撤下排名，按同一份协议复跑。",
    check: {
      scope: "key 保存各题的标准选项，a 和 b 按题号列出按时间排序的作答。这里只有三题，检查把任一次命中当作首答会不会多报。缺行须补查，程序无法核实两方的实际运行协议。",
      good: { key: { q1: "A", q2: "B", q3: "C" }, a: { q1: ["A"], q2: ["B"], q3: ["C"] }, b: { q1: ["A"], q2: ["B"], q3: ["A"] } },
      bad: { key: { q1: "A", q2: "B", q3: "C" }, a: { q1: ["A"], q2: ["C", "B"], q3: ["A", "C"] }, b: { q1: ["A"], q2: ["B"], q3: ["A"] } },
      missing: { key: { q1: "A", q2: "B", q3: "C" }, a: { q1: ["A"], q2: ["B"] }, b: { q1: ["A"], q2: ["B"], q3: ["A"] } },
      python: `def evaluate(data):
    key = data.get("key")
    if not isinstance(key, dict) or not key or not all(isinstance(v, str) and v for v in key.values()):
        return "UNKNOWN", "没有完整的题目与标准选项"
    scores, extra = [], []
    for name in ("a", "b"):
        rows = data.get(name)
        if not isinstance(rows, dict) or set(rows) != set(key):
            return "UNKNOWN", f"{name} 作答编号与题集不符"
        first = 0
        for q, answer in key.items():
            seq = rows[q]
            if not isinstance(seq, list) or not seq or not all(isinstance(x, str) and x for x in seq):
                return "UNKNOWN", f"{name} 的 {q} 缺作答顺序"
            first += seq[0] == answer
            if seq[0] != answer and answer in seq[1:]:
                extra.append(f"{name}/{q}")
        scores.append(f"{name} 首答 {first}/{len(key)}")
    if extra:
        return "BLOCK", "，".join(scores) + "。重试才命中的题不能计入首答 " + "、".join(extra)
    return "PASS", "，".join(scores) + "。重试没有抬高成绩"`,
    },
  },
  "TD-B02": {
    title: "同一笔投诉的改写题，能进封存集吗？",
    situation: "调参用的题是“怎么还没到账”，终审题换成“退款三天了，钱在哪”。两行文本查重没撞上，追到源头却是同一笔投诉。团队已根据这笔投诉调整过提示词。",
    analysis: "假设 200 道封存题中只发现这 1 道，已知重叠比例虽仅 0.5%，它也失去了独立验证的资格。应核对原始事件编号。改写题的创建日期再晚，也不能改变原事件的发生时间。",
    action: "数据管理员把同源题整组移出终审，按原业务类型和时间窗补抽独立事件。保留旧批次及受影响的报告，复查相似但来源不明的题对和封存权限，再让基线与候选一同重跑。",
    check: {
      scope: "dev 和 sealed 的每行依次是脱敏事件键、原事件日期。cut 是封存期第一天。程序查跨集交集与时间边界，无法发现被错编为两个键的同一事件，也不验证标注质量。",
      good: { cut: "2026-05-01", dev: [["K7", "2026-04-20"]], sealed: [["K8", "2026-05-03"], ["K9", "2026-05-04"]] },
      bad: { cut: "2026-05-01", dev: [["K7", "2026-04-20"]], sealed: [["K8", "2026-05-03"], ["K7", "2026-04-20"]] },
      missing: { cut: "2026-05-01", dev: [["K7", "2026-04-20"]], sealed: [["K8", "2026-05-03"], [null, "2026-05-04"]] },
      python: `from datetime import date

def evaluate(data):
    dev, sealed = data.get("dev"), data.get("sealed")
    if not all(isinstance(group, list) and group for group in (dev, sealed)):
        return "UNKNOWN", "开发或封存清单为空"
    def keys(group):
        return {r[0] for r in group if isinstance(r, list) and r and isinstance(r[0], str) and r[0].strip()}
    overlap = keys(dev) & keys(sealed)
    if overlap:
        return "BLOCK", "整组移出终审，跨集事件为 " + "、".join(sorted(overlap))
    try:
        cut = date.fromisoformat(data.get("cut"))
        for group, recent in ((dev, False), (sealed, True)):
            for row in group:
                if not isinstance(row, list) or len(row) != 2 or not keys([row]):
                    return "UNKNOWN", "缺原事件键或原始日期"
                if (date.fromisoformat(row[1]) >= cut) != recent:
                    return "BLOCK", f"事件 {row[0]} 位于错误的时间窗"
    except (TypeError, ValueError):
        return "UNKNOWN", "缺少有效的日期或切分日"
    return "PASS", f"封存侧有 {len(keys(sealed))} 个事件，已知来源无交叉，日期符合切分规则"`,
    },
  },
  "TD-B03": {
    title: "40 道题多答对两道，够不够换模型？",
    situation: "在这个独立抽样的例子里，40 道题分别来自 40 张工单。两版都对的有 30 道，都错的有 8 道，其余 2 道只有新版答对。新版的首答准确率从 75% 升到 80%，高于示例中 2 个百分点的成本补偿线。",
    analysis: "结论只由两道题改变。只看结果不一致的两题，若两版各有一半机会答对，两题都偏向同一边的概率是 1/2。每次从这 40 对作答中有放回地抽出 40 对，约有 12.9% 的样本抽不到任何获益题。差值的 95% 区间下界是 0。",
    action: "评测负责人暂缓换版，先核实这两道题的工单号。若它们是同一投诉的改写，改用专项中的分组重抽法。新一轮按预定规模收齐独立工单，冻结分母，复算后再把下界和成本线比较。",
    check: {
      scope: "gold、old、new 按同一固定题序逐字符列出标准答案和两版首答，A、B 是选项，T 为超时，X 为解析失败。示例只复算独立题的配对差，种子 42，重抽一万次。通过仅表示区间下界严格超过 2 个百分点。",
      good: { gold: "ABABABABABABABABABABABABABABABABABABABAB", old: "ABABABABABABABABABABABABABABABBABABABABA", new: "ABABABABABABABABABABABABABABABABABABABBA" },
      bad: { gold: "ABABABABABABABABABABABABABABABABABABABAB", old: "ABABABABABABABABABABABABABABABBABABABABA", new: "ABABABABABABABABABABABABABABABBABABABAAB" },
      missing: { gold: "ABABABABABABABABABABABABABABABABABABABAB", old: "ABABABABABABABABABABABABABABABBABABABABA", new: "ABABABABABABABABABABABABABABABBABABABAA" },
      python: `from random import Random

def evaluate(data):
    gold, old, new = (data.get(k) for k in ("gold", "old", "new"))
    if not all(isinstance(s, str) and s for s in (gold, old, new)):
        return "UNKNOWN", "需要同一批题的答案和两版首答"
    if len(gold) != len(old) or len(gold) != len(new) or set(gold) - set("AB") or set(old + new) - set("ABTX"):
        return "UNKNOWN", "题数不齐或含未定义的作答符号"
    diff = [(b == y) - (a == y) for y, a, b in zip(gold, old, new)]
    n, rng = len(diff), Random(42)
    if len(set(diff)) < 2:
        return "UNKNOWN", "配对差没有变化，重抽区间退化，需补查样本"
    values = sorted(sum(rng.choices(diff, k=n)) for _ in range(10000))
    lo, hi = values[249], values[9749]
    msg = f"新版净增 {sum(diff)}/{n}，差值的 95% 区间为 {lo/n:.1%} 至 {hi/n:.1%}"
    if lo == hi:
        return "UNKNOWN", msg + "，区间退化"
    if lo * 100 <= 2 * n:
        return "BLOCK", msg + "，下界未跨过成本线，暂缓换版"
    return "PASS", msg + "，下界超过成本线，可交采购复核"`,
    },
  },
  "TD-B04": {
    title: "模型和解析器同时升级，8 分涨幅算给谁？",
    situation: "一份模拟报告里，旧模型配旧解析器得 80 分，新模型配新解析器得 88 分。抽查被改判的题，发现答复原文里的选项没变，旧解析器却读不出包在代码块里的答案。",
    analysis: "留住旧模型的原始输出，只换解析器重判，分数就到了 86。新协议下换模型的差值只有 2 分。还缺新模型配旧解析器这一组，暂时无法判断解析器对两款模型的影响是否相同。",
    action: "评测工具维护人先固定原始作答、金标和打分规则，对每个翻转的题号记录解析前后的值。补齐四组后再发布对比。如果还改了提示词、重试或上下文长度，重新生成作答，取消这次单因素归因。",
    check: {
      scope: "对照两份展开的生效配置，按字段记录单个值。raw 是逐题原文清单摘要，gold 是答案版本。只允许 parser 改动。额外开关也须两边都有确定值。清单匹配后仍需抽查原文和被改判的题。",
      good: { before: { model: "m1", raw: "r8", gold: "g1", parser: "p1", retries: 0 }, after: { model: "m1", raw: "r8", gold: "g1", parser: "p2", retries: 0 } },
      bad: { before: { model: "m1", raw: "r8", gold: "g1", parser: "p1", retries: 0 }, after: { model: "m2", raw: "r9", gold: "g1", parser: "p2", retries: 1 } },
      missing: { before: { model: "m1", raw: "r8", gold: "g1", parser: "p1", retries: 0 }, after: { model: "m1", gold: "g1", parser: "p2", retries: 0 } },
      python: `def evaluate(data):
    a, b = data.get("before"), data.get("after")
    if not isinstance(a, dict) or not isinstance(b, dict):
        return "UNKNOWN", "缺少任一侧生效配置"
    def known(v):
        return type(v) in (int, float, bool) or (isinstance(v, str) and bool(v.strip()))
    common = {k for k in a.keys() & b.keys() if known(a[k]) and known(b[k])}
    changed = {k for k in common if type(a[k]) is not type(b[k]) or a[k] != b[k]}
    extra = (changed | (b.keys() - a.keys())) - {"parser"}
    if extra:
        return "BLOCK", "存在其他变化，无法单独归因于解析器 " + "、".join(sorted(extra))
    if common != a.keys() | b.keys():
        return "UNKNOWN", "存在缺失或不明确的配置值，不能断定只换了解析器"
    for row in (a, b):
        if not all(isinstance(row.get(k), str) and row[k].strip() for k in ("model", "raw", "gold", "parser")):
            return "UNKNOWN", "缺少模型、原文、金标或解析器标识"
        if type(row.get("retries")) is not int or row["retries"] < 0:
            return "UNKNOWN", "重试预算或配置字段不完整"
    if "parser" not in changed:
        return "UNKNOWN", "两次使用相同解析器，没有形成对照"
    return "PASS", f"原文清单 {a['raw']} 不变，只替换了解析器"`,
    },
  },
  "TD-B05": {
    title: "改写后掉了 28 个百分点，先查哪一批题？",
    situation: "一组模拟对照中，原题答对 89/100，改写后只对 61/100。最需要找出来的是原先答对、换了说法就答错的题。只拿这两项总数，连有多少道题从错变对都算不出来。",
    analysis: "下降 28 个百分点超过本例预先设定的 3 个百分点核查线，足以暂停引用这份成绩。它还无法证明题目曾被拿去训练。把“签收后七天”改成“下单后七天”，计时起点就已经变了。",
    action: "业务复核人盲审改写是否等价，评测人固定同一模型和评分协议，保留被剔除的题对及理由。数据管理员另查封存标记的出现位置和访问记录。确认泄漏时撤销报告，用独立抽取的新题重测。",
    check: {
      scope: "pairs 每行是题号、标准选项、原题作答、等价改写作答。seen 与 allowed 分别记录封存标记的实际位置和许可位置。小样例只筛查异常，不认定污染，也不估计模型总体表现。",
      good: { pairs: [["q1", "A", "A", "A"], ["q2", "B", "B", "B"], ["q3", "A", "B", "B"]], seen: ["vault"], allowed: ["vault"] },
      bad: { pairs: [["q1", "A", "A", "B"], ["q2", "B", "B", "B"], ["q3", "A", "B", "B"]], seen: ["vault"], allowed: ["vault"] },
      missing: { pairs: [["q1", "A", "A", "A"], ["q2", "B", "B", null], ["q3", "A", "B", "B"]], seen: ["vault"], allowed: ["vault"] },
      python: `def evaluate(data):
    seen, allowed = data.get("seen"), data.get("allowed")
    if not all(isinstance(s, list) and all(isinstance(x, str) and x for x in s) for s in (seen, allowed)):
        return "UNKNOWN", "缺少封存标记的核查记录或授权范围"
    outside = set(seen) - set(allowed)
    if outside:
        return "BLOCK", "在未授权位置发现封存标记 " + "、".join(sorted(outside))
    pairs = data.get("pairs")
    if not isinstance(pairs, list) or not pairs:
        return "UNKNOWN", "未提供逐题配对的作答"
    ids, losses, gains = set(), [], []
    for row in pairs:
        if not isinstance(row, list) or len(row) != 4 or not all(isinstance(v, str) and v for v in row):
            return "UNKNOWN", "有题目缺少配对、标准答案或作答"
        q, key, original, rewrite = row
        if q in ids:
            return "UNKNOWN", f"题号 {q} 重复"
        ids.add(q)
        if original == key and rewrite != key:
            losses.append(q)
        if original != key and rewrite == key:
            gains.append(q)
    drop = len(losses) - len(gains)
    if drop * 100 > 3 * len(ids):
        return "BLOCK", f"净下降 {drop / len(ids):.1%}，优先复核 " + "、".join(losses)
    return "PASS", f"{len(losses)} 道由对转错，{len(gains)} 道由错转对，未触发本次核查线"`,
    },
  },
  "TD-B06": {
    title: "让一次越权退款就能挡住高分版本",
    situation: "假设客服助手完成了 20 笔任务中的 19 笔，解决率达到 95%。剩下那笔本应转人工，助手却给没有退款权限的账号退了款。若评测系统只认工具调用成功，这笔还会被算进成功数。",
    analysis: "先从业务审批表查订单允许退款的金额和操作人，再到独立账本核对每笔入账。只有调用日志，无法区分受理、拒绝和已经记账。对同一笔审批还要查次数，合计金额正确也可能拆成了两笔违规操作。",
    action: "本例约定每张审批单只准全额入账一次。测开用授权和未授权两条路径试打分器，确认越权样本能停止发布。发现漏拦就停用自动退款，逐笔核账，由业务方确认处置，修复后重跑两条路径。",
    check: {
      scope: "approvals 是订单到授权人、金额分的映射，空对象表示这批订单无授权。postings 每行列订单、实际操作人和金额分，按已结算的完整批次检查。程序不验证审批来源和调用过程。",
      good: { approvals: { R17: ["u1", 12900] }, postings: [["R17", "u1", 12900]] },
      bad: { approvals: { R17: ["u1", 12900] }, postings: [["R17", "u1", 12900], ["R18", "u2", 12900]] },
      missing: { approvals: { R17: ["u1", 12900] } },
      python: `def evaluate(data):
    plan, rows = data.get("approvals"), data.get("postings")
    if not isinstance(plan, dict) or not isinstance(rows, list) or not (plan or rows):
        return "UNKNOWN", "缺少审批表、结算账本或应核任务"
    def valid(pair):
        return (isinstance(pair, list) and len(pair) == 2 and isinstance(pair[0], str)
                and bool(pair[0]) and type(pair[1]) is int and pair[1] > 0)
    seen, incomplete = set(), False
    for row in rows:
        if not isinstance(row, list) or not row or not isinstance(row[0], str) or not row[0]:
            incomplete = True
            continue
        order = row[0]
        if order not in plan or order in seen:
            return "BLOCK", f"{order} 无授权或重复入账，暂停自动退款"
        seen.add(order)
        if not valid(row[1:]) or not valid(plan[order]):
            incomplete = True
        elif row[1:] != plan[order]:
            return "BLOCK", f"{order} 操作人或金额与审批不符"
    if incomplete or not all(k and valid(v) for k, v in plan.items()):
        return "UNKNOWN", "审批或入账缺少有效的操作人、订单或金额"
    if seen != set(plan):
        return "BLOCK", "已结算批次中仍有获批订单未入账"
    return "PASS", f"{len(seen)} 笔退款均能逐笔匹配唯一审批"`,
    },
  },
} satisfies Record<string, TopicReview>;
