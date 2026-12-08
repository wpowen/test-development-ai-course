import {
  buildMasterArchSvg,
  buildStageArchSvg,
  type ModuleArchitecturePack,
} from "./types.ts";

/**
 * Group A（基础、AI 辅助传统测试与 AI 服务性能韧性）模块工程架构图包：
 * 覆盖 TD-M01（8 页）、TD-M02（4 页）、TD-M09（6 页），共 3 个模块、18 个页面。
 */
export const groupAModuleArchitectures: ModuleArchitecturePack[] = [
  // =========================================================================
  // TD-M01: 大模型与 AI 系统基础（8 页）
  // =========================================================================
  {
    moduleId: "TD-M01",
    moduleName: "大模型与 AI 系统基础",
    badge: "TD-M01 · 基础与评测",
    masterTitle: "大模型与 AI 系统基础工程架构",
    masterSubtitle: "从 Prompt 资产、责任边界到可审计评测合同与分布裁决",
    masterSvg: buildMasterArchSvg({
      prefix: "m01-master",
      badge: "TD-M01 · 8 阶段架构",
      title: "大模型与 AI 系统基础端到端质量架构",
      subtitle: "8 页覆盖：系统机理 → 边界建模 → 评测合同 → 分布裁决",
      humanLayer:
        "定义风险切片、封存 Holdout、审批分层 Oracle 与发布门禁，独立裁决 Blocker",
      aiLayer: "起草 Prompt 草案与语义初评；严禁自审签发",
      row1Title: "阶段 A：系统机理与被测边界（S01–S04）",
      row1Nodes: [
        {
          code: "S01",
          pageId: "TD-FP01",
          title: "Prompt 工程资产",
          desc: "七面封装与负控验证",
          artifact: "Prompt 包与 0/1/0 收据",
          tone: "teal",
        },
        {
          code: "S02",
          pageId: "TD-F02",
          title: "生命周期责任图",
          desc: "七层归因与版本固定",
          artifact: "责任图与版本 Manifest",
          tone: "blue",
        },
        {
          code: "S03",
          pageId: "TD-F03",
          title: "非确定性变量矩阵",
          desc: "单变量与重复运行",
          artifact: "变量矩阵与重复计划",
          tone: "blue",
        },
        {
          code: "S04",
          pageId: "TD-F04",
          title: "应用形态与边界",
          desc: "控制权、状态与副作用",
          artifact: "信任边界与证据分层",
          tone: "amber",
        },
      ],
      connectorLabel: "边界锁定 → 进入评测合同与数据治理",
      row2Title: "阶段 B：评测合同、数据隔离与统计裁决（S05–S08）",
      row2Nodes: [
        {
          code: "S05",
          pageId: "TD-T01",
          title: "版本化评测合同",
          desc: "先写问题再定指标阈值",
          artifact: "Eval Contract 决策表",
          tone: "teal",
        },
        {
          code: "S06",
          pageId: "TD-T02",
          title: "风险切片与封存",
          desc: "失败成本反推与隔离",
          artifact: "数据卡与 Holdout 清单",
          tone: "green",
        },
        {
          code: "S07",
          pageId: "TD-T03",
          title: "分层复合 Oracle",
          desc: "硬门禁与语义评分离",
          artifact: "Oracle 决策与分歧账",
          tone: "amber",
        },
        {
          code: "S08",
          pageId: "TD-T04",
          title: "重复分布与归因",
          desc: "配对差异与逐次证据",
          artifact: "重复报告与发布解释",
          tone: "green",
        },
      ],
      loops: [
        {
          title: "Blocker 一票否决回流",
          desc: "高风险越界直接阻断，不被平均分抵消",
          tone: "red",
        },
        {
          title: "Holdout 污染触发重采",
          desc: "开发调参触碰封存集即判失效并轮换",
          tone: "amber",
        },
        {
          title: "分歧样本回灌校准集",
          desc: "Judge 与人工分歧沉淀为新规则或样例",
          tone: "teal",
        },
      ],
    }),
    stages: [
      {
        stageCode: "S01",
        name: "Prompt 工程资产化",
        pageId: "TD-FP01",
        title: "一段 Prompt 怎样变成能复现、能测试、能回滚的工程资产",
        input: "零散自然语言指令、业务上下文与下游 Schema 约束",
        output: "可复制 Prompt Package、适配卡、结构自检与 0/1/0 运行收据",
        gate: "七个组成面完整且离线负控跑出 baseline(0) → fault(1) → repair(0)",
        aiRole: "辅助起草指令模板、候选边界样例与 Schema 草案",
        humanRole: "审查七面契约完整性、确认离线负控收据并防止静默回退",
        svg: buildStageArchSvg({
          prefix: "m01-fp01",
          headline: "S01 · TD-FP01：Prompt 七面工程资产与 0/1/0 负控验证",
          col1: {
            title: "输入与失真风险面",
            tone: "blue",
            items: [
              ["单句散装指令", "缺版本与输入边界，无法复现"],
              ["隐式上下文注入", "变量未隔离，易被输入劫持"],
              ["无结构自由输出", "下游解析崩溃且难写断言"],
            ],
          },
          col2: {
            title: "七面封装与负控护栏",
            tone: "teal",
            items: [
              ["四层结构声明", "System/Task/Context/Schema 分离"],
              ["Eval 与 Mutation", "内置固定断言与缺陷注入用例"],
              ["Versioning 锁版", "显式记录模板、适配卡与依赖"],
            ],
          },
          col3: {
            title: "独立证据与准出",
            tone: "green",
            items: [
              ["0/1/0 运行收据", "基线 0、注入 1、修复回归 0"],
              ["完整 Prompt 包", "含适配卡与结构自检清单"],
              ["证据边界标注", "provider=none 不冒充实模效果"],
            ],
          },
          footerTitle: "禁止将单句指令或未做负控的静态包直接当工程资产上线",
          footerDesc:
            "若 fault 注入未触发非零失败，或把离线 Fixture PASS 写成真实模型效果，阶段立即阻断。",
        }),
      },
      {
        stageCode: "S02",
        name: "模型生命周期责任图",
        pageId: "TD-F02",
        title: "大模型回答是怎么产生的，出错时应该查哪一层",
        input: "异常模型响应、调用日志与全链路组件配置快照",
        output: "模型生命周期—测试责任图与版本 Manifest",
        gate: "七个阶段职责清晰，且 Manifest 锁定模型、Prompt、数据、工具与 Scorer 版本",
        aiRole: "整理日志摘要并对照阶段清单提出初步归因假设",
        humanRole: "界定训练态与推理态责任边界，显式登记不可固定的外部依赖",
        svg: buildStageArchSvg({
          prefix: "m01-f02",
          headline: "S02 · TD-F02：七阶段生命周期责任归因与版本 Manifest",
          col1: {
            title: "全链路失真来源",
            tone: "blue",
            items: [
              ["数据与预训练层", "语料偏见、知识截止与事实缺口"],
              ["后训练对齐层", "拒答漂移、格式退化与过拟合"],
              ["部署与推理运行", "量化误差、路由变更与参数漂移"],
            ],
          },
          col2: {
            title: "责任分层与锁版机制",
            tone: "teal",
            items: [
              ["七阶段责任矩阵", "训练/评测/部署/推理/监控解耦"],
              ["五维版本 Manifest", "锁模型、Prompt、数据、工具、Scorer"],
              ["不可控依赖显式化", "托管快照未固定项记入限制账"],
            ],
          },
          col3: {
            title: "独立证据与准出",
            tone: "green",
            items: [
              ["可回放责任图", "单次失败可定位到具体责任层"],
              ["静态字段自检", "缺版本号或混淆阶段立即报错"],
              ["明确未测边界", "训练与实网集成标注 NOT_RUN"],
            ],
          },
          footerTitle: "禁止在缺失版本 Manifest 时跨层甩锅或臆断根因",
          footerDesc:
            "把推理配置变更误归因于模型权重，或隐藏未固定的第三方依赖版本，均判定归因无效。",
        }),
      },
      {
        stageCode: "S03",
        name: "非确定性变量控制",
        pageId: "TD-F03",
        title: "为什么同一个问题问几次，AI 的答案会不一样",
        input: "同一业务提示词、不同长度上下文与解码采样参数配置",
        output: "推理变量—测试设计矩阵与重复运行计划",
        gate: "单变量实验隔离明确，且报告完整保留运行次数、逐次原始结果与风险切片",
        aiRole: "生成不同长度与位置的边界构造文本辅助压测",
        humanRole: "设计单变量对照矩阵，按当前 Provider 实测而非凭印象下结论",
        svg: buildStageArchSvg({
          prefix: "m01-f03",
          headline: "S03 · TD-F03：Token、上下文位置与解码波动控制矩阵",
          col1: {
            title: "四层波动来源",
            tone: "blue",
            items: [
              ["Token 预算截断", "字符数不等于 Token，超限丢信息"],
              ["上下文位置效应", "关键指令落入中段引发遗忘"],
              ["解码与运行波动", "temperature/top_p 与批次浮点差异"],
            ],
          },
          col2: {
            title: "单变量实验设计",
            tone: "teal",
            items: [
              ["预算与位置边界", "构造首/中/尾与临界 Token 用例"],
              ["单因子变量锁定", "每次仅改一个解码或结构变量"],
              ["重复运行计划", "固定种子与次数，采集完整分布"],
            ],
          },
          col3: {
            title: "独立证据与准出",
            tone: "green",
            items: [
              ["逐次结果账本", "保留每次原始输出与失败切片"],
              ["波动区间报告", "不以单次 PASS 代表稳定通过"],
              ["实测边界声明", "离线夹具不可替代 Provider 实测"],
            ],
          },
          footerTitle: "单次 PASS 不构成稳定性证据，严禁多变量混改后归因",
          footerDesc:
            "省略运行次数与逐次结果、或用字符数代替 Token 预算评估截断风险时，直接驳回报告。",
        }),
      },
      {
        stageCode: "S04",
        name: "AI 应用边界与状态建模",
        pageId: "TD-F04",
        title: "AI 应用只是回答问题，还是会查资料、调工具和改状态",
        input: "AI 系统架构图、检索链路、工具清单与外部写入接口说明",
        output: "AI 应用结构、信任边界与证据分层图",
        gate: "按控制权与副作用分类，覆盖状态、Handoff 与终态，且不可逆动作具备独立 Gate",
        aiRole: "梳理工具 Schema 与调用序列草图，标出潜在状态节点",
        humanRole: "穿透营销命名识别真实形态，为检索、工具和写入层补齐 Trace 与硬门禁",
        svg: buildStageArchSvg({
          prefix: "m01-f04",
          headline: "S04 · TD-F04：从纯 LLM 到 Agent 的控制权与信任边界",
          col1: {
            title: "边界扩张风险面",
            tone: "amber",
            items: [
              ["营销命名误导", "把带写入的 Agent 当纯问答测"],
              ["检索与工具污染", "RAG 错引或工具参数越界注入"],
              ["中途与终态漏测", "只看最终回复，忽略真实副作用"],
            ],
          },
          col2: {
            title: "四形态架构分层",
            tone: "teal",
            items: [
              ["控制权分级识别", "区分 LLM/RAG/Workflow/Agent"],
              ["信任边界标注", "标明状态、Handoff 与权限边界"],
              ["不可逆动作 Gate", "写库/支付/发信强制独立门禁"],
            ],
          },
          col3: {
            title: "独立证据与准出",
            tone: "green",
            items: [
              ["结构与边界图", "含状态转移、工具与终态校验"],
              ["分层 Trace 契约", "新增一层即补齐对应可观测点"],
              ["副作用实态校验", "查真实状态而非仅看自然语言"],
            ],
          },
          footerTitle: "禁止用纯文本问答用例验收具备工具调用与写状态的系统",
          footerDesc:
            "任何可改写外部状态或不可逆动作的节点若缺少独立 Gate 与终态证据，一律禁止放行。",
        }),
      },
      {
        stageCode: "S05",
        name: "版本化评测合同",
        pageId: "TD-T01",
        title: "评测开始前要约定什么，结果才不会各说各话",
        input: "业务风险目标、被测系统版本、数据分布假设与发布决策需求",
        output: "版本化 Eval Contract 与发布决策表",
        gate: "合同写清八项核心要素，指标具备明确分母与阈值依据，且缺失/冲突不归一成 PASS",
        aiRole: "按模板生成评测合同初稿并检查字段缺失项",
        humanRole: "拍板业务风险优先级、签署阈值依据与 stop state，承担发布裁决责任",
        svg: buildStageArchSvg({
          prefix: "m01-t01",
          headline: "S05 · TD-T01：先写问题后定指标的可审计评测合同",
          col1: {
            title: "无合同评测失真",
            tone: "blue",
            items: [
              ["先选指标后找题", "脱离业务风险，高分无意义"],
              ["口径随时漂移", "分母与聚合方式变动致对比失效"],
              ["异常静默吞没", "缺失与 NOT_RUN 被混算成 PASS"],
            ],
          },
          col2: {
            title: "八项可审计契约",
            tone: "teal",
            items: [
              ["对象与风险对齐", "锁被测版本、业务风险与数据分布"],
              ["指标与阈值依据", "显式定义 Oracle、分母与聚合口径"],
              ["权责与 Stop State", "明确 Owner 与触发停机/拒发条件"],
            ],
          },
          col3: {
            title: "独立证据与准出",
            tone: "green",
            items: [
              ["版本化合同件", "可 diff、可审计、绑定本次评审"],
              ["发布决策表", "PASS/BLOCK/STOP 状态互斥清晰"],
              ["字段变异负控", "合同缺项能被离线检查准确拦截"],
            ],
          },
          footerTitle: "禁止在未签署 Eval Contract 或缺失分母定义前启动评测结论",
          footerDesc:
            "任何把缺失数据、冲突结果或 NOT_RUN 静默折算为 PASS 的汇总逻辑，均视为严重违约。",
        }),
      },
      {
        stageCode: "S06",
        name: "评测集切片与 Holdout 隔离",
        pageId: "TD-T02",
        title: "评测样例怎么分组，才能避免调参时偷看最终答案",
        input: "历史失败案例、业务高危场景清单与候选评测样本池",
        output: "Eval dataset、数据卡、切片矩阵与 Holdout 清单",
        gate: "每条样例含来源/切片/Oracle/Owner，且 dev 与 holdout 权限物理或逻辑分离",
        aiRole: "辅助扩写同分布合成样例、执行近重复检测与标签初分",
        humanRole: "按失败成本分配切片权重，封存并管控 Holdout 访问权限与时间边界",
        svg: buildStageArchSvg({
          prefix: "m01-t02",
          headline: "S06 · TD-T02：失败成本驱动的风险切片与 Holdout 隔离",
          col1: {
            title: "数据集污染风险",
            tone: "amber",
            items: [
              ["数据可得性偏见", "只测好拿的样例，漏掉高损长尾"],
              ["调参过拟合泄漏", "评测集被反复查看沦为训练集"],
              ["重复与时间穿越", "近重复虚高分数、旧规则错判新态"],
            ],
          },
          col2: {
            title: "切片治理与封存机制",
            tone: "teal",
            items: [
              ["失败成本反推", "按业务损失设计高危风险切片"],
              ["四元元数据绑定", "来源、slice、Oracle、owner 齐全"],
              ["Dev/Holdout 隔离", "权限分离、去重审计与时间边界"],
            ],
          },
          col3: {
            title: "独立证据与准出",
            tone: "green",
            items: [
              ["数据卡与切片矩阵", "每类风险覆盖度与盲区透明可见"],
              ["封存 Holdout 账本", "仅限准出验收单向读取与轮换"],
              ["去重与分歧记录", "重复样本与标注分歧机器留痕"],
            ],
          },
          footerTitle: "禁止用参与过 Prompt 调优的开发集分数直接签发上线结论",
          footerDesc:
            "一旦 Holdout 样本暴露给调参环节或去重校验未通过，该封存集立即作废并触发重采。",
        }),
      },
      {
        stageCode: "S07",
        name: "分层复合 Oracle",
        pageId: "TD-T03",
        title: "AI 答案没有标准答案时，怎样判断它到底对不对",
        input: "开放式模型输出、业务规则规范、Judge Rubric 与人工抽检样本",
        output: "风险—Oracle 决策表与分歧升级记录",
        gate: "每项风险绑定主 Oracle 与失败动作，Blocker 与语义分分离，Judge 版本与分歧留痕",
        aiRole: "执行低风险语义初评、提取 rubric 证据片段并标出低置信样本",
        humanRole: "定义确定性硬门禁、校准 Judge 偏差并裁决高风险与分歧升级样本",
        svg: buildStageArchSvg({
          prefix: "m01-t03",
          headline: "S07 · TD-T03：四层复合 Oracle 与高风险 Blocker 隔离",
          col1: {
            title: "单一 Judge 失效面",
            tone: "amber",
            items: [
              ["未校准 Judge 偏见", "长度偏好、自评偏爱与格式误判"],
              ["平均分掩盖红线", "安全/合规越界被高流畅分抵消"],
              ["标准漂移难追溯", "Rubric 与裁判模型变动无记录"],
            ],
          },
          col2: {
            title: "四层判据编排架构",
            tone: "teal",
            items: [
              ["L1 确定性 Gate", "Schema、权限与禁用词硬拦截"],
              ["L2 业务规则校验", "金额、状态与领域不变量核对"],
              ["L3/L4 语义与人工", "版本化 Judge 初评 + 人工复核"],
            ],
          },
          col3: {
            title: "独立证据与准出",
            tone: "green",
            items: [
              ["风险-Oracle 映射", "每类风险指定主判据与失败动作"],
              ["Blocker 独立通道", "一票否决项绝不混入均值计算"],
              ["分歧升级账本", "保存 Judge 版本、Rubric 与仲裁"],
            ],
          },
          footerTitle: "禁止把所有评判交给未经校准的单一 LLM Judge",
          footerDesc:
            "若高风险 Blocker 可被连续语义平均分抵消，或 Judge 版本与分歧记录缺失，立即阻断。",
        }),
      },
      {
        stageCode: "S08",
        name: "重复运行与分布裁决",
        pageId: "TD-T04",
        title: "一次评测结果不稳定，重复几次后应该怎样下结论",
        input: "多轮重复评测原始记录、新旧版本配对输出与 Blocker 清单",
        output: "重复运行报告与发布解释模板",
        gate: "声明估计目标与分母、汇总可回链到 raw run，且 Blocker 不被连续分数抵消",
        aiRole: "辅助聚合重复日志、生成配对差异摘要与图表草稿",
        humanRole: "审定估计口径（固定集 vs 广义任务）、检验统计假设并签发发布解释",
        svg: buildStageArchSvg({
          prefix: "m01-t04",
          headline: "S08 · TD-T04：从点估计到重复分布与配对差异裁决",
          col1: {
            title: "统计误判风险面",
            tone: "blue",
            items: [
              ["点估计幻觉", "单次均值波动掩盖尾部崩塌"],
              ["集内集外混淆", "把固定 Benchmark 外推成通用能力"],
              ["独立对比低效", "未做配对导致样本方差吞掉信号"],
            ],
          },
          col2: {
            title: "分布统计与配对引擎",
            tone: "teal",
            items: [
              ["声明估计目标", "区分固定集表现与广义任务分布"],
              ["同题配对比较", "按 case 对齐新旧差异压低方差"],
              ["分母与原始回链", "每项指标可下钻至 raw run 明细"],
            ],
          },
          col3: {
            title: "独立证据与准出",
            tone: "green",
            items: [
              ["重复分布报告", "含逐次结果、区间与切片波动"],
              ["Blocker 独立列出", "严重失败单独阻断，不与均值抵消"],
              ["发布解释模板", "诚实标注样本量与统计前提限制"],
            ],
          },
          footerTitle: "禁止以单次点估计或脱离原始明细的黑盒均分作为发布结论",
          footerDesc:
            "未声明分母与估计目标、无法回链 raw run、或用均分掩盖 Blocker 时，裁决无效。",
        }),
      },
    ],
  },

  // =========================================================================
  // TD-M02: AI 帮你做传统测试（4 页）
  // =========================================================================
  {
    moduleId: "TD-M02",
    moduleName: "AI 帮你做传统测试",
    badge: "TD-M02 · AI 提效守门",
    masterTitle: "AI 辅助传统测试工程架构",
    masterSubtitle: "让 AI 只产带证据候选，用变异检测力、数据合同与因果实验守门",
    masterSvg: buildMasterArchSvg({
      prefix: "m02-master",
      badge: "TD-M02 · 4 阶段架构",
      title: "AI 辅助传统测试质量守门架构",
      subtitle: "4 步全链路：变更风险溯源 → 变异验真 → 数据合同 → 证据聚类",
      humanLayer:
        "掌控独立 Oracle、审批测试入库、定性根因并守住 UNKNOWN 与 Mutation 红线",
      aiLayer: "提出带引用风险、测试候选与聚类假设；无权改断言或定根因",
      row1Title: "阶段 A：变更风险溯源与检测力验真（S01–S02）",
      row1Nodes: [
        {
          code: "S01",
          pageId: "TD-T05",
          title: "PRD-Diff 风险溯源",
          desc: "引用门禁阻断虚构政策",
          artifact: "风险候选包与 0→2→0",
          tone: "blue",
        },
        {
          code: "S02",
          pageId: "TD-T06",
          title: "生成测试变异验真",
          desc: "独立 Oracle 杀死变异体",
          artifact: "Mutation 处置报告",
          tone: "teal",
        },
      ],
      connectorLabel: "高风险与强断言就绪 → 进入数据构造与失败归因",
      row2Title: "阶段 B：系统化数据构造与证据优先归因（S03–S04）",
      row2Nodes: [
        {
          code: "S03",
          pageId: "TD-T07",
          title: "数据方法决策矩阵",
          desc: "按失败模型选法并收缩",
          artifact: "生成合同与最小反例",
          tone: "amber",
        },
        {
          code: "S04",
          pageId: "TD-T08",
          title: "证据优先失败聚类",
          desc: "保真原始日志与实验定因",
          artifact: "实验账本与 UNKNOWN 门",
          tone: "green",
        },
      ],
      loops: [
        {
          title: "缺引用/虚构政策即阻断",
          desc: "风险候选无 PRD/Diff 锚点一律拦截",
          tone: "red",
        },
        {
          title: "Survived 变异体倒逼补强",
          desc: "未杀变异体退回重写独立断言，禁改预期",
          tone: "amber",
        },
        {
          title: "最小反例固化回归集",
          desc: "随机/属性发现的失败收缩后沉淀为固定用例",
          tone: "teal",
        },
      ],
    }),
    stages: [
      {
        stageCode: "S01",
        name: "PRD 与 Diff 风险溯源",
        pageId: "TD-T05",
        title: "需求和代码同时变更：这次最该测的风险在哪里",
        input: "需求变更文档（PRD）、设计变更、代码 Diff 与既有 Oracle 基线",
        output: "版本化 PRD-Diff 风险候选包、引用门禁与 0→2→0 报告",
        gate: "每条风险候选回链到 requirement/diff/oracle/owner，缺引用或虚构政策立即阻断",
        aiRole: "交叉扫描需求与代码 Diff，提出带精确行号/条款引用的风险候选",
        humanRole: "核验引用真实性、补齐隐性影响面并确认最终测试优先级与 Owner",
        svg: buildStageArchSvg({
          prefix: "m02-t05",
          headline: "S01 · TD-T05：四类变更输入与强引用门禁风险分析",
          col1: {
            title: "变更输入与失真面",
            tone: "blue",
            items: [
              ["四类变更混杂", "需求/设计/Oracle/代码变动交织"],
              ["AI 幻觉补全", "缺证据时虚构业务规则或政策"],
              ["只看局部 Diff", "忽略调用链与上游隐性影响面"],
            ],
          },
          col2: {
            title: "可追溯引用门禁",
            tone: "teal",
            items: [
              ["四锚点强绑定", "Requirement/Diff/Oracle/Owner"],
              ["引用自动校验", "缺锚点或冲突条目直接拦截"],
              ["直接 vs 完整面", "显式区分改动点与波及边界"],
            ],
          },
          col3: {
            title: "独立证据与准出",
            tone: "green",
            items: [
              ["风险候选包", "版本化落盘，拒绝口头清单"],
              ["0→2→0 负控报告", "两类缺引用故障均被精准捕获"],
              ["冲突显式留白", "需求与代码矛盾交人工拍板"],
            ],
          },
          footerTitle: "禁止无引用依据或由 AI 自行脑补业务政策的风险条目进入测试计划",
          footerDesc:
            "若风险项无法回链至具体需求条款、代码 Diff 或 Oracle，或把未解决冲突静默抚平，立即阻断。",
        }),
      },
      {
        stageCode: "S02",
        name: "AI 生成测试的变异验真",
        pageId: "TD-T06",
        title: "AI 生成测试的验收：先证明它真的能抓到缺陷",
        input: "AI 生成的候选测试代码、批准 Baseline 与独立构造的缺陷变异体",
        output: "AI 测试候选包、独立 Oracle 与 Mutation 处置报告",
        gate: "候选测试通过批准基线，且在独立 Mutation 上证明 killed（非全绿空断言）",
        aiRole: "批量生成候选测试脚手架与边界断言草案，始终保持候选态",
        humanRole: "维护独立业务 Oracle、审查 survived/no-coverage 变异体并批准入库",
        svg: buildStageArchSvg({
          prefix: "m02-t06",
          headline: "S02 · TD-T06：候选测试隔离与独立 Mutation 检测力验真",
          col1: {
            title: "生成测试虚假繁荣",
            tone: "amber",
            items: [
              ["全绿空断言", "照抄实现写预期，永远不会失败"],
              ["覆盖率幻觉", "高行覆盖但未校验关键业务状态"],
              ["迎合错误实现", "失败后直接改 expected 蒙混过关"],
            ],
          },
          col2: {
            title: "独立 Oracle 与变异门",
            tone: "teal",
            items: [
              ["候选态隔离", "AI 测试未经检验不得合入主干"],
              ["批准基线校验", "先跑 Baseline 确认无误报漂移"],
              ["独立变异注入", "统计 killed/survived/no coverage"],
            ],
          },
          col3: {
            title: "独立证据与准出",
            tone: "green",
            items: [
              ["0→1→0 负控证明", "守卫反转变异必须命中目标断言"],
              ["Mutation 处置账", "逐条处理 survived 与无覆盖项"],
              ["准入签发记录", "经人工核对独立 Oracle 后入库"],
            ],
          },
          footerTitle: "禁止将行覆盖率等同于检测力，严禁通过改预期迎合错误实现",
          footerDesc:
            "若独立故障注入未触发目标 Oracle 失败（fault=0），该批 AI 生成测试不得合并。",
        }),
      },
      {
        stageCode: "S03",
        name: "数据方法决策与最小反例",
        pageId: "TD-T07",
        title: "边界值、组合测试和随机测试，什么时候该用哪一种",
        input: "目标接口失败模型（阈值/离散交互/不变量/未知输入面）与约束规则",
        output: "数据方法决策矩阵、版本化生成合同与最小反例回归",
        gate: "按失败模型选法，生成合同锁定域/约束/Oracle/预算/权限，失败输入可收缩重放",
        aiRole: "辅助梳理输入域约束、生成组合表草案与属性测试模板",
        humanRole: "按缺陷机理选择测试数据方法，确认环境授权并将最小反例固化为回归",
        svg: buildStageArchSvg({
          prefix: "m02-t07",
          headline: "S03 · TD-T07：失败模型驱动的数据构造与最小反例收缩",
          col1: {
            title: "数据构造误区",
            tone: "blue",
            items: [
              ["按热度选工具", "拿随机 fuzz 测明确阈值边界"],
              ["无约束脏输入", "触发浅层校验失败，到不了核心"],
              ["反例不可复现", "缺 seed 与环境快照，无法定位"],
            ],
          },
          col2: {
            title: "四法矩阵与生成合同",
            tone: "teal",
            items: [
              ["四类失败映射", "边界值/组合/属性不变量/模糊测试"],
              ["版本化生成合同", "锁输入域、约束、Oracle 与预算"],
              ["收缩与回放引擎", "记录 seed，自动缩减至最小反例"],
            ],
          },
          col3: {
            title: "独立证据与准出",
            tone: "green",
            items: [
              ["方法决策矩阵", "清晰说明选法依据与盲区边界"],
              ["确定性回放包", "最小反例 + seed + 运行环境快照"],
              ["固化回归用例", "幂等或边界缺陷永久锁入回归集"],
            ],
          },
          footerTitle: "禁止无生成合同、无授权范围或不可复现的随机压测直接进入结论",
          footerDesc:
            "发现的失败若未保存 seed 与回放环境、未收缩为最小反例并纳入固定回归，即判定未完成回流。",
        }),
      },
      {
        stageCode: "S04",
        name: "证据优先的失败聚类与归因",
        pageId: "TD-T08",
        title: "一批测试同时失败：先保留证据，再做失败聚类",
        input: "批量失败测试日志、Trace ID、构建版本与原始错误工件",
        output: "证据链接式失败聚类、假设实验账本与 UNKNOWN 门禁报告",
        gate: "只追加保留原始事件；缺 Trace 或混合版本保持 UNKNOWN；仅独立实验可升级根因",
        aiRole: "在只读原始证据层上提出候选失败簇与待验证假设，禁止定性根因",
        humanRole: "审定证据完整性、设计控制变量实验验证假设并作为 Owner 签发 Verified Cause",
        svg: buildStageArchSvg({
          prefix: "m02-t08",
          headline: "S04 · TD-T08：只追加证据保全、候选聚类与因果实验门禁",
          col1: {
            title: "批量失败归因陷阱",
            tone: "amber",
            items: [
              ["聚类抹掉未知", "AI 强行归类把 UNKNOWN 聚没"],
              ["原始工件被覆盖", "派生摘要替代原日志，失去证据"],
              ["跨版本混聚误导", "不同构建或环境失败混为一谈"],
            ],
          },
          col2: {
            title: "四步权限分层流水线",
            tone: "teal",
            items: [
              ["只追加证据层", "锁定 Trace、版本与原始报错快照"],
              ["AI 候选簇生成", "每簇强制附原事件链接，只做假设"],
              ["UNKNOWN 硬门禁", "缺 Trace 或混版本强制落入 UNKNOWN"],
            ],
          },
          col3: {
            title: "独立证据与准出",
            tone: "green",
            items: [
              ["证据链接聚类", "任意聚类结论可回溯至原始失败"],
              ["假设实验账本", "仅控制实验通过才升 Verified Cause"],
              ["UNKNOWN 门禁报告", "显式暴露不可归因缺口与负责人"],
            ],
          },
          footerTitle: "禁止将 AI 聚类标签直接当根因，严禁吞没 UNKNOWN 失败样本",
          footerDesc:
            "缺失 Trace/版本对齐时必须返回 UNKNOWN；没有独立控制实验与 Owner 签字不得升级为已确认根因。",
        }),
      },
    ],
  },

  // =========================================================================
  // TD-M09: AI 接口、性能与可靠性（6 页）
  // =========================================================================
  {
    moduleId: "TD-M09",
    moduleName: "AI 接口、性能与可靠性",
    badge: "TD-M09 · 接口性能韧性",
    masterTitle: "AI 接口、性能与可靠性工程架构",
    masterSubtitle: "覆盖五测试面、四协议状态机、Goodput 容量拐点、逐层排障与预算韧性",
    masterSvg: buildMasterArchSvg({
      prefix: "m09-master",
      badge: "TD-M09 · 6 阶段架构",
      title: "AI 服务接口、性能与可靠性质量架构",
      subtitle: "6 页全链路：协议契约 → 状态机 → 指标口径 → 容量拐点 → 排障 → 韧性",
      humanLayer:
        "严守指标分母、校验到达守恒与 Goodput 口径，审批降级质量安全底线",
      aiLayer: "辅助生成协议夹具与慢请求初筛；严禁伪造硬件容量结论",
      row1Title: "阶段 A：接口契约、流式状态机与体感指标（S01–S03）",
      row1Nodes: [
        {
          code: "S01",
          pageId: "TD-A01",
          title: "AI API 五测试面",
          desc: "协议/行为/算力/成本/韧性",
          artifact: "Manifest 与错误分类表",
          tone: "blue",
        },
        {
          code: "S02",
          pageId: "TD-A02",
          title: "四协议状态机",
          desc: "SSE/结构化/工具/异步",
          artifact: "状态机与重放报告",
          tone: "teal",
        },
        {
          code: "S03",
          pageId: "TD-A03",
          title: "体感与成本指标",
          desc: "TTFT/TPOT/Goodput 口径",
          artifact: "公式卡与事件夹具",
          tone: "green",
        },
      ],
      connectorLabel: "契约与指标校准完毕 → 进入容量拐点、排障与韧性门禁",
      row2Title: "阶段 B：容量压测、瓶颈诊断与故障韧性（S04–S06）",
      row2Nodes: [
        {
          code: "S04",
          pageId: "TD-A04",
          title: "容量与 Goodput 拐点",
          desc: "开放/封闭负载与守恒",
          artifact: "负载 Manifest 与容量报",
          tone: "amber",
        },
        {
          code: "S05",
          pageId: "TD-A05",
          title: "逐层慢请求排障",
          desc: "排队/Prefill/Decode/KV",
          artifact: "诊断树与单变量实验",
          tone: "blue",
        },
        {
          code: "S06",
          pageId: "TD-A06",
          title: "重试限流与降级",
          desc: "错误分类与四预算护栏",
          artifact: "韧性状态机与故障证",
          tone: "teal",
        },
      ],
      loops: [
        {
          title: "Goodput 剔除质安失败",
          desc: "低质/越界/截断响应绝不计入有效吞吐",
          tone: "red",
        },
        {
          title: "降级链路强制过安全门",
          desc: "Fallback 模型与简化路径同样接受质量安全审计",
          tone: "amber",
        },
        {
          title: "离线夹具严禁外推 SLA",
          desc: "所有指标与拐点显式标注 fixture-only 边界",
          tone: "teal",
        },
      ],
    }),
    stages: [
      {
        stageCode: "S01",
        name: "AI API 五测试面建模",
        pageId: "TD-A01",
        title: "测试普通接口和 AI 接口，断言方式有什么不同",
        input: "生成式 API 契约文档、请求参数规范、计费规则与错误码清单",
        output: "AI API 测试面、请求 Manifest 与错误分类表",
        gate: "分离共同协议与 AI 新增变量，未知供应商内部状态标为 UNKNOWN，错误分类可驱动恢复",
        aiRole: "对照契约列出候选边界参数与错误码覆盖清单",
        humanRole: "划分五大测试面断言口径，审定错误分类与安全失败策略",
        svg: buildStageArchSvg({
          prefix: "m09-a01",
          headline: "S01 · TD-A01：普通 REST 与生成式 AI API 的五个测试面",
          col1: {
            title: "传统 REST 断言盲区",
            tone: "blue",
            items: [
              ["只测 HTTP 200", "忽略内容幻觉、截断与语义漂移"],
              ["无视算力与成本", "Token 暴涨与长尾延迟无告警"],
              ["黑盒状态乱猜", "把供应商未知内部态当确定值"],
            ],
          },
          col2: {
            title: "五测试面契约分层",
            tone: "teal",
            items: [
              ["协议与模型行为", "确定性状态码 + 分层行为断言"],
              ["算力与成本面", "监控 Token 消耗与预算边界"],
              ["错误分类驱动", "按可重试/不可重试映射恢复动作"],
            ],
          },
          col3: {
            title: "独立证据与准出",
            tone: "green",
            items: [
              ["请求 Manifest", "锁定模型、解码参数与上下文预算"],
              ["错误分类表", "明确重试、退避或安全失败出口"],
              ["UNKNOWN 显式化", "托管黑盒指标绝不靠猜测补齐"],
            ],
          },
          footerTitle: "禁止仅用普通 REST 状态码断言验收生成式 AI 接口",
          footerDesc:
            "若未拆分协议与 AI 新增变量、隐藏未知供应商状态或错误分类无法驱动安全恢复，阶段阻断。",
        }),
      },
      {
        stageCode: "S02",
        name: "四协议状态机自动化",
        pageId: "TD-A02",
        title: "AI 接口边生成边返回，还会调用工具，自动化测试怎么写",
        input: "SSE 流分片事件、结构化 JSON 契约、工具调用账本与异步任务回执",
        output: "四协议状态机、故障矩阵与重放报告",
        gate: "四类协议均具备过程 Oracle，工具结果经真实状态校验，异步任务收敛至唯一可解释终态",
        aiRole: "辅助编写分片重组解析器与异常事件注入用例脚本",
        humanRole: "定义四类状态机合法转移图，验收真实副作用账本而非仅看最终文本",
        svg: buildStageArchSvg({
          prefix: "m09-a02",
          headline: "S02 · TD-A02：SSE、结构化、工具调用与异步任务四状态机",
          col1: {
            title: "终态掩盖中途故障",
            tone: "amber",
            items: [
              ["SSE 断流与乱序", "中途丢帧或无 DONE 结束符"],
              ["结构化中途破损", "流式 JSON 截断或字段类型漂移"],
              ["工具与异步失控", "重复写入副作用或任务悬空多终态"],
            ],
          },
          col2: {
            title: "四协议过程状态机",
            tone: "teal",
            items: [
              ["SSE 流状态机", "校验首包、分片序、取消与终结符"],
              ["结构化输出校验", "增量解析与完整 Schema 双门禁"],
              ["工具调用与副作用", "核对参数合法性及外部真实状态"],
              ["异步任务收敛机", "幂等轮询并锁定唯一合法终态"],
            ],
          },
          col3: {
            title: "独立证据与准出",
            tone: "green",
            items: [
              ["四协议过程 Oracle", "逐步断言状态转移而非只看末句"],
              ["故障矩阵与重放", "断连/超时/重复回调全量回放验证"],
              ["真实状态账本", "验证写库/外部调用结果与声明一致"],
            ],
          },
          footerTitle: "禁止只断言最终拼接文本而跳过流式过程与工具真实副作用校验",
          footerDesc:
            "工具调用未核对真实状态账本，或异步任务出现不可解释/重复终态时，自动化用例不予通过。",
        }),
      },
      {
        stageCode: "S03",
        name: "体感、吞吐与成本指标口径",
        pageId: "TD-A03",
        title: "AI 服务快不快、能处理多少请求、花多少钱，应该看哪些指标",
        input: "请求级时间戳事件流（发包/首字/逐字/完成）、Token 计量与质安判据结果",
        output: "指标公式卡、事件夹具与机器可读报告",
        gate: "所有公式可由原始事件重算，Goodput 严格剔除质量/安全失败，且标明分母与切片",
        aiRole: "协助编写事件聚合脚本与分位数可视化报告模板",
        humanRole: "锁定 TTFT/TPOT/Goodput/单次成本公式分母，杜绝指标口径造假与外推",
        svg: buildStageArchSvg({
          prefix: "m09-a03",
          headline: "S03 · TD-A03：TTFT、TPOT、Goodput 与成本的可重算公式卡",
          col1: {
            title: "指标失真陷阱",
            tone: "blue",
            items: [
              ["分母算错或混用", "含失败请求拉偏延迟与吞吐"],
              ["裸 TPS 掩盖质量", "高速吐垃圾也被算作高吞吐"],
              ["均值掩盖长尾", "缺 P95/P99 与输入长度切片"],
            ],
          },
          col2: {
            title: "事件级公式重算引擎",
            tone: "teal",
            items: [
              ["TTFT 与 TPOT", "从请求发出、首字与末字时间戳算"],
              ["Goodput 有效吞吐", "仅计入满足 SLA 且质安达标请求"],
              ["切片成本核算", "按输入/输出 Token 与单价拆解"],
            ],
          },
          col3: {
            title: "独立证据与准出",
            tone: "green",
            items: [
              ["可审计公式卡", "明确分子、分母、切片与剔除规则"],
              ["原始事件重算", "机器可读报告可由事件夹具复算"],
              ["Fixture 边界声明", "离线夹具数值绝不冒充实网性能"],
            ],
          },
          footerTitle: "禁止将包含质量/安全失败请求的裸吞吐当作 Goodput 汇报",
          footerDesc:
            "若指标无法由原始时间戳与 Token 事件独立重算，或缺失分母与切片定义，报告立即驳回。",
        }),
      },
      {
        stageCode: "S04",
        name: "工作负载与容量拐点压测",
        pageId: "TD-A04",
        title: "AI 服务能扛多少用户，怎样找到开始排队和掉速的临界点",
        input: "输入/输出 Token 分布、到达率模型、并发阶梯、缓存命中假设与质量切片",
        output: "工作负载 Manifest、阶梯实验与容量报告",
        gate: "到达守恒可核对、容量基于 Goodput 而非裸 RPS，且严禁将 fixture 数字外推为硬件 SLA",
        aiRole: "生成多梯度负载配置清单与阶梯曲线拟合摘要",
        humanRole: "选择开放/封闭负载模型、核对到达守恒并基于 Goodput 拐点划定安全余量",
        svg: buildStageArchSvg({
          prefix: "m09-a04",
          headline: "S04 · TD-A04：六项负载固定、到达守恒与 Goodput 容量拐点",
          col1: {
            title: "压测失真风险面",
            tone: "amber",
            items: [
              ["压到目标即停", "不知拐点在哪，更不知余量几何"],
              ["封闭负载掩排队", "请求等返回才发下一个，隐藏雪崩"],
              ["Token 分布失真", "短文本压测结果外推长上下文"],
            ],
          },
          col2: {
            title: "阶梯负载与守恒校验",
            tone: "teal",
            items: [
              ["六项负载 Manifest", "锁 I/O Token、到达率、并发与缓存"],
              ["开放 vs 封闭对照", "用开放到达暴露真实排队积压"],
              ["到达守恒与拐点", "校验发包=完成+失败+在途，寻拐点"],
            ],
          },
          col3: {
            title: "独立证据与准出",
            tone: "green",
            items: [
              ["阶梯实验曲线", "标注 Goodput 拐点与安全余量区间"],
              ["守恒核对账本", "杜绝压测机丢包或静默掉载"],
              ["严禁跨环境外推", "fixture-only 结论绝不写成生产 SLA"],
            ],
          },
          footerTitle: "禁止以裸 RPS 替代 Goodput 拐点，严禁把离线夹具数字写成硬件 SLA",
          footerDesc:
            "若负载 Manifest 缺失六项前提、到达守恒校验失败或未测出排队拐点，容量报告不予签发。",
        }),
      },
      {
        stageCode: "S05",
        name: "推理服务逐层瓶颈排障",
        pageId: "TD-A05",
        title: "AI 服务变慢：按排队、模型、缓存和外部接口逐层排查",
        input: "用户体感慢请求样本、阶段延迟指标、分布式 Trace 与资源遥测信号",
        output: "瓶颈诊断树、Trace 对照和实验记录",
        gate: "结论回链至慢请求与阶段证据，相关性经单变量实验验证，缺失内部指标不被伪造",
        aiRole: "按阶段归类慢请求 Trace 并列出候选瓶颈假设路径",
        humanRole: "沿诊断树逐层隔离变量、执行单变量对照实验并识别托管黑盒观测盲区",
        svg: buildStageArchSvg({
          prefix: "m09-a05",
          headline: "S05 · TD-A05：排队、Prefill、Decode、KV 与下游五层排障",
          col1: {
            title: "无数据调优误区",
            tone: "blue",
            items: [
              ["单一变慢笼统看", "混淆排队积压与模型解码变慢"],
              ["相关性当因果", "看 GPU 偏高就直接扩容忽略上游"],
              ["脑补黑盒指标", "托管 API 无 KV 数据却强行归因"],
            ],
          },
          col2: {
            title: "逐层诊断与单变量验证",
            tone: "teal",
            items: [
              ["排队与 Prefill 层", "查队列等待、长 Prompt 首字耗时"],
              ["Decode 与 KV 层", "查逐字间隔、显存换出与缓存失效"],
              ["下游与单变量实验", "隔离工具/RAG 延迟，单因子验证修法"],
            ],
          },
          col3: {
            title: "独立证据与准出",
            tone: "green",
            items: [
              ["瓶颈诊断树", "症状→阶段指标→Trace→资源逐层回链"],
              ["实验前后对照", "证明单一改动带来目标阶段改善"],
              ["盲区显式标记", "不可见内部遥测标为 NOT_OBSERVED"],
            ],
          },
          footerTitle: "禁止仅凭相关性猜测瓶颈，严禁伪造托管服务不可见的内部指标",
          footerDesc:
            "任何优化结论必须回链至具体慢请求 Trace 并通过单变量实验验证，否则不予采信。",
        }),
      },
      {
        stageCode: "S06",
        name: "错误分类、预算重试与安全降级",
        pageId: "TD-A06",
        title: "AI 服务出错后，什么时候该重试、限流或直接降级",
        input: "五类故障注入矩阵、请求 Deadline、四类预算上限与 Fallback 备选链路",
        output: "韧性状态机、故障矩阵与恢复证据",
        gate: "不可重试错误零循环，重试受次数/时间/Token/成本四预算约束，Fallback 纳入门禁",
        aiRole: "辅助生成多故障组合注入脚本与恢复日志摘要",
        humanRole: "制定错误分级恢复矩阵、设定四预算熔断红线并审批降级后的质安底线",
        svg: buildStageArchSvg({
          prefix: "m09-a06",
          headline: "S06 · TD-A06：错误分级、四预算重试护栏与安全降级门禁",
          col1: {
            title: "脆弱恢复放大风险",
            tone: "amber",
            items: [
              ["无脑重试风暴", "400/鉴权错死循环或击穿限流"],
              ["预算与超时失控", "重试叠加耗尽 Deadline 与 Token 费"],
              ["降级绕过安全门", "切小模型后发生越界或无声错写"],
            ],
          },
          col2: {
            title: "韧性状态机与四预算",
            tone: "teal",
            items: [
              ["五类错误分级", "瞬态/限流/超时/契约错/副作用错"],
              ["四维硬预算护栏", "同时约束次数、时间、Token、成本"],
              ["幂等与安全降级", "写操作禁盲重试；Fallback 过质安门"],
            ],
          },
          col3: {
            title: "独立证据与准出",
            tone: "green",
            items: [
              ["韧性状态机", "明确重试、限流、降级与转人工出口"],
              ["故障注入恢复证", "每条分支均经注入实测而非纸面代码"],
              ["降级质安评估", "证明 Fallback 未突破业务安全底线"],
            ],
          },
          footerTitle: "未经过故障注入验证的韧性设计视为无效，严禁降级绕过质安门禁",
          footerDesc:
            "出现不可重试错误循环、突破四类预算上限、或降级后直接放行高风险越界输出时，立即阻断。",
        }),
      },
    ],
  },
];
