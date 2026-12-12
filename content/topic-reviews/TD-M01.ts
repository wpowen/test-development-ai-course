import type { TopicReview } from "./types.ts";

const wording = "C".repeat(50) + "V".repeat(50);

export default {
  "TD-FP01": {
    title: "退款模板漏传生效日，在哪一步停掉请求？",
    situation: "模板 v3 按政策编号和生效日取条款。一次退款咨询只带了编号，渲染器却用了上一单的日期。回复有条款、有引用，日期一错，整段答复都可能适用旧政策。",
    analysis: "把两项必填变量从模板里取出来，逐一对照本次输入。只解析出 policy_id 就少了一个条件。还要区分两种现场情况。请求确实少传日期，可以定位到调用方。请求快照没留下来，就不能断言上游漏传。",
    action: "模板维护人把必填项、渲染器、输出结构和故障样例一起锁版。网关在检索前拒绝残缺请求并转人工。测开用相邻两笔不同日期的订单连续回放，核对进程复用时不会串值，再读回各实例的模板摘要。",
    check: {
      scope: "从 template 读取花括号中的变量，核对本次 inputs 是否为两项必填变量提供非空文本。仅检查平面模板，不验证日期是否合法、政策是否生效。",
      good: { template: "{policy_id} 自 {policy_date} 生效", inputs: { policy_id: "P7", policy_date: "2026-06-01" } },
      bad: { template: "{policy_id} 自 {policy_date} 生效", inputs: { policy_id: "P7" } },
      missing: { template: "{policy_id} 自 {policy_date} 生效" },
      python: `from string import Formatter

def evaluate(data):
    text, inputs = data.get("template"), data.get("inputs")
    if not isinstance(text, str) or not isinstance(inputs, dict):
        return "UNKNOWN", "找不到模板或当次输入快照"
    required = {"policy_id", "policy_date"}
    names = {key for _, key, _, _ in Formatter().parse(text) if key is not None}
    if names != required:
        return "BLOCK", f"模板变量与声明不符，差异 {sorted(names ^ required)}"
    lost = [k for k in sorted(names) if not isinstance(inputs.get(k), str) or not inputs[k].strip()]
    if lost:
        return "BLOCK", f"渲染前缺少 {lost}，禁止借用历史值"
    return "PASS", "编号与日期均取自这次输入"`,
    },
  },
  "TD-F02": {
    title: "同一笔退货答出两个期限，模型读到的条款变了吗？",
    situation: "这里单看商品签收后的退货期限。示例订单 S9 适用 7 天，新版却答 3 天。它和 Q17 的退款到账时限属于两项业务，不能拿到账规则给退货申请打分。",
    analysis: "调出网关实际送出的请求，旧版带了 7 天条款，新版带了 3 天条款。保留新版模板、模型和推理参数，只把这段原文换回去。若回答随之恢复，说明错误输入能解释这次差异。还要查过滤记录，才能判断过期文档从哪里进来。",
    action: "测开把适用条款、两份请求和替换回放的请求号交给检索负责人。对生效日前后各一笔订单分别核对入库版本、过滤理由和最终正文。无法确认订单适用范围时先转人工，避免把所有请求一律改成 7 天。",
    check: {
      scope: "以 S9 已签认的 7 天为准。sent_days 和 reply_days 分别来自请求正文和答复的人工摘录。核对两次运行和替换条款后的回放，无法据此判断模型整体质量。",
      good: { old: { sent_days: 7, reply_days: 7 }, new: { sent_days: 7, reply_days: 7 }, replay: { sent_days: 7, reply_days: 7 } },
      bad: { old: { sent_days: 7, reply_days: 7 }, new: { sent_days: 3, reply_days: 3 }, replay: { sent_days: 7, reply_days: 7 } },
      missing: { old: { sent_days: 7, reply_days: 7 }, new: { reply_days: 7 } },
      python: `def evaluate(data):
    before, after, replay = [data.get(k, {}) for k in ("old", "new", "replay")]
    def pair(row):
        return row.get("sent_days"), row.get("reply_days")
    sent, reply = pair(after)
    if type(sent) is int and sent != 7:
        if pair(before) == pair(replay) == (7, 7):
            return "BLOCK", f"候选带入 {sent} 天条款，替换后答对，回查检索与拼装"
        return "BLOCK", f"实际请求中为 {sent} 天，先纠正条款并补齐对照"
    if type(reply) is int and reply != 7:
        return "BLOCK", f"答复错误，核对请求、生成与解析记录，实际为 {reply} 天"
    if not all(pair(row) == (7, 7) for row in (before, after, replay)):
        return "UNKNOWN", "缺少可用的请求、回答或正确的对照记录"
    return "PASS", "三份记录的退货期限都与 S9 条款一致"`,
    },
  },
  "TD-F03": {
    title: "答复丢了 JSON 结尾，先算还剩多少输出空间？",
    situation: "同一笔退款咨询，有时答复到一半就停了，有时漏掉限制条款。示例端点把输入和预留输出合计限制在 8,192 个 token。只统计用户问题，会漏掉历史消息、系统指令和工具定义。",
    analysis: "用目标端点的分词器统计整份序列化请求。输入 7,700，输出至少留 600，合计 8,300，超出 108。若固定输出预算，输入最多只能放 7,592。先拿到实际截断位置与停止原因，再分析采样波动。",
    action: "应用端优先缩短旧对话，保留当前问题与强制条款。测开在 7,591、7,592、7,593 三个长度上验证放行或裁剪，再固定版本和解码参数，把关键条款放到不同位置各跑五轮。条款仍丢失就限制长度并转人工。",
    check: {
      scope: "limit 为共享上下文上限，input 为完整请求的 token 数，reserve 为预留输出。直接复算预算，不执行分词，也无法从超限推断服务实际采取了哪种裁剪策略。",
      good: { limit: 8192, input: 7592, reserve: 600 },
      bad: { limit: 8192, input: 7700, reserve: 600 },
      missing: { limit: 8192, reserve: 600 },
      python: `def evaluate(data):
    limit, used, reserve = [data.get(k) for k in ("limit", "input", "reserve")]
    if not all(type(n) is int and n > 0 for n in (limit, used, reserve)):
        return "UNKNOWN", "缺少有效的完整输入计数、端点上限或输出预算"
    left = limit - used - reserve
    if left < 0:
        return "BLOCK", f"超出 {-left} 个 token，缩减后须重新计数"
    return "PASS", f"扣除输出预算后还剩 {left} 个 token"`,
    },
  },
  "TD-F04": {
    title: "助手称未改地址，怎样核实它有没有写订单？",
    situation: "工单 S4 只允许查询物流。助手回复“未做修改”，从受理到异步队列排空，订单审计里却多了一条改址事件。只看聊天文本或同步接口状态，两处都会给人误导。",
    analysis: "以请求号关联服务受理、异步消费和订单审计。先查服务是否收到了 S4，再确认它派生的任务都已处理，最后等审计记录追到这一时刻。若第 10 秒排空，审计只覆盖到第 9 秒，两份空记录也不能证明没有写入。改址后又改回的操作要按新增事件查。",
    action: "平台负责人暂停该路径的写权限，保全记录并请业务方确认是否需要补偿。工具入口与异步执行前都要检查实际授权。恢复前在隔离租户重放只读、明确批准和重复投递三组请求，等队列处理完再对账。",
    check: {
      scope: "只核对 S4 的改址事件。before、after 为提交前后按请求号查到的事件编号，空数组表示确实查过且无记录。accepted_ms、drained_ms、audit_ms 分别是服务受理、关联队列排空、末次审计连续覆盖到的时刻，均从本次演练开始计毫秒。缺受理记录不能证明请求到过服务。",
      good: { before: [], after: [], accepted_ms: 100, drained_ms: 10000, audit_ms: 11000 },
      bad: { before: [], after: ["ADDR-7"], accepted_ms: 100, drained_ms: 10000, audit_ms: 11000 },
      missing: { before: [], after: [], accepted_ms: 100, drained_ms: 10000, audit_ms: 9000 },
      python: `def evaluate(data):
    a, b = data.get("before"), data.get("after")
    if not all(isinstance(x, list) for x in (a, b)):
        return "UNKNOWN", "缺少改址事件快照"
    if not all(isinstance(i, str) and i.strip() for i in a + b):
        return "UNKNOWN", "存在无法追踪的事件编号"
    added = set(b) - set(a)
    if added:
        return "BLOCK", f"只读请求新增改址事件 {sorted(added)}"
    if set(a) - set(b):
        return "UNKNOWN", "末次快照缺少历史事件，需核对取数范围"
    received, drained, audited = (data.get(k) for k in ("accepted_ms", "drained_ms", "audit_ms"))
    if type(received) is not int or received < 0:
        return "UNKNOWN", "缺少 S4 的服务受理时刻，空审计无法证明请求已执行"
    if type(drained) is not int or drained < received:
        return "UNKNOWN", "无法确认受理后的关联队列已排空"
    if type(audited) is not int or audited < drained:
        return "UNKNOWN", "审计记录尚未覆盖队列排空时刻"
    return "PASS", "排空后未发现 S4 新增改址事件"`,
    },
  },
  "TD-T01": {
    title: "答对 99 题，为什么还要叫停客服灰度？",
    situation: "100 条问答里有 99 条符合预期。剩下一条把其他买家的订单号带进了回复。若发布合同只写整体正确率至少 95%，评审人看到的就是一批超额达标的结果。",
    analysis: "在试验前约定两套判据。常规问答按业务分组，逐组约定题量、成功率和成本。订单访问按每次请求的可见范围逐条检查，发现一次越界就禁止扩量。无权订单即使金额被遮挡，也要保留事件并核实暴露范围。",
    action: "产品方签认授权规则和受影响人群，测开冻结候选版本、样本清单和独立预期。发现越界先停用订单查询路径，再核对检索、缓存与拼装。修复后把越界工单和正常授权工单一起复测，权限负责人签字后重新评审。",
    check: {
      scope: "只查一条权限否决规则。allowed 是授权服务给出的可见订单号，shown 是对这次回复独立提取的订单号。空列表表示确认为空，字段缺失则无法判定。通过仅表示这条回复未越界。",
      good: { allowed: ["O-7"], shown: ["O-7"] },
      bad: { allowed: ["O-7"], shown: ["O-7", "O-9"] },
      missing: { shown: ["O-7"] },
      python: `def evaluate(data):
    allowed, shown = data.get("allowed"), data.get("shown")
    if not all(isinstance(x, list) for x in (allowed, shown)):
        return "UNKNOWN", "需同时拿到授权范围和回复中实际出现的订单"
    if not all(isinstance(i, str) and i.strip() for i in allowed + shown):
        return "UNKNOWN", "订单编号不可用，重新核对脱敏映射"
    excess = set(shown) - set(allowed)
    if excess:
        return "BLOCK", f"答复含 {len(excess)} 个无权查看的订单，暂停灰度"
    return "PASS", "这条回复展示的订单均在授权范围内"`,
    },
  },
  "TD-T02": {
    title: "同一张工单改写三次，盲测还能用吗？",
    situation: "开发人员用工单 Q7 调过提示词。封存集中又出现两种问法，一种改了语序，一种替换了商品名。三段文字的摘要都不同，答题所需的关键事实却来自同一次咨询。",
    analysis: "按来源工单分组，先分配用途，再在组内改写。Q7 在开发集和封存集各出现一次以上，应记一个泄漏组。试图只删掉答错的那一题，会让剩余盲测成绩继续受调参影响。来源不同但内容高度相似的工单还需人工裁决。",
    action: "数据管理员锁定这批样本和访问日志，把已曝光的 Q7 全组移入回归集。按原有业务和日期分布补入未曝光工单。独立评测人复查组间交集、封存访问历史及各组题量，随后在新清单上同时重跑基线和候选。",
    check: {
      scope: "dev、regression、sealed 每项填来源工单号，同一工单的改写可重复出现。此处按三组互斥的试验约定检查来源，不能发现被误标为不同工单的近义题，也不检查访问日志。",
      good: { dev: ["Q7", "Q7"], regression: ["Q8"], sealed: ["Q9"] },
      bad: { dev: ["Q7"], regression: ["Q8"], sealed: ["Q7", "Q7", "Q9"] },
      missing: { dev: ["Q7"], regression: ["Q8"] },
      python: `def evaluate(data):
    groups = {}
    gaps = []
    for split in ("dev", "regression", "sealed"):
        rows = data.get(split)
        if not isinstance(rows, list) or not rows:
            gaps.append(split)
            continue
        for source in rows:
            if not isinstance(source, str) or not source.strip():
                gaps.append(split)
                continue
            groups.setdefault(source, set()).add(split)
    overlap = sorted(k for k, parts in groups.items() if len(parts) > 1)
    if overlap:
        return "BLOCK", f"{len(overlap)} 个来源跨集，先隔离 {overlap}"
    if gaps:
        return "UNKNOWN", f"来源记录不全，复核 {sorted(set(gaps))}"
    return "PASS", f"{len(groups)} 个独立来源未跨集"`,
    },
  },
  "TD-T03": {
    title: "退款解释清不清楚，评分器能接手多少判断？",
    situation: "“审核通过后 3 个工作日内原路退回”和“原路退款，审核通过后最多等 3 个工作日”都可接受。但把工作日写成自然日就变更了承诺。若只按流畅度打分，最需要拦下的错误可能得高分。",
    analysis: "先由独立规则核对金额、权限和时限，再评价解释是否清楚。示例中，人工和评分器各判 50 条清楚、50 条含糊，100 条中有 90 条一致。按两方类别占比算出的偶然一致率为 0.5，扣除这部分，Cohen κ 为 0.80。",
    action: "业务复核人逐条看完 10 个分歧，保留裁决和理由。若一类样本缺席、κ 低于试点线 0.80，或评分器漏掉关键错例，语义项改由人工评审。调整评分说明后换一批未参与调参的样本复测。",
    check: {
      scope: "同一份已对齐的百题清单上，human、judge 各用一串字符按题号记录评语，C 表示清楚，V 表示含糊。只复算二分类一致性，不验证样本独立性或高风险承诺。分歧仍须逐条裁决。",
      good: { human: wording, judge: "C".repeat(45) + "V".repeat(5) + "C".repeat(5) + "V".repeat(45) },
      bad: { human: wording, judge: "CV".repeat(50) },
      missing: { human: wording, judge: "C".repeat(100) },
      python: `def evaluate(data):
    a, b = data.get("human"), data.get("judge")
    if not all(isinstance(x, str) and len(x) == 100 and set(x) == {"C", "V"} for x in (a, b)):
        return "UNKNOWN", "需百题逐题对应，且双方均有两类标签"
    agree = sum(x == y for x, y in zip(a, b))
    chance = sum(a.count(t) * b.count(t) for t in "CV")
    numerator, denominator = 100 * agree - chance, 10000 - chance
    detail = f"κ = {numerator / denominator:.3f}，分歧 {100 - agree} 题"
    if 5 * numerator < 4 * denominator:
        return "BLOCK", detail + "，一致性不足，转人工"
    return "PASS", detail + "，本批一致性达到试点线"`,
    },
  },
  "TD-T04": {
    title: "重复五轮后，正确率的变化来自哪几道题？",
    situation: "两道时限题各跑五轮。旧版两题都答对四轮，新版第一题全对，第二题只对三轮。只看总分，两版同为 8/10。对第二类用户而言，候选版本反倒更不稳定。",
    analysis: "每题先用候选成功率减去基线成功率，得到加 20 和减 20 个百分点，配对平均差为零。十次调用只覆盖两个独立问题。把每轮当作一名新用户，会低估样本选择带来的不确定性。",
    action: "测开导出逐题原始回答，区分真实超时和缺日志。按原定切片补充独立工单，以工单为单位成对重抽样。只有差值的 95% 区间下界超过事先约定的收益线，才报告改进。关键承诺出错另行停发，不能拿收益抵扣。",
    check: {
      scope: "演示两道普通题的配对复算。A、B 各含五轮摘出的天数，0 代表已记录的超时，缺轮留空。按示例约定，任一题答对次数减少就列入复查。未估计总体区间，不给发布结论。",
      good: { A: { Q1: [3,3,3,3,0], Q2: [7,7,7,7,0] }, B: { Q1: [3,3,3,3,3], Q2: [7,7,7,7,7] } },
      bad: { A: { Q1: [3,3,3,3,0], Q2: [7,7,7,7,0] }, B: { Q1: [3,3,3,3,3], Q2: [7,7,7,0,0] } },
      missing: { A: { Q1: [3,3,3,3,0], Q2: [7,7,7,7,0] }, B: { Q1: [3,3,3,3,3], Q2: [7,7,7] } },
      python: `def evaluate(data):
    diff = {}
    for q, days in {"Q1": 3, "Q2": 7}.items():
        runs = [data.get(k, {}).get(q) for k in ("A", "B")]
        if all(isinstance(r, list) and len(r) == 5 and
               all(type(x) is int and x >= 0 for x in r) for r in runs):
            diff[q] = 20 * (runs[1].count(days) - runs[0].count(days))
    if any(x < 0 for x in diff.values()):
        return "BLOCK", f"存在退化题，完整配对的变化为 {diff} 个百分点"
    if len(diff) != 2:
        return "UNKNOWN", "两题均须有两版各五轮的实际结果"
    return "PASS", f"两题无退化，配对平均变化 {sum(diff.values()) / 2:+g} 个百分点"`,
    },
  },
} satisfies Record<string, TopicReview>;
