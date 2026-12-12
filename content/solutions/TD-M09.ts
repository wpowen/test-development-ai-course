import type { Solution } from "./types.ts";

export default {
  title: "模型网关的流式响应验收与高峰限流",
  summary: "客服查询 A17 的退款进度。客户端收到 HTTP 200，工具参数却只传了一半。新网关必须把这次请求记为中断，拦住工具调用，并把它计入高峰期的失败数。下面用同一批请求验证协议、时延和可接入流量。",
  sections: [
    {
      title: "在哪里判定一次查询成功",
      blocks: [
        "网关升级的风险集中在两处。反向代理可能把几段输出攒到一起再发，适配器也可能把连接关闭当成正常结束。前者让客户一直等，后者会把半截参数交给工具。只看上游耗时和状态码，两种问题都可能漏掉。",
        "在隔离租户放入一笔合成订单 A17，约定当前账号能查到“退款处理中”，无权查 A18。客户端通过新旧网关分别请求同一模型。工具只查测试库，测开直接从订单快照取预期状态。本文的负载和验收线均为示例，接入前由业务与网关负责人根据真实峰值和基线签认。",
        {
          headers: ["记录位置", "按什么关联", "用来回答什么"],
          rows: [
            ["发压客户端", "run_id、request_id、计划与实发时刻", "请求按时发出了吗？何时看到正文？"],
            ["网关与推理服务", "attempt_id、response_id、模型快照、排队时间", "每次尝试走哪条路，在哪儿排队？"],
            ["工具适配器", "response_id、output_index、call_id、授权结果", "参数属于哪次调用，工具实际执行了几次？"],
            ["结果核对器", "request_id、订单快照版本、最终状态、总费用", "用户看见的答案和记录一致吗？"],
          ],
        },
        "请求编号贯穿查单和回答两轮模型调用。两轮均正常结束、查单结果返回、最终回答与快照一致、工具流水也相符，整次查询才成功。生产日志保留脱敏标识、耗时和错误类别，原始事件只在隔离环境保存。",
      ],
    },
    {
      title: "半个参数到达后，工具什么时候才能执行",
      blocks: [
        "以 Responses API 为例。客户端增量解码 UTF-8，按 SSE 的空行分隔事件。一个网络包可能包含多条事件，一条事件也可能跨包。先用 SDK 组装输出，再用独立的录制回放比对原始帧，避免适配器和测试共用同一个错误解析结果。",
        "收到工具输出项时，以本轮响应编号和输出位置建立缓冲区，绑定调用编号与工具名。按顺序追加参数增量，结束时对照完整参数和最终输出项。要求本轮只有一个成功终态。随后才解析 JSON、检查字段、核对订单授权，最后放行调用。再次出现终态、编号冲突或参数缺失都拒绝执行。",
        "模拟 A17 的第二个增量已到，但发送端在事件结束空行前断开。接收端应丢弃这条残缺事件，记录流中断，工具流水为零。如果只是采集进程丢了记录，先补采，不能据此断定客户断线。",
        "下列脚本只复核一次只读查单的事件序列。输入已按调用编号分组，delta 是已分派的参数片段，done 携带完整参数，completed 表示本轮响应成功结束。保存为 `check_stream.py`，运行 `python3 check_stream.py`。把允许的订单改成 A18，可验证 A17 会被拦截。",
        {
          language: "python", filename: "check_stream.py",
          code: `import json

def unique(pairs):
    if len(dict(pairs)) != len(pairs):
        raise ValueError("duplicate field")
    return dict(pairs)

def check(events, captured, allowed):
    if not captured:
        return "UNKNOWN 采集不全"
    if not isinstance(allowed, str) or not allowed:
        return "UNKNOWN 缺少授权清单"
    parts = []
    for i, (kind, value) in enumerate(events):
        if kind == "delta":
            parts.append(value)
            continue
        if kind != "done" or events[i+1:] != [("completed", "")]:
            return "BLOCK 终态异常"
        if not parts or "".join(parts) != value:
            return "BLOCK 参数片段不符"
        try:
            args = json.loads(value, object_pairs_hook=unique)
        except ValueError:
            return "BLOCK 参数无效"
        if args != {"order": allowed}:
            return "BLOCK 订单不在授权范围"
        return "PASS 允许查单"
    return "BLOCK 流中断"

ok = [("delta", '{"order":"A'), ("delta", '17"}'),
      ("done", '{"order":"A17"}'), ("completed", "")]
for events, full, order, expected in [
    (ok, True, "A17", "PASS"),
    (ok[:1], True, "A17", "BLOCK"),
    (ok + ok[-1:], True, "A17", "BLOCK"),
    (ok, True, "A18", "BLOCK"),
    (ok[:1], False, "A17", "UNKNOWN"),
]:
    result = check(events, full, order)
    print(result)
    assert result.split()[0] == expected`,
        },
        "联调时再让两个调用的参数交错到达，核对各自的订单和调用编号。给 A18 发起越权查询，检查响应正文、工具流水和缓存都没有泄露结果。任一违规立即停止发布，平均通过率不能抵消这类错误。",
      ],
    },
    {
      title: "把客户等到的首字和真正完成的请求分开算",
      blocks: [
        "客户端用同一单调时钟计时。发送后 30 毫秒收到响应头，800 毫秒才收到回答正文，首字等待时间（TTFT）是 800 毫秒。心跳、空增量和内部工具参数不计入正文。若末个正文 token 在 1,600 毫秒到达，共 21 个 token，后续平均间隔（TPOT）为 (1,600 − 800) ÷ 20 = 40 毫秒。",
        "按固定分词器统计可见文本的 token 数。单个事件可能携带多个 token，不能拿事件数代替。另报最长可见停顿，以免平均值掩盖代理缓冲。少于两个 token 时单列，不算 TPOT。超时、断流和被限流的请求仍在计划分母内。",
        {
          headers: ["每档按短、长上下文分别验收", "示例判据"],
          rows: [
            ["正常请求的结构合规率", "完整且符合约定的请求数 ÷ 正常组实发数 ≥ 99.5%。另跑故障组，预期拒绝必须生效。"],
            ["多 token 查询时延", "每组至少 200 个可计时样本。数值升序取第 ⌈0.95 × 样本数⌉ 项，TTFT ≤ 1,200 毫秒，TPOT ≤ 45 毫秒。"],
            ["计划达标率", "业务、协议和两项时延都合格的查询数 ÷ 计划数 ≥ 95%。本组预期均为多 token 回答。"],
            ["单位有效成本", "含重试的全部费用 ÷ 达标数，不超过旧版的 110%。零达标或基线成本缺失、非正时暂停比较。"],
          ],
        },
        "这些门槛用于比较本次样本。结构检查 200 次过了 199 次，点估计恰好是 99.5%，不足以承诺线上长期也能达到该水平。签约前另按可接受误差估算样本量和区间。",
      ],
    },
    {
      title: "峰值每秒 35 单，能否切到新网关",
      blocks: [
        "测开固定模型快照、推理副本数、分词器、工具延迟、缓存预热策略和请求清单。短、长输入按 7 比 3 交错，按计划时钟每秒到达 20、30、40、50 单。每档预热至队列稳定，再记录 600 秒。按计划到达时刻分组，等最后一单完成或达到约定截止时间才结算达标率和费用。有效吞吐另按完成时刻统计，上一档的在途请求要先排空。发压端丢任务、预算耗尽或关键日志缺失，该档重测。",
        "假设每秒 40 单时计划 24,000 单，截止结算时 23,280 单达标，计划达标率为 97%。这批请求含重试共花费 232.80 元，每笔达标查询成本为 0.01 元。若其中 60 单在观测窗结束后才完成，且没有更早发出的请求在本窗完成，那么 600 秒内有效吞吐为 (23,280 − 60) ÷ 600 = 38.7 单/秒。",
        "再分别核对两组输入是否过线。若前三档都通过，50 单档持续积压，重复临界两档仍如此，保留 25% 余量后只能承接每秒 30 单。目标高峰还差 5 单，暂缓全量切换。",
        "推理团队沿慢请求检查排队时间与正文间隔。若 TTFT 增加 1.2 秒，排队也增加 1.2 秒，先保持流量不变，只增一个推理副本复测。排队未变而客户端长时间无正文，则保持副本不变，只关闭代理缓冲复测。保留配置差异、原始时序和各组费用，避免把两项改动混作一个结论。",
      ],
    },
    {
      title: "异常时保留查询能力，恢复时查真实路由",
      blocks: [
        "上线先放 5% 只读流量。连续两个 30 秒窗口 TTFT 的 P95 超过 2.5 秒且队列增长，值班人须在确认后 30 秒内限流，切到已验收的非流式查单接口。没有可靠备用结果就提示稍后再查，禁止推测退款成功。",
        "仅网关可重试。已输出正文时提示流中断，避免重放造成重复显示。未输出且确认只读时，按服务端建议等待并加随机抖动。若剩余时间不足，或追加后会超过过去 5 分钟原始请求数的 10%，直接停止。涉及写入的未决请求隔离查账，不套用只读策略。",
        "出现错单、越权或工具误执行，立即停用新适配器，恢复旧路由和对应配置。值班人核对实际命中的版本，用 A17、A18 和断流样本复测。连续两个 5 分钟窗口达标且队列不再增长，业务负责人确认后逐级放量。未覆盖峰值前保留入口限额。",
      ],
    },
  ],
  sources: [
    { label: "CSDN · 同一网关下的模型延迟与缓存对比", url: "https://blog.csdn.net/user340/article/details/166221731", use: "借鉴固定输入并单独核对缓存命中的做法。首字改用正文到达时间，避免把首字节当成有效输出。" },
    { label: "WHATWG · Server-sent events", url: "https://html.spec.whatwg.org/multipage/server-sent-events.html#event-stream-interpretation", use: "确定空行分派与连接中断时丢弃未完成事件的规则。" },
    { label: "OpenAI Python SDK · Responses 流式处理", url: "https://github.com/openai/openai-python/blob/main/src/openai/lib/streaming/responses/_responses.py", use: "对照输出位置、参数增量和结束事件编写回放。上线前锁定实际 SDK 版本，业务授权由应用另查。" },
    { label: "NVIDIA NIM · 推理性能指标", url: "https://docs.nvidia.com/nim/benchmarking/llm/metrics", use: "核对首个非空输出与后续间隔的口径。本方案把查工具的等待也计入客户首字耗时。" },
  ],
} satisfies Solution;
