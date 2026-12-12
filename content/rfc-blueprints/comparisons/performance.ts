import type { ModuleReview } from "../types.ts";

export default {
  "TD-M09": {
    pairs: [
      {
        topic: "流式响应与工具调用",
        vendor: [
          "OpenAI Responses API",
          "https://developers.openai.com/api/docs/guides/streaming-responses",
          "开启流式输出后，服务通过 SSE 发送带类型的事件，可区分文本增量、响应完成和失败。",
        ],
        repo: [
          "openai/openai-python",
          "https://github.com/openai/openai-python/blob/main/src/openai/lib/streaming/responses/_responses.py",
          "按 output_index 定位输出项，将工具参数增量拼到对应调用上，并在输出项结束时核对标识。",
        ],
        choice: "验证供应商的事件边界时保留脱敏的原始事件流。应用按 SDK 还原结果可少写拼装代码，升级后需重放断流与交错调用，另用业务权限表校验工具操作。",
      },
      {
        topic: "首字延迟与服务端排队",
        vendor: [
          "NVIDIA NIM Benchmarking",
          "https://docs.nvidia.com/nim/benchmarking/llm/metrics",
          "给出 AIPerf 的计时口径，首个非空输出结束首字等待，后续平均间隔按输出 token 数减一计算。",
        ],
        repo: [
          "vllm-project/vllm",
          "https://github.com/vllm-project/vllm/blob/main/vllm/v1/metrics/loggers.py",
          "分别记录 time_to_first_token_seconds 和 request_queue_time_seconds 等直方图，可对照排队与首字延迟分布。",
        ],
        choice: "只能访问接口时按客户端收包时钟比较体验。自管 vLLM 可加采服务端指标，但要维护抓取配置和请求追踪。两组直方图只能帮助定位疑点，不能相减还原单次等待。",
      },
      {
        topic: "分档到达率与容量余量",
        vendor: [
          "Grafana Cloud k6 Test Builder",
          "https://grafana.com/docs/grafana-cloud/observe-and-act/testing/k6/author-run/test-builder/",
          "可选择固定或变化的到达率执行器，并指定发压区域，便于复现不同来源的请求负载。",
        ],
        repo: [
          "grafana/k6",
          "https://github.com/grafana/k6/blob/master/lib/executor/ramping_arrival_rate.go",
          "按起始速率与各阶段目标计算迭代启动时刻，虚拟用户不足时记录被丢弃的迭代。",
        ],
        choice: "要比较多地访问时用云端配置并锁定地区权重。内网复测可自管 k6，需校准发压机和虚拟用户数。每档另设恒速观测段，爬升过程不参与签容量。",
      },
      {
        topic: "退避策略与重试预算",
        vendor: [
          "AWS SDK 标准重试模式",
          "https://docs.aws.amazon.com/sdkref/latest/guide/feature-retry-behavior.html",
          "对可重试错误采用带随机抖动的指数退避，并用重试配额限制持续失败时的追加请求。",
        ],
        repo: [
          "jd/tenacity",
          "https://github.com/jd/tenacity/blob/main/tenacity/stop.py",
          "stop_after_attempt 按尝试次数停止，stop_before_delay 在下一次等待前检查累计耗时与拟等待时长。",
        ],
        choice: "单一 AWS 调用先核对 SDK 版本、模式与实际尝试次数。多供应商共用截止时间时可由应用统一控制，关闭重复重试层，并自行预留下一次调用和收尾时间。",
      },
    ],
    lessons: {
      "TD-A01": [0, "从 SDK 最终响应提取输出、可见模型标识与用量，按请求号关联结构约束、权限表和费用记录。即使收到 response.completed，发现跨用户数据也要阻断并保留脱敏证据。"],
      "TD-A02": [0, "重放两路交错的参数增量，按 output_index 关联调用标识，对照预先写好的完整参数。在某次调用的参数事件空行前断流，核对该调用的写入次数为零，出现副作用就停用该路径。"],
      "TD-A03": [1, "按 AIPerf 口径取首末有效输出时刻，用首末间隔除以输出 token 数减一，少于两个则跳过此项。若同一切片的 TPOT P95 超过 45 毫秒，暂停扩量并复查分词计数与空事件。"],
      "TD-A04": [2, "让 k6 每次迭代只提交一单，逐档预热后保持恒速 10 分钟。核对计划、实发和丢弃，丢发则重测。将连续达标的最高档乘以 0.75，低于预期峰值就限制接入量。"],
      "TD-A05": [1, "用 vLLM 排队与首字直方图选出异常时段，再按请求追踪与同负载基线比对两段增量。仅改变并发上限复测，若首字延迟未改善或吞吐下降就还原配置，缺少逐笔证据时保留疑点。"],
      "TD-A06": [3, "按原始请求号合并 SDK 和应用的尝试记录，计算加入下一次重试后的 5 分钟追加比例。若超过 10% 或退避后不够执行与收尾，停止追加并限流，写入结果未知的先查账。"],
    },
  },
  "TD-M11": {
    pairs: [
      {
        topic: "任务组合与独立到达时钟",
        vendor: [
          "Grafana Cloud k6 Script Editor",
          "https://grafana.com/docs/grafana-cloud/observe-and-act/testing/k6/author-run/script-editor/",
          "可在浏览器编写并运行 k6 脚本，也可导入 HAR 作为请求脚本的起点。",
        ],
        repo: [
          "grafana/k6",
          "https://github.com/grafana/k6/blob/master/lib/executor/constant_arrival_rate.go",
          "固定到达率执行器按时间安排迭代，预分配虚拟用户并在无法按计划启动时记录 dropped_iterations。",
        ],
        choice: "共享脱敏场景时可用云端脚本，长时内网压测可自管发压机并监控其余量。迭代启动与任务实际发出有时间差，需另记发出时刻、业务终态与被测服务的资源样本。",
      },
      {
        topic: "跨服务耗时与追踪完整性",
        vendor: [
          "AWS X-Ray",
          "https://docs.aws.amazon.com/xray/latest/devguide/xray-api-segmentdocuments.html",
          "分段文档以 trace_id 串联请求，用以秒为单位的起止时间记录执行区间，可标记仍在进行的步骤。",
        ],
        repo: [
          "open-telemetry/opentelemetry-proto",
          "https://github.com/open-telemetry/opentelemetry-proto/blob/main/opentelemetry/proto/trace/v1/trace.proto",
          "Span 结构定义父节点标识、纳秒起止时间和 Link，可分别表达父子调用与跨链关联。",
        ],
        choice: "已有 X-Ray 数据时直接读取分段。服务跨平台时可统一导出 OTLP，需维护上下文传递和时间单位映射。跨主机先核对时钟偏差，首字等待仍在客户端用同一时钟计量。",
      },
      {
        topic: "重试后的写入对账",
        vendor: [
          "Stripe API v1",
          "https://docs.stripe.com/api/idempotent_requests",
          "端点开始执行后保存首次请求的状态码与响应体，有效期内同键同参重试会返回已存结果，包括 500 错误。",
        ],
        repo: [
          "aws-powertools/powertools-lambda-python",
          "https://github.com/aws-powertools/powertools-lambda-python/blob/develop/aws_lambda_powertools/utilities/idempotency/base.py",
          "先持久化进行中记录，阻止并发重复执行，对已成功的重复调用读取保存的结果。",
        ],
        choice: "下游支持幂等键时用同一业务键重试并核对保留期。自管工具可借鉴持久化去重，但要处理记录到期、进程中断及账本写入与结果保存之间的空隙，不能仅凭缓存认定退款成功。",
      },
      {
        topic: "多窗口错误预算告警",
        vendor: [
          "Datadog SLO Burn Rate Alerts",
          "https://docs.datadoghq.com/service_level_objectives/burn_rate/",
          "长短窗口的燃烧率均达到或超过阈值时告警，原生长窗口支持 1 至 48 小时。",
        ],
        repo: [
          "slok/sloth",
          "https://github.com/slok/sloth",
          "从 SLO 规格生成 Prometheus 记录规则与多窗口燃烧率告警，可检查生成的查询和告警分级。",
        ],
        choice: "已有 Datadog 时可先核对短时告警。课程采用严格大于，且工单长窗为 3 天，原生条件无法完整复现。可在 Prometheus 中审查 Sloth 生成的表达式，补齐差异并维护规则回放。",
      },
    ],
    lessons: {
      "TD-AP01": [0, "将脱敏任务清单按类型编入 k6 脚本，导出实发任务标签，与参考期各类任务量及高风险写路径逐项比对。覆盖率即使达到 99%，漏掉退款仍退回补测，人工故障单另记。"],
      "TD-AP02": [1, "从追踪分段提取排队、工具和重试区间，按任务号关联客户端发出与首字时刻，逐笔计时后分档核对各项 P95。对照独立验收结果，将无首字的失败任务单列，计算有效吞吐时排除这些任务。"],
      "TD-AP03": [1, "从 OTLP 导出父子标识和起止时间，按追踪号验证唯一根与父节点可达性。对子区间裁剪后求并集，与根时长对账，未归因比例达到 5% 就退回补采，独立异步链只用 Link 关联。"],
      "TD-AP04": [0, "按固定到达率独立生成每分钟计划，取脚本发出时刻计算实发量，用 dropped_iterations 查丢发。偏差超过 2% 或发压端饱和就作废本档，另查计划到发出的等待。"],
      "TD-AP05": [0, "用 k6 逐档维持恒定到达率，预热后各取 15 分钟。把实发任务号与业务终态、端到端耗时和队列曲线对账，遇首个持续不合格档就重测相邻两档，全部合格仅报告容量下界。"],
      "TD-AP06": [2, "在隔离退款任务中模拟写入后断线，按幂等键汇合各层尝试记录与独立账本。额外尝试超过两次或重复入账就阻断，查到已入账则返回原结果，只有进行中记录时先暂停补写。"],
      "TD-AP07": [0, "以 k6 实发量核对预热后 72 小时负载，进程重启则重测。取每小时回收后的堆低点，将拟合斜率乘 24 再除以正基准，日增达到 1.5% 就暂停验收，停流后比对会话与堆快照。"],
      "TD-AP08": [3, "在各自的监控栈回放同一序列。快告警按坏数 × 625 > 总数 × 72 逐窗检查，72/625 恰好 14.4 倍，不触发。再测单窗、双窗、低流量和 3 天工单。Sloth 只生成 Prometheus 规则。"],
    },
  },
} satisfies Record<string, ModuleReview>;
