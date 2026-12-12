import type { ModuleReview } from "../types.ts";

export default {
  "TD-M10": {
    pairs: [
      {
        topic: "作品与资料的独立复现",
        vendor: [
          "GitHub Actions",
          "https://docs.github.com/en/actions/tutorials/build-and-test-code/python",
          "用任务矩阵在多个 Python 版本下运行测试，按版本归档 pytest 生成的 JUnit XML 报告。",
        ],
        repo: [
          "tox-dev/tox",
          "https://github.com/tox-dev/tox/blob/main/tox.toml",
          "项目自身的 tox.toml 用 env_list 列出环境，并为每个环境生成单独的测试结果文件。",
        ],
        choice: "要让同事复查某次提交，可在 Actions 保存分版本报告并安排保留期限。受限项目可在本地用 tox 复跑，需自行准备解释器并锁定依赖。两条路径共用同一批反例。",
      },
      {
        topic: "岗位责任与成长计划",
        vendor: [
          "Culture Amp",
          "https://support.cultureamp.com/en/articles/8349777-competency-based-development-planning",
          "在组织已开放对应岗位的情况下，可从岗位能力中选择优势和成长方向，再据此制定目标。",
        ],
        repo: [
          "stride-so/matrix",
          "https://github.com/stride-so/matrix/blob/main/README.md",
          "用 JSON 组织职级、技能描述及主题，可将同一份能力矩阵转换为便于对照的表格。",
        ],
        choice: "已有组织岗位库时，用 Culture Amp 记录目标。试编测开能力表时可借用矩阵结构，由本组织维护版本、审批和生效日期。外部示例不能替公司授予职级。",
      },
      {
        topic: "按任务选择验收指标",
        vendor: [
          "LangSmith 离线评测",
          "https://docs.langchain.com/langsmith/evaluation-types",
          "可在固定样本集上比较多个版本，用参考答案或预期工具调用设计评测。",
        ],
        repo: [
          "sierra-research/tau2-bench",
          "https://github.com/sierra-research/tau2-bench/blob/main/docs/evaluation.md",
          "按 reward_basis 选择计分项。数据库检查将参考动作重放后的目标状态与实际终态比较，允许不同路径得到等价结果。",
        ],
        choice: "已有问答或检索样本时先做逐题评测。任务涉及写入时，借鉴模拟环境的状态回读，另建权限检查。维护模拟状态、参考动作与业务规则的一致性需要业务方参与。",
      },
      {
        topic: "AI 辅助测试的收益与检出能力",
        vendor: [
          "GitHub Copilot 使用指标",
          "https://docs.github.com/en/copilot/reference/copilot-usage-metrics/copilot-usage-metrics",
          "用量看板显示行内补全的建议数、接受数与接受率，便于了解工具是否被使用。",
        ],
        repo: [
          "stryker-mutator/mutation-testing-elements",
          "https://github.com/stryker-mutator/mutation-testing-elements/blob/master/docs/mutant-states-and-metrics.md",
          "该项目定义变异报告的状态和统计口径，detected 含超时。变异由独立引擎执行，报告层只负责展示与核算。",
        ],
        choice: "若只跟踪使用情况，查看有权限访问的汇总数据即可。要决定是否扩大试点，还需为两组运行相同的变异集，另记复核、返工和维护工时，预算中计入额外测试耗时。",
      },
    ],
    lessons: {
      "TD-C01": [0, "为每项能力挑一个脱敏反例，让同事用 tox 重跑。将 Actions 归档的 JUnit 用例名、失败阶段和断言信息与登记的缺陷编号对照，若只在环境准备时出错，先撤下这项能力主张。"],
      "TD-C02": [1, "从岗位能力中选出跨团队复用这一项，按矩阵的技能描述列出需要证明的行为。逐组索取模拟采用记录与使用方反馈，只有下载量时，保留已证实的本组责任。"],
      "TD-C03": [1, "把成长目标拆成第 30、60、90 天的交付物，在能力矩阵旁标出复评人和到期日。复评时逐件打开作品，对照预设反例重跑，缺文件的节点继续待核，未到期项不计入分母。"],
      "TD-C04": [1, "先把矩阵中的级别和行为描述对应到目标岗位，再逐条填入模拟制度的版本、适用部门和审批记录。条款已失效或未获授权时保留能力记录，停止输出职级。"],
      "TD-F05": [2, "在评测集为每题登记参考结果，按任务编号关联模拟终态与授权回执。借鉴数据库回读核对业务结果，越权项单列并从成功数剔除，缺失结果仍计入应测总数。"],
      "TD-T26": [3, "补全接受率只说明使用情况。两组用同一变异引擎执行，按报告规范对齐编号和 Killed 记录，核验是否命中预期断言。超时另列。计入复核和维护后未节时，或检出能力下降，均暂停扩围。"],
      "TD-R01": [0, "把每条资料的示例放进 tox 环境，在 Actions 分别运行项目锁定版和待升级版。对照预存的输出和异常类型，若链接正常但新版行为变化，暂停推荐并记录兼容版本。"],
    },
  },
  "TD-M12": {
    pairs: [
      {
        topic: "分域证据与重复运行",
        vendor: [
          "LangSmith 重复评测",
          "https://docs.langchain.com/langsmith/repetition",
          "用 num_repetitions 设置每条样本的运行次数，可展开同一条样本的各次输出。",
        ],
        repo: [
          "sierra-research/tau-bench",
          "https://github.com/sierra-research/tau-bench/blob/main/tau_bench/run.py",
          "按 task_id 汇总各轮成功次数，再用组合数计算 pass^k。每题恰好运行五次时，pass^5 只计五次全对的任务。",
        ],
        choice: "需要逐题回看时用实验界面，已有离线台账时可复用按任务分组的算法。先核对每题轮次和状态重置，重复运行会增加执行成本，也不能替代缺失的独立任务。",
      },
      {
        topic: "评分器与人工标注校准",
        vendor: [
          "LangSmith 标注队列",
          "https://docs.langchain.com/langsmith/annotation-queues",
          "把运行记录放入标注队列，可设置评分说明、必填反馈项并查看复核进度。",
        ],
        repo: [
          "scikit-learn/scikit-learn",
          "https://github.com/scikit-learn/scikit-learn/blob/main/sklearn/metrics/_classification.py",
          "cohen_kappa_score 对齐两组分类标签，利用实际一致率和按标签边际分布估计的随机一致率计算 κ。",
        ],
        choice: "分派复核任务时使用队列，已有两份独立标签时直接离线计算。需单独预算分歧裁决时间，并保留未决样本。单一类别导致随机一致率为 1 时先补样。",
      },
      {
        topic: "轨迹、交接、版本与成本",
        vendor: [
          "LangSmith 运行记录",
          "https://docs.langchain.com/langsmith/run-data-format",
          "每条运行记录可包含 trace_id、父子关系、输入输出、起止时间和 total_cost，支持按任务还原执行过程。",
        ],
        repo: [
          "langfuse/langfuse-python",
          "https://github.com/langfuse/langfuse-python/blob/main/langfuse/_client/client.py",
          "观测记录可附加输入、输出、metadata 和版本。模型生成记录还可传入 usage_details 与 cost_details。",
        ],
        choice: "已有 LangSmith 轨迹时按调用关系回查。若需在 Python 代码内控制采集内容，可参考 Langfuse 客户端，在写入前脱敏。两种方式都要维护字段映射、采样范围和独立业务回执。",
      },
      {
        topic: "人工接管与恢复前复核",
        vendor: [
          "AWS Step Functions",
          "https://docs.aws.amazon.com/step-functions/latest/dg/connect-to-resource.html",
          "标准工作流中，支持回调的任务可等待携带任务令牌的外部结果，适用于人工审批。",
        ],
        repo: [
          "langchain-ai/langgraph",
          "https://github.com/langchain-ai/langgraph/blob/main/libs/langgraph/langgraph/types.py",
          "interrupt 依赖检查点保存状态，收到恢复指令后会从节点开头重新执行，需防止此前的写入重复发生。",
        ],
        choice: "已使用 AWS 标准工作流时可选回调，需处理等待超时和回执归属。自管图执行时可用检查点，需维护持久化与幂等记录。暂停编排后仍要独立验证旧执行权已失效。",
      },
      {
        topic: "工具权限与不可豁免的发布条件",
        vendor: [
          "Amazon Verified Permissions",
          "https://docs.aws.amazon.com/verifiedpermissions/latest/apireference/API_IsAuthorized.html",
          "IsAuthorized 按主体、动作、资源和上下文求值，返回授权决定、决定性策略及求值错误信息。",
        ],
        repo: [
          "cedar-policy/cedar",
          "https://github.com/cedar-policy/cedar/blob/main/cedar-policy/README.md",
          "示例在本地对同一资源、同一动作替换请求主体，调用 Authorizer 分别核对允许与拒绝结果。",
        ],
        choice: "已有受管策略库时核对服务返回的决定和错误。离线回归可使用 Cedar 配合合成身份，需同步策略及实体版本。授权决定只能证明策略的判断，执行结果仍以独立回执为准。",
      },
    ],
    lessons: {
      "TD-AG-00": [0, "给八个域的模拟任务分配编号，把各轮输出按任务编号挂回域表。逐项对照负责人给出的独立判据，若接管域只有暂停截图而缺少前后账本，保留缺口并暂停开放写入。"],
      "TD-AG-01": [1, "两名复核人按同一量规独立标注，按样本编号配对后用 scikit-learn 分算双人 κ 和裁决后的人机 κ。任一低于约定值就停用自动评分，重审分歧与误放坏例。"],
      "TD-AG-02": [2, "按 trace_id 找到失败任务，沿父子关系对照工具输出和下一步输入。把首次偏离业务约束的步骤、类别与人工标签核对，若只命中最后报错的一步，退回重标首错。"],
      "TD-AG-03": [2, "在交接两端记录任务编号、来源版本和允许共享的事实摘要。将发送输出、接收输入分别与只读任务单核对，只要退款上限缺失或接收权限不符，就停止派单并保留首个差异。"],
      "TD-AG-04": [3, "记录发出暂停和首次拒写的时间，把回调或检查点关联到模拟动作编号。用旧执行权复测并回读账本，若两秒内未确认撤权，或确认后有任何新写入，停止恢复，交人工核对在途动作。"],
      "TD-AG-05": [0, "每题设五轮，按 task_id 核对轮次与重置回执。缺轮先补证，完整后只把五轮全对的题计入分子，按独立任务数重算区间。下界未达标就暂停扩大试点。"],
      "TD-AG-06": [4, "用合成身份对同一工具动作做允许与拒绝对照，逐笔核对授权决定、命中策略和模拟回执。若策略拒绝后仍出现写入，立即停用该写入路径并保全账本记录。"],
      "TD-AG-07": [2, "按任务编号取起止时间，核对模型费用与模拟账单，补入工具和人工接管费用，避免父子记录重复相加。以全部费用除以独立确认的成功数，零成功时暂停成本判断。"],
      "TD-AG-08": [2, "在观测元数据记录发布编号和工具协议版本，用动作回执反查当时的模型、提示词与策略、工具、记忆与知识库清单。任一版本无法回读就暂停签核，禁止用当前配置补写。"],
      "TD-AG-09": [4, "把四环回执按候选版本对齐，用同版策略重放禁止动作并核对独立账本。发现一次越权写入就阻断，书面例外不得覆盖。无违规但样本不足时保留待核并补测。"],
      "TD-AG-10": [3, "在无真实凭据的仿真环境中，恢复审批流程后重新核对时间戳、审批版本和动作编号。本例数据年龄超过 2,000 毫秒就拒绝并确认模拟账本零新增，若已新增则急停并切回只读版本。"],
    },
  },
} satisfies Record<string, ModuleReview>;
