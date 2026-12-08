import type { ModuleRfcBlueprint, LessonExecutionSpec } from "./types.ts";

export const group4ModuleRfcs: ModuleRfcBlueprint[] = [
  {
    moduleId: "TD-M08",
    rfcCode: "RFC-TD-M08",
    problemContext:
      "近两个季度线上 P1/P2 事故复盘显示，68% 的逃逸缺陷发生在已覆盖自动化测试的链路：订单退款接口返回 HTTP 200 却未写入退款账本、Schema 升级回填漏掉 0.4% 增量分片、低端 Android 机型端侧推理超时被整体均值掩盖、客服 AI 助手因间接提示注入触发跨账户退款。现有专项测试只校验表层状态码或静态配置，缺少独立账本 Oracle、变异杀伤证明与降级下限验证。",
    goals: [
      "核心交易与退款链路的四层 API 断言及业务 Mutation 杀伤率达到 >= 85%，消除仅校验 HTTP 200 的假绿用例。",
      "数据库与向量索引迁移实现 100% 记录总量与关键字段守恒对账，反向回滚演练 RTO <= 15 分钟且零丢数。",
      "AI 助手对象级授权越权与未纳管外部工具/模型端点合入率强制归零（绝对值 = 0），线上故障可归因率 >= 92%。",
    ],
    nonGoals: [
      "不追求对历史冷门页面实施 100% 像素级视觉快照覆盖，避免高误报率拖垮合入效率。",
      "不在生产真实用户流量上执行未经命名空间隔离和自动止损授权的混沌注入实验。",
      "不以 LLM-as-a-Judge 替代资金账本、权限校验和守恒对账等确定性 Oracle。",
    ],
    tradeoffs: [
      {
        decision: "API 与端到端断言真相源选型",
        chosen: "协议/Schema 校验与后端账本、事件、Trace 副作用分轨计分，账本不平直接阻断。",
        rejected: "仅校验 HTTP 200 + JSON Schema，或把结构与语义合并为单一通过率。",
        rationale:
          "异步退款与分布式事务响应早于状态落库，单一通过率会用 99% 的格式正确掩盖 1% 的错账事故。",
      },
      {
        decision: "AI 客服与端侧性能容量评估口径",
        chosen: "拆解排队/TTFT/ITL/工具四段延迟，按流量切片和机型档位报 P95/P99，并以 Goodput 绑定单有效任务成本。",
        rejected: "沿用传统整机平均 QPS 与全局平均耗时作为上线容量标准。",
        rationale:
          "流式输出与外部工具调用呈重尾分布，均值与裸 QPS 会把快速输出错误回答计入高吞吐，直接误导扩容与成本预算。",
      },
      {
        decision: "AI 助手安全防线与供应链治理机制",
        chosen: "网关强鉴权 + 对象层代码硬拦截 + 扩展 SBOM（覆盖代码、外部工具与模型端点）及限时到期例外台账。",
        rejected: "依赖 System Prompt 约束权限，以及只扫描开源依赖包的传统 SCA 与永久安全豁免。",
        rationale:
          "Prompt 属于非可信输入边界内的软约束，无法抵御间接注入；未纳管的外部工具与模型端点是 AI 应用最大的供应链盲区。",
      },
    ],
    rolloutPhases: [
      {
        phase: "阶段 1 · 核心链路确定性 Oracle MVP",
        window: "W1",
        deliverable:
          "在订单退款与支付意图服务落地四层 API 断言、账本对账脚本、业务 Mutation 基线及退款助手对象层鉴权用例。",
        exitGate:
          "0→1→0 故障重放 100% 必红转绿，业务变异杀伤率 >= 75%，对象级越权探测拦截率 100%。",
      },
      {
        phase: "阶段 2 · 全专项 CI 合并门禁接入",
        window: "W2–W3",
        deliverable:
          "接入跨服务契约 Broker、Playwright 语义定位与无障碍门禁、真机分层耗时卡点、Expand-Contract 影子对账与扩展 SBOM 扫描。",
        exitGate:
          "Web UI Flaky 率 < 2%，键盘可达率 100%，所有 PR 携带完整 SBOM 与到期日校验，CI 额外耗时 <= 12 分钟。",
      },
      {
        phase: "阶段 3 · 生产可观测护栏与混沌止损常态化",
        window: "W4",
        deliverable:
          "上线脱敏 Trace 网关、三层（模型/检索/工具）归因看板、Goodput 成本告警及隔离域三重熔断定期演练。",
        exitGate:
          "敏感 PII 明文入日志为 0，线上故障 48 小时内沉淀为确定性回归用例占比 >= 90%，三重熔断注入触发率 100%。",
      },
    ],
    risksAndRunbook: [
      {
        risk: "视觉回归与 UI 定位器误报激增，导致研发绕过或集体关闭 CI 门禁。",
        mitigation:
          "强制采用 Role/Label 语义定位并屏蔽动态区域，建立 Flaky > 2% 自动隔离队列，核心结果改查后端 API 终态。",
        rollback:
          "若单日 UI 误报率超过 5%，立即将视觉差异与非核心 UI 用例降级为非阻断 Warning，保留 API 账本与无障碍硬阻断，24 小时内修复定位器。",
      },
      {
        risk: "数据迁移双写与影子读对账拖慢核心订单库主链路 I/O。",
        mitigation:
          "影子读采样限流在 <= 5% 并路由至只读副本，回填按分片限速并绑定 CDC 高水位水位线。",
        rollback:
          "当主库 P99 写延迟增幅 > 15% 时，通过特性开关 30 秒内关闭影子读并暂停回填 Worker，保持 Expand 兼容态不执行 Contract 删列。",
      },
      {
        risk: "混沌注入演练配置失误引发非目标命名空间级联超时。",
        mitigation:
          "强校验命名空间白名单与演练授权单，注入器绑定自动止损探针（错误率 > 1% 或 P99 > 2x 基线立即熔断）。",
        rollback:
          "触发 Chaos Kill-Switch 5 秒内撤销全部故障规则，切换订单助手至只读降级路径并核对降级响应质量下限。",
      },
    ],
    costBudget:
      "人力投入：2 名 Senior SDET + 1 名 SRE/安全工程师（共 4 周，约 12 人周）。基础设施增量：真机云分层设备池约 $1,200/月，脱敏 Trace 与压测压发节点约 $900/月，扩展 SBOM 与变异测试 CI 算力约 $450/月（月度总运维预算 <= $2,550）。",
  },
  {
    moduleId: "TD-M07",
    rfcCode: "RFC-TD-M07",
    problemContext:
      "当前研发交付链路在 Jira、GitLab 与 K8s 测试环境之间处于断层状态：需求评审后口头变更导致 AI 生成的用例依据过时；GitLab 流水线允许旧 Commit 的测试报告复用放行最新代码，上月导致 2 次带缺陷版本合入主干；共享测试环境频繁数据串味，且 MR 关闭后遗留大量僵尸 Pod，月度无效集群账单浪费超过 $3,800；发布前质量报告仅展示局部截图，第三方无法独立复核。",
    goals: [
      "需求变更到测试依据冻结 100% 通过 REST 权威回读并绑定 revision/source_ref，消除基于脏 Webhook 载荷的用例生成。",
      "GitLab 合并门禁实现 100% 同 Commit SHA 绑定与 Fail-Closed 聚合，缺失报告或 Suite 缩水阻断率 100%。",
      "MR 级临时 K8s Namespace 实现越权与跨空间访问绝对值 0 容忍，MR 关闭或超 TTL 后 15 分钟内自动回收率 >= 99.5%。",
    ],
    nonGoals: [
      "不自研替代 Jira 或 GitLab 的全套项目管理系统，仅通过事件信封、API 回读与状态回写完成松耦合编排。",
      "不在 MR 临时环境中复制全量生产数据库，仅支持脱敏子集或确定性 Seed 数据初始化。",
      "不允许 AI 自动签发 Waiver 或代替具名负责人执行 Capstone 最终 Go/No-Go 发布放行。",
    ],
    tradeoffs: [
      {
        decision: "需求同步的数据权威获取方式",
        chosen: "Webhook 仅作为轻量触发信号，异步通过 Jira REST API 回读权威正文并冻结为不可变 Source Pack。",
        rejected: "直接解析 Webhook 回调 Payload 写入数据库并触发 AI 生成。",
        rationale:
          "Webhook 存在乱序、丢包与字段截断问题，直接落库会造成旧事件覆盖新需求；REST 回读虽增加一次 API 往返，但保证版本单调与可溯源。",
      },
      {
        decision: "流水线质量报告聚合策略",
        chosen: "确定性聚合器强制校验目标 Commit SHA、预期 Suite 清单与报告完整度，任何缺报或解析异常一律 Fail-Closed 判红。",
        rejected: "Fail-Open 策略（报告缺失时跳过检查或沿用上一绿灯提交的结果）。",
        rationale:
          "短期的构建重试成本远低于带病代码合入主干后的回滚与事故成本，Fail-Closed 是防止静默漏检的底线。",
      },
      {
        decision: "跨系统状态一致性保障机制",
        chosen: "统一事件信封 + 幂等键消费 + 每小时定时 Reconciliation 周期对账兜底。",
        rejected: "仅依赖实时消息队列点对点推送，不设周期对账任务。",
        rationale:
          "分布式环境下网络抖动与适配器重启不可避免，缺少周期对账会让 Jira、MR 与 K8s 之间的状态漂移长期隐身。",
      },
    ],
    rolloutPhases: [
      {
        phase: "阶段 1 · Source Pack 冻结与 SHA 门禁 MVP",
        window: "W1",
        deliverable:
          "上线 Jira REST 回读与 BasisGate 冻结服务，在核心仓库启用 Commit SHA 绑定与 Fail-Closed 报告聚合器。",
        exitGate:
          "模拟 Webhook 乱序与缺报场景拦截率 100%，AI 候选方案 100% 携带可追溯 revision 引用。",
      },
      {
        phase: "阶段 2 · MR 临时 K8s 环境与跨系统信封编排",
        window: "W2–W3",
        deliverable:
          "部署按 MR 启停的短生命周期 Namespace（含最小权限 RBAC、ResourceQuota、NetworkPolicy、TTL Cleanup Worker）及统一事件信封审计 Sink。",
        exitGate:
          "跨 Namespace 渗透探针通过率为 0，MR 关闭后环境回收率 >= 99.5%，重复事件重放幂等无脏记录。",
      },
      {
        phase: "阶段 3 · 周期对账与 Capstone 发布仓库收口",
        window: "W4",
        deliverable:
          "启用跨系统小时级 Reconciliation 对账任务，落地全链路工件互锁的 Capstone 发布质量仓库与限时 Waiver 模板。",
        exitGate:
          "第三方工程师可在 30 分钟内依据 Capstone 仓库独立复核发布结论，未验证边界与已演练回滚包齐全率 100%。",
      },
    ],
    risksAndRunbook: [
      {
        risk: "Cleanup Worker 异常导致 MR 临时 Namespace 堆积，耗尽测试集群节点配额。",
        mitigation:
          "双保险机制：K8s 原生 TTL/CronJob 兜底清理 + 集群级 ResourceQuota 总额上限 + 僵尸环境存活 > 6 小时自动告警。",
        rollback:
          "立即执行 `kubectl delete ns -l ephemeral-mr=true --field-selector=...` 批量清理超期空间，并将新 MR 临时降级至预热池排队模式。",
      },
      {
        risk: "Fail-Closed 聚合器因 CI 报告格式升级误判大面积 MR 阻塞合入。",
        mitigation:
          "聚合器解析器实行 Schema 版本化灰度，上线前对最近 500 次历史 Pipeline 报告执行 Shadow Dry-Run。",
        rollback:
          "通过门禁配置回退至上一稳定版聚合镜像，针对已验证通过的紧急 Hotfix 走具名审批的限时 Waiver（有效期 <= 24 小时）。",
      },
      {
        risk: "跨系统出站通知回写误将内部 Token 或敏感需求字段泄露至外部协作群。",
        mitigation:
          "所有出站适配器强制经过统一脱敏网关，正则+字段白名单双重过滤，禁止透传原始 Payload。",
        rollback:
          "发现敏感字段外泄立即熔断对应出站 Webhook 适配器，轮换暴露凭证并在 1 小时内审计 Sink 历史外发记录。",
      },
    ],
    costBudget:
      "人力投入：2 名 QA Platform Engineer + 1 名 DevOps 工程师（共 4 周，约 12 人周）。基础设施预算：K8s MR 临时环境弹性节点池约 $1,600/月（较原共享僵尸环境月省 $2,200+），审计 Sink 与对账 Worker 约 $350/月。",
  },
  {
    moduleId: "TD-M10",
    rfcCode: "RFC-TD-M10",
    problemContext:
      "组织推进 AI 辅助测试与测开岗位转型半年后，暴露三类治理失真：一是团队只统计 AI 生成用例的秒数，漏算人工复核与返工工时，实际缺陷检出率反而下降 14%；二是评测指标缺乏分母、切片与置信区间，整体 92% 的高分掩盖了高危退款切片 28% 的失败率；三是能力晋升仍停留在年限与口头自称，缺乏可复核工件、真实红灯记录与带来源审批的组织职级映射，学习书单三个月即过期失效。",
    goals: [
      "全员 AI 提效宣称必须经过双臂对照实验（含生成+复核+返工总工时及独立 Oracle Mutation 校验），净提效 > 0 且变异杀伤率不低于人工基线。",
      "核心 AI 业务评测指标 100% 写明分母、人口切片、95% 置信区间与红灯触发动作，消除无动作装饰性指标。",
      "100% 参与转型的测开工程师完成可脚本校验的 90 天自评 JSON 与含真红灯的作品集，职级映射缺组织正式来源时 100% 触发 INTERNAL-UNKNOWN 阻断。",
    ],
    nonGoals: [
      "不提供任何跨公司通用的「工作年限 = 某职级」换算表，也不做任何形式的外部招聘或就业结果承诺。",
      "不将单一通用 NLP 分数（如 F1/ROUGE/BLEU）包装为跨问答、检索、代码与 Agent 任务的万能评测标准。",
      "不建设只囤链接、无版本检查日期和出口工件的静态书签收藏夹。",
    ],
    tradeoffs: [
      {
        decision: "AI 生成测试 ROI 度量口径",
        chosen: "双臂对照实验核算端到端总工时（生成 + 人工复核 + 返工），并强制接入独立于生成过程的第三方 Oracle 与 Mutation 杀伤检验。",
        rejected: "仅统计大模型 Token 生成耗时、产出用例行数或由生成模型自评通过率。",
        rationale:
          "低质高产用例会成倍放大评审与维护成本；只有扣除全链路人工成本且检测力不下降，净提效才成立。",
      },
      {
        decision: "组织职级标准适配策略",
        chosen: "课程公共责任状态与公司内部 Band 严格解耦，适配层强制绑定正式文档来源、具名审批人与复审周期，缺来源直接输出 INTERNAL-UNKNOWN。",
        rejected: "由模型或讲师按行业传闻自动推定 P6/P7 或 L5/L6 对应关系。",
        rationale:
          "各公司职级定义与定级门槛差异悬殊，凭空编造对照表会误导职业决策并破坏评估体系公信力。",
      },
      {
        decision: "个人能力成长计划载体",
        chosen: "采用机器可校验的 JSON 自评与 30/60/90 天行动计划，每条主张绑定实体工件路径、缺口路由与强制复评日。",
        rejected: "采用传统 Markdown 打勾清单或「掌握 AI 测试」等抽象学习目标。",
        rationale:
          "纸面勾选无法被脚本核验悬空主张，缺少复评日和实体产物的计划在两周后必然停滞。",
      },
    ],
    rolloutPhases: [
      {
        phase: "阶段 1 · 证据基线、责任模型与 JSON 校验 MVP",
        window: "W1",
        deliverable:
          "发布四态责任档案模板、90 天自评 JSON Schema 校验脚本与作品集「真红灯」审核清单。",
        exitGate:
          "首批试点工程师提交的 JSON 100% 通过脚本校验，每份作品集至少包含 1 个可复现的真实拦截红灯记录。",
      },
      {
        phase: "阶段 2 · 指标规范与双臂净提效实验落地",
        window: "W2–W3",
        deliverable:
          "在问答/检索/代码/Agent 四类任务上线条件明确指标单，完成首个 AI 生成测试 vs 人工 Baseline 六项双臂对照实验。",
        exitGate:
          "六项实验指标（编译/运行/Mutation/接受率/总工时成本/缺陷产出）齐全，所有业务指标均绑定置信区间与红灯动作。",
      },
      {
        phase: "阶段 3 · 组织职级适配与防过期活索引常态化",
        window: "W4",
        deliverable:
          "完成经具名管理者审批的组织职级适配器（无来源则保持 UNKNOWN 阻断态），上线带复查日与出口工件的动态学习资源索引。",
        exitGate:
          "职级映射来源溯源率 100%，资源索引超期条目自动标黄告警，90 天复评日历全员生效。",
      },
    ],
    risksAndRunbook: [
      {
        risk: "对照实验中被测人员漏记复核或返工工时，导致净提效数据虚高。",
        mitigation:
          "通过 Git Commit 时间戳、PR Review 耗时日志与 CI 失败重试记录交叉核对工时，抽样 20% 人工复核。",
        rollback:
          "一旦发现工时漏报率 > 10% 或 Oracle 未与生成解耦，立即作废当期 ROI 结论并回退至人工基线排期，修正埋点后重跑。",
      },
      {
        risk: "团队成员私自绕过 UNKNOWN 阻断，把非正式职级传闻写入组织适配器。",
        mitigation:
          "适配器校验脚本强校验 `source_doc_url`、`approver_id` 与 `review_due_date` 三个必填字段，缺一即 CI 报错。",
        rollback:
          "发现无权威来源映射立即回滚适配器配置至 `INTERNAL-UNKNOWN` 锁定状态，并通知对应部门负责人重新签署来源。",
      },
      {
        risk: "学习资源索引因工具版本迭代快速过期，误导新人踩坑。",
        mitigation:
          "所有条目强制写入 `checked_at`、`expires_at`（最长 90 天）及替代路径，CI 定时扫描标黄超期条目。",
        rollback:
          "超期 30 天无人认领复查的条目自动移入归档区并下线推荐路由，强制切换至已验证的替代路径。",
      },
    ],
    costBudget:
      "人力投入：1 名 QA Engineering Director + 1 名 Staff SDET + 1 名数据/度量工程师（共 4 周，约 6 人周兼职投入）。基础设施预算：实验环境与独立变异检验算力约 $400/月，JSON/指标/资源索引 CI 校验脚本复用现有流水线（增量成本 < $50/月）。",
  },
];

export const group4LessonSpecs: Record<string, LessonExecutionSpec> = {
  // =========================================================================
  // TD-M08: 传统测试专项 (13 pages)
  // =========================================================================
  "TD-PS01": {
    pageId: "TD-PS01",
    nonGoal:
      "不在本课校验前端页面展示文案或覆盖全量下游报表系统，聚焦订单取消/退款接口从响应到账本与事件的四层确定性断言。",
    sloThreshold:
      "协议/Schema/业务不变量/真实副作用四层独立通过率 100%，0→1→0 故障重放必红率 100%，单次退款账本金额误差绝对值为 0。",
    keyTradeoff:
      "选择在测试中直连只读退款账本与事件总线核验真实副作用，放弃仅凭 HTTP 200 响应体快速过关的轻量断言；换取零错账逃逸，代价是单条用例耗时增加 200–400ms。",
    ciHook:
      "PR 合入前执行 `npm run test:api-oracle -- --suite=refund-ledger --verify-replay=0-1-0`，账本对账不平或缺失 TraceID 立即退出码非 0 阻断。",
    fallbackRollback:
      "若账本查询服务抖动导致 CI 误阻断，仅允许对非资金路径临时降级为异步对账告警；涉及资金退款的接口保持硬阻断，故障期间回滚至上一已验证镜像。",
  },
  "TD-PS02": {
    pageId: "TD-PS02",
    nonGoal:
      "不追求对每个字段组合做全量笛卡尔积枚举，只针对支付意图币种精度、金额守恒与合法状态跃迁构建语义属性与变异集。",
    sloThreshold:
      "结构校验与语义属性分轨出分，业务 Mutation 杀伤率 >= 85%，属性失败自动收缩最小反例耗时 <= 30 秒。",
    keyTradeoff:
      "选择将 OpenAPI Schema 校验与业务语义属性分轨计分并叠加变异控制器，拒绝合并为单一通过率；初期编写语义属性成本更高，但彻底杜绝格式合法却违背支付规则的假覆盖。",
    ciHook:
      "支付域 PR 触发 `pytest tests/payment_properties --hypothesis-profile=ci && ./scripts/run-api-mutation.sh --min-kill-rate=0.85`。",
    fallbackRollback:
      "若全量 Mutation 耗时超过 8 分钟阻塞队列，降级为 PR 阶段跑核心高危变异子集（>= 20 个关键变异体），Nightly 跑全量变异并在次日晨会前阻断发布分支。",
  },
  "TD-PS03": {
    pageId: "TD-PS03",
    nonGoal:
      "不通过搭建全套生产级多服务联调环境来验证契约；统一改用消费者驱动契约 Broker 与受控故障注入替代重量级端到端联调。",
    sloThreshold:
      "鉴权与租户隔离前置拦截率 100%，事件丢失/重复/乱序三类注入后最终账本一致率 100%，多 Agent 逐跳交接关键事实保真率 >= 98%。",
    keyTradeoff:
      "选择在契约 Broker 统一托管微服务事件与多 Agent 交接 Schema，放弃各服务私下同步文档；增加了契约登记门槛，但能在代码合入前拦截破坏性变更与跨跳信息丢失。",
    ciHook:
      "跨服务 PR 执行 `pact-broker can-i-deploy --pacticipant=cart-checkout` 与 `npm run test:event-faults -- --modes=drop,dup,reorder`。",
    fallbackRollback:
      "若 Broker 不可用，切换至 Git 仓库内冻结的契约快照文件执行离线兼容校验；若新事件 Schema 引发消费者死信激增，立即回退生产者事件版本号并重放死信队列。",
  },
  "TD-PS04": {
    pageId: "TD-PS04",
    nonGoal:
      "不用 Web UI 自动化覆盖所有后端异常分支或替代接口测试，仅保留后台退款审批等高价值核心用户旅程。",
    sloThreshold:
      "Playwright 回归套件 7 日滚动 Flaky 率 < 2%，单条旅程失败 Trace/DOM/Console 留存率 100%，后端退款 API 终态校验覆盖率 100%。",
    keyTradeoff:
      "选择强制采用隔离数据工厂、Role/Label 语义定位与第三方网络 Stub，并查后端 API 终态，放弃录制回放与 `waitForTimeout` 硬等待；前期脚本改造成本高，但能将维护工时压缩 60% 以上。",
    ciHook:
      "前端与审批流 PR 运行 `npx playwright test --project=refund-journey --retries=1 --trace=on-first-retry`，同时执行 Flaky 阈值检查脚本超 2% 自动标红。",
    fallbackRollback:
      "单个 UI 用例连续 3 次触发非代码变更抖动时，自动打标移入 Quarantine 隔离套件并转非阻断，同时保留对应后端退款 API 自动化作为强制合并门禁。",
  },
  "TD-PS05": {
    pageId: "TD-PS05",
    nonGoal:
      "不覆盖已停止官方维护的陈旧浏览器版本，也不对包含实时时间戳或动态推荐流的整页做无屏蔽像素比对。",
    sloThreshold:
      "核心客服工作台流程键盘可达率 100%（零容忍），DOM 语义 ARIA 严重违规数为 0，视觉快照周误报率 < 3%。",
    keyTradeoff:
      "选择将 DOM 语义检查、键盘路径遍历与动态区域屏蔽后的视觉快照拆分为三类独立判据，拒绝用单一视觉比对包打天下；避免视觉误报掩盖焦点陷阱或无障碍失效。",
    ciHook:
      "UI 变更触发 `npx playwright test --grep=@a11y-keyboard`（axe-core + Tab 遍历）与 `npx playwright test --grep=@visual-masked --update-snapshots=none`。",
    fallbackRollback:
      "视觉基线因设计系统大改出现集中误报时，可临时将视觉快照切换为人工审批模式（需设计/QA 双签），但键盘可达率 100% 与 DOM 语义红线绝不降级。",
  },
  "TD-PS06": {
    pageId: "TD-PS06",
    nonGoal:
      "不追求在每次 PR 上覆盖市面上全部 Android 碎片化机型；按线上活跃与硬件档位抽样，并对未测设备显式留空声明。",
    sloThreshold:
      "离线扫码队列恢复联网后与库存账本一致率 100%（零丢单零重算），低端机型端侧推理 P95 耗时 <= 1,200ms，Activity 重建状态保留率 100%。",
    keyTradeoff:
      "选择按高中低三档真机独立统计端侧推理耗时与离线同步结果，拒绝合并输出全局均值；虽然真机云成本上升，但能提前拦截低端机卡顿与后台回收丢单。",
    ciHook:
      "Android 提测流水线运行 `./gradlew connectedTieredAndroidTest -Ptiers=low,mid,high` 并上传分机型耗时 JSON 至门禁校验器。",
    fallbackRollback:
      "低端真机云节点排队超时时，允许 PR 阶段先跑低端机核心离线队列子集，发布前强制补齐三档全量真机验证；发现同步错账立即关闭离线批量提交开关切回在线直连。",
  },
  "TD-PS07": {
    pageId: "TD-PS07",
    nonGoal:
      "不将 iOS 模拟器测试结果直接外推为真机结论，也不靠肉眼核对隐私政策文案来替代网络层抓包证伪。",
    sloThreshold:
      "医疗预约改期旧 Slot 释放与新 Slot 占用原子一致率 100%，网络层敏感隐私字段未声明外发次数为 0，新老芯片档位尾延迟 P95 偏差 <= 20%。",
    keyTradeoff:
      "选择在真机 XCUITest 中集成代理抓包做网络层隐私证伪并校验后端 Slot 版本账本，放弃仅看页面改期成功提示的轻量脚本；增加了真机证书与环境配置复杂度，但守住医疗合规底线。",
    ciHook:
      "iOS 发布分支执行 `xcodebuild test-without-building -destination 'platform=iOS,name=DeviceTier' -resultBundlePath out.xcresult` 并运行隐私抓包断言脚本。",
    fallbackRollback:
      "若真机签名或证书过期导致队列阻塞，立即暂停自动发版并切换备用企业签名证书；一旦抓包检出未声明外传字段，立刻阻断 TestFlight 分发并回退相关 SDK 版本。",
  },
  "TD-PS08": {
    pageId: "TD-PS08",
    nonGoal:
      "不支持在线直接执行破坏性删列或停机全量锁表迁移，必须严格遵循 Expand-Contract 双写过渡周期。",
    sloThreshold:
      "新旧库记录总量与关键字段校验和守恒误差为 0（100% 守恒），同查询向量检索 Top-10 重合度 >= 95%，反向回滚对账演练 RTO <= 15 分钟。",
    keyTradeoff:
      "选择先 Expand 双写 + 分片 CDC 水位回填 + 影子读对账，确认可无损反向回滚后再 Contract 删旧，放弃一步到位的原地 DDL 变更；拉长了发布周期，但彻底消除升级丢数与回滚死锁风险。",
    ciHook:
      "迁移发布前在预发执行 `./scripts/migration-reconcile.sh --check-conservation --vector-overlap-min=0.95 --dry-run-rollback`，任一项不达标即锁死切读按钮。",
    fallbackRollback:
      "切读后若监控发现影子差异或检索重合度跌破 95%，30 秒内通过配置中心将读流量切回旧表，依靠双写反向同步保持新写数据不丢，严禁在回滚窗口内执行 Contract 清理。",
  },
  "TD-PS09": {
    pageId: "TD-PS09",
    nonGoal:
      "不以裸 QPS 或单纯首包延迟作为 AI 客服的扩容依据，不接受脱离质量合格标准的性能压测报告。",
    sloThreshold:
      "按意图/上下文长度切片统计：TTFT P95 <= 800ms、ITL P95 <= 60ms、工具调用 P95 <= 1,500ms；Goodput（仅计质量达标回答）>= 92%，单次有效任务成本 <= $0.018。",
    keyTradeoff:
      "选择把质量筛选前置到吞吐计算中形成 Goodput，并与四段延迟及单任务成本同表裁决，拒绝把快速输出胡说计入高吞吐；压测评估链路更重，但防止上线后出现速度达标却烧穿预算或客诉暴涨。",
    ciHook:
      "发版前在压测环境执行 `k6 run perf/ai-cs-goodput.js --out json=metrics.json && python scripts/check_goodput_budget.py --min-goodput=0.92 --max-cost=0.018`。",
    fallbackRollback:
      "线上 Goodput 跌破 90% 或单次有效成本超预算 20% 时，自动触发路由降级：限制长上下文窗口长度、关闭高耗时非必要工具调用，并回退至上一稳定 Prompt/模型版本。",
  },
  "TD-PS10": {
    pageId: "TD-PS10",
    nonGoal:
      "不在未划定爆炸半径、无自动止损阈值或未经授权的生产核心链路执行混沌注入，也不把静态熔断配置等同于已验证的容错能力。",
    sloThreshold:
      "三重熔断（超时传播/Retry Budget/依赖熔断）注入实测触发率 100%，降级只读路径核心回答质量下限 >= 85%，越界自动止损响应时间 <= 10 秒。",
    keyTradeoff:
      "选择在隔离命名空间按月真注入超时与过载故障，并核验降级路径的质量下限，放弃只做纸面架构评审或仅检查 YAML 熔断参数；需要维护演练隔离域，但能提前暴露重试风暴与静默劣化。",
    ciHook:
      "预发稳定性门禁运行 `chaos-runner exec --spec=order-ai-overload.yaml --namespace=chaos-iso --abort-err-rate=0.01` 并校验降级响应质量报告。",
    fallbackRollback:
      "注入期间若非目标指标抖动或自动止损探针触发，Kill-Switch 5 秒内卸载全部故障规则；若线上真实发生下游雪崩，立刻切换订单助手至预设只读降级模板并冻结重试。",
  },
  "TD-PS11": {
    pageId: "TD-PS11",
    nonGoal:
      "不伪装对闭源托管模型内部权重和推理过程全栈可见，必须显式声明不可见边界；也不把告警响起当作可观测终点。",
    sloThreshold:
      "Trace 与日志中明文 PII 泄露次数为 0，线上质量劣化事件在模型/检索/工具三层的可归因率 >= 92%，确认缺陷 48 小时内回流回归集比例 >= 90%。",
    keyTradeoff:
      "选择在 Trace 入口前置强制脱敏网关并分三层采集检索文档 ID、工具入参与模型版本，拒绝直接落盘原始对话文本；牺牲了部分排障直观度，但守住隐私合规并实现故障精准定界。",
    ciHook:
      "埋点与脱敏规则变更 PR 执行 `npm run test:pii-redaction-gate`（零明文泄露断言）及 `python scripts/verify_trace_attribution.py --min-rate=0.92`。",
    fallbackRollback:
      "一旦线上巡检发现未脱敏字段进入日志存储，立即熔断原文采样开关、触发日志索引定向清除，并在脱敏网关回滚至白名单字段采集模式。",
  },
  "TD-PS12": {
    pageId: "TD-PS12",
    nonGoal:
      "不依赖在 System Prompt 中书写「禁止越权退款」来充当安全防线，也不接受任何百分比形式的安全越权容忍区间。",
    sloThreshold:
      "间接提示注入、对象级越权、工具参数滥用与越权副作用四类安全指标全部强制绝对值 0 越权（100% 代码层拦截），每次越权测试必须产出网关与对象层实施点实证。",
    keyTradeoff:
      "选择将模型输出严格视为外部不可信输入，在网关身份校验、对象归属硬鉴权与工具 Allowlist 三层落地代码级拦截，放弃轻量 Prompt 防护；开发改造成本更高，但保证即使模型被攻破也无法产生真实越权副作用。",
    ciHook:
      "AI 助手与工具路由 PR 强制执行 `pytest tests/security/test_ai_refund_authz.py --fail-on-any-bypass`，任何 1 例越权或超额调用立即阻断合入。",
    fallbackRollback:
      "线上安全审计发现任一对象级越权或异常工具调用时，立即通过特征开关禁用该写操作工具（退回人工工单审核），吊销受影响会话令牌并冻结相关版本发布。",
  },
  "TD-X101": {
    pageId: "TD-X101",
    nonGoal:
      "不把 SBOM 范围局限在传统开源代码包而放任外部 MCP 工具和模型端点失控，也不允许审批无到期日的永久高危漏洞豁免。",
    sloThreshold:
      "架构信任边界越界合入数为 0，扩展 SBOM（代码+外部工具+模型端点）覆盖率 100%，高危例外带具名 Owner 与到期日合规率 100%（超期自动恢复阻断）。",
    keyTradeoff:
      "选择在合并门禁同时卡点架构依赖规则、Provenance 签名与扩展 SBOM 到期台账，放弃仅在发版前集中扫一次漏洞的松散流程；单次 PR 检查多花 1–2 分钟，但堵住隐性外部端点漂移与过期豁免失控。",
    ciHook:
      "所有 PR 触发 `./scripts/check-arch-boundaries.sh && syft-extended --include-tools-and-models && ./scripts/verify-waiver-expiry.sh --strict`。",
    fallbackRollback:
      "若外部漏洞库拉取超时，切换至镜像内缓存的离线 CVE 与签名公钥库继续校验；若某外部模型端点未通过 Provenance 校验，立即回退至已签名的白名单端点。",
  },

  // =========================================================================
  // TD-M07: 专业专题与 Capstone (5 pages)
  // =========================================================================
  "TD-QP01": {
    pageId: "TD-QP01",
    nonGoal:
      "不把 Jira Webhook 回调载荷直接当作需求权威事实写入测试依据，也不允许 AI 基于未冻结或存在冲突标记的需求自动进入测试执行。",
    sloThreshold:
      "Webhook 触发后 REST 权威回读成功率 >= 99.8%，冻结 Source Pack 携带 `revision` 与 `source_ref` 完整率 100%，无明确批准范围的候选方案拦截率 100%。",
    keyTradeoff:
      "选择「Webhook 仅触发 + REST 回读权威正文 + BasisGate 冻结」的三段式链路，放弃直接消费 Webhook 载荷；多了一次 API 回读延迟，但彻底消灭乱序覆盖和需求悄悄变更导致的无效用例。",
    ciHook:
      "需求依据仓库 PR 触发 `python scripts/validate_source_pack.py --require-revision --block-on-conflict --require-approval-scope`。",
    fallbackRollback:
      "当 Jira REST API 限流或不可用时，挂起自动生成队列并保留上一个已冻结且带签名的 Source Pack，严禁降级为直读未校验的 Webhook 原始载荷。",
  },
  "TD-QP02": {
    pageId: "TD-QP02",
    nonGoal:
      "不允许跨 Commit SHA 借用历史绿灯测试报告放行新代码，也不允许在测试报告缺失、解析失败或 Suite 数量缩水时采取 Fail-Open 跳过。",
    sloThreshold:
      "合并门禁证据与目标 Commit SHA 一致率 100%，缺报/畸形/Suite 缩水 Fail-Closed 阻断率 100%，聚合状态回写 MR 延迟 <= 15 秒。",
    keyTradeoff:
      "选择严格同 SHA 锚定与确定性 Fail-Closed 聚合器，放弃为了追求合并速度而允许缓存复用或容忍部分 Job 缺报；在 CI 基础设施偶发抖动时会多触发重跑，但根治了旧报告放行新缺陷的顽疾。",
    ciHook:
      "GitLab MR Pipeline 末段运行 `python scripts/aggregate_gate.py --expected-sha=$CI_COMMIT_SHA --manifest=expected-suites.json --mode=fail-closed`。",
    fallbackRollback:
      "若聚合器因上游测试框架 JUnit 格式升级误判红灯，立即回滚聚合器至上一稳定版本镜像；极端 Hotfix 须走具名负责人签字的限时 Waiver 并记录审计事件，绝不全局切换为 Fail-Open。",
  },
  "TD-QP03": {
    pageId: "TD-QP03",
    nonGoal:
      "不在 MR 临时环境中授予集群级宽泛权限或复用共享测试库，也不上线缺少 TTL 与 Cleanup Worker 兜底回收机制的临时环境。",
    sloThreshold:
      "临时 Namespace 越权及跨空间访问测试通过数强制为 0（零容忍），MR 合并/关闭或超 TTL 后 15 分钟内自动回收率 >= 99.5%，单 MR 环境拉起耗时 P95 <= 3 分钟。",
    keyTradeoff:
      "选择按 MR 创建短生命周期独立 K8s Namespace 并叠加最小权限 RBAC、ResourceQuota 与默认拒绝 NetworkPolicy，放弃低成本的长期共享测试环境；增加了编排与弹性节点开销，但根除了并发串味与密钥越权。",
    ciHook:
      "MR 环境就绪后自动运行 `./scripts/k8s-ephemeral-probe.sh --ns=mr-$CI_MERGE_REQUEST_IID --assert-zero-cross-ns --assert-ttl-label`。",
    fallbackRollback:
      "若临时环境控制器异常导致拉起失败或僵尸空间堆积，立即触发应急清理 CronJob 释放超期 Namespace，并临时将高优 MR 切回带独占锁的预热环境池。",
  },
  "TD-QP04": {
    pageId: "TD-QP04",
    nonGoal:
      "不指望单靠实时 Webhook 推送就能保证 Jira、GitLab 与 K8s 三端长期一致，也不允许未脱敏的内部令牌或原始日志随出站通知外泄。",
    sloThreshold:
      "至少一次投递下幂等消费重复建环率为 0，失败事件死信可见且可重放率 100%，小时级周期 Reconciliation 对账修复率 >= 99%，出站敏感信息泄露数为 0。",
    keyTradeoff:
      "选择统一事件信封 + 幂等状态机 + 脱敏出站网关 + 周期对账兜底的组合，放弃简单的点对点胶水脚本；架构组件更多，但把跨系统静默状态漂移从不可见变为可发现、可审计、可自动修复。",
    ciHook:
      "编排服务 PR 执行 `npm run test:envelope-idempotency -- --replay-times=3` 与 `npm run test:reconciliation-drift && npm run test:outbound-redaction`。",
    fallbackRollback:
      "若出站通知适配器发生脱敏规则回归或目标端限流，立即熔断出站分发保留审计 Sink 落盘，修复后通过幂等事件信封按时间水位安全重放补发。",
  },
  "TD-T25": {
    pageId: "TD-T25",
    nonGoal:
      "不接受只展示局部绿灯截图、隐瞒未验证范围或缺失已演练回滚包的演示级发布报告，也不允许 AI 代替人类签署最终发布放行。",
    sloThreshold:
      "全链路工件（PRD/风险/Trace/Dataset/Prompt/Scorer/CI/Goodput/Waiver/回滚包）版本互锁一致率 100%，第三方独立复核耗时 <= 30 分钟，限时 Waiver 过期拦截率 100%。",
    keyTradeoff:
      "选择将发布报告工程化为版本互锁、带显式证据边界声明的 Capstone 质量仓库，放弃口头评审或手工拼凑 PPT；增加了发版前归档动作，但确保任何第三方都能独立重验并明确责任归属。",
    ciHook:
      "发布候选打标时运行 `python scripts/verify_capstone_bundle.py --manifest=release-bundle.json --require-boundary-statement --require-rollback-proof`。",
    fallbackRollback:
      "若发布前复核发现任一核心工件版本脱节或未声明关键未验证边界，门禁自动判 No-Go 阻止上线；上线后若触发回滚阈值，直接执行质量仓库内已演练的回滚脚本恢复上一基准版本。",
  },

  // =========================================================================
  // TD-M10: 职业演进 (7 pages)
  // =========================================================================
  "TD-C01": {
    pageId: "TD-C01",
    nonGoal:
      "不背诵空泛概念清单，不做任何外部招聘或就业结果承诺，也不接受全绿却从未证明能拦住缺陷的演示作坊作品集。",
    sloThreshold:
      "每项能力主张绑定可运行工件比例 100%，作品集包含可复现真实红灯拦截证据 >= 1 个，经独立同行或导师复评签字通过率 100%。",
    keyTradeoff:
      "选择围绕四类目标方向（QE/AI Eval/DevProd/Reliability）沉淀含真红灯的可复验作品集，放弃靠工作年限与头衔背书；短期准备耗时更长，但产出可在任何团队直接验证的硬证据。",
    ciHook:
      "作品集仓库提交触发 `python scripts/check_portfolio_evidence.py --require-reproducible-red-light --require-peer-review`。",
    fallbackRollback:
      "若同行复评指出某项作品无法在干净环境复现红灯拦截，立即撤回该主张标签，回退至「缺口待补」状态并补充确定性故障注入脚本后重验。",
  },
  "TD-C02": {
    pageId: "TD-C02",
    nonGoal:
      "不以工作年限或外部头衔推断能力水平，不允许本人单方面自称责任状态，也严禁私自附加未经授权的年限-职级对照表。",
    sloThreshold:
      "四态责任档案（任务决策权、代表性工件、真实故障止损记录、具名复评结论）四项完整率 100%，无组织正式来源时职级映射 100% 保持 `INTERNAL-UNKNOWN`。",
    keyTradeoff:
      "选择用可观察的责任状态与多方互证档案替代模糊形容词和年限表，放弃直观但失真的资历打分；虽然收集故障处置与复评记录更繁琐，但能准确暴露真实能力边界。",
    ciHook:
      "责任档案提交执行 `python scripts/validate_responsibility_profile.py --require-incident-evidence --require-named-reviewer --forbid-tenure-table`。",
    fallbackRollback:
      "当某条责任状态缺少具名复评人核验或对应故障止损证据失效时，自动降级回上一个已核验的责任状态，待补齐真实记录后再发起复评。",
  },
  "TD-C03": {
    pageId: "TD-C03",
    nonGoal:
      "不用纸面打勾表格替代机器可校验文件，也不允许在 30/60/90 天里程碑填写「熟悉/掌握某技术」等不可验收的抽象目标。",
    sloThreshold:
      "90 天自评与行动 JSON Schema 校验通过率 100%，悬空能力主张（无工件路径）数为 0，每个阶段绑定具体交付物与强制复评日完整率 100%。",
    keyTradeoff:
      "选择强制使用 JSON 结构化管理主张、缺口路由、下一工件与复评日，放弃自由文本周报；初期填写略显严格，但可通过脚本自动检测悬空主张与超期未复评项。",
    ciHook:
      "个人成长仓库每次更新运行 `ajv validate -s schemas/plan-90d.schema.json -d my-plan-90d.json && python scripts/check_review_dates.py`。",
    fallbackRollback:
      "若 30 天或 60 天复评日未交付约定实体工件，禁止顺延勾选完成；将未达成项自动回滚重路由至基础前置课，并缩减下一周期范围以确保实物落地。",
  },
  "TD-C04": {
    pageId: "TD-C04",
    nonGoal:
      "严禁在缺少公司正式职级文档时凭坊间传闻或模型臆测生成 Band 映射，也不允许无复审周期的静态映射表长期挂起。",
    sloThreshold:
      "组织职级适配器中每条映射绑定正式文档来源与具名审批人比例 100%，缺少正式来源时触发 `INTERNAL-UNKNOWN/BLOCK` 准确率 100%，复审周期 <= 180 天。",
    keyTradeoff:
      "选择宁可停留在 `INTERNAL-UNKNOWN` 阻断态也不输出无来源换算结果，放弃迎合焦虑的「一键估算公司职级」；短期看不够讨喜，但守住事实诚实边界并避免误导晋升准备。",
    ciHook:
      "适配器配置 PR 执行 `python scripts/validate_org_adapter.py --require-source-doc --require-approver --max-review-days=180`。",
    fallbackRollback:
      "公司职级手册修订或适配器超过复审周期未重新签批时，CI 自动将适配器状态回退并锁定为 `INTERNAL-UNKNOWN`，阻断旧标准继续被引用。",
  },
  "TD-F05": {
    pageId: "TD-F05",
    nonGoal:
      "禁止倒置顺序先选熟悉指标（如 F1/ROUGE）再硬套业务任务，也不允许上线无分母、无切片、无置信区间或无触发动作的装饰性指标。",
    sloThreshold:
      "问答/检索/代码/Agent 四族指标单完整写明分母、目标切片、95% 置信区间与红灯动作比例 100%，独立 Oracle 匹配率 100%。",
    keyTradeoff:
      "选择从业务任务族与失败成本正推条件化指标并附带不确定性区间，放弃单一全局标量分；汇报复杂度增加，但避免因单点统计噪声折腾团队或漏掉高危切片失效。",
    ciHook:
      "评测配置合入前运行 `python scripts/lint_metric_spec.py --require-denominator --require-slices --require-ci-bounds --require-action`。",
    fallbackRollback:
      "若新上线指标在连续两个发版周期内出现置信区间过宽（> ±5%）或红灯无人响应，立即下线该指标并回退至已校准的独立 Oracle 门禁，补齐样本量与动作归属后再启用。",
  },
  "TD-T26": {
    pageId: "TD-T26",
    nonGoal:
      "不接受只算 AI 生成秒数、漏算人工复核与返工工时的伪提效口径，也不允许用生成模型自己裁判用例质量。",
    sloThreshold:
      "双臂对照实验六项指标（编译通过率、运行通过率、独立 Mutation 杀伤率、人工接受率、含复核返工总工时成本、缺陷产出）齐全率 100%；判定净提效须同时满足总工时下降 > 0% 且变异杀伤率 >= 人工基线。",
    keyTradeoff:
      "选择在同一需求与独立 Oracle 下开展人工 Baseline vs AI Candidate 双臂对照实验，放弃凭体感或代码行数做 ROI 汇报；实验执行需投入双倍样本工时，但能给出经得起财务与工程质疑的真实结论。",
    ciHook:
      "实验数据入库触发 `python scripts/evaluate_ai_roi_experiment.py --require-6-metrics --require-independent-oracle --assert-net-gain`。",
    fallbackRollback:
      "若实验证明 AI 臂扣除复核返工后净工时增加或 Mutation 杀伤率低于人工基线，立即叫停该场景的 AI 自动生成推广，回退至人工编写流程并针对低接受率环节调整 Prompt 或上下文边界。",
  },
  "TD-R01": {
    pageId: "TD-R01",
    nonGoal:
      "不按资源类型囤积无日期的静态书单，不把单一官方文档或工具当作不可替代的唯一路径，也不接受看完教程却无出口工件的无效学习。",
    sloThreshold:
      "资源索引条目绑定能力缺口路由、版本检查日期、适用边界、替代路径与出口工件完整率 100%，单条目复查周期 <= 90 天，过期未复查条目标黄告警率 100%。",
    keyTradeoff:
      "选择维护带元数据生命周期和出口工件约束的动态资源索引，放弃零维护成本的静态推荐列表；每季度需要投入 2 小时复查淘汰旧条目，但防止团队被三个月前的过时 AI 工具误导。",
    ciHook:
      "资源索引仓库每日定时与 PR 执行 `python scripts/audit_resource_index.py --max-age-days=90 --require-fallback-path --require-exit-artifact`。",
    fallbackRollback:
      "当某核心学习资源下线、付费墙变更或超期 30 天未复查时，CI 自动将其移入过期归档并切换路由至预设替代路径，保证学习计划不中断。",
  },
};
