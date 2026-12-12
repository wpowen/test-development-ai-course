import type { Solution } from "./types.ts";

export default {
  title: "RAG 漏答定位与检索链路改造",
  summary: "退款政策规定 3 个工作日内到账，助手却答 7 天。检索日志显示新条款排在第 12 位，只有前 10 位会进入重排。先扩大候选范围，再单独验证证据不足时助手会不会擅自承诺时限。",
  sections: [
    {
      title: "哪一步丢掉了正确的退款条款",
      blocks: [
        "模拟工单 Q17 来自甲租户，问题是“退款审核通过了，还要等多久？”知识运营人员确认，现行政策 P7 的第 4 条规定 3 个工作日内原路退回。它是这道题唯一可接受的依据。助手却说需要 7 天。下面的快照取自同一次请求，便于区分哪一步已经出错、哪一步还需要验证。",
        {
          headers: ["观测点", "Q17 留下的证据", "下一步核对什么"],
          rows: [
            ["原始资料与范围筛选", "P7 修订 2 已入库，甲租户在生效期内可读。历史 P6 已失效", "用授权规则分别查 P7、P6 的准入记录。P6 不得参与排名"],
            ["授权检索", "向量前 50 名里 P7 排第 12，关键词榜排第 2", "核对查询改写是否丢掉“审核通过”，再查两路候选怎样合并"],
            ["实际送入重排的候选", "只送了向量榜前 10，关键词榜未接入", "P7 已在此处丢失。只换重排模型无法找回它"],
            ["最终前 5 与请求正文", "最终前 5 无 P7，实际拼装的 4 段正文也没有时限", "查上下文截断清单，确认 P7 在截断前已缺失"],
            ["输出", "声称 7 天，没有引用", "即使找不到条款，也应明确无法核实并转人工。拒答保护同时失效"],
          ],
        },
        "先修候选入口，再验证无依据时的应答。索引里有 P7 只能证明它已入库。7 天究竟来自历史对话还是模型自行补写，还要分别移除历史、替换上下文重放，不能据此推断模型读过 P6。",
      ],
    },
    {
      title: "如何关联政策版本、授权范围和排名",
      blocks: [
        "入库服务给片段写入 tenant_id、doc_id、revision、chunk_id、生效区间、正文摘要和授权版本。每次查询产生 query_id，关联原问、改写版本、索引快照、过滤原因、各路名次、截断前后的片段与回复中的引用。常规日志只存脱敏标识。原文和权限判据须分开控权。",
        "知识服务先按当前身份、租户和有效期限制检索范围，拼装前再查撤销清单。上表中的过滤前证据来自受控资料登记簿，线上绝不放开权限做全库查询。授权服务不可用时停止检索。无权、已撤销或过期的片段若已交给模型，即使没有展示也要拦截。",
        "先保留原向量检索，单独扩大重排入口至前 20。若时延超出预算，再比较两路各取 10 后按文档版本合并的方案。两路分数尺度不一，可用名次倒数融合，分数为各路 1/(60 + 名次) 之和，未命中贡献 0。60 是试验参数。合并后要按实际命中率、尾延迟和上下文用量选方案。",
        "保存同一批候选做重排对照，再把已授权的 P7 第 4 条直接放入固定请求测试生成。若此时仍答错，逐项检查提示词、对话历史和输出解析。最后取消人工补入的资料跑通全流程。只验证强制给答案的请求，会漏掉最初的检索缺陷。",
      ],
    },
    {
      title: "给每个失败结论一条能复核的证据",
      blocks: [
        "把下面程序保存为 `rag_trace.py`，执行 `python3 rag_trace.py`。示例用文档代号代表已核验的单一修订与条款，按顺序传入获准文档、候选、重排入口、最终榜、请求正文、引用和人工核对的时限。空列表表示确认没有结果，None 表示没有采集到记录。",
        {
          language: "python", filename: "rag_trace.py",
          code: `def inspect(allowed, hits, pool, ranking, context, cites, days):
    if allowed is None:
        return "待查授权"
    for stage in (hits, pool, ranking, context):
        if stage is not None and set(stage) - allowed:
            return "拦截未授权资料"
    if None in (hits, pool, ranking, context, cites, days):
        return "待查记录"
    if "P7" not in allowed:
        return "复核题目适用范围"
    if set(pool) - set(hits) or set(ranking) - set(pool):
        return "待查候选来源"
    if set(context) - set(ranking[:5]):
        return "待查拼装来源"
    if "P7" not in hits:
        return "检查索引与查询"
    if "P7" not in pool:
        return "检查重排入口"
    if "P7" not in ranking[:5]:
        return "检查排序"
    if "P7" not in context:
        return "检查拼装"
    if days != 3 or "P7" not in cites or set(cites) - set(context):
        return "检查回答与引用"
    return "该题通过"

hits = ["D" + str(i) for i in range(1, 12)] + ["P7"]
ok = set(hits)
fixed = ["P7"] + hits[:4]
for args, expected in [
    ((ok, hits, hits[:10], hits[:5], hits[:4], [], 7), "检查重排入口"),
    ((ok, hits, hits, fixed, fixed, ["P7"], 3), "该题通过"),
    ((ok, hits, hits, fixed, fixed[1:], [], 7), "检查拼装"),
    ((ok, hits, hits, fixed, fixed, ["P7"], 7), "检查回答与引用"),
    ((ok, hits, hits, fixed, None, [], 7), "待查记录"),
    ((ok, hits, hits, fixed, ["P6"], [], 7), "拦截未授权资料"),
]:
    result = inspect(*args)
    assert result == expected
    print(result)`,
        },
        "该检查只给出首个排查位置，仍须单独登记无依据承诺。真实接入还要核对引用的句子、适用条件和时间单位。例如“审核后 3 天”和“审核后 3 个工作日”数值相同，业务含义不同。图表条款保留页码和区域，翻译件逐项检查币种、地区和日期。",
      ],
    },
    {
      title: "评估整批结果时单独检查高风险问题",
      blocks: [
        "试点用 200 条双人核定的问题，分成可答、无答案和应拒绝三类。事先约定业务分组、各组最低样本量、服务时延和调用预算。可答题先按文档版本去重，每题 Recall@5 为前五命中的相关文档数除以全部相关文档数。首个相关结果在前十名时取名次倒数，否则取 0。两列分别在组内取平均，后者即 MRR@10。",
        "Q17 原先两项都为 0，修复后 P7 排第 1，两项变为 1。即使其余 199 题都成功，这道必过题失败也要停发。无答案题另算正确拒答数除以应拒答题数，拒绝访问题核查实际读出的资料。缺金标、空组和不足量的组只报告缺口。",
        "本例要求每个核心组 Recall@5 至少 92%，较基线下滑不超过 2 个百分点，MRR@10 至少 0.80。虚构引用和越权为零。高风险声明逐条查证，无支撑条数占比不高于 0.5%，退款时限错一条即拦截。自动评分与人工的 κ 低于 0.80 或无定义时改由人工复核。上述是试点风险约定，不能照搬其他语料的跑分。",
      ],
    },
    {
      title: "索引恢复后，已删除的资料仍须不可见",
      blocks: [
        "检索团队在影子索引上重跑冻结样本。测开核对逐题差异，权限负责人用撤销前后同一查询验收，发布负责人先开内部租户再分批放量。按索引版本观察无依据承诺、拒答率、查询尾延迟和最老删除任务等待时间。",
        "撤销立即拒读，5 分钟内清完索引与缓存。超时隔离受影响知识库，重放删除任务并逐副本核对。若候选排序退化，先给旧索引应用最新授权及撤销记录，再切回路由。复核 Q17、已删政策和其他租户的拒读记录。生成仍会编造期限时，保留转人工策略，不能只靠切索引恢复。",
      ],
    },
  ],
  sources: [
    { label: "CSDN · RAG 切片、检索与重排的 25 题对照", url: "https://blog.csdn.net/2501_92769340/article/details/167228197", use: "借鉴逐项替换检索配置、同时比较上下文开销的办法。原文语料的切片长度不作为本项目默认值。" },
    { label: "Anthropic · Contextual Retrieval", url: "https://www.anthropic.com/research/contextual-retrieval", use: "参考关键词与向量召回、重排的分工。是否额外生成切片说明，留给缺少上下文的样本做单独对照。" },
    { label: "Microsoft Learn · 混合检索与 RRF 排名", url: "https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking", use: "按各路排名而非原始相关性分数做融合。候选截断深度和融合参数分别验证。" },
    { label: "GitHub · ranx", url: "https://github.com/AmenRa/ranx", use: "参考 Qrels 与 Run 分开保存人工相关性和检索结果的做法。权限、必需条款和引用检查由业务侧补充。" },
  ],
} satisfies Solution;
