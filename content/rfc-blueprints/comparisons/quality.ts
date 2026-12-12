import type { ModuleReview } from "../types.ts";

export default {
  "TD-M05": {
    pairs: [
      {
        topic: "版本追溯与候选比较",
        vendor: [
          "Databricks Managed MLflow",
          "https://docs.databricks.com/aws/en/mlflow/runs",
          "运行详情列出运行 ID、参数、指标和已记录的模型，实验页可按参数、指标或标签筛选运行。",
        ],
        repo: [
          "mlflow/mlflow",
          "https://github.com/mlflow/mlflow/blob/master/examples/quickstart/mlflow_tracking.py",
          "示例用 log_param 记录参数、log_metric 记录度量，再用 log_artifacts 保存本次运行的输出目录。",
        ],
        choice: "团队已在 Databricks 做实验时可共用运行视图。需在内网留存逐题证据时可自管 MLflow，另行维护工件权限和保留期。两边都要显式记录数据、提示词和裁判版本。",
      },
      {
        topic: "分组误差与人工复核",
        vendor: [
          "Azure Machine Learning",
          "https://learn.microsoft.com/en-us/azure/machine-learning/concept-fairness-ml?view=azureml-api-2",
          "负责任 AI 仪表板可比较不同组的准确率、错误率等性能指标，也可查看模型选择率的组间差异。",
        ],
        repo: [
          "fairlearn/fairlearn",
          "https://github.com/fairlearn/fairlearn/blob/main/fairlearn/metrics/_metric_frame.py",
          "MetricFrame 分别提供 overall 和 by_group，能在同一批标注样本上取出总体值和各组值。",
        ],
        choice: "业务复核会上可用仪表板浏览不同组的差异。若需以总体与最差组之差作为发布条件，可用 Fairlearn 自行计算，还需维护分组授权、最低样本量和申诉记录。",
      },
      {
        topic: "回归断言与合并拦截",
        vendor: [
          "GitHub 分支保护",
          "https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches",
          "可要求合并前完成指定状态检查。成功、跳过和中性状态均可能满足这一要求。",
        ],
        repo: [
          "promptfoo/promptfoo",
          "https://github.com/promptfoo/promptfoo/blob/main/site/docs/integrations/ci-cd.md",
          "持续集成示例把评测结果写入 JSON，读取失败统计，并用非零退出码让检查失败。",
        ],
        choice: "仓库侧用分支保护限制合并，评测侧用 Promptfoo 执行可重复的断言。接入时需另设必跑的汇总作业，维护预期任务清单，并从独立账本核实业务副作用。",
      },
      {
        topic: "小流量观测与整包回切",
        vendor: [
          "LaunchDarkly Guarded Rollouts",
          "https://launchdarkly.com/docs/home/releases/managing-guarded-rollouts",
          "可按指标识别退化并配置自动回退。检测到样本比例异常时，即便未启用自动回退也会回退。",
        ],
        repo: [
          "argoproj/argo-rollouts",
          "https://github.com/argoproj/argo-rollouts/blob/master/examples/analysis-templates.yaml",
          "AnalysisTemplate 示例用 Kubernetes Job 执行分析，并设置检查间隔和可容忍的失败次数。",
        ],
        choice: "按开关切换候选路径时可用托管灰度。已有 Kubernetes 发布流程且要执行自定义判定时，可用 Argo Rollouts，团队需维护分析作业和指标来源。开关回退后仍须核验依赖版本。",
      },
    ],
    lessons: {
      "TD-X602": [0, "从 MLflow 取两版权重摘要和逐题预测，按封存工单与人工答案配对。若关键切片中新版减旧版的正确率差的 95% 区间下界低于 −0.5 个百分点，保留旧包。"],
      "TD-X601": [1, "用人工裁定作标准答案，从 MetricFrame 取总体和分组正确率。总体减最低组超过 3 个百分点就暂停扩量并复核错例，空组先补样，不能从比较中删掉。"],
      "TD-T20": [2, "汇总作业核对当前提交、必跑任务和 Promptfoo 的 JSON 失败数。刻意跳过一项必跑测试，确认汇总检查仍会失败，并在受保护分支验证合并确实被拒。"],
      "TD-T21": [0, "按运行 ID 取回 MLflow 中的七组配置快照，逐项与试验前批准的变更清单比对。若只准换模型却同时换了索引，停止归因并用旧索引补跑候选。"],
      "TD-T22": [2, "将脱敏工单做成 Promptfoo 的只读和授权两条回归，按用例号核对模拟账本。旧版应重现误写，修复版应分别写入零笔和一笔，任一不符都不关单。"],
      "TD-T23": [0, "将重试和工具账单与 MLflow 的逐题终态按任务号对齐，用全部费用除以独立确认的成功数。无成功或未舍入的单次成功成本超过 0.08 美元，直接淘汰该候选。"],
      "TD-T24": [3, "在 Argo 分析作业中核对例外单的版本、检查项和 UTC 到期时间。到期即撤销豁免，仍未达标则触发回切。用旧包摘要和业务探针确认接管，超过 120 秒告警。"],
      "TD-X805": [3, "在预定观察点用 Argo 分析作业按新会话去重，核对分配日志与计划比例。期望数充足时做卡方检验，若 p 小于 0.01 就暂停扩量，另查曝光漏记。"],
    },
  },
  "TD-M06": {
    pairs: [
      {
        topic: "榜单协议与单因素对照",
        vendor: [
          "Amazon Bedrock 模型评估",
          "https://docs.aws.amazon.com/bedrock/latest/userguide/model-evaluation-built-in-metrics.html",
          "评估作业可指定提示数据集、推理来源和内置指标，还可提供已有模型回答供裁判模型评分。",
        ],
        repo: [
          "EleutherAI/lm-evaluation-harness",
          "https://github.com/EleutherAI/lm-evaluation-harness/blob/main/docs/task_guide.md",
          "任务配置可指定数据集、少样本示例数、重复次数、输出过滤器和评分指标。",
        ],
        choice: "已有模型回答且接受内置指标时，可用 Bedrock 批量评分。要隔离解析器或采样协议变化时，可固定开源框架版本逐字段复跑，额外维护任务配置和逐题原始输出。",
      },
      {
        topic: "样本去重与污染核查",
        vendor: [
          "Amazon SageMaker AI 数据质量评估",
          "https://docs.aws.amazon.com/sagemaker/latest/dg/ai-data-preparation-dq.html",
          "exact_dedup 和 fuzzy_dedup 可标记文本相同或相似的行，质量评估会保留原行。",
        ],
        repo: [
          "huggingface/datatrove",
          "https://github.com/huggingface/datatrove/blob/main/examples/minhash_deduplication.py",
          "示例分阶段生成 MinHash 签名、查找候选对并聚类，便于在过滤前检查疑似同源样本。",
        ],
        choice: "已获准在托管环境处理的数据可先做逐行标记。需在内网保留候选簇时，可运行 DataTrove 的签名和聚类步骤，并自行校准阈值。两条路径都要查实体键和原始出处。",
      },
      {
        topic: "逐题对照与小样本检验",
        vendor: [
          "LangSmith 实验比较",
          "https://docs.langchain.com/langsmith/compare-experiment-results",
          "比较视图可选基准实验，按反馈项查看表现改善或退化的样本，并排检查输出差异。",
        ],
        repo: [
          "statsmodels/statsmodels",
          "https://github.com/statsmodels/statsmodels/blob/main/statsmodels/stats/contingency_tables.py",
          "mcnemar 的精确模式取配对四格表中两格不一致计数，用二项分布计算双侧 p 值。",
        ],
        choice: "定位错题时用 LangSmith 对照逐题输出。独立工单都有两版二元结果时，可用 statsmodels 做配对检验。需自行处理缺测和重复工单，另算增益区间才能判断实际收益。",
      },
      {
        topic: "业务规则和打分器验收",
        vendor: [
          "LangSmith 代码评估器",
          "https://docs.langchain.com/langsmith/code-evaluator-sdk",
          "自定义评估函数可读取实际输出和样本参考输出，也可按需取得运行或样本元数据。",
        ],
        repo: [
          "confident-ai/deepeval",
          "https://github.com/confident-ai/deepeval/blob/main/docs/content/docs/%28agentic%29/metrics-tool-correctness.mdx",
          "工具正确性示例分别提供 tools_called 和 expected_tools，可配置是否考虑调用顺序。",
        ],
        choice: "需关联已有实验记录时用 LangSmith 代码评估器。需在本地把工具轨迹做成回归样本时可用 DeepEval。权限和实际执行结果仍需从授权规则与目标系统记录独立核实。",
      },
    ],
    lessons: {
      "TD-B01": [0, "从 Bedrock 作业取模型标识、题集位置和指标，对照开源任务的重复次数及过滤规则。回到逐题记录重算首轮成功率，无法区分首答与重试时不排榜。"],
      "TD-B02": [1, "先按实体和时间切分，再将 DataTrove 的候选簇与两侧工单键交叉核查。发现同一工单跨集即隔离整组并补抽，文字相似但来源不明的交标注者复核。"],
      "TD-B03": [2, "按独立工单对齐 LangSmith 两版首轮反馈，用预设答案复判并填四格表。对该表做精确 McNemar 检验，另算配对差区间，下界未超过最小有用增益则暂缓选型。"],
      "TD-B04": [0, "固定模型和逐题原始输出，只替换任务配置中的 filter_list，对照人工解析样例重算分数。若分差来自过滤器，撤回模型提升结论，再固定协议换模型复测。"],
      "TD-B05": [1, "保留原题与改写题的配对键，用 SageMaker 的相似标记定位额外重叠。配对跌分超过 3 个百分点就暂停采信，逐对复查语义、难度与访问记录，再判断是否泄漏。"],
      "TD-B06": [3, "用独立权限表生成 DeepEval 的预期工具清单，分别回放授权和越权退款轨迹，再查模拟账本。若越权入账仍获通过，先停用打分器，修正后重跑正反例。"],
    },
  },
  "TD-M07": {
    pairs: [
      {
        topic: "需求通知与修订回读",
        vendor: [
          "Jira Cloud Webhooks",
          "https://developer.atlassian.com/cloud/jira/platform/webhooks/",
          "可订阅需求更新事件。X-Atlassian-Webhook-Identifier 在租户内唯一，同一投递重试时保持不变。",
        ],
        repo: [
          "pycontribs/jira",
          "https://github.com/pycontribs/jira/blob/main/examples/basic_use.py",
          "示例按问题键调用 jira.issue，再从 issue.fields 读取问题字段及关联信息。",
        ],
        choice: "要及时感知变化时用 Jira 通知。要确认当前正文或补查遗漏时用客户端按键回读。接入方需维护字段映射和只读权限，另存经评审的修订与摘要，通知编号不能充当修订号。",
      },
      {
        topic: "测试工件与发布证据",
        vendor: [
          "GitLab 单元测试报告",
          "https://docs.gitlab.com/ci/testing/unit_test_reports/",
          "流水线可上传 JUnit XML 工件并在合并请求展示测试结果，报告本身不会改变作业状态。",
        ],
        repo: [
          "weiwei/junitparser",
          "https://github.com/weiwei/junitparser/blob/master/README.rst",
          "JUnitXml.fromfile 可读取测试报告，逐用例检查结果列表中的失败、错误或跳过记录。",
        ],
        choice: "看变更影响时可用 GitLab 的报告视图。要核验必测项是否齐全时用 junitparser 解析原件，另取流水线提交与尝试号，并维护参数化用例到风险项的映射。",
      },
      {
        topic: "临时环境与到期回收",
        vendor: [
          "GitLab Review Apps",
          "https://docs.gitlab.com/ci/review_apps/",
          "可用 on_stop 指向停止环境的作业，并用 auto_stop_in 配置自动停止的时间。",
        ],
        repo: [
          "observatorium/namespace-provisioner",
          "https://github.com/observatorium/namespace-provisioner",
          "创建命名空间时可传入 ttl，服务将到期时间写入标签，并按配置的角色限定返回凭据的权限。",
        ],
        choice: "合并请求的正常关闭可由 GitLab 触发停止作业。若作业中断也要回收，可借鉴独立服务的到期标签机制。集群侧需维护权限与清理任务，外部存储仍要单独核销。",
      },
      {
        topic: "重复投递与事务一致性",
        vendor: [
          "Azure Service Bus",
          "https://learn.microsoft.com/en-us/azure/service-bus-messaging/duplicate-detection",
          "启用重复检测后，在指定窗口内按 MessageId 过滤重复消息。启用分区时还会纳入 PartitionKey。",
        ],
        repo: [
          "eventuate-tram/eventuate-tram-core",
          "https://github.com/eventuate-tram/eventuate-tram-core",
          "业务数据与待发消息在同一数据库事务中写入，独立转发服务再从 OUTBOX 表发布消息。",
        ],
        choice: "要减少短时重投可用队列的窗口去重。要跨窗口恢复并保证状态与待发记录一致，需引入事务发件箱，维护转发和重试。对外建单前仍要做目标端幂等核对。",
      },
    ],
    lessons: {
      "TD-QP01": [0, "按租户和通知标识去重，再用 jira.issue 回读正文与验收字段，对照已审批快照的修订和摘要。旧通知不回写，同一修订出现不同摘要时暂停冻结并交评审人裁决。"],
      "TD-QP02": [1, "按流水线类型确定预期提交，核对 GitLab 作业状态与提交 SHA，再用 junitparser 按套件、用例和参数比对必跑清单。旧报告、重复键或必跑项跳过均阻断合入。"],
      "TD-QP03": [2, "给临时命名空间登记到期标签与 UID，故意中断 GitLab 停止作业。到期后按 UID 核查原环境，再对照创建清单回查卷和外部资源，15 分钟后仍有残留就告警。"],
      "TD-QP04": [3, "入队前按来源和事件号核对收件摘要，同键异文直接隔离。用事务发件箱重放丢回执样本，按运行号和发现项回查目标工单，若已有记录就补记回执并停止重发。"],
      "TD-T25": [1, "将 GitLab 流水线的逐项结果按用例键关联到已批准的风险与切片清单，请复核人从 XML 重算执行覆盖率。若必测切片缺报，单列未跑并暂缓发布。"],
    },
  },
} satisfies Record<string, ModuleReview>;
