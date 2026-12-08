import type { ModuleRfcBlueprint, LessonExecutionSpec } from "./types.ts";

export const group1ModuleRfcs: ModuleRfcBlueprint[] = [
  {
    moduleId: "TD-M00",
    rfcCode: "RFC-TD-M00",
    problemContext:
      "支付与订单主链路在上季度出现 3 起 P1 逃逸故障：PRD 与 OpenAPI 契约口径漂移导致字段校验漏测、AI 生成的 400+ 用例在预埋空指针缺陷下全部绿灯（Mutation Score < 15%）、发布前全量 E2E 跑满 75 分钟仍靠人工口头豁免放行。团队缺少从需求源头到回归放行的硬契约与机器可读证据链。",
    goals: [
      "需求与契约一致性：PRD、技术方案与 OpenAPI/Proto 冲突在提测前 100% 拦截，需求到用例到自动化脚本的双向追踪覆盖率 ≥ 95%。",
      "检测力与门禁效率：PR 级变更影响集回归耗时 P95 ≤ 8 分钟，核心业务路径变异得分（Mutation Score）≥ 75%，测试脚本 Flaky 率 < 1.5%。",
      "故障归因与放行审计：测试失败 15 分钟内完成产品缺陷 / 脚本问题 / 环境抖动三分类，P0/P1 逃逸缺陷率季度环比下降 ≥ 60%。",
    ],
    nonGoals: [
      "不追求 100% E2E UI 自动化覆盖率，禁止把低频边缘分支堆进浏览器端到端回归。",
      "不引入无人工签核的全自动 AI 放行机制，高风险发布豁免（Waiver）必须由 Tech Lead 与 QA Owner 双人签名留痕。",
      "不在本阶段改造历史遗留单体库的所有单元测试，只对近 90 天有代码变更的高频模块强制纳管。",
    ],
    tradeoffs: [
      {
        decision: "需求与接口冲突的唯一裁决源（Single Source of Truth）",
        chosen: "以版本化 OpenAPI/Proto Schema + 评审签核后的业务状态机表作为 CI 契约校验基准，PRD 仅作为上游意图文档。",
        rejected: "继续用自然语言 PRD 人工逐行核对，或让 LLM 直接读飞书文档生成断言。",
        rationale: "自然语言存在多义性且版本易滞后；机器可读 Schema 可在 PR 阶段自动做破坏性变更扫描，将口头扯皮前移为编译期报错。",
      },
      {
        decision: "测试分层配比与执行时机",
        chosen: "PR 阶段强制跑受影响域的单元测试 + 契约/接口测试（≤ 8 分钟），Nightly 跑核心主干 E2E 与混沌演练。",
        rejected: "每次 PR 提交触发全量浏览器 E2E 回归。",
        rationale: "全量 E2E 耗时长且受外部环境抖动影响大，开发者会绕过门禁或直接合入；分层门禁以更低等待成本守住主链路风险。",
      },
      {
        decision: "AI 生成测试代码的准入标准",
        chosen: "要求每批 AI 生成测试绑定需求 ID、独立 Oracle 来源，并通过至少 1 个预埋缺陷（Seeded Fault / Mutation）检出验证。",
        rejected: "按 AI 生成的用例数量和行覆盖率指标直接合并入库。",
        rationale: "LLM 容易根据被测实现倒推断言，产生“代码怎么写就怎么断言”的恒真测试；唯有变异检出能证明测试具备真实抓虫能力。",
      },
    ],
    rolloutPhases: [
      {
        phase: "Phase 1 · MVP 契约与追踪基线",
        window: "W1",
        deliverable: "落地需求-用例-脚本 ID 映射规范、状态机评审清单、测试失败三分类标签模板，并在 1 条核心交易链路试运行。",
        exitGate: "试点链路 100% 需求条目关联到可执行断言，至少 5 个预埋业务缺陷被现有套件稳定拦截。",
      },
      {
        phase: "Phase 2 · CI 变更影响集门禁",
        window: "W2–W3",
        deliverable: "在 CI 接入 OpenAPI 破坏性变更检查、基于 AST/调用图的回归筛选器、以及 PR 级 Mutation 抽检流水线。",
        exitGate: "PR 门禁 P95 ≤ 8 分钟，连续 14 天 Flaky 率 < 1.5%，无未签核 Waiver 绕过记录。",
      },
      {
        phase: "Phase 3 · 生产反馈与放行护栏",
        window: "W4",
        deliverable: "打通线上 P0/P1 故障工单自动回流回归库机制，上线发布前质量证据看板与自动回滚触发条件。",
        exitGate: "近 30 天新增线上缺陷 100% 转化为带标签的回归用例，发布评审从人工口头确认切换为看板红绿灯准入。",
      },
    ],
    risksAndRunbook: [
      {
        risk: "变更影响集筛选器漏选跨服务隐式依赖（如异步 MQ 消费者），导致线上回归逃逸。",
        mitigation: "在影响集计算中叠加事件契约拓扑图，对高风险核心模块默认强制挂载主干冒烟集。",
        rollback: "一旦发生筛选漏测，立即将 CI 开关 `TEST_SELECTION_MODE` 从 `impact` 切回 `full-smoke`，并补录缺失的服务依赖边。",
      },
      {
        risk: "AI 生成的脆弱断言导致 CI 误报飙升，研发团队请求关闭门禁。",
        mitigation: "对新合并的 AI 测试先跑 5 次重复稳定性检查，连续全绿才允许升格为阻塞（blocking）门禁。",
        rollback: "当单日 CI 误报率超过 5% 时，执行 `ci-gate demote --tag ai-generated --mode advisory`，降级为非阻塞告警并隔离抖动用例。",
      },
      {
        risk: "契约评审清单过重拖慢迭代节奏，研发跳过评审直接提测。",
        mitigation: "将评审项精简为接口字段、幂等键、状态迁移、异常码 4 项必填机审项，自动集成在 PR Template。",
        rollback: "若 PR 评审等待中位数超过 4 小时，临时启用分级审查：仅 P0 资金/权限域强制卡点，普通 CRUD 域走异步抽审。",
      },
    ],
    costBudget:
      "人力：1 名 Staff SDET（50% 投入 × 4 周）+ 1 名后端工程师（20% 投入协助契约治理）；基础设施：CI Runner 并发扩容 8 核 × 4 节点（约 $320/月）+ 变异测试夜间算力（约 $80/月），合计月增成本 ≤ $400。",
  },
  {
    moduleId: "TD-M01",
    rfcCode: "RFC-TD-M01",
    problemContext:
      "客服与知识问答系统上线两个月内爆发 4 次质量回退：上游供应商静默更新模型快照导致拒答率暴涨 18%；工程师在测试集上反复调 Prompt 造成过拟合，线上真实准确率比离线分低 22%；单次抽跑 1 遍就宣布通过，掩盖了温度采样与上下文顺序引发的 14% 抖动。",
    goals: [
      "资产可复现性：100% 生产 Prompt、模型快照、推理参数与索引版本收口为 Git 版本化 Manifest，任意历史评测结果复现误差 ≤ 2%。",
      "防泄漏与统计可信度：Eval 数据集严格按 Dev / Test / Holdout 三分层隔离，核心评测强制 N ≥ 5 次重复采样并输出 95% 置信区间，放行阈值以区间下界判定。",
      "分层归因效率：单次错误回答可在 10 分钟内通过 Trace 定界到模型版本、上下文截断、检索召回、工具参数或后处理五层中的具体一层。",
    ],
    nonGoals: [
      "不自研通用底层大模型，也不试图通过微调消除模型本身的所有幻觉。",
      "不把 LLM-as-a-Judge 设为唯一裁判，凡涉及金额、权限、JSON Schema 与禁用词的规则必须走确定性代码校验。",
      "不追求在所有低风险闲聊场景都运行 10 次以上蒙特卡洛采样，避免推理账单失控。",
    ],
    tradeoffs: [
      {
        decision: "评测裁判机制选型",
        chosen: "采用“确定性规则层（Schema/正则/状态断言）+ 校准后 LLM Judge + 5% 人工盲审抽检”三层混合 Oracle。",
        rejected: "纯字符串精确匹配，或 100% 依赖单个未校准的 LLM Judge 打分。",
        rationale: "纯字符串匹配会把合理同义改写误杀，单 LLM Judge 存在位置偏置与自吹偏置；混合层在成本与区分度间取得工程平衡。",
      },
      {
        decision: "数据集划分与防污染策略",
        chosen: "开发期仅开放 Dev 集调优；CI 门禁跑只读 Test 集；发版前由独立权限流水线跑物理隔离的 Holdout 集（每季度轮换 25%）。",
        rejected: "全员共享一份静态评测集用于日常 Prompt 调试与发版验收。",
        rationale: "研发可见测试集必然导致针对样例打补丁，离线分数虚高而线上崩溃；物理隔离 Holdout 才能反映真实泛化水平。",
      },
      {
        decision: "模型快照固定策略",
        chosen: "生产与 CI 均锁定带日期后缀的不可变快照 ID，每月通过独立升级 PR 跑完对比评测后再显式切换。",
        rejected: "直接绑定厂商的 `latest` 动态别名以省去升级维护。",
        rationale: "动态别名会在无代码变更时引发静默行为漂移，导致故障无法回滚；锁定快照把外部变量转为可控的显式变更。",
      },
    ],
    rolloutPhases: [
      {
        phase: "Phase 1 · MVP 版本化 Manifest 与分层 Trace",
        window: "W1",
        deliverable: "建立 Prompt/Model/Index/Scorer 四元组 Manifest 仓库，落盘包含完整上下文与 Token 消耗的标准化 Eval Trace。",
        exitGate: "核心业务 Prompt 100% 纳入 Git 版本控制，任一离线失败样例可一键还原完整送入模型的 Prompt 上下文。",
      },
      {
        phase: "Phase 2 · CI 隔离评测与统计门禁",
        window: "W2–W3",
        deliverable: "拆分 Dev/Test/Holdout 三层数据集，CI 接入确定性校验 + 重复采样置信区间计算 + LLM Judge 与人工一致性校准（Cohen's Kappa ≥ 0.80）。",
        exitGate: "连续 2 周 PR 评测无数据泄漏告警，Judge 校准集准确率 ≥ 90%，统计波动误报率 < 3%。",
      },
      {
        phase: "Phase 3 · 线上漂移监控与快照回滚护栏",
        window: "W4",
        deliverable: "上线每日生产抽样重放（Replay）与 Holdout 夜间回归，配置模型快照异常时的分钟级切流回滚脚本。",
        exitGate: "线上抽样质量分连续 7 天稳定在 SLO 线以上，完成 1 次真实演练：5 分钟内将故障 Prompt 与模型快照回滚至上一基线。",
      },
    ],
    risksAndRunbook: [
      {
        risk: "LLM Judge 自身升级或 Rubric 描述模糊，导致全线评分系统性偏移。",
        mitigation: "锁定 Judge 模型快照并维护 100 条人工标注的 Golden Calibration 集，每次改 Rubric 必须先过校准集。",
        rollback: "若校准集 Kappa 跌破 0.75，立即回退 `scorer_version` 至上一已校准版本，并暂停非阻塞外的自动放行。",
      },
      {
        risk: "重复采样（N ≥ 5）叠加长上下文导致 CI Token 费用飙升、流水线超时。",
        mitigation: "PR 阶段仅对高风险核心切片跑 N=3（约 60 条），全量 Test 集与 N=5 统计评测放至 Nightly 与发版前流水线。",
        rollback: "单日评测费用触及预算 80% 阈值时，自动触发预算熔断，将 PR 评测切为确定性规则层 + 20 条 P0 冒烟切片。",
      },
      {
        risk: "上游模型厂商提前废弃已锁定的历史快照 ID，导致线上与 CI 同时报错。",
        mitigation: "在 Manifest 中声明主备双模型快照及废弃日历告警（提前 30 天触发迁移任务）。",
        rollback: "收到 404/410 模型下线错误码时，配置中心一键切换至预验证过的备用快照 `fallback_model_snapshot` 并发出 P1 通知。",
      },
    ],
    costBudget:
      "人力：1 名 AI QA Architect（60% × 4 周）+ 1 名应用工程师（25% × 4 周）；算力与 API：PR 门禁与 Nightly 评测约 120M Tokens/月（按混合模型计约 $450/月）+ 人工盲审标注外包/内部工时约 16 人时/月，合计 API 预算 ≤ $500/月。",
  },
  {
    moduleId: "TD-M02",
    rfcCode: "RFC-TD-M02",
    problemContext:
      "团队引入 AI 编程助手批量生成单测与接口测试后，仓库单月新增 1,800 条用例，但线上缺陷未降反升：AI 漏掉了需求变更波及的跨模块边界条件；大量用例仅校验 HTTP 200 未断言业务状态；一次底座改动引发 240 条用例同时红灯，工程师耗费 6 小时逐条肉眼排查，最终才发现只是同一个鉴权 Fixture 过期。",
    goals: [
      "变更风险命中率：基于 Git Diff + PRD Diff 自动生成风险清单，高危变更路径测试覆盖率 ≥ 95%，人工复核遗漏率 < 5%。",
      "AI 测试真实检出率：所有 AI 生成测试合并前必须通过变异测试验收，新增用例 Mutation Score ≥ 70%，零恒真断言（Tautology）入库。",
      "批量失败降噪效率：CI 出现批量红灯（≥ 10 条失败）时，3 分钟内自动归档完整现场证据并完成根因聚类，告警压缩率 ≥ 85%。",
    ],
    nonGoals: [
      "不要求 AI 全自动替代资深测试工程师设计核心安全与资金对账用例，高危逻辑仍需人工主导建模。",
      "不对历史老旧测试文件做一次性全量重写，仅对增量变更和新建测试强制执行 AI 验收标准。",
      "不以“代码行覆盖率提升多少”作为 AI 辅助测试的验收 KPI，避免团队为刷数字堆砌无效断言。",
    ],
    tradeoffs: [
      {
        decision: "AI 生成测试的验收方式",
        chosen: "在 PR 流水线对变更代码增量运行轻量级 Mutation Testing（如 Stryker/mutmut 增量模式），证明新增测试能杀死至少 70% 变异体。",
        rejected: "仅依赖人工 Code Review 目测断言质量，或只看行/分支覆盖率阈值。",
        rationale: "行覆盖率只证明代码被执行过，不证明错误会被捕获；增量变异测试把“测试有没有用”变成可自动执行的客观证明。",
      },
      {
        decision: "测试设计方法组合策略",
        chosen: "按输入空间结构分级选型：数值/长度用边界值，多开关配置用 Pairwise 组合，协议解析与状态机用基于属性/随机 Fuzz 测试。",
        rejected: "全部丢给 LLM 自由发散生成 50 条重复的正向样例。",
        rationale: "LLM 自由生成极易扎堆在常见正常路径，遗漏参数组合爆炸与极端边界；显式指定方法约束才能系统覆盖盲区。",
      },
      {
        decision: "批量失败诊断流程",
        chosen: "先锁定并归档完整现场证据包（日志、网络抓包、DB 快照、环境变量），再用确定性堆栈指纹 + 语义聚类归并根因。",
        rejected: "失败后直接自动重跑覆盖现场日志，或把原始报错全文丢给 LLM 瞎猜原因。",
        rationale: "直接重跑会销毁偶发缺陷的唯一证据；先固化证据再按堆栈/错误码聚类，才能避免 200 条同源报错淹没真实故障。",
      },
    ],
    rolloutPhases: [
      {
        phase: "Phase 1 · MVP 差异风险分析与证据固化",
        window: "W1",
        deliverable: "上线 Diff 风险分析脚本、边界/组合/属性测试 Prompt 模板，以及 CI 失败自动打包日志与快照的 Evidence Collector。",
        exitGate: "试点项目 100% 失败构建自动产出离线证据包，Diff 风险清单覆盖近 10 次历史回归中的 ≥ 9 次。",
      },
      {
        phase: "Phase 2 · CI 增量变异验收与失败聚类",
        window: "W2–W3",
        deliverable: "在 PR 门禁启用增量 Mutation Score 校验（阈值 ≥ 70%）和批量失败指纹聚类报告，自动评论至 PR 页面。",
        exitGate: "PR 增量变异检查耗时 ≤ 6 分钟，批量红灯聚类准确率 ≥ 90%，零恒真 AI 测试合入主干。",
      },
      {
        phase: "Phase 3 · 夜间 Fuzz 与聚类知识库护栏",
        window: "W4",
        deliverable: "接入 Nightly 属性/随机模糊测试任务，并将高频失败指纹与历史根因工单关联，支持一键回放复现。",
        exitGate: "Nightly Fuzz 稳定运行 14 天并沉淀固定回归种子库，团队平均故障定位耗时（MTTD）下降 ≥ 50%。",
      },
    ],
    risksAndRunbook: [
      {
        risk: "增量变异测试在大 PR 上触发过多变异体，导致 CI 队列积压超时。",
        mitigation: "限制单次 PR 仅对 diff 改动行及核心业务函数生成变异体，单文件上限 30 个变异体，超限拆至 Nightly。",
        rollback: "CI 平均排队时间超过 10 分钟时，通过环境变量 `MUTATION_GATE_MODE=diff-critical-only` 仅保留核心目录阻塞，其余降级异步报告。",
      },
      {
        risk: "失败聚类算法误把两个不同根因的异常合并到同一簇，导致隐藏缺陷被忽略。",
        mitigation: "聚类键强制包含“最内层业务堆栈帧 + 断言类型 + HTTP/业务错误码”，仅对相似度 ≥ 0.92 的项做归并，并保留簇内抽样展开。",
        rollback: "若复盘发现跨根因误合并，立即切回纯确定性堆栈哈希分组（关闭语义聚类），直到校准规则修复。",
      },
      {
        risk: "随机/属性测试（Fuzz）产生不可复现的偶发红灯，干扰日常合入。",
        mitigation: "所有随机生成器强制显式输出并持久化 Seed，CI 失败时自动生成带固定 Seed 的最小化复现用例（Shrinking）。",
        rollback: "出现未持久化 Seed 的抖动用例时，立即从 PR 门禁摘除至 Nightly 隔离池，补齐固定 Seed 与收缩逻辑后再恢复。",
      },
    ],
    costBudget:
      "人力：1 名 Senior SDET（50% × 4 周）；算力与 API：增量变异测试额外消耗 CI Runner 约 60 核时/周（约 $120/月）+ Diff 分析与失败聚类 LLM 调用约 $150/月，合计月增成本 ≤ $270。",
  },
  {
    moduleId: "TD-M09",
    rfcCode: "RFC-TD-M09",
    problemContext:
      "AI 对话与工具调用网关在促销高峰期遭遇级联雪崩：SSE 流式输出在 12% 请求中半途断流且 JSON 截断，客户端白屏；GPU 显存 KV Cache 耗尽触发持续换出，TTFT P95 从 800ms 恶化到 9.4s，Goodput 暴跌 68%；上游超时后客户端无退避重试引发 4 倍重试风暴，直接打穿推理集群并产生 3 倍无效 Token 计费。",
    goals: [
      "协议与结构化可靠性：SSE 流式分片完整性、JSON Schema 严格合规率与工具调用参数合法率均 ≥ 99.5%，流中断必须返回明确错误帧而非静默截断。",
      "推理性能 SLO：在目标并发水位下，TTFT P95 ≤ 1.2s、TPOT P95 ≤ 45ms/token、端到端 Goodput（同时满足 TTFT 与 TPOT 达标的请求占比）≥ 95%。",
      "过载保护与弹性恢复：压测找准排队拐点并配置自适应限流与熔断，上游故障或 429 突发时 30 秒内平滑降级至轻量模型/缓存兜底，零重试风暴。",
    ],
    nonGoals: [
      "不以单次请求的平均耗时（Mean Latency）或纯 RPS 作为推理服务验收指标，必须以分位数 TTFT/TPOT/ITL 与 Goodput 为准。",
      "不在生产推理节点上直接进行无流量隔离的破坏性极限压测，容量摸底必须在镜像压测集群或带熔断护栏的影子流量中执行。",
      "不追求在所有推理请求失败时无限重试至成功，必须设置严格的重试预算（Retry Budget ≤ 10%）以保护下游 GPU 集群。",
    ],
    tradeoffs: [
      {
        decision: "AI 接口自动化断言与协议校验方案",
        chosen: "对 SSE 事件流做逐帧协议状态机校验（首包时延、分片拼接、工具调用边界、终结标记），并对结构化输出做强 Schema + 业务不变量断言。",
        rejected: "等整条响应全部生成完毕后做一次性字符串包含判断。",
        rationale: "非流式等待会掩盖首包卡顿、中间断流与半截 JSON 解析崩溃，无法还原真实用户侧体验与工具编排故障。",
      },
      {
        decision: "容量压测模型设计",
        chosen: "按真实线上输入/输出 Token 长度分布（含长上下文尾部分布）构造混合负载，同步采集队列长度、GPU 利用率、KV Cache 占用与 Goodput 曲线。",
        rejected: "用固定 50 Token 短 Prompt 跑恒定 QPS 压测来估算线上容量。",
        rationale: "推理瓶颈强依赖上下文长度与 KV Cache 显存压力；短 Prompt 压测会严重高估集群承载能力，上线即遭遇显存 OOM 与排队雪崩。",
      },
      {
        decision: "过载与超时处置策略",
        chosen: "服务端执行令牌桶限流 + 带抖动指数退避（仅限幂等读/安全错误码）+ 重试预算熔断 + 多级模型降级（旗舰模型 → 轻量模型 → 规则兜底）。",
        rejected: "客户端固定间隔重试 3 次，服务端无队列上限无限排队。",
        rationale: "无上限排队会让所有请求同时超时，固定间隔重试会同步放大流量冲击；主动丢弃超载尾部请求并降级才能保住 95% 核心吞吐。",
      },
    ],
    rolloutPhases: [
      {
        phase: "Phase 1 · MVP 流式协议测试与核心指标埋点",
        window: "W1",
        deliverable: "落地 SSE/工具调用自动化测试套件，在网关与推理层统一埋点 TTFT、TPOT、ITL、Goodput、单请求 Token 成本与 KV Cache 使用率。",
        exitGate: "核心 AI 接口 100% 接入流式协议与 Schema 断言，可观测看板实时输出 P50/P95/P99 分位指标。",
      },
      {
        phase: "Phase 2 · 容量拐点压测与 CI 性能门禁",
        window: "W2–W3",
        deliverable: "基于线上真实 Token 分布执行阶梯负载实验，标定排队拐点与最大安全并发；将协议回归与小流量基准压测接入 pre-release 门禁。",
        exitGate: "产出经验证的容量曲线与拐点报告，pre-release 门禁能拦截 TTFT P95 退化 > 15% 或 Schema 违规 > 0.5% 的变更。",
      },
      {
        phase: "Phase 3 · 限流熔断演练与生产降级护栏",
        window: "W4",
        deliverable: "落地分级限流、重试预算、多级模型回退与故障注入演练（模拟上游 429/504/慢响应），绑定线上告警与自动降级开关。",
        exitGate: "故障注入演练中服务在 30 秒内完成自动降级且核心接口可用性 ≥ 99.9%，零重试风暴引发的级联宕机。",
      },
    ],
    risksAndRunbook: [
      {
        risk: "压测流量误用生产计费 API Key 或共享推理 GPU，导致线上用户延迟飙升与账单超支。",
        mitigation: "压测强制使用独立隔离租户、专用预算上限 Key 与独立压测队列，并在网关层校验压测标头 `X-Load-Test`。",
        rollback: "一旦监测到生产 P95 TTFT 异常抬升 > 20%，立即执行 `loadtest abort --all` 切断发压源并撤销压测 Key 权限。",
      },
      {
        risk: "降级触发阈值过灵敏，正常流量波峰被频繁切至轻量模型，导致回答质量骤降。",
        mitigation: "采用滑动窗口双条件触发（如连续 60 秒 TTFT P95 > 2.5s 且队列深度 > 阈值），并设置最小冷却恢复期（5 分钟）。",
        rollback: "若误降级率超标，立即通过配置中心把 `DEGRADE_MODE` 切为 `shadow-only`（仅记录不切流），调优窗口参数后再恢复。",
      },
      {
        risk: "开启流式严格 Schema 校验后，个别上游模型输出偶发 Markdown 代码块包裹导致解析误杀。",
        mitigation: "在协议适配层统一做确定性语法剥离与修复，同时将原始异常输出记入监控指标督促 Prompt/模型侧收敛。",
        rollback: "若结构化解析失败率突发 > 2%，立即回滚严格拦截开关至宽松兼容解析模式，同时保留告警与样本采集。",
      },
    ],
    costBudget:
      "人力：1 名 Staff Performance SDET（60% × 4 周）+ 1 名 AI Infra 工程师（30% × 4 周）；资源：独立压测发压机与镜像推理 GPU（按周按需租用约 $600/月）+ 指标监控与 Trace 存储扩容（约 $200/月），合计月增成本 ≤ $800。",
  },
];

export const group1LessonSpecs: Record<string, LessonExecutionSpec> = {
  // TD-M00: 完整测试生命周期 (9 pages)
  "TD-F01": {
    pageId: "TD-F01",
    nonGoal: "不把 AI 当作发布放行的背锅人或最终签核者，禁止出现无人类 Owner 签名的自动豁免放行。",
    sloThreshold: "每条上线变更的发布证据清单（风险、Oracle、检测结果、责任人）完整率 100%，人机职责边界模糊项 = 0。",
    keyTradeoff: "宁可多花 10 分钟由人工复核高危风险与放行签名，也绝不为追求提效把发布决策权交给概率性模型。",
    ciHook: "pre-release 门禁自动校验发布单是否附带机器可读的测试证据摘要与人类 QA/Tech Lead 双签记录，缺项直接阻断发布。",
    fallbackRollback: "当 AI 辅助产出的测试报告与人工抽检结论冲突时，立即冻结自动放行流水线，回退至人工核对核心主干检查清单。",
  },
  "TD-P01": {
    pageId: "TD-P01",
    nonGoal: "不试图在测试执行阶段再去口头调和 PRD、技术方案与接口文档的矛盾，也不允许测试人员自行猜测业务口径。",
    sloThreshold: "提测前契约冲突发现率 100%，未裁决的需求/接口口径分歧在进入开发测试前必须清零（Open Conflict = 0）。",
    keyTradeoff: "选择以版本化 OpenAPI/Proto 契约 + 书面裁决记录作为唯一真理源，放弃边开发边口头对齐的“敏捷错觉”。",
    ciHook: "PR 阶段自动运行 OpenAPI/Proto Schema Diff 与契约一致性校验，发现未声明的破坏性字段变更直接红灯拦截。",
    fallbackRollback: "若线上或提测期仍发现文档与实现冲突，立即以已签核的线上契约快照为基线回滚接口变更，补齐书面裁决后再合入。",
  },
  "TD-P02": {
    pageId: "TD-P02",
    nonGoal: "不按自然语言段落逐句罗列流水账用例，避免把角色权限、状态迁移与业务规则混写成无法检出的大段文字。",
    sloThreshold: "需求拆解产出的角色-权限矩阵与状态迁移图覆盖 100% 合法及非法状态跃迁，非法状态转换用例占比 ≥ 30%。",
    keyTradeoff: "前期多投入 30 分钟建立形式化状态机与规则决策表，换取后续用例复用与自动生成边界矩阵，拒绝零散手工补洞。",
    ciHook: "需求评审合入仓库的 `spec/state-machine.yaml` 触发 PR 静态检查，校验是否存在死状态、孤立节点或无异常分支的规则。",
    fallbackRollback: "若复杂需求无法在评审期内收敛成完整状态机，先锁定 P0 资金与权限状态跃迁子集上线门禁，其余拆入下个迭代补齐。",
  },
  "TD-P03": {
    pageId: "TD-P03",
    nonGoal: "不在技术方案评审中只关注正常调用时序图，禁止放过未定义幂等键、重试语义与并发竞争态的方案。",
    sloThreshold: "技术方案评审检查清单（接口契约、异步事件顺序、状态并发、异常码）必填通过率 100%，评审遗留高危项归零后方可排期。",
    keyTradeoff: "坚持在写第一行业务代码前卡住异步事件乱序与重放问题，哪怕推迟半天排期，也不把并发脏数据留到联调和生产排查。",
    ciHook: "PR 模板强制关联技术评审结论编号，并在 CI 中校验新增消息事件是否具备 Schema 版本号与幂等键字段声明。",
    fallbackRollback: "发现未声明幂等或补偿机制的异步链路已进入测试环境时，立即在网关层开启串行限流保护并阻断发版，直至补齐幂等校验。",
  },
  "TD-P04": {
    pageId: "TD-P04",
    nonGoal: "不追求测试金字塔各层固定僵化比例，也不允许把本可在单测/接口层验证的校验逻辑塞进脆弱的 UI E2E。",
    sloThreshold: "单测 + 接口层覆盖 ≥ 85% 业务规则分支，PR 门禁总耗时 P95 ≤ 8 分钟，E2E 仅保留 ≤ 15 条核心端到端主干路径。",
    keyTradeoff: "主动缩减低价值 UI E2E 数量以换取快速稳定的反馈周期，把省下的维护成本投入高确定性的契约测试与服务集成测试。",
    ciHook: "PR 门禁仅执行受影响域单测与接口契约测试；主干合并后与 Nightly 流水线执行核心 E2E 套件并监控各层耗时占比。",
    fallbackRollback: "当迭代工期压缩至不足原计划 50% 时，按预设降级表保留 P0 主干接口与 3 条核心冒烟 E2E，其余低风险分支延后并显式登记技术债。",
  },
  "TD-P05": {
    pageId: "TD-P05",
    nonGoal: "绝不允许让生成被测代码的同一个 Prompt 或同一段实现逻辑来推导预期结果，杜绝“自己考自己”的自证陷阱。",
    sloThreshold: "100% 核心业务断言必须显式标注独立 Oracle 来源（规范/业务公式/权威参考实现/历史基线），无来源断言拒绝合入。",
    keyTradeoff: "选择维护独立于业务实现的规则对照表与不变量断言（如账务借贷平衡），放弃直接录制当前实现输出作为黄金预期。",
    ciHook: "PR 阶段通过自定义 Lint/审查脚本检查测试文件中的 `@oracle-source` 元数据，并对核心逻辑运行至少 1 个预埋缺陷验证。",
    fallbackRollback: "一旦发现某批测试属于基于实现倒推的镜像断言，立即将其标记为 `quarantine` 移出有效覆盖统计，由独立工程师重写 Oracle。",
  },
  "TD-P06": {
    pageId: "TD-P06",
    nonGoal: "不允许 AI 批量生成脱离需求编号的孤儿测试脚本，也不允许只改业务代码却让测试注释与真实断言脱节。",
    sloThreshold: "需求 ID → 测试用例 ID → 自动化代码函数名的双向追踪覆盖率 ≥ 95%，孤儿测试脚本数量 = 0。",
    keyTradeoff: "要求每条自动化测试携带结构化元数据标签（如 `@req(REQ-102)`），增加少量编写规范成本，换取变更时秒级反查受影响用例。",
    ciHook: "PR 阶段运行追踪矩阵校验器（Traceability Check），阻断缺失需求标签或指向已废弃需求 ID 的新增测试代码。",
    fallbackRollback: "若追踪映射因批量重构大面积失效，立即冻结增量 AI 生成入库，执行脚本按 git blame 重建映射表并人工复核 P0 链路。",
  },
  "TD-P07": {
    pageId: "TD-P07",
    nonGoal: "不允许测试一失败就顺手点 Retry 蒙混过关，也不允许在未区分产品/脚本/环境三类根因前随意提单甩锅。",
    sloThreshold: "测试失败 15 分钟内完成三分类定界，Flaky 脚本率 < 1.5%，无效误报缺陷单占比 < 5%。",
    keyTradeoff: "强制首次失败即完整冻结现场日志与快照并隔离抖动用例，放弃“自动重试 3 次绿了就算过”的粉饰策略。",
    ciHook: "CI 失败处理器自动采集 HTTP 抓包、环境健康检查结果与容器日志，打标初步归因；连续 2 次无代码变更失败自动将用例移入隔离池。",
    fallbackRollback: "若测试环境基础依赖大面积抖动导致归因失真，立即切换至本地/容器化 Mock 契约模式保障 PR 研发流通，并行修复共享环境。",
  },
  "TD-P08": {
    pageId: "TD-P08",
    nonGoal: "不在每次微小改版时机械跑完数小时全量回归，也不凭个人经验口头拍板“改得小不用测”。",
    sloThreshold: "基于变更影响集的回归筛选召回率 ≥ 98%（不漏 P0 关联路径），发布前回归总耗时缩减 ≥ 50% 且发布准入红绿灯 100% 机审留痕。",
    keyTradeoff: "在 PR 阶段采用精准影响集回归换取速度，在 pre-release 阶段叠加全量主干冒烟与灰度放量兜底，避免单一策略盲区。",
    ciHook: "PR 触发基于调用图与契约拓扑的影响集回归；pre-release 触发主干冒烟 + 未关闭 P0/P1 缺陷零容忍门禁。",
    fallbackRollback: "若变更涉及底层公共库、鉴权或数据库 Schema 迁移，影响集选择器自动失效并回退为强制执行全量回归套件。",
  },

  // TD-M01: 大模型与 AI 系统基础 (8 pages)
  "TD-FP01": {
    pageId: "TD-FP01",
    nonGoal: "禁止在生产后台文本框里手工热改 Prompt 且不留版本记录，也不把零散的聊天截图当成可复现的测试证据。",
    sloThreshold: "100% 生产 Prompt 与推理参数以 Git 版本化 Manifest 管理，任意历史版本一键回滚耗时 ≤ 3 分钟，离线复现一致率 ≥ 98%。",
    keyTradeoff: "把 Prompt 当作带 Schema 校验与评测基线的代码资产走 PR 流程，牺牲“随时点保存生效”的便利，换取零黑盒线上回退。",
    ciHook: "PR 修改 `prompts/**` 自动触发 Manifest 完整性检查、JSON Output Schema 校验及 30 条核心回归切片验证。",
    fallbackRollback: "线上 Prompt 发布后核心指标下跌 > 5% 时，通过配置中心将 `prompt_version` 指回上一已签核 Git Tag，无需重新发版。",
  },
  "TD-F02": {
    pageId: "TD-F02",
    nonGoal: "不把所有 AI 回答错误笼统归咎于“模型抽风”或第一时间盲改 Prompt，禁止跳过分层诊断直接调参。",
    sloThreshold: "单条 AI 故障在 10 分钟内定界到模型快照、Prompt、检索上下文、工具执行或后处理五层中的具体责任层，定界准确率 ≥ 95%。",
    keyTradeoff: "在推理链路全节点记录结构化 Trace（含原始送模上下文与工具入出参），接受约 8% 的日志存储开销，换取确定性根因定位。",
    ciHook: "Nightly 回归与 PR Eval 失败时强制输出分层诊断报告，缺省 Manifest 版本号或原始上下文的测试运行直接判为无效。",
    fallbackRollback: "若外部模型供应商侧发生疑似静默变更且无法立即证实，立即将流量切换至预验证的备用模型快照并冻结当前 Prompt 迭代。",
  },
  "TD-F03": {
    pageId: "TD-F03",
    nonGoal: "不把 `temperature=0` 误当作数学绝对确定性，也不为消除随机波动而用僵硬的字符串全等断言锁死语义表达。",
    sloThreshold: "Token 边界与上下文顺序对照实验覆盖 100% 核心业务场景，关键格式/禁止项确定性通过率 100%，语义类指标 5 次采样方差 ≤ 4%。",
    keyTradeoff: "采用“格式与红线做确定性校验 + 语义质量做多轮统计分布评估”的分流策略，避免用单一手段通吃两类需求。",
    ciHook: "PR 门禁对格式与安全红线执行单次确定性断言；Nightly 流水线执行上下文位置扰动与长输入截断边界测试。",
    fallbackRollback: "若某新版本模型在长上下文尾部出现严重注意力衰减，立即在应用层强制将关键系统约束置顶/置底双锚定并限制最大上下文窗口。",
  },
  "TD-F04": {
    pageId: "TD-F04",
    nonGoal: "不把 RAG、Tool Call 或有状态 Agent 当成纯文本问答来测，禁止在未隔离外部副作用的情况下直接跑写入类工具测试。",
    sloThreshold: "100% 检索与工具调用路径纳入状态断言（验证检索命中、工具入参、执行结果与外部状态一致性），测试环境副作用逃逸 = 0。",
    keyTradeoff: "为每个外部写入工具维护契约级 Sandbox/Mock 双轨环境，增加初期造数成本，彻底杜绝测试触发真实扣款或误发消息。",
    ciHook: "PR 阶段在隔离沙箱中运行工具调用轨迹与状态回滚检查；pre-release 在只读/影子环境验证端到端检索与工具连通性。",
    fallbackRollback: "当工具编排层出现异常循环调用或越权写入风险时，立即触发工具白名单降级开关，强制回退为纯只读问答模式并人工介入。",
  },
  "TD-T01": {
    pageId: "TD-T01",
    nonGoal: "不允许在未锁定被测对象版本、评分 Rubric、成本上限与放行阈值前就启动评测，避免跑完后各团队对结果各执一词。",
    sloThreshold: "100% 评测任务启动前具备签核的 Eval Contract（目标、切片、指标、基线、Waiver 规则），跨团队口径争议率 = 0。",
    keyTradeoff: "强制把评测契约写成仓库内的 YAML 配置文件并纳入评审，前期多花半天对齐，省去后期数周反复重跑与扯皮。",
    ciHook: "CI 评测入口脚本校验 `eval-contract.yaml` 的字段完整性（模型版本、数据集版本、阈值、责任人），缺项直接退出非零码。",
    fallbackRollback: "若业务目标临时变更导致原契约失效，立即作废旧评测基线并升版本号重新跑基准，禁止将新旧口径分数横向拼接对比。",
  },
  "TD-T02": {
    pageId: "TD-T02",
    nonGoal: "禁止研发人员在调优 Prompt 时直接查看 Holdout 测试集样例，也不把公开 Benchmark 题库直接拿来冒充内部线上分布。",
    sloThreshold: "Dev / Test / Holdout 数据集物理隔离率 100%，样本去重与防泄漏扫描通过率 100%，Holdout 集每季度轮换比例 ≥ 25%。",
    keyTradeoff: "投入额外人力维护三套独立数据切片与访问权限控制，放弃一套数据打天下的省事做法，守住离线评测对线上表现的预测力。",
    ciHook: "数据集变更 PR 自动运行文本指纹去重（MinHash/Embedding 相似度 > 0.85 告警），Holdout 集仅由只读受限 CI Runner 在发版前拉取。",
    fallbackRollback: "一旦检测到 Holdout 样例疑似泄漏到训练或 Prompt 示例中，立即废弃受污染切片并从近 30 天脱敏线上日志重建新 Holdout 集。",
  },
  "TD-T03": {
    pageId: "TD-T03",
    nonGoal: "不用单一总分掩盖安全红线违规，也不在未做人工校准的情况下直接信任 LLM-as-a-Judge 的打分。",
    sloThreshold: "混合 Oracle 中确定性红线误漏率为 0%，LLM Judge 与人工专家在 100 条校准集上的 Cohen's Kappa ≥ 0.80。",
    keyTradeoff: "将评分拆分为“二元硬门禁（红线/Schema）+ 分项 Rubric 评分”，放弃黑盒 1–10 综合打分，确保失败原因可直接定位修复。",
    ciHook: "修改 Judge Prompt 或升级 Judge 模型时，PR 自动触发 100 条人工校准集验证，Kappa < 0.80 阻断合并。",
    fallbackRollback: "当 LLM Judge 出现分数漂移或服务不可用时，自动降级为确定性规则层硬拦截 + 核心 P0 切片人工快速复核。",
  },
  "TD-T04": {
    pageId: "TD-T04",
    nonGoal: "绝不把单次运行侥幸通过当作稳定性证明，也不拿没有置信区间的 +0.8% 分数浮动作为上线依据。",
    sloThreshold: "核心发布评测重复次数 N ≥ 5，放行判定要求 95% 置信区间下界 ≥ SLO 阈值，且相邻版本提升需满足统计显著性（p < 0.05）。",
    keyTradeoff: "PR 阶段采用低样本快速抽检（N=3）控成本，发版前跑完整重复采样与配对显著性检验，兼顾日常效率与发布严谨性。",
    ciHook: "pre-release 流水线自动执行 N=5 重复评测并计算均值、方差与 95% 置信区间，区间下界跌破红线或波动超标直接阻断。",
    fallbackRollback: "若某切片因模型高方差导致连续统计不显著，立即将该切片移入高风险人工审查队列，同时固定解码参数与候选提示模板收敛波动。",
  },

  // TD-M02: AI 帮你做传统测试 (4 pages)
  "TD-T05": {
    pageId: "TD-T05",
    nonGoal: "不把整份需求文档丢给 AI 漫无目的地生成上百条无关正向用例，忽略本次代码与需求交汇处的真实高危变更。",
    sloThreshold: "基于 PRD Diff + Git Diff 的高危变更风险识别覆盖率 ≥ 95%，生成测试直接命中变更分支的比例 ≥ 85%。",
    keyTradeoff: "先由 Diff 分析脚本提炼变更函数、受影响状态与外部依赖再喂给 AI 生成定向用例，减少上下文噪声并显著提升缺陷命中率。",
    ciHook: "PR 创建时自动运行 Diff 风险摘要机器人，标出高危改动文件及缺失的对应测试切片，未覆盖 P0 风险点时在 PR 评论区高亮阻断。",
    fallbackRollback: "当 Diff 分析工具因大面积重构或跨仓库改动失效时，自动回退为模块级历史高缺陷热区清单，由测试负责人人工圈定必测集。",
  },
  "TD-T06": {
    pageId: "TD-T06",
    nonGoal: "不以 AI 生成了多少条用例或提升了多少行覆盖率作为验收通过标准，严禁恒真断言或仅测 Mock 返回值的空壳测试合入。",
    sloThreshold: "AI 生成的新增测试在变更代码上的增量变异得分（Mutation Score）≥ 70%，且 100% 通过反例（预埋缺陷）变红验证。",
    keyTradeoff: "把原本用于人工逐行评审 AI 测试代码的时间，转为在 CI 自动运行增量变异测试，只对杀死变异体失败的逃逸分支做人工介入。",
    ciHook: "PR 门禁针对新增/修改的业务代码执行增量 Mutation Testing，变异得分低于 70% 或存在未捕获的 P0 边界变异体时阻断合并。",
    fallbackRollback: "若大型重构 PR 触发变异测试超时（> 10 分钟），临时降级为仅对资金/权限/状态核心文件跑变异校验，其余移入 Nightly 补跑。",
  },
  "TD-T07": {
    pageId: "TD-T07",
    nonGoal: "不用单一随机测试替代显式边界值分析，也不在参数组合爆炸场景下靠手工穷举或让 AI 瞎猜用例。",
    sloThreshold: "数值/长度字段 100% 覆盖边界值（min-1, min, max, max+1, null），多开关配置 2-way Pairwise 覆盖率 100%，解析/状态机 Fuzz 连续运行 ≥ 10,000 次零未捕获崩溃。",
    keyTradeoff: "按问题结构精准匹配方法（边界值 + Pairwise 放 PR，带固定 Seed 的属性/Fuzz 放 Nightly），避免把所有测试挤在同一流水线。",
    ciHook: "PR 门禁运行确定性边界值与 Pairwise 生成矩阵；Nightly 执行属性/Fuzz 测试并将新发现的崩溃输入自动最小化后沉淀为固定回归种子。",
    fallbackRollback: "当 Nightly Fuzz 暴露不可控外部依赖超时误报时，立即切断外部网络将 Fuzz 限定在纯逻辑/解析器沙箱内继续执行。",
  },
  "TD-T08": {
    pageId: "TD-T08",
    nonGoal: "不允许在批量测试红灯时直接点击全量重跑覆盖日志，也不允许将上百条同源报错直接转发告警群制造噪音。",
    sloThreshold: "单次构建失败 ≥ 10 条时，100% 原始现场证据在 60 秒内归档落盘，3 分钟内完成根因聚类且告警条数压缩率 ≥ 85%。",
    keyTradeoff: "优先用确定性堆栈帧 + 错误码做硬聚类，再用 LLM 生成簇级根因摘要，既保住零误合并精度，又降低人工排查阅读负担。",
    ciHook: "CI `post-failure` 钩子自动打包日志、抓包与环境快照上传对象存储，并运行聚类脚本在构建报告顶部输出 Top-K 根因簇。",
    fallbackRollback: "若语义聚类摘要服务超时或出错，自动回退为纯确定性堆栈指纹分组表 + 原始证据包下载链接，确保排查链路不中断。",
  },

  // TD-M09: AI 接口、性能与可靠性 (6 pages)
  "TD-A01": {
    pageId: "TD-A01",
    nonGoal: "不用传统 REST 接口的“HTTP 200 + 固定 JSON 字段全等”来验收 AI 接口，禁止漏检隐性截断、空回复与违规内容。",
    sloThreshold: "AI 接口分层断言覆盖率 100%（协议层 HTTP/状态码 + 结构层 Schema + 语义层规则/安全红线），结构化合规率 ≥ 99.5%。",
    keyTradeoff: "把接口断言拆为确定性契约校验与概率性语义校验两层独立报告，避免语义微调破坏底层协议稳定性回归。",
    ciHook: "PR 阶段在 Mock/固定快照模式下运行协议与 Schema 强断言；pre-release 对接真实推理端点验证完整三层断言。",
    fallbackRollback: "若上游模型更新导致语义断言大面积波动但协议层全绿，先锁定协议层门禁并降级语义层为告警，排查模型漂移后再恢复阻塞。",
  },
  "TD-A02": {
    pageId: "TD-A02",
    nonGoal: "不把流式 SSE 接口退化成非流式整包等待测试，也不跳过工具调用中间帧、异步轮询与半途断流场景。",
    sloThreshold: "SSE 首包到达校验、分片顺序拼接、Tool Call 参数 Schema 校验与断流显式错误帧覆盖率 100%，流式解析异常率 < 0.2%。",
    keyTradeoff: "编写轻量级流式协议状态机测试客户端直接消费原始 Chunk，虽然比调用现成 SDK 多写百行代码，但能捕获 SDK 吞掉的断流与乱序缺陷。",
    ciHook: "PR 门禁运行流式 Chunk 边界、工具调用多轮往返与异步任务超时取消测试；Nightly 注入人为断流与慢分片故障验证客户端容错。",
    fallbackRollback: "若流式通道在特定网关或代理下出现不可恢复的缓冲粘包故障，立即通过特性开关降级该端点为非流式分段拉取模式保障可用性。",
  },
  "TD-A03": {
    pageId: "TD-A03",
    nonGoal: "不拿平均响应时间（Mean Latency）或纯 RPS 汇报 AI 服务性能，也不忽视单次成功请求的 Token 成本与 Goodput 达标率。",
    sloThreshold: "核心对话接口 TTFT P95 ≤ 1.2s、TPOT P95 ≤ 45ms/token、ITL P99 ≤ 120ms、Goodput ≥ 95%，单次有效请求 Token 成本偏差 ≤ 10%。",
    keyTradeoff: "在网关与推理引擎同时采集分位数指标与 Token 计费标签，牺牲约 2ms 埋点开销，换取延迟、吞吐与成本三账合一的可观测能力。",
    ciHook: "pre-release 基准流水线跑 50 条代表性负载并比对 TTFT/TPOT/单请求成本基线，任一核心指标退化 > 15% 自动阻断发布。",
    fallbackRollback: "若新版本 Prompt 或模型导致 TPOT 或单请求 Token 成本超标 > 20%，立即回滚 `max_output_tokens` 上限与上一版精简 Prompt。",
  },
  "TD-A04": {
    pageId: "TD-A04",
    nonGoal: "不用短文本固定 Prompt 压测结果推导线上容量，也不在未找到排队拐点和 KV Cache 饱和点前随意扩缩容。",
    sloThreshold: "阶梯压测精确标定最大安全并发（Goodput ≥ 95% 拐点），预留 ≥ 25% 峰值冗余水位，高负载下 GPU OOM 次数 = 0。",
    keyTradeoff: "按真实线上输入/输出 Token 长度长尾分布构造压测流量，虽然压测成本高于短文本发压，但能真实暴露 Prefill 阻塞与显存瓶颈。",
    ciHook: "每周 Nightly 及大版本 pre-release 在镜像压测集群自动执行阶梯负载实验，输出并发-TTFT-Goodput 拐点曲线并归档比对。",
    fallbackRollback: "压测发现安全并发水位低于预期目标时，立即阻断全量放量，先通过网关限流将线上并发锁死在已验证拐点的 80% 以内，同步扩容或优化批处理参数。",
  },
  "TD-A05": {
    pageId: "TD-A05",
    nonGoal: "不在 AI 服务变慢时凭直觉直接加 GPU 或随意调大超时时间，禁止跳过逐层排障直接修改生产参数。",
    sloThreshold: "性能劣化事件 15 分钟内按“网关排队 → 推理 Prefill/Decode → KV Cache 命中与换出 → 外部检索/工具接口”四层完成瓶颈定界，定位准确率 ≥ 95%。",
    keyTradeoff: "全链路强制透传 `trace_id` 并拆分排队时长、首字计算时长、生成时长与外部工具耗时四个独立 Span，避免慢请求沦为黑盒。",
    ciHook: "Nightly 压测报告自动附带四层耗时拆解瀑布图，若某一层耗时占比突发跳变 > 20%（如排队占比骤增），自动触发瓶颈诊断告警。",
    fallbackRollback: "定位到外部检索或工具接口拖慢整体响应时，立即开启该依赖的短超时快速失败与缓存兜底；定位到 KV Cache 换出时，立即调低 `max_num_seqs` 并开启前缀缓存。",
  },
  "TD-A06": {
    pageId: "TD-A06",
    nonGoal: "不在上游超时或 429 限流时做无退避、无预算上限的同步死磕重试，也不允许推理集群在过载时无限堆积请求直至全站雪崩。",
    sloThreshold: "全链路重试预算 ≤ 10%，过载/上游故障时 30 秒内完成自动限流或降级切换，降级后核心业务可用性 ≥ 99.9%，零重试风暴。",
    keyTradeoff: "选择在过载尾部主动快速拒绝非核心请求并将核心流量降级至轻量模型/规则缓存，牺牲部分边缘体验，换取整套集群不雪崩。",
    ciHook: "pre-release 故障注入流水线模拟上游 429、504 与 10 秒慢响应，验证退避抖动、重试预算熔断与多级模型降级开关按预期生效。",
    fallbackRollback: "若自动降级策略引发误切流或抖动，运维通过配置中心执行一键静态锁流（固定走已验证的稳定备用模型或缓存兜底），同时关闭自动探测恢复直至根因修复。",
  },
};
