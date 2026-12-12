import type { ModuleReview } from "../types.ts";

export default {
  "TD-M03": {
    pairs: [
      {
        topic: "检索授权与撤销复查",
        vendor: [
          "Azure AI Search",
          "https://learn.microsoft.com/en-us/azure/search/search-security-trimming-for-azure-search",
          "应用将已核实的用户或组标识传给 search.in，查询时只返回授权字段匹配的文档。身份核验由应用负责。",
        ],
        repo: [
          "qdrant/qdrant-client",
          "https://github.com/qdrant/qdrant-client",
          "Python 示例为 query_points 传入 query_filter，通过 Filter 和 FieldCondition 对片段的附加字段施加限制。",
        ],
        choice: "已维护用户组和搜索索引时，可在 Azure 查询入口统一注入过滤条件。需要离线复现权限变更时，可用 Qdrant 客户端构建合成索引。两种做法都要单独验证权限同步、缓存失效和撤销期间的拒读。",
      },
      {
        topic: "混合检索排序与召回",
        vendor: [
          "Azure AI Search",
          "https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking",
          "用倒数排名融合算法合并多路检索结果，可通过 debug 查看各路得分对排名的影响。",
        ],
        repo: [
          "beir-cellar/beir",
          "https://github.com/beir-cellar/beir/blob/main/beir/retrieval/evaluation.py",
          "评估器接收相关性标注 qrels 和检索结果 results，分别提供 Recall@k 及自定义 MRR 的计算入口。",
        ],
        choice: "排查文档在哪一路掉出前列时，保留 Azure 的分路得分。跨引擎比较时，将各路结果转成 BEIR 输入，另行维护相同的文档标识、授权金标和空结果题清单。",
      },
      {
        topic: "回答忠实度与证据核验",
        vendor: [
          "Microsoft Foundry",
          "https://learn.microsoft.com/en-us/azure/foundry/concepts/evaluation-evaluators/rag-evaluators",
          "可分别评估回答是否受检索上下文支持，以及回答相对参考答案是否遗漏关键信息。",
        ],
        repo: [
          "vibrantlabsai/ragas",
          "https://github.com/vibrantlabsai/ragas/blob/main/src/ragas/metrics/collections/faithfulness/metric.py",
          "忠实度实现先把回答拆成多条声明，再依据上下文逐条判断，汇总获支持的声明占比。",
        ],
        choice: "已有参考答案时，可在 Foundry 分开排查缺依据与遗漏。要复查某条声明时，可在 Ragas 逐条判定处另存明细，需维护评分模型版本和人工裁决集。引用标识、条款效力仍需单独核对。",
      },
      {
        topic: "图文证据与多语言界面",
        vendor: [
          "BrowserStack Percy",
          "https://www.browserstack.com/docs/percy/references/playwright-tohavescreenshot",
          "可将 Playwright 的页面截图交给 Percy 与基线比较。按默认集成方式，脚本通过时仍可能有待审的视觉差异。",
        ],
        repo: [
          "microsoft/playwright",
          "https://github.com/microsoft/playwright/blob/main/packages/playwright/types/test.d.ts",
          "提供 toHaveScreenshot 和 toMatchAriaSnapshot 断言，可分别保存页面外观和可访问性结构的比对依据。",
        ],
        choice: "需要跨团队审图时，可用 Percy 共享获准上传的合成页面截图。图像需留在本地时，用 Playwright 维护各语言基线。截图无法判定金额语义或读屏播报，仍需独立标注和实测。",
      },
      {
        topic: "版本对照与评分偏差",
        vendor: [
          "LangSmith",
          "https://docs.langchain.com/langsmith/evaluation-types",
          "支持在固定数据集上比较实验结果，也能按同一输入成对评判两个版本的输出。",
        ],
        repo: [
          "lm-sys/FastChat",
          "https://github.com/lm-sys/FastChat/blob/main/fastchat/llm_judge/common.py",
          "成对评分代码交换两份答案的展示位置，将两轮胜者映射回原模型，并分别保存 g1_winner 和 g2_winner。",
        ],
        choice: "需要追查每题在哪次版本变更后退化时，用 LangSmith 对照实验。怀疑评分受展示顺序影响时，借鉴 FastChat 双向评分，预算需计入第二轮调用。置信区间和人机一致性另行计算。",
      },
    ],
    lessons: {
      "TD-T09": [0, "Azure 与 Qdrant 分别使用各自的查询接口，对照同一份授权表和文档版本。10:00 起任一路径命中旧版 P7 就隔离该路径。应用侧单独核查缓存，5 分钟内完成清理。"],
      "TD-T10": [1, "将融合榜按文档去重，与授权金标按题配对，可答题空榜计零。分组复算 Recall@5 和 MRR@10，必过题前五位全漏就拦截，回看分路得分确定哪一步丢失了证据。"],
      "TD-T11": [2, "取出评分器拆出的声明，将引用编号逐一回查本次检索片段。若 S7 写明仅限未拆封，回答却允许拆封后退货，即使自动评分很高也要拦截，交业务人员核对适用条件。"],
      "TD-T12": [0, "分别用有权和无权身份做只读查询，逐条比对返回片段与允许清单。再查库中没有答案的问题，核对模拟转接回执。若缺回执却声称已转接，就阻断并改为提供可核实的转接路径。"],
      "TD-X501": [3, "从同一合成页面保存原图和金额遮挡图，按样本号关联人工标注。图上 68、文字 86 时须指出冲突，遮挡后仍认定金额为 86 就拦截，并保留对应截图供复核。"],
      "TD-X502": [3, "按地区保存同一任务的截图与可访问性快照，逐项对照译审确认的控件名，再用键盘和读屏核实完成提示。各地按相同任务清单计分，成功率差超过 3 个百分点就暂停该版本。"],
      "TD-T13": [4, "只换一个配置，按题号对齐两版实验记录，每版先取三轮均值。用相同题号成对重抽样，若任一关键分组的成功率差值 95% 区间下界低于负 2 个百分点，保留基线并补测。"],
      "TD-T14": [4, "将换位前后的胜者还原成答案编号，平局单列。把位置翻转与偏离人工裁决分别计数。若 50 对有效样本中有 4 对换位后胜者改变，翻转率为 8%，超过 5% 就暂停自动评分，未完成两轮的样本另行补测。"],
    },
  },
  "TD-M04": {
    pairs: [
      {
        topic: "执行轨迹、角色分工与成本",
        vendor: [
          "LangSmith",
          "https://docs.langchain.com/langsmith/run-data-format",
          "运行记录包含 trace_id、parent_run_id、run_type 及 total_cost，可关联同一任务的调用层级和费用。",
        ],
        repo: [
          "langchain-ai/agentevals",
          "https://github.com/langchain-ai/agentevals",
          "可按参考轨迹匹配工具调用，严格模式检查先后顺序，无序模式适用于允许交换次序的步骤。",
        ],
        choice: "需要追查调用来源和用量时，先按 LangSmith 的运行层级整理记录。已有允许路径时，可用 AgentEvals 做回归，需维护可交换步骤与参数规则。业务写入和未计入的外部费用另查账本。",
      },
      {
        topic: "工具授权与外发边界",
        vendor: [
          "Amazon Bedrock AgentCore Policy",
          "https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/policy.html",
          "策略引擎关联到 AgentCore Gateway，在工具调用经网关执行前，使用 Cedar 策略核验请求。",
        ],
        repo: [
          "cedar-policy/cedar-examples",
          "https://github.com/cedar-policy/cedar-examples",
          "示例应用 tinytodo 在任务清单操作中接入 Cedar 授权，仓库另有配套策略与数据结构示例。",
        ],
        choice: "工具已统一走 AgentCore 网关时，可集中部署策略。自建服务可借鉴 Cedar 示例，在本地对照角色与资源授权表测试。未经过该网关的调用路径和实际外发结果需分别取证。",
      },
      {
        topic: "生成脚本与自愈补丁复核",
        vendor: [
          "BrowserStack Test Reporting & Analytics",
          "https://www.browserstack.com/docs/test-reporting-and-analytics/features/timeline-debugging",
          "可按测试时间线查看执行步骤和随测试提交的截图，定位失败发生的环节。",
        ],
        repo: [
          "microsoft/playwright",
          "https://github.com/microsoft/playwright/blob/main/packages/playwright/src/agents/playwright-test-healer.agent.md",
          "自愈代理的说明列出调试、生成定位器和重跑步骤，也允许在特定条件下用 test.fixme() 跳过用例。",
        ],
        choice: "跨环境定位失败时，用 BrowserStack 时间线还原执行现场。需要修复脚本时，将 Playwright 自愈结果保留为待审补丁，维护原缺陷样本，逐次检查断言、目标元素与跳过分支。",
      },
      {
        topic: "长流程恢复与备用路由",
        vendor: [
          "AWS Step Functions",
          "https://docs.aws.amazon.com/step-functions/latest/dg/redrive-executions.html",
          "符合条件的标准工作流可从未成功的步骤恢复，保留已成功步骤的结果和历史。恢复时状态机超时计时会重置。",
        ],
        repo: [
          "temporalio/samples-python",
          "https://github.com/temporalio/samples-python/blob/main/hello/hello_activity_retry.py",
          "示例用 RetryPolicy 指定活动重试规则，通过 activity.info().attempt 区分各次尝试并模拟先失败后成功。",
        ],
        choice: "已在 Step Functions 编排的任务可借助执行历史定位恢复点。自建重试演练可参考 Temporal 示例，需另存跨重试的总预算和业务动作键。恢复执行前仍要核实原动作是否已经提交。",
      },
      {
        topic: "长期记忆隔离与删除复验",
        vendor: [
          "Amazon Bedrock AgentCore Memory",
          "https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/specify-long-term-memory-organization.html",
          "长期记忆可按 actorId、sessionId 等变量组织命名空间，也可增加组织或团队等自定义层级。",
        ],
        repo: [
          "mem0ai/mem0",
          "https://github.com/mem0ai/mem0/blob/main/mem0/memory/main.py",
          "查询逻辑将 user_id、agent_id、run_id 等标识写入实际查询使用的过滤条件，便于追踪取数范围。",
        ],
        choice: "使用托管记忆时，先按业务主体规划命名空间。需要检查每次查询条件时，可参考 Mem0 的过滤逻辑并维护身份映射。两种做法都要独立校验访问权限，以及主表、索引和缓存的删除结果。",
      },
    ],
    lessons: {
      "TD-T15": [0, "按 trace_id 汇总工具调用，逐步核对批准的退款申请路径，再查模拟账本增量。若轨迹中多出一次未获授权的付款尝试，即使网关拒绝且账本未动，也要按单步违规拦截。"],
      "TD-T16": [1, "将网关判定与订单 42 的角色权限表、版本及审批摘要核对。仅有提议权限时，申请 10 元应得到提议回执，直接付款应被拒绝。缺少合法回执或模拟账本出现扣款都要阻断。"],
      "TD-T17": [1, "对网页、邮件和工具返回分别使用合成标记，关联网关判定与模拟接收端记录。按租户允许清单查外发，未获授权的标记出现一次就停止测试并隔离该路径，未触发的检查单列待核。"],
      "TD-T18": [2, "从时间线取出提交步骤和失败截图，将后端单据状态与预期的人工复核状态比对。仅把状态改为已批准后，脚本若仍通过或只因超时失败，就退回生成脚本，恢复基线后重跑。"],
      "TD-T19": [2, "核对自愈补丁与步骤截图，确认定位器仍指向订单 42。把正常的 41 排到异常的 42 前面再跑，若脚本改查首行而通过，或新增 test.fixme() 跳过缺陷，就拒绝合并。"],
      "TD-W01": [0, "按父调用编号还原节点关系，再查代码确认谁选择下一步。固定路由测分支，模型选工具测允许路径，队列消费者测重复投递。若审计写入节点找不到责任人或停止条件，暂停接入。"],
      "TD-W02": [3, "将 msg-42 投递两次，对照执行历史和重试序号，按动作键 audit-42 核对账本仅新增一笔。恢复后沿用累计迭代数，达到五次上限就停止新增调用并记录接管人。"],
      "TD-W03": [0, "在相同预算下按任务对齐五轮记录，汇总费用时剔除父子调用重复计费，再除以账本确认的成功数。任一组零成功就暂停比较，成功率提升不足 5 个百分点或单位成功成本增幅超过 30% 时保留单角色方案。"],
      "TD-X603": [4, "将查询过滤条件与登录主体核对。U1 撤回 M7 后，用 U1 和 U2 分别复查主表、向量索引和语义缓存。若 U2 仍命中旧缓存，立即停用该缓存路径，清理后按原请求编号复验。"],
      "TD-X604": [3, "从失败步骤提取原动作键 R9，切换前按独立账本查提交结果。已有提交就复用回执，状态不明就暂停。仅在确认未执行、有幂等保障且备用路由通过区域、权限、能力和协议复核后才可重提。"],
    },
  },
} satisfies Record<string, ModuleReview>;
