// 生成产物，请勿手改。
// 改内容请改 methodology/module-overviews.json 后重跑
// python3 scripts/build-module-overviews.py

export type ModuleStage = {
  name: string;
  pages: string[];
  output: string;
  question: string;
};

export type ModuleOverview = {
  /** 一句话主张，作为模块页的 lead。 */
  thesis: string;
  /** 架构逻辑与思路，2–3 段。 */
  logic: string[];
  /** 全景阶段，顺序即流程顺序。 */
  stages: ModuleStage[];
  /** 这个模块不负责什么。 */
  boundary: string[];
  /** 模块全景 SVG，与 stages 同源生成。 */
  panorama: { src: string; alt: string };
};

export const moduleOverviews: Record<string, ModuleOverview> = {
  "TD-M00": {
    thesis: "从定位职责到发布判断，每一站都交付可核查的工件。",
    logic: [
      "八个阶段各有出口工件，交接前要确认下游所需的输入、判据和证据。职业责任地图用来明确人员分工。结构化流水线从冻结依据开始，带 hash 的 Test Basis Pack、两份契约和风险测试计划等工件可供下游程序读取。",
      "先冻结依据，再建立契约，便于区分文档变更和提示词变更带来的差异。先固定独立 Oracle，再生成用例，避免同一个模型同时写用例和期望结果。完成执行与归因后，具名责任人才依据运行证据作出发布判断。",
      "AI 在这条链上承担生成候选和整理证据的工作，不承担判据判定和发布决定。这一分工源于独立判断依据的限制，并非出于保守。模型对自己的输出没有独立的判断来源，让它同时生成和评判，等于取消了评判。",
    ],
    stages: [
      { name: "定位职责", pages: ["TD-F01"], output: "职业责任地图", question: "这条链上我负责哪几站？" },
      { name: "冻结依据", pages: ["TD-P01"], output: "Test Basis Pack（带 hash）", question: "规则冲突时以哪一份为准？" },
      { name: "建立契约", pages: ["TD-P02", "TD-P03"], output: "requirement-contract.json 与 technical-contract.json", question: "程序能直接处理这些需求吗？" },
      { name: "定测试策略", pages: ["TD-P04"], output: "risk-test-plan.json", question: "测什么、在哪一层测？" },
      { name: "固定判据", pages: ["TD-P05"], output: "test-package.json 与 Oracle 清单", question: "判据独立于被测实现吗？" },
      { name: "接入自动化", pages: ["TD-P06"], output: "自动化骨架与追溯索引", question: "规则落在能验证它的最低层了吗？" },
      { name: "执行与归因", pages: ["TD-P07"], output: "run-manifest.json", question: "这次运行能被别人重放吗？" },
      { name: "发布判断", pages: ["TD-P08"], output: "端到端证据链", question: "谁基于什么证据签字？" },
    ],
    boundary: [
      "不覆盖 AI 系统特有的失败形态，那从 TD-M01 开始",
      "不覆盖具体专项的测试手法（接口、UI、性能），那在 TD-M08",
      "工件格式给的是最小必要字段，不是某一家工具链的规范",
    ],
    panorama: { src: "visuals/modules/TD-M00.svg", alt: "完整测试生命周期模块全景：8 个阶段依次为 定位职责、冻结依据、建立契约、定测试策略、固定判据、接入自动化、执行与归因、发布判断，每段标注出口工件与控制问题。" },
  },
  "TD-M08": {
    thesis: "AI 系统仍需接口、UI、数据、性能和安全测试；通过标准要随被测对象调整。",
    logic: [
      "接口、UI、数据、性能、安全这几项能力，在 AI 系统里全都还要用，但每一项的「什么算通过」都需要重新定义。接口测试原来核对状态码和字段，现在被测接口可能返回流式增量、结构化输出或工具调用请求，一次响应是否正确取决于整个状态机是否收敛。性能测试原来看 QPS 和 P95，现在同样的吞吐下 TTFT 和 TPOT 可以差一个量级，用户感受完全不同。",
      "这个模块按被测对象组织，工具不作为组织依据。同一条业务规则可以在接口层、契约层、集成层或 UI 层验证，成本相差一个量级，所以每一页都要回答「这条规则应该落在哪一层」。应选择能够验证规则的最低层；定位一个 UI 失败的成本大约是定位一个接口失败的十倍。",
      "安全和供应链放在最后两页，因为它们检查前面所有层共有的假设：身份是否被验证，依赖是否确为预期版本。这两项失败时，前面所有的通过结果都不成立。",
    ],
    stages: [
      { name: "接口与契约", pages: ["TD-PS01", "TD-PS02", "TD-PS03"], output: "契约测试包与权限矩阵", question: "副作用被验证了，还是只验证了返回码？" },
      { name: "端到端界面", pages: ["TD-PS04", "TD-PS05", "TD-PS06", "TD-PS07"], output: "旅程套件与设备/浏览器矩阵", question: "失败是产品坏了还是用例不稳？" },
      { name: "数据与迁移", pages: ["TD-PS08"], output: "迁移 Manifest 与对账报告", question: "回滚路径被验证过吗？" },
      { name: "性能与稳定性", pages: ["TD-PS09", "TD-PS10"], output: "容量决策报告与恢复证据", question: "过载时系统降级还是崩溃？" },
      { name: "线上可观测性", pages: ["TD-PS11"], output: "字段契约与 SLO 链路", question: "线上出问题时能定位到哪一层？" },
      { name: "安全与供应链", pages: ["TD-PS12", "TD-X101"], output: "威胁模型与联合门禁", question: "依赖和身份的假设成立吗？" },
    ],
    boundary: [
      "不覆盖模型本身的质量评测，那在 TD-M03",
      "不覆盖 Agent 轨迹与工具调用，那在 TD-M04",
      "设备与浏览器矩阵给的是选择方法，不是某个具体的矩阵清单",
    ],
    panorama: { src: "visuals/modules/TD-M08.svg", alt: "传统测试专项模块全景：6 个阶段依次为 接口与契约、端到端界面、数据与迁移、性能与稳定性、线上可观测性、安全与供应链，每段标注出口工件与控制问题。" },
  },
  "TD-M01": {
    thesis: "先弄清模型在哪一层出错，再决定在哪一层测。",
    logic: [
      "一个错误的回答可能来自六个完全不同的地方：提示词写得有歧义、检索没召回、上下文被截断、采样温度太高、模型版本换了、或者判据本身就是错的。不区分这六种情况时，调试变成碰运气；改一次提示词，重跑一次，看起来好了，其实是采样随机性。这个模块的前半部分建立的就是这种区分能力。",
      "后半部分处理概率性系统中「通过」的含义，这个问题更根本。同一个输入跑五次可能三次对两次错，这时候单次结果不携带信息。Eval Contract 要求先写清楚发布要回答的问题，再从问题反推指标和样本量，然后才能开测；不能先跑一堆指标再挑好看的解释。",
      "Prompt Package 放在第一页，因为它是后面所有评测的最小单元。提示词必须加上输入、期望、判据和运行收据，才可以复现和比较；一段聊天记录不满足这一要求。",
    ],
    stages: [
      { name: "建立最小可验证单元", pages: ["TD-FP01"], output: "Prompt Package 与运行收据", question: "这次结果能被别人重跑出来吗？" },
      { name: "定位失败来源", pages: ["TD-F02", "TD-F03"], output: "生命周期责任图与推理变量矩阵", question: "这个错误来自哪一层？" },
      { name: "划定被测边界", pages: ["TD-F04"], output: "结构与信任边界图", question: "被测的是模型、检索还是编排？" },
      { name: "定义评测合同", pages: ["TD-T01", "TD-T02"], output: "Eval Contract 与 dataset 卡", question: "发布要回答的问题是什么？" },
      { name: "组合判据", pages: ["TD-T03"], output: "风险—Oracle 决策表", question: "哪些由规则判，哪些必须人判？" },
      { name: "从单次到分布", pages: ["TD-T04"], output: "重复运行报告与置信区间", question: "这个差异是真实的还是噪声？" },
    ],
    boundary: [
      "不覆盖模型训练与微调，那在 TD-M05",
      "不覆盖 RAG 的检索与忠实度细节，那在 TD-M03",
      "统计部分只到区间估计与重复运行，不展开实验设计理论",
    ],
    panorama: { src: "visuals/modules/TD-M01.svg", alt: "大模型与 AI 系统基础模块全景：6 个阶段依次为 建立最小可验证单元、定位失败来源、划定被测边界、定义评测合同、组合判据、从单次到分布，每段标注出口工件与控制问题。" },
  },
  "TD-M02": {
    thesis: "AI 生成的测试要先证明它能发现缺陷，再谈提效。",
    logic: [
      "用例生成后，挑几个能代表实际风险的缺陷，检查哪些用例会报错。需求和提示若只交代正常流程，生成的用例很容易漏掉边界、并发和异常恢复。把这些情况列进测试范围，再验证用例的检测力。",
      "Mutation 为这里的判据提供依据。往被测代码里注入已知缺陷，看这批用例杀掉几个。杀伤率低于约定阈值时，先回查哪些故障没有触发失败，再区分用例遗漏、断言太弱和等价变异。",
      "风险提取放在生成之前，因为无差别生成会把测试预算平均分配到所有代码上，而缺陷分布从来不是均匀的。从冻结的需求和代码 diff 里提取变更风险，让生成集中在真正变过的地方。",
    ],
    stages: [
      { name: "提取变更风险", pages: ["TD-T05"], output: "带引用的风险候选包", question: "这次改动的风险面在哪里？" },
      { name: "生成并验证检测力", pages: ["TD-T06"], output: "候选包与 Mutation 处置报告", question: "这批用例杀掉了几个注入缺陷？" },
      { name: "选择测试方法", pages: ["TD-T07"], output: "方法决策矩阵与最小反例", question: "边界、组合、属性还是 Fuzz？" },
      { name: "归类失败", pages: ["TD-T08"], output: "失败聚类与假设账本", question: "一百个失败是几个原因？" },
    ],
    boundary: [
      "不覆盖 AI 系统本身的测试，这里 AI 是工具不是被测对象",
      "不承诺提效数字，提效必须用 baseline 对照实验证明（见 TD-T26）",
      "Mutation 用的是注入夹具，不是生产代码库",
    ],
    panorama: { src: "visuals/modules/TD-M02.svg", alt: "AI 帮你做传统测试模块全景：4 个阶段依次为 提取变更风险、生成并验证检测力、选择测试方法、归类失败，每段标注出口工件与控制问题。" },
  },
  "TD-M09": {
    thesis: "排查 AI 接口的性能与可靠性问题，要区分协议状态、模型服务与下游依赖。",
    logic: [
      "流式增量、结构化输出、工具调用回环和异步任务各有状态与终止条件。普通同步 API 通常是一次请求和响应。AI 接口的中断、超时和重连要沿各自状态机检查，并核对是否已经产生副作用，再决定能否安全重试。",
      "指标口径在这里必须先统一再测量。TTFT 从请求计到首个有效 Token，TPOT 衡量首个 Token 之后的平均生成间隔。Goodput 只统计符合约定规则的成功任务。压测前把这些口径写进指标字典，两轮结果才有可比的基础。指标页放在容量页前面就是这个原因。",
      "最后两页处理过载。系统超过容量拐点后会出现排队堆积、超时重试和雪崩，性能不会线性变差；重试在这时候会放大故障，无法缓解故障。韧性页要验证限流和降级在拐点之后确实生效，配置中写明还不够。",
    ],
    stages: [
      { name: "识别被测面", pages: ["TD-A01"], output: "测试面与错误分类表", question: "哪些行为是确定的，哪些是生成的？" },
      { name: "协议状态机", pages: ["TD-A02"], output: "四协议状态机与重放报告", question: "中断后重试安全吗？" },
      { name: "统一指标口径", pages: ["TD-A03"], output: "指标公式卡与机器可读报告", question: "TTFT 从哪一刻算起？" },
      { name: "找容量拐点", pages: ["TD-A04"], output: "阶梯实验与容量报告", question: "SLO 在哪个并发下开始破？" },
      { name: "瓶颈归因", pages: ["TD-A05"], output: "诊断树与 Trace 对照", question: "瓶颈在队列、GPU 还是 KV Cache？" },
      { name: "验证韧性", pages: ["TD-A06"], output: "韧性状态机与恢复证据", question: "过载时降级了还是雪崩了？" },
    ],
    boundary: [
      "不覆盖 Agent 多步任务的性能，那在 TD-M11",
      "不覆盖推理引擎内部实现，只到可观测的外部指标",
      "容量结论绑定具体的模型版本与部署形态，换版本必须重测",
    ],
    panorama: { src: "visuals/modules/TD-M09.svg", alt: "AI 接口、性能与可靠性模块全景：6 个阶段依次为 识别被测面、协议状态机、统一指标口径、找容量拐点、瓶颈归因、验证韧性，每段标注出口工件与控制问题。" },
  },
  "TD-M03": {
    thesis: "RAG 评测要分别检查是否召回所需证据，以及回答中的断言能否由这些证据支持。",
    logic: [
      "端到端看一个 RAG 回答，只能得到「对」或「不对」，这个信号无法指导修复。同样一个错误答案，可能是语料里根本没有这条信息、检索没把它排进前几条、或者检索对了但生成时模型按自己的记忆编了一段。三种原因对应三种完全不同的修法，所以评测必须分层。",
      "语料治理放在最前面，因为它决定了上限。分块策略切断了一个完整的表格、权限过滤没生效导致跨租户泄露、文档版本比线上旧三个月，这些问题在检索指标里表现为召回低，在忠实度指标里表现为引用错，但根因都在入库那一步。",
      "用 Judge 自动评估语义忠实度前，要在目标域用人工标注校准，高风险分歧交由人工裁决。校准安排在模块最后一页。先测人工标注的一致性，再用 Cohen's κ 等指标和分歧矩阵核对人机一致性。",
    ],
    stages: [
      { name: "治理语料", pages: ["TD-T09"], output: "corpus manifest 与准入报告", question: "入库的东西版本、权限对吗？" },
      { name: "评检索", pages: ["TD-T10"], output: "query set 与 miss 诊断", question: "该召回的召回了吗？" },
      { name: "评忠实度", pages: ["TD-T11"], output: "声明—证据矩阵与反例集", question: "答案里每句话有出处吗？" },
      { name: "端到端门禁", pages: ["TD-T12"], output: "端到端 Gate 与权限攻击集", question: "该拒答的拒答了吗？" },
      { name: "扩展模态与语言", pages: ["TD-X501", "TD-X502"], output: "配对集与语言任务矩阵", question: "非文本、非中文场景下还成立吗？" },
      { name: "版本对比", pages: ["TD-T13"], output: "A/B 对比报告", question: "换提示词、模型还是知识库导致的变化？" },
      { name: "校准 Judge", pages: ["TD-T14"], output: "Judge 校准集与分歧矩阵", question: "这个 Judge 和人一致吗？" },
    ],
    boundary: [
      "不覆盖向量库的工程选型与运维",
      "不覆盖 Agent 的多步检索编排，那在 TD-M04",
      "忠实度判据依赖标注质量，标注协议本身在 TD-T03",
    ],
    panorama: { src: "visuals/modules/TD-M03.svg", alt: "测试 LLM 和 RAG模块全景：7 个阶段依次为 治理语料、评检索、评忠实度、端到端门禁、扩展模态与语言、版本对比、校准 Judge，每段标注出口工件与控制问题。" },
  },
  "TD-M04": {
    thesis: "最终答案不足以证明 Agent 运行正确，执行中的每一步都需要检查。",
    logic: [
      "一个 Agent 可以用完全错误的路径得到正确答案。例如，它调了不该调的工具、拿到了不该访问的数据、中间写坏了一条记录，但最后一句话看起来没问题。只看结果的评测会把这次运行判为通过，而它在生产里是一次事故。所以评测要分三层：结果对不对、每一步对不对、整条轨迹合不合理。",
      "工具调用和权限是 Agent 特有的风险面。模型决定调哪个工具、传什么参数，这个决定过程没有类型系统兜底；一旦提示词里被注入了指令，模型可能用它合法拥有的权限去做完全不该做的事。Excessive Agency 就是把合法权限用在错误目标上，权限本身并未被绕过。",
      "自愈测试单独占一页，因为它引入了一种新的失败：测试框架自动修复了失败的用例，把红改成绿，而产品缺陷还在。这类修改必须留下审计记录并接受反作弊检查，否则测试套件会慢慢失去检测力而没人察觉。",
    ],
    stages: [
      { name: "三层评测模型", pages: ["TD-T15"], output: "三层评测模型与证据映射", question: "结果对了，路径也对吗？" },
      { name: "工具与权限", pages: ["TD-T16"], output: "工具策略与故障注入集", question: "选错工具、传错参数会怎样？" },
      { name: "安全边界", pages: ["TD-T17"], output: "攻击集与红队报告", question: "被注入指令后它会做什么？" },
      { name: "浏览器 Agent", pages: ["TD-T18"], output: "生成测试包与审查记录", question: "它生成的测试能被审查吗？" },
      { name: "自愈风险", pages: ["TD-T19"], output: "反作弊检查与审计报告", question: "这次变绿是修好了还是改掉了？" },
      { name: "控制权划分", pages: ["TD-W01", "TD-W02"], output: "控制权对照图与状态模型", question: "谁决定下一步：代码还是模型？" },
      { name: "编排与记忆", pages: ["TD-W03", "TD-X603", "TD-X604"], output: "同预算实验、记忆门禁与路由矩阵", question: "多 Agent 真的比单 Agent 好吗？" },
    ],
    boundary: [
      "不覆盖 Agent 的性能与容量，那在 TD-M11",
      "不覆盖 D0–D7 完整架构分域，那在 TD-M12",
      "安全部分是测试视角的攻击集，不是完整的红队方法论",
    ],
    panorama: { src: "visuals/modules/TD-M04.svg", alt: "测试 Agent、Worker 与 Workflow模块全景：7 个阶段依次为 三层评测模型、工具与权限、安全边界、浏览器 Agent、自愈风险、控制权划分、编排与记忆，每段标注出口工件与控制问题。" },
  },
  "TD-M05": {
    thesis: "评测只有接进 CI 和生产回灌，才会持续有效。",
    logic: [
      "一次做得很好的评测，三个月后往往已经不反映真实质量了：模型换了版本、提示词被人改过、线上出现了评测集里没有的输入分布。质量系统要解决持续性问题，让评测在每次变更时自动跑，让生产里的失败自动变成回归用例。",
      "Lineage 是这里的基础设施。模型版本、提示词版本、评测集版本、判据版本，四个维度任何一个变了，跨时间的分数就不可比。没有 lineage 记录时，「这个月分数降了两个点」这句话无法判断是模型退步还是评测集换了。",
      "门禁不能只卡质量。同一个模型换个配置可以质量高一点、延迟高三倍、成本高五倍，三个指标必须一起进门禁并给出明确的取舍规则，否则发布决定会取决于谁在争论中更强势。漂移和回滚闭环放在最后，因为门禁总会有被豁免的时候，豁免必须有期限和负责人。",
    ],
    stages: [
      { name: "模型更新验收", pages: ["TD-X602"], output: "更新 manifest 与污染门禁", question: "新版本比旧版本好在哪个切片？" },
      { name: "公平与人工介入", pages: ["TD-X601"], output: "群体切片报告与 override 账本", question: "人工复核真的起作用了吗？" },
      { name: "接入 CI", pages: ["TD-T20"], output: "分层 Quality CI Workflow", question: "哪一层该在几分钟内变红？" },
      { name: "版本谱系", pages: ["TD-T21"], output: "Lineage 账本与可比性检查", question: "这两个分数可比吗？" },
      { name: "生产回灌", pages: ["TD-T22"], output: "Trace-to-Regression 转换记录", question: "线上这次失败进回归集了吗？" },
      { name: "三维联合门禁", pages: ["TD-T23"], output: "质量—延迟—成本 Pareto", question: "多花的成本换来了什么？" },
      { name: "漂移与回滚", pages: ["TD-T24", "TD-X805"], output: "Waiver、Canary 与回滚 Runbook", question: "豁免什么时候到期？" },
    ],
    boundary: [
      "不覆盖 MLOps 的训练流水线与特征工程",
      "不覆盖具体 CI 平台的配置语法，给的是分层与门禁设计",
      "所有闭环用夹具演示，未在生产环境验证",
    ],
    panorama: { src: "visuals/modules/TD-M05.svg", alt: "建设 AI 质量系统模块全景：7 个阶段依次为 模型更新验收、公平与人工介入、接入 CI、版本谱系、生产回灌、三维联合门禁、漂移与回滚，每段标注出口工件与控制问题。" },
  },
  "TD-M06": {
    thesis: "榜单分数取决于评测流水线。组件改动是否影响分数，需要用单变量对照实测。",
    logic: [
      "同一个模型在同一个 Benchmark 上，数据划分、提示词模板、评分器和运行环境的差异都可能影响分数。七段流水线记录任务、数据、协议、模型与环境、评分器、聚合与区间，以及报告与限制。比较某项改动时，固定其余配置，核对逐题结果和不确定性。",
      "这个模块帮助你在看到一个分数时核对几个问题：这是 pass@1 还是 pass@10、holdout 有没有被模型见过、置信区间多宽、评分器是精确匹配还是模型判分。把这些条件查清后，再决定两个分数能否直接比较。",
      "最后一页讲企业内部怎么用。公开 Benchmark 衡量通用能力，和你的业务场景相关性往往很低；用同样的方法论建立一个内部的小 Benchmark 才有实际用处，数据来自你自己的线上样本，判据来自你自己的业务规则。",
    ],
    stages: [
      { name: "拆开流水线", pages: ["TD-B01"], output: "七段流水线与审计清单", question: "这份榜单报告能追溯到哪七段？" },
      { name: "数据与划分", pages: ["TD-B02"], output: "Dataset Card 与 Holdout 合同", question: "测试集被模型见过吗？" },
      { name: "指标与区间", pages: ["TD-B03"], output: "Metric Card 与逐题 ledger", question: "这两个分数的差异显著吗？" },
      { name: "Harness 敏感性", pages: ["TD-B04"], output: "单变量敏感性报告", question: "换个提示词模板会差多少？" },
      { name: "污染与不确定性", pages: ["TD-B05"], output: "污染与版本审计报告", question: "训练集里有没有泄露？" },
      { name: "企业化迁移", pages: ["TD-B06"], output: "内部 Benchmark 仓库与治理卡", question: "怎么建自己的评测基准？" },
    ],
    boundary: [
      "不覆盖模型训练与预训练数据构建",
      "不对任何公开榜单的具体分数做评价",
      "污染检测用的是可复现的重叠度方法，不是训练数据审计",
    ],
    panorama: { src: "visuals/modules/TD-M06.svg", alt: "Benchmark 与分数工程模块全景：6 个阶段依次为 拆开流水线、数据与划分、指标与区间、Harness 敏感性、污染与不确定性、企业化迁移，每段标注出口工件与控制问题。" },
  },
  "TD-M07": {
    thesis: "用本地夹具演练工程集成，将上游工件串联成可审计的发布候选证据链。",
    logic: [
      "前序课页留下契约、评测集和运行收据等工件，Capstone 按追溯矩阵选取并串联。用本地夹具模拟 Jira 需求变更触发 Basis Gate、GitLab MR 门禁绑定当前提交 SHA、K8s 环境按需创建和回收，以及跨系统事件的传递与重放。",
      "在本地夹具中演练事件重复投递、异步回写迟到、临时环境未回收及通知字段泄露，验证幂等、隔离和脱敏。",
      "本地演练依次处理需求变更、当前 SHA 门禁、环境隔离和跨系统事件，最终交付 Fixture Release Candidate。具名责任人核对工件链，再决定是否进入下一阶段。",
    ],
    stages: [
      { name: "需求侧接入", pages: ["TD-QP01"], output: "requirement event 与 Basis Gate 报告", question: "需求变更怎么触发重新验证？" },
      { name: "代码侧门禁", pages: ["TD-QP02"], output: "MR 门禁 Manifest 与 SHA status", question: "这份证据属于哪个 commit？" },
      { name: "环境隔离", pages: ["TD-QP03"], output: "Ephemeral Environment Manifest", question: "并发跑的测试会互相串号吗？" },
      { name: "跨系统事件", pages: ["TD-QP04"], output: "事件包与 Inbox/Outbox/DLQ 记录", question: "重复投递会重复执行吗？" },
      { name: "端到端交付", pages: ["TD-T25"], output: "Fixture Release Candidate", question: "这个版本凭什么可以发？" },
    ],
    boundary: [
      "不覆盖 Jira / GitLab / K8s 的运维与安装",
      "课程使用本地夹具模拟接入，真实企业集成与生产发布保持 NOT_RUN",
      "Capstone 的交付范围止于 Fixture Release Candidate",
    ],
    panorama: { src: "visuals/modules/TD-M07.svg", alt: "专业专题与 Capstone模块全景：5 个阶段依次为 需求侧接入、代码侧门禁、环境隔离、跨系统事件、端到端交付，每段标注出口工件与控制问题。" },
  },
  "TD-M10": {
    thesis: "职业能力要看交付过的工件和承担过的责任，年限不能作为衡量依据。",
    logic: [
      "「三年测试经验」这句话不携带信息，因为它没说这三年里独立负责过什么、留下了哪些别人能检查的东西。这个模块把能力拆成可举证的单位：你在生命周期的哪几站能独立负责、承担过哪一级的发布决定、手里有哪些工件可供别人检查。",
      "责任阶梯是这里的核心结构。从执行别人写好的用例，到设计判据，到定义门禁，到承担发布决定，四级按决策权限和失败后果的量级区分，熟练度不构成分级依据。没有独立设计过判据的人，不具备判断一个门禁是否合理的经验基础，因此不能跳级。",
      "自评和计划部分要求把差距转成有期限的证据产出，不能只列学习清单。「学习 RAG 评测」不可验收，「在 30 天内交付一份带 Recall@k 和 miss 诊断的检索评测报告」可以。职级映射一页处理同一套能力在不同公司职级体系下的对齐方法。",
    ],
    stages: [
      { name: "岗位路径", pages: ["TD-C01"], output: "路径图与作品集证据表", question: "从这里能走到哪几个岗位？" },
      { name: "责任阶梯", pages: ["TD-C02"], output: "responsibility-map.json", question: "我现在在第几级？" },
      { name: "自评与计划", pages: ["TD-C03"], output: "自评 JSON 与 90 天证据计划", question: "差距怎么变成可验收的产出？" },
      { name: "职级映射", pages: ["TD-C04"], output: "P5–P9 映射与 threshold owner", question: "这套能力对应公司哪一级？" },
      { name: "任务族与指标", pages: ["TD-F05"], output: "task-metric-card 与决策树", question: "这类任务该用什么指标？" },
      { name: "提效举证", pages: ["TD-T26"], output: "baseline-vs-AI 对照报告", question: "AI 到底提效了多少？" },
      { name: "资源索引", pages: ["TD-R01"], output: "resource-index.json 与分路图", question: "下一步该读什么？" },
    ],
    boundary: [
      "不提供薪资数据与具体公司的职级标准",
      "职级映射是方法，具体阈值必须由本组织的 owner 确定",
      "不做职业建议，只提供举证结构",
    ],
    panorama: { src: "visuals/modules/TD-M10.svg", alt: "职业演进模块全景：7 个阶段依次为 岗位路径、责任阶梯、自评与计划、职级映射、任务族与指标、提效举证、资源索引，每段标注出口工件与控制问题。" },
  },
  "TD-M11": {
    thesis: "Agent 的性能问题是多步累积的，单步指标看不出来。",
    logic: [
      "一次 Agent 任务包含十几到几十次模型调用和工具调用，每一步的延迟单看都正常，加起来用户等了两分钟。重试带来的问题更麻烦：某一步失败重试三次，这三次在单步指标里表现为三个正常请求，在任务指标里表现为一次超时。所以指标必须按任务、步骤、调用建成三层树，每层都有自己的口径。",
      "Trace 语义是这个模块的地基。从 Task Root 到 Tool Attempt 的字段如果没有统一定义，性能分析就只能靠猜；而这套字段一旦定下来，容量、瓶颈、长稳、SLO 四页都建立在同一份数据上。字段治理表放在第三页就是为了让后面五页有共同的输入。",
      "开闭环负载对照单独占一页，因为 Coordinated Omission 在 Agent 压测里特别容易出现：客户端等上一个任务结束才发下一个，系统慢下来时压力自动减小，测出来的延迟分布比真实情况乐观得多。",
    ],
    stages: [
      { name: "定义工作负载", pages: ["TD-AP01"], output: "工作负载模型与 Oracle 证据卡", question: "压的是什么任务、什么分布？" },
      { name: "建指标树", pages: ["TD-AP02"], output: "性能指标字典", question: "任务级和步骤级怎么对齐？" },
      { name: "统一 Trace 语义", pages: ["TD-AP03"], output: "Trace Schema 与字段治理表", question: "一次 Tool Attempt 记哪些字段？" },
      { name: "开闭环对照", pages: ["TD-AP04"], output: "开闭环对照报告", question: "测出来的延迟被低估了吗？" },
      { name: "容量与瓶颈", pages: ["TD-AP05"], output: "Synthetic 容量曲线与瓶颈证据", question: "拐点在哪，卡在哪一段？" },
      { name: "超时与降级", pages: ["TD-AP06"], output: "策略与 0/1/0 证据", question: "重试预算会不会放大故障？" },
      { name: "长稳与漂移", pages: ["TD-AP07"], output: "长稳趋势与资源差分", question: "跑八小时之后还一样吗？" },
      { name: "SLO 与事故", pages: ["TD-AP08"], output: "SLO、告警与事故 Runbook", question: "线上退化多久能被发现？" },
    ],
    boundary: [
      "不覆盖模型推理引擎的内部优化",
      "不覆盖 GPU 集群调度与资源编排",
      "容量数据来自 synthetic 负载，未在生产流量下验证",
    ],
    panorama: { src: "visuals/modules/TD-M11.svg", alt: "Agent 性能与稳定性工程模块全景：8 个阶段依次为 定义工作负载、建指标树、统一 Trace 语义、开闭环对照、容量与瓶颈、超时与降级、长稳与漂移、SLO 与事故，每段标注出口工件与控制问题。" },
  },
  "TD-M12": {
    thesis: "按 D0–D7 核对 Agent 的风险和证据，再依次检查硬红线、统计结果和风险由谁接受。",
    logic: [
      "Agent 系统的失败面比传统系统宽得多：评判本身可能不可信、轨迹里某一步错了、多 Agent 交接时状态丢了、人接管的时机太晚、成功率随任务时长衰减、被注入指令后越权、成本随重试爆炸、业务规则没有审计记录。这些问题可能同时出现。先按域记录证据，再核对一个域的失败会怎样影响其他域。",
      "架构总览后，先校准 D0 的评判，再验证 D1–D7，缺少可信判据时后续结论无法采信。用金标集核对 Judge 与人工判定的分歧。",
      "四证据环依次是离线 CI、沙箱回放、影子/灰度和在线持续评估。三段式门禁依次检查硬红线和统计证据，再由具名责任人决定是否接受风险。",
    ],
    stages: [
      { name: "架构总览", pages: ["TD-AG-00"], output: "D0–D7 架构图与边界登记册", question: "八个域各覆盖什么？" },
      { name: "D0 评判可信", pages: ["TD-AG-01"], output: "Judge Card 与金标集", question: "评判标准本身可信吗？" },
      { name: "D1–D2 轨迹与编排", pages: ["TD-AG-02", "TD-AG-03"], output: "轨迹 ledger 与 handoff 契约", question: "第一个错发生在哪一步？" },
      { name: "D3–D4 人机与可靠性", pages: ["TD-AG-04", "TD-AG-05"], output: "接管 Trace 与 pass^k 曲线", question: "连续做对十次的概率是多少？" },
      { name: "D5 持续安全", pages: ["TD-AG-06"], output: "安全套件与红队报告", question: "越权时爆炸半径多大？" },
      { name: "D6–D7 经济与治理", pages: ["TD-AG-07", "TD-AG-08"], output: "成本卡与 lineage 卡", question: "单位成功成本是多少？" },
      { name: "收拢为发布决定", pages: ["TD-AG-09", "TD-AG-10"], output: "四证据环与三段门禁", question: "四个环都齐了吗？" },
    ],
    boundary: [
      "不覆盖 Agent 框架的选型与实现",
      "高风险适配器以交易/金融为例，其他行业需自行映射",
      "已执行门禁只提供本地夹具证据，影子/灰度、在线持续评估和真实交易接入均为 NOT_RUN",
    ],
    panorama: { src: "visuals/modules/TD-M12.svg", alt: "Agent 测试架构模块全景：7 个阶段依次为 架构总览、D0 评判可信、D1–D2 轨迹与编排、D3–D4 人机与可靠性、D5 持续安全、D6–D7 经济与治理、收拢为发布决定，每段标注出口工件与控制问题。" },
  },
  "TD-M13": {
    thesis: "五页先让读者能够开测，交付范围仅含立场、边界、分层判定、首错入口和可发分叉，之后再进入架构专章。",
    logic: [
      "这五页的顺序不能换。读者必须先共同理解「为何不能只看最后一句」，否则七日节奏和指标表都会退回成话术比对；分层判定还要先明确被测边界，否则无法确定对应哪一次 run；首错入口缺失时，失败单只能停在最后一条报错上。",
      "五段按阅读顺序固定为：为何测 Agent、前 7 天开测、指标分层、怎样发现问题、迁移与验收。每段只交一个出口工件。",
      "本模块交付一张最小门禁清单，并给出一条下一步分叉，不提供生产可发结论，也不承担 D0–D7 架构专章的内容。过程评测和轨迹首错的深入分析仍留在既有页。",
    ],
    stages: [
      { name: "为何测 Agent", pages: ["TD-AI-01"], output: "一句话立场：不能只测最终答案", question: "只看最后一句会漏掉什么？" },
      { name: "前 7 天开测", pages: ["TD-AI-02"], output: "被测边界勾选与七日起步节奏", question: "被测边界和七日节奏画出来了吗？" },
      { name: "指标分层", pages: ["TD-AI-03"], output: "一条分层判定；门禁默认 L1+L5+L7", question: "分层判定和默认门禁写下来了吗？" },
      { name: "怎样发现问题", pages: ["TD-AI-04"], output: "一条失败轨迹上的首错标注", question: "这条失败轨迹的首错在哪一步？" },
      { name: "迁移与验收", pages: ["TD-AI-05"], output: "最小门禁清单与下一步分叉", question: "最小门禁过了吗，下一步分叉是哪条？" },
    ],
    boundary: [
      "不覆盖 D0–D7 架构分域与交易适配器，那在 TD-M12",
      "不把夹具通过写成 live 或生产可发",
      "不包含 TD-AI-00、TD-AI-06、TD-AI-07",
    ],
    panorama: { src: "visuals/modules/TD-M13.svg", alt: "Agent 测试入门模块全景：5 个阶段依次为 为何测 Agent、前 7 天开测、指标分层、怎样发现问题、迁移与验收，每段标注出口工件与控制问题。" },
  },
};
