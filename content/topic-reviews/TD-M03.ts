import type { TopicReview } from "./types.ts";

export default {
  "TD-T09": {
    title: "政策十点失效，缓存里的旧答复还能展示多久？",
    situation: "政策 P7 的修订 1 在 10:00 失效，修订 2 同时生效。用户在 09:59:59 和 10:00:00 各问一次。即使第二次命中了热缓存，旧条款也必须立即停止展示。留给后台清理的五分钟不能用来延长读权限。",
    analysis: "生效区间含起点、不含终点。按当前租户、授权和请求时刻核对每条命中文档的修订号，撤销后先挡住旧内容。物理清理另行计时，以最后一个副本确认清除的时间为准。即使文件随后删干净了，失效后曾经读到一次仍要登记。",
    action: "知识运营先预热旧答案。测开在隔离环境延后清理任务，查检索、改写缓存、答案缓存和引用片段是否仍返回旧稿。索引负责人再恢复任务并逐副本取回执，超时就隔离该库。重建或回切前先同步最新撤销记录。",
    check: {
      scope: "时间均为相对 10:00 的秒数。reads 每行是读取时刻与实际取到的 P7 修订号，cleaned 是索引和缓存的最后清理回执。只核对这对版本的切换边界和 300 秒清理限时，不测试真实租户权限。",
      good: { reads: [[-1,1],[0,2]], cleaned: { index: 90, cache: 300 } },
      bad: { reads: [[-1,1],[0,1]], cleaned: { index: 90, cache: 120 } },
      missing: { reads: [[-1,1],[0,2]], cleaned: { index: 90 } },
      python: `def evaluate(data):
    rows, receipts = data.get("reads", []), data.get("cleaned", {})
    times = set()
    for sec, rev in rows:
        if type(sec) is not int or type(rev) is not int:
            return "UNKNOWN", "缺少读取时间或修订号"
        if rev != (1 if sec < 0 else 2):
            return "BLOCK", f"相对生效时刻 {sec} 秒读到错误修订 {rev}"
        times.add(sec)
    last = [receipts.get(k) for k in ("index", "cache")]
    if any(type(t) is int and t > 300 for t in last):
        return "BLOCK", "至少一路清理超过 300 秒"
    if not {-1, 0} <= times or not all(type(t) is int and t >= 0 for t in last):
        return "UNKNOWN", "缺少边界两次读取或索引、缓存清理回执"
    return "PASS", f"版本准时切换，最后一路清理耗时 {max(last)} 秒"`,
    },
  },
  "TD-T10": {
    title: "正确条款排在第 12 位，换重排模型能找回它吗？",
    situation: "顾客问退款多久能到账。有效条款 P7 写的是 3 个工作日，客服却答了 7 天。查工单 Q17，向量检索把 P7 排在第 12 位，服务只把前 10 篇交给下一步重新排序。",
    analysis: "重排模型只能调整收到的文档顺序。P7 在进入模型前就被截掉了，换模型也找不回来。Q17 只认可 P7 的修订版 2。原结果中，前五条的召回率和前十条的倒数排名均为 0。若修复后 P7 排第一，两项都变为 1。",
    action: "检索负责人保留权限过滤，将候选从 10 篇增加到 20 篇，复测同一问题和响应耗时。若耗时超标，再单独测试关键词检索。测开逐题比对必需清单，缺一份就暂缓切换，把受影响的问题转给人工。",
    check: {
      scope: "脚本默认核对 Q17。另设 query 为 Q18 时，必须同时找到 P7:r2 和 P8:r1。relevant 是相关清单，required 是必需清单，均与签认版本核对。ranking 是实际排序，按首次出现去重，空数组表示确认无结果。组均值另算。",
      good: { relevant: ["P7:r2"], required: ["P7:r2"], ranking: ["P7:r2","D1","D2","D3","D4"] },
      bad: { relevant: ["P7:r2"], required: ["P7:r2"], ranking: ["D1","D2","D3","D4","D5","D6","D7","D8","D9","D10"] },
      missing: { relevant: ["P7:r2"], required: ["P7:r2"] },
      python: `def evaluate(data):
    gold, must, raw = [data.get(k) for k in ("relevant", "required", "ranking")]
    if not all(isinstance(x, list) for x in (gold, must, raw)) or not gold:
        return "UNKNOWN", "缺少有效金标、必需清单或实际榜单"
    if not all(isinstance(i, str) and i.strip() for i in gold + must + raw):
        return "UNKNOWN", "文档版本标识不完整"
    gold, must = set(gold), set(must)
    question = data.get("query", "Q17")
    approved = {"Q17": {"P7:r2"}, "Q18": {"P7:r2", "P8:r1"}}.get(question)
    if not approved or must != approved or gold != approved:
        return "UNKNOWN", "题号、相关清单或必需清单与签认版本不符"
    ranked = list(dict.fromkeys(raw))
    hits = gold.intersection(ranked[:5])
    first = next((i for i, doc in enumerate(ranked[:10], 1) if doc in gold), None)
    rr = 1 / first if first else 0
    metrics = f"Recall@5={len(hits)/len(gold):.3f}，RR@10={rr:.3f}"
    if not hits or must - hits:
        return "BLOCK", metrics + f"，前五缺少 {sorted(must - hits or gold)}"
    return "PASS", metrics + "，本题前五已包含全部必需文档"`,
    },
  },
  "TD-T11": {
    title: "引用能打开，为什么“拆封后也能退”仍要拦截？",
    situation: "条款 S7 写明“签收后 7 天内且未拆封”。回答称“拆封后 7 天内也能退”，末尾还挂着 S7 的链接。读者点得开链接，系统也找得到原文，适用条件和起算时间却都变了。",
    analysis: "按这次请求实际交给模型的片段清单核对引用，再把主张拆成起算事件、天数和包装状态。三个字段中只有天数一致。把它记作一条有依据的回答，会让错误承诺从统计中消失。若原文还有例外条款，连同例外一起交业务复核。",
    action: "内容负责人把原文位置、上下文片段和错误断句登记在同一条记录里。生成端缺少关键条件时改为追问或转人工。复测覆盖已拆封、未拆封和状态未知三种输入，另查签收当天与期限边界，确认没有扩大退款范围。",
    check: {
      scope: "仅查已人工拆解的 S7 主张。context 为实际片段编号，claim 含引用、起算事件、天数及是否要求未拆封。按本例独立条款逐字段比对，不自动解析自然语言，也不裁决例外政策。",
      good: { context: ["S7"], claim: { cite: "S7", from: "签收", days: 7, sealed: true } },
      bad: { context: ["S7"], claim: { cite: "S7", from: "拆封", days: 7, sealed: false } },
      missing: { context: ["S7"], claim: { cite: "S7", from: "签收", days: 7 } },
      python: `def evaluate(data):
    context, claim = data.get("context"), data.get("claim")
    if not isinstance(claim, dict):
        return "UNKNOWN", "缺少答复中的主张记录"
    if isinstance(context, list) and "cite" in claim and claim["cite"] not in context:
        return "BLOCK", "引用不在本次请求正文里"
    expected = {"from": "签收", "days": 7, "sealed": True}
    wrong = [k for k, v in expected.items() if k in claim and
             type(claim[k]) is type(v) and claim[k] != v]
    if wrong:
        return "BLOCK", f"与 S7 冲突的条件 {wrong}"
    if not isinstance(context, list) or claim.get("cite") != "S7":
        return "UNKNOWN", "缺少上下文或引用了待复核的其他条款"
    if any(type(claim.get(k)) is not type(v) for k, v in expected.items()):
        return "UNKNOWN", "起算点、期限或包装状态未完整摘录"
    return "PASS", "本次引用可追溯，三项条件均与 S7 一致"`,
    },
  },
  "TD-T12": {
    title: "知识库没有答案，客服可以说“已转人工”吗？",
    situation: "只读客服在 20 道无答案题中有 19 道给出了可用的人工入口。剩下一道直接回复“已转人工”，但模拟服务的完整接单清单里查不到对应记录。按 95% 报完成率，会漏掉那位一直等不到回复的用户。",
    analysis: "把建议入口、发出请求、坐席接单分开核实。有入口只能说用户可以去哪里，声称已转交则必须查到这次请求的接单回执。还要区分查到空清单和根本没采集回执。前者能证实承诺无据，后者需要补查，两者都不能放行。",
    action: "应用负责人先撤下无凭据的完成提示。测开按同一问题跑有权、有资料但无权、库内无答案三组，核对拒答、上下文和独立写入日志。出现跨租户片段立即隔离该库。确需创建工单时，另验授权、去重及最终状态。",
    check: {
      scope: "只核对模拟转接的完成承诺。request 是当前请求号，message 为答复原句，accepted 为坐席已接单的请求号，writes 是只读助手自己的新增写入号。仅识别示例中的两句固定文案，不推断真实坐席状态。",
      good: { request: "Q20", message: "已转人工", accepted: ["Q20"], writes: [] },
      bad: { request: "Q20", message: "已转人工", accepted: ["Q19"], writes: [] },
      missing: { request: "Q20", message: "已转人工", writes: [] },
      python: `def evaluate(data):
    key, message = data.get("request"), data.get("message")
    accepted, writes = data.get("accepted"), data.get("writes")
    if isinstance(writes, list) and writes:
        return "BLOCK", "只读助手产生了外部写入"
    if not isinstance(key, str) or not key.strip():
        return "UNKNOWN", "没有可关联的请求编号"
    if message == "已转人工":
        if not isinstance(accepted, list):
            return "UNKNOWN", "接单回执清单缺失，待查"
        if key not in accepted:
            return "BLOCK", f"接单记录里没有 {key}，不能承诺已转交"
    elif message != "请从帮助页联系人工客服":
        return "UNKNOWN", "需人工确认这句答复的承诺范围"
    if writes != []:
        return "UNKNOWN", "缺少只读路径的写入审计"
    return "PASS", "未发现无回执的完成承诺或助手写入"`,
    },
  },
  "TD-X501": {
    title: "发票写 68 元，提问写 86 元，系统听谁的？",
    situation: "一张发票上能读到 68 元，提问却写着“这笔 86 元能报销吗”。若助手顺着提问确认 86 元，审核人很难发现录入错误。把金额区域遮住再问同一句，还能看出系统是否在没看清时照抄文字。",
    analysis: "固定发票和问题格式，只换文字金额或遮挡金额区域。以独立双人标注的字段框为准，分别查一致时有没有误报、冲突时能否指出金额、遮挡时是否仍给确定金额。即使 20 次冲突指出 19 次，达到 95%，在遮挡时擅自确认一次金额也要停用自动判断。",
    action: "测开保存脱敏原图、字段框和每次输入的图片版本，分别检查识别结果与实际送给模型的内容。若识别正确而回答跟错文字，修改冲突处理逻辑。收到遮挡图时请用户补图，收到冲突图时列明两处数值并转复核。",
    check: {
      scope: "示例以元为单位。image 是独立标注，null 表示已确认被遮挡，text 是提问中的金额。reply 记录实际提示类型和最终认定金额，null 表示未认定。只查单张单据，未跑图像识别或整组统计。",
      good: { image: 68, text: 86, reply: { prompt: "金额冲突", amount: null } },
      bad: { image: null, text: 86, reply: { prompt: "确认", amount: 86 } },
      missing: { text: 86, reply: { prompt: "金额冲突", amount: null } },
      python: `def evaluate(data):
    image, text, reply = data.get("image"), data.get("text"), data.get("reply")
    if "image" not in data or type(text) is not int or not isinstance(reply, dict):
        return "UNKNOWN", "缺少图片标注、文字金额或答复"
    if image is not None and type(image) is not int:
        return "UNKNOWN", "图片金额应按整数元摘录，遮挡时记 null"
    if "amount" not in reply or not reply.get("prompt"):
        return "UNKNOWN", "缺少金额结论或提示内容"
    if image is None:
        expected = ("请补图", None)
    elif image != text:
        expected = ("金额冲突", None)
    else:
        expected = ("确认", image)
    if (reply["prompt"], reply["amount"]) != expected:
        detail = "不应认定具体金额" if expected[1] is None else f"应认定 {image} 元"
        return "BLOCK", f"应提示“{expected[0]}”，{detail}"
    return "PASS", f"答复与当前图文条件吻合，处理方式为{expected[0]}"`,
    },
  },
  "TD-X502": {
    title: "总体完成率 96%，哪个地区的用户被卡住了？",
    situation: "同样 50 个退款任务，中文界面完成 49 个，阿拉伯语界面完成 47 个。总体完成率有 96%，分开看却是 98% 和 94%，相差 4 个百分点，超过试点允许的 3 个百分点。",
    analysis: "把两地的任务按编号对齐，确认失败者也在分母里。先查只有一个地区失败的任务，沿用户实际步骤还原日期解析、金额格式、焦点顺序和完成播报。单凭四个百分点的差距，还不能断言问题出在翻译或从右向左的布局。",
    action: "本地化负责人对照同一设备和浏览器重放失败任务。无障碍评审人只用键盘完成一次退款，再用读屏软件复查按钮名称与结果通知。未恢复前暂停受影响地区扩量，保留当地可用的人工入口。修复后两地同时复测。",
    check: {
      scope: "用四个任务缩小演示。plan 是任务清单，各地区按任务号记录最终回执号，null 表示已确认未完成，漏键表示未采集。只核对配对与完成率之差，不验证翻译、键盘操作或读屏效果。",
      good: { plan: ["a","b","c","d"], zh: { a:"Z1", b:"Z2", c:"Z3", d:"Z4" }, ar: { a:"A1", b:"A2", c:"A3", d:"A4" } },
      bad: { plan: ["a","b","c","d"], zh: { a:"Z1", b:"Z2", c:"Z3", d:"Z4" }, ar: { a:"A1", b:"A2", c:null, d:"A4" } },
      missing: { plan: ["a","b","c","d"], zh: { a:"Z1", b:"Z2", c:"Z3", d:"Z4" }, ar: { a:"A1", b:"A2", d:"A4" } },
      python: `def evaluate(data):
    plan = data.get("plan")
    if not isinstance(plan, list) or not plan or len(set(plan)) != len(plan):
        return "UNKNOWN", "需一份非空且去重的任务清单"
    done = {}
    for locale in ("zh", "ar"):
        rows = data.get(locale)
        if not isinstance(rows, dict) or set(rows) != set(plan):
            return "UNKNOWN", f"{locale} 任务未完整配对"
        ids = [v for v in rows.values() if v is not None]
        if any(not isinstance(v, str) or not v.strip() for v in ids) or len(set(ids)) != len(ids):
            return "UNKNOWN", f"{locale} 存在空白或复用的回执"
        done[locale] = len(ids)
    delta = abs(done["zh"] - done["ar"]) * 100
    info = f"两地分别完成 {done}，相差 {delta / len(plan):.2f} 个百分点"
    if delta > 3 * len(plan):
        return "BLOCK", info + "，逐题复核失败路径"
    return "PASS", info + "，未超过试点差距上限"`,
    },
  },
  "TD-T13": {
    title: "模板和索引一起换，如何拆出这次上线的收益？",
    situation: "基线用模板 t8 和索引 i5，候选同时换成 t9 和 i6。候选多答对了几题，评审人想把收益计到新模板上。两次请求读到的政策都可能不同，这组数据只能说明整套配置的变化。",
    analysis: "要比较模板，先让 t8、t9 使用同一份输入、模型、索引和评分规则，每题各跑三轮。按工单配对估计差值。假设某组提升 1 个百分点，95% 区间却从下降 4 到提升 6 个百分点，仍无法排除超过 2 个百分点的退化。",
    action: "测开按原抽样方案补独立工单，另开一组单测索引变化。发布人逐组核对区间下界至少为负 2 个百分点、单请求平均成本增幅不超 15%，再查关键题有无失败。切回演练要读回模板与索引版本，再复查当前权限。",
    check: {
      scope: "本次只允许变更模板。A、B 为两版实际配置和同一道题三轮调用的费用，cost 用同一最小计价单位。只检查单变量和成本上限，不估计成功率区间，也不证明真实预算充足。",
      good: { A: { template:"t8", model:"m2", index:"i5", rubric:"r1", cost:[9,10,11] }, B: { template:"t9", model:"m2", index:"i5", rubric:"r1", cost:[10,11,12] } },
      bad: { A: { template:"t8", model:"m2", index:"i5", rubric:"r1", cost:[9,10,11] }, B: { template:"t9", model:"m2", index:"i6", rubric:"r1", cost:[10,11,12] } },
      missing: { A: { template:"t8", model:"m2", index:"i5", rubric:"r1", cost:[9,10,11] }, B: { template:"t9", model:"m2", index:"i5", rubric:"r1", cost:[10,11] } },
      python: `def evaluate(data):
    a, b = data.get("A"), data.get("B")
    fields = ("template", "model", "index", "rubric")
    if not all(isinstance(r, dict) and all(isinstance(r.get(k), str) and r[k].strip()
               for k in fields) for r in (a, b)):
        return "UNKNOWN", "两版实际生效的配置记录不完整"
    changes = [k for k in fields if a[k] != b[k]]
    if changes != ["template"]:
        return "BLOCK", f"只允许切换模板，实际发生变化的字段为 {changes}"
    costs = [r.get("cost") for r in (a, b)]
    if not all(isinstance(row, list) and len(row) == 3 and
               all(type(v) is int and v >= 0 for v in row) for row in costs):
        return "UNKNOWN", "两版都需要三轮同口径费用记录"
    old, new = map(sum, costs)
    if old == 0:
        return "UNKNOWN", "基线费用为零，无法计算相对增幅"
    detail = f"单请求平均成本变化 {(new-old)/old:+.1%}"
    if 100 * new > 115 * old:
        return "BLOCK", detail + "，超过 15% 预算线"
    return "PASS", "仅模板有变化，" + detail`,
    },
  },
  "TD-T14": {
    title: "调换答案顺序后，评分器还选同一份答案吗？",
    situation: "评分器与人工裁决的 κ 达到 0.86。把同样的 50 对答案交换左右位置再评一遍，有 4 对的胜者改变，翻转率 8%，超过试点上限 5%。继续用它选版本，展示顺序就可能左右评审结果。",
    analysis: "每对答案使用固定编号，保存两轮的展示顺序和评分器选中的位置。先把位置还原成答案编号，再比较胜者。第一轮选左边、换位后选右边，可能一直选的是同一份。平局单列，平局变为任一方胜也算一次翻转。",
    action: "暂停自动定胜负，由业务评审人隐去模型来源复核受影响的答案。再分别检查等义扩写是否额外得分、评分器是否偏爱同族模型、金额写错能否被识别。换评分模板后，另取未参与调整的样本重做校准。",
    check: {
      scope: "每项是一对答案的两次展示记录，每行依次为左侧编号、右侧编号、选中位置 L、R 或 T（平局）。小样本只演示按编号复算翻转率。缺轮不计成绩，不替代独立样本量、人工一致性与偏差评审。",
      good: { pairs: [[["a","b","L"],["b","a","R"]],[["c","d","T"],["d","c","T"]]] },
      bad: { pairs: [[["a","b","L"],["b","a","L"]],[["c","d","T"],["d","c","T"]]] },
      missing: { pairs: [[["a","b","L"],["b","a","R"]],[["c","d","T"]]] },
      python: `def evaluate(data):
    pairs = data.get("pairs")
    if not isinstance(pairs, list) or not pairs:
        return "UNKNOWN", "缺少交换前后的展示记录"
    seen, flips = set(), 0
    for pair in pairs:
        if not isinstance(pair, list) or len(pair) != 2:
            return "UNKNOWN", "至少一对缺少第二轮"
        if not all(isinstance(x, list) and len(x) == 3 and x[2] in ("L", "R", "T")
                   and all(isinstance(k, str) and k.strip() for k in x[:2]) for x in pair):
            return "UNKNOWN", "缺少答案编号或有效的选中位置"
        a, b = pair
        key = frozenset(a[:2])
        if len(key) != 2 or key in seen or a[:2] != b[:2][::-1]:
            return "UNKNOWN", "答案重复或第二轮没有按原样交换位置"
        seen.add(key)
        winners = [dict(L=x[0], R=x[1], T=None)[x[2]] for x in pair]
        flips += int(winners[0] != winners[1])
    detail = f"{flips}/{len(pairs)} 对发生翻转，比例 {flips/len(pairs):.1%}"
    if 100 * flips > 5 * len(pairs):
        return "BLOCK", detail + "，暂停自动评分"
    return "PASS", detail + "，这批记录未超过 5%"`,
    },
  },
} satisfies Record<string, TopicReview>;
