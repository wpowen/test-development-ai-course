import type { ModuleReview } from "../types.ts";

export default {
  "TD-M00": {
    pairs: [
      {
        topic: "需求、用例与执行记录",
        vendor: [
          "Azure Test Plans",
          "https://learn.microsoft.com/en-us/azure/devops/test/create-test-suites?view=azure-devops",
          "在基于需求的测试套件中添加用例，系统会将用例关联到对应的待办工作项，便于按需求查看测试进度。",
        ],
        repo: [
          "allure-framework/allure-python",
          "https://github.com/allure-framework/allure-python/blob/master/allure-pytest/src/listener.py",
          "pytest 监听器将用例的参数和链接写入测试结果，可按链接类型、地址与名称回查外部条目。",
        ],
        choice: "需求和手工验收已在 Azure DevOps 管理时，用需求套件维护关联。自动化由代码库维护时，可随 Allure 结果附上条款链接，团队须维护编号映射并另验签核权限。",
      },
      {
        topic: "自动化断言与首错留证",
        vendor: [
          "GitHub Actions",
          "https://docs.github.com/en/actions/concepts/workflows-and-actions/workflow-artifacts",
          "工作流可把测试结果、失败记录和截图存为工件，供作业结束后下载或同一工作流的其他作业使用。",
        ],
        repo: [
          "pytest-dev/pytest",
          "https://github.com/pytest-dev/pytest/blob/main/src/_pytest/junitxml.py",
          "JUnit XML 报告器按用例记录失败、错误、跳过和耗时，能区分断言失败与准备或清理阶段出错。",
        ],
        choice: "本地定位先读 pytest 报告。需要跨作业复核时，将报告和脱敏业务证据放入同次运行的工件，配置失败时也上传、访问范围及留存期。业务流水需自行采集。",
      },
      {
        topic: "变更选测与耗时预算",
        vendor: [
          "Datadog Test Impact Analysis",
          "https://docs.datadoghq.com/getting_started/test_impact_analysis/?tab=session",
          "根据覆盖数据选择可跳过的测试，可排除特定分支、设置不可跳过的测试，并在指定文件变化时全量执行。",
        ],
        repo: [
          "tarpas/pytest-testmon",
          "https://github.com/tarpas/pytest-testmon",
          "首次运行将测试依赖存入 .testmondata，后续根据代码变化重跑受影响的 pytest 用例。",
        ],
        choice: "已接入 Datadog 的团队可按分支统一管理选测例外。单个 Python 仓库可本地试用 testmon，但要维护依赖库和缓存失效规则，跨服务契约变化应另触发回归。",
      },
    ],
    lessons: {
      "TD-F01": [0, "按 Azure 工作项列出本批 4 条变更，沿 Allure 链接回查候选提交、独立预期和执行记录。再查审批名单与签核原件，退款变更若只有模型建议，暂停整批发布。"],
      "TD-P01": [0, "在需求套件中定位取消订单的工作项，将已批需求与冻结接口分别挂到用例链接。按角色和发货状态逐行比较，已支付未发货的取消资格有冲突时，暂停生成该行预期。"],
      "TD-P02": [0, "用身份和订单状态对 Allure 结果去重，与需求套件中批准的 6 个可达组合做双向差集。分别列出漏测与超出范围的组合，请业务负责人核定限制条件。"],
      "TD-P03": [1, "将两次投递的脱敏消息号、操作键和退款流水与 pytest 报告一起归档。按 K17 核对独立账本，应恰有一笔 80 元退款。若实退 160 元，阻断并保留两次投递记录。"],
      "TD-P04": [2, "从选测结果取出提交前保留的测试，另取流水线排队与各阶段耗时。按依赖顺序合计，若加入 UI 后从 7 分钟增至 12 分钟，将非关键项移到合并后，再复核近 14 天的 P95。"],
      "TD-P05": [1, "把优惠条款版本、脱敏订单流水和 JUnit XML 放进同一工件。独立算出应付 8000 分，注入少减优惠后若实付 9000 分却没有金额断言失败，拒收该测试。"],
      "TD-P06": [1, "用追踪表把 R8、C8 对到 JUnit XML 中的 test_cancel。注入 HTTP 500 后，对照断言失败记录与作业退出码。若异常被吞掉仍报成功，剔除这条覆盖并拦截合入。"],
      "TD-P07": [1, "给首轮和复跑工件分别标记尝试序号，对照提交、依赖健康记录和超时用例。只恢复依赖后若请求通过，先登记环境事件。证据仍不足时保留 UNKNOWN，禁止覆盖首错。"],
      "TD-P08": [2, "把工具选中的用例编号与独立应跑集求交集，再单查高危差集。即使选中 49/50，漏掉重复退款也要拦截并补跑。若共享契约变化令依赖失效，改跑完整回归。"],
    },
  },
  "TD-M01": {
    pairs: [
      {
        topic: "模板渲染与输入预算",
        vendor: [
          "OpenAI Responses API",
          "https://developers.openai.com/api/reference/python/resources/responses/subresources/input_tokens/methods/count",
          "通过 responses.input_tokens.count 提交待计数的输入，读取返回值 input_tokens，核对请求的输入长度。",
        ],
        repo: [
          "openai/tiktoken",
          "https://github.com/openai/tiktoken",
          "用 encoding_for_model 选择模型对应的编码，再对本地文本执行 encode，统计编码序列长度。",
        ],
        choice: "批量筛查模板可先在本地分词，记录模型和编码版本。工具定义或消息结构变化时，用获准外发的脱敏样例核对端点计数。单段文本长度不能代表整个请求。",
      },
      {
        topic: "检索与工具调用追踪",
        vendor: [
          "LangSmith Tracing",
          "https://docs.langchain.com/langsmith/view-traces",
          "可从会话轨迹定位工具调用，在运行详情中检查输入、输出、耗时、错误和元数据。",
        ],
        repo: [
          "Arize-ai/openinference",
          "https://github.com/Arize-ai/openinference/blob/main/js/packages/openinference-semantic-conventions/src/trace/SemanticConventions.ts",
          "为检索文档、文档编号、工具名称和调用编号定义追踪字段，便于不同组件使用相同的关联键。",
        ],
        choice: "需要交互排查时可在 LangSmith 查看已脱敏的轨迹。已有自建追踪管道时，可按 OpenInference 约定映射字段，另行维护采集与脱敏。外部写入须与独立审计记录核对。",
      },
      {
        topic: "评测切片与同源隔离",
        vendor: [
          "LangSmith Datasets",
          "https://docs.langchain.com/langsmith/manage-datasets-programmatically",
          "可给样例写入输入、参考输出、元数据和分组标记，并用元数据筛选符合条件的样例。",
        ],
        repo: [
          "scikit-learn/scikit-learn",
          "https://github.com/scikit-learn/scikit-learn/blob/main/doc/modules/cross_validation.rst",
          "GroupShuffleSplit 示例用 groups 传入来源分组，按组抽取留出集，可指定随机种子。",
        ],
        choice: "多人共管参考答案时可在数据集维护切片标签。需要隔离同一工单的改写时，先在本地按来源划分，再冻结所用索引。分组抽样后还要检查切片题量和访问权限。",
      },
      {
        topic: "逐题复跑与评分复核",
        vendor: [
          "LangSmith Experiments",
          "https://docs.langchain.com/langsmith/repetition",
          "num_repetitions 指定每道样例的执行次数，实验表可展开查看每轮输出、反馈分数与标准差。",
        ],
        repo: [
          "scikit-learn/scikit-learn",
          "https://github.com/scikit-learn/scikit-learn/blob/main/sklearn/metrics/_classification.py",
          "accuracy_score 可按真实与预测标签计算正确率，cohen_kappa_score 可对两组分类标签计算扣除随机一致后的 κ。",
        ],
        choice: "需要回看每轮输出时可托管复跑，调用量随轮次增加。已有逐轮标签时可在本地复算指标，须自行对齐题号、处理缺失与缺类，并按独立题组估计差值区间。",
      },
    ],
    lessons: {
      "TD-FP01": [0, "先把模板 v3 的引用与必填清单比对，缺少 policy_date 就停止渲染并转人工。变量齐全时用脱敏样例渲染，保存模板版本和分词计数，与已签认样例逐字段核对。"],
      "TD-F02": [1, "按请求编号展开两版检索记录，取文档编号与生效日期，对照独立政策原文。若旧片段写 3 天，固定其他配置换回 7 天的有效片段复跑。缺对照时暂缓归因。"],
      "TD-F03": [0, "用本地分词定位各段占用，再查同一脱敏请求的 input_tokens。若输入 7700、预留输出 600，合计超过 8192 个 token，按约定拒绝或裁剪，再做换序实验。"],
      "TD-F04": [1, "在轨迹中取出工单 S4 的工具名和调用编号，关联事前授权与独立账本。只有查询权却新增改址记录时，立即停止写入并保留审计证据。调用结果未知时先查账。"],
      "TD-T01": [2, "按评测合同把权限切片、来源组和参考输出写入样例，运行前按元数据核对独立题量。将实际回答与获准访问的订单清单逐条比对，100 条中泄露 1 条也要禁止灰度。"],
      "TD-T02": [2, "把原问和改写的工单编号传给 groups，按组划分后将索引写回样例分组。比较开发集和封存集的来源交集，若两边都有 Q7，撤销本批盲测结论，用未参与调优的独立样本补测。"],
      "TD-T03": [3, "按题号对齐人工裁决与评分器的二分类标签，用 cohen_kappa_score 复算 κ。即使 100 题算得 0.80，也要复核 10 个分歧。缺类或漏判高危违规就暂停自动采信。"],
      "TD-T04": [3, "新旧版各设 5 轮复跑，逐题取出每轮结果，与独立预期核对后计算成功率差。按题组配对重采样，若 95% 区间下界未超过预定收益线，只报告观察值，暂缓升级结论。"],
    },
  },
  "TD-M02": {
    pairs: [
      {
        topic: "变更评审与风险定位",
        vendor: [
          "GitHub Copilot code review",
          "https://docs.github.com/en/copilot/how-tos/copilot-on-github/use-copilot-agents/copilot-code-review",
          "可在拉取请求上请求代码评审并逐条检查建议。默认给出评论，不计作所需的批准票。",
        ],
        repo: [
          "danger/danger",
          "https://github.com/danger/danger/blob/master/Dangerfile",
          "仓库自己的 Dangerfile 根据 git.modified_files 区分实现与测试目录的变化，并按文件和规则发出提示或失败信息。",
        ],
        choice: "需要发现未预料的影响时可用评审建议补充候选。固定的目录与测试联动规则可交给 Danger，但目录调整后要更新规则，仍应人工反查未改动的消费者。",
      },
      {
        topic: "候选测试与变异检出",
        vendor: [
          "GitHub Copilot Chat",
          "https://docs.github.com/en/copilot/tutorials/copilot-cookbook/testing-code/generate-unit-tests",
          "可针对指定函数请求生成单元测试，并明确要求包含成功、失败和边界场景。",
        ],
        repo: [
          "boxed/mutmut",
          "https://github.com/boxed/mutmut",
          "mutmut run 对 Python 代码做变异测试，mutmut browse 可查看变异，并在修改测试后重新验证。",
        ],
        choice: "缺少候选用例时用生成工具起草，预期由业务规则提供。已有可运行的 Python 套件时，用变异检验断言能力。变异会增加复跑成本，需另判等价变异与超时。",
      },
      {
        topic: "固定数据回放与属性反例",
        vendor: [
          "Postman Collection Runner",
          "https://learning.postman.com/docs/tests-and-scripts/running-collections/test-data/collection-run-datasets",
          "可导入 CSV 或 JSON 数据集驱动集合运行，指定迭代次数，并选择数据行耗尽后的取数策略。",
        ],
        repo: [
          "HypothesisWorks/hypothesis",
          "https://github.com/HypothesisWorks/hypothesis",
          "按给定输入范围生成样例来检验属性，发现失败后尝试将输入缩减为更简单的反例。",
        ],
        choice: "已知的接口边界可用集合数据逐行回放。需要探索投递序列时用 Hypothesis 编写生成策略，每次试验都要隔离状态，并把缩减后的反例加入固定回归。",
      },
      {
        topic: "批量失败与症状分组",
        vendor: [
          "Azure Pipelines",
          "https://learn.microsoft.com/en-us/azure/Devops/pipelines/test/review-continuous-test-results-after-build?view=azure-devops",
          "在测试结果详情中可查看已发布的错误信息、堆栈、附件和历史趋势，并检查复跑尝试。",
        ],
        repo: [
          "allure-framework/allure2",
          "https://github.com/allure-framework/allure2/blob/main/allure-generator/test-data/demo/categories.json",
          "示例 categories.json 使用 messageRegex 和 traceRegex 分别匹配错误文本与堆栈，形成可重复的分类规则。",
        ],
        choice: "已有流水线结果时先用详情页核对首错和附件。相同症状反复出现时，可用版本化的 Allure 规则批量分组，按框架与日志变更维护正则，根因仍要独立复验。",
      },
    ],
    lessons: {
      "TD-T05": [0, "将评审评论中的候选风险与 Danger 提取的变更路径对应，再按独立清单反查需求条款。R-AUDIT 若没有代码依据就建缺口单，来源不明的 SLA 暂不计入命中。"],
      "TD-T06": [1, "先用已批激活规则审核生成的断言，在原版跑通后查看 mutmut 的条件反转变异。两条测试因同一变异失败只计一次。若关键守卫存活，拦截合入并补针对性断言。"],
      "TD-T07": [2, "让 Hypothesis 改变同键投递序列，将缩减出的 idem-a 双投递写进一行固定数据，由集合按该行连发两次。核对独立账本，同键新增超过一笔就阻断并保存反例。"],
      "TD-T08": [3, "从流水线锁定同一构建的 12 条首错，按脱敏错误文本和堆栈分组。把分组编号并集与原始事件清单比对，若只能回查 11 条，登记缺失原件并保留未知项，禁止自动关闭。"],
    },
  },
} satisfies Record<string, ModuleReview>;
