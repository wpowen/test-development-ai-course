import type { FieldCheck } from './types.ts';

export default {
  'TD-F01': {
    title: '复核之后又改了断言，旧签认还能放行吗',
    capture: '以一次采纳为单位。author 取最后修改人，eligible 取当时有该范围复核权的人员名册。reviewer、reviewed 和 active 读自签认系统，分别为复核人、签认的内容摘要和当前有效性。applied 从实际采用的文件及执行配置重新计算，摘要算法与签认时一致。',
    good: { author: 'writer', eligible: ['reviewer'], reviewer: 'reviewer', active: true, reviewed: 'diff-A', applied: 'diff-A' },
    bad: { applied: 'diff-B' },
    code: `issues = []
if r["reviewer"] == r["author"] or r["reviewer"] not in r["eligible"]:
    issues.append("缺少有权且独立的复核人")
if not r["active"]:
    issues.append("签认已失效")
if r["reviewed"] != r["applied"]:
    issues.append(f'采用的是 {r["applied"]}，复核的是 {r["reviewed"]}')
return issues`,
    interpret: '复核人没有变化，采用的断言却换了一版。暂停采纳，保存两份差异并复查使用新版得出的结论。补签前先让复核人重跑已知错误。摘要相同只能证明覆盖到的内容一致，工具运行时另读的资料与实际权限还要查访问记录。',
    sources: [
      ['GitHub Copilot Agents · 使用限制', 'https://docs.github.com/en/copilot/responsible-use/agents', '自动审查可能漏报或误报，保留人工核实原始依据和修改内容的步骤。'],
      ['GitHub · 受保护分支的审批规则', 'https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches', '旧审批失效与最近一次推送需他人批准是不同选项。用再次修改后的实际许可核对项目选择。'],
      ['create-pull-request · 工作流权限', 'https://github.com/peter-evans/create-pull-request/blob/main/README.md#workflow-permissions', '自动创建变更请求需要单独配置权限。核实起草账号能够提交到哪个范围，另查谁能审批。'],
    ],
  },
  'TD-P01': {
    title: '逐项比对只读字段的处理约定',
    capture: '固定同一调用方向、版本、有效期和前置状态。由三方分别摘出需求 requirement、设计 design 和契约 contract 明确允许的行为集合。ignore 表示忽略并继续，reject 表示拒绝。这里只检查三方都给出确定要求的条款，通用规范只作上限，未决项先交负责人裁决。',
    good: { requirement: ['reject'], design: ['reject'], contract: ['reject'] },
    bad: { design: ['ignore'] },
    code: `rules = [set(r[k]) for k in ("requirement", "design", "contract")]
if not all(rules):
    raise ValueError("缺少一方的明确处理规则")
if not set.intersection(*rules):
    return ["该输入没有同时满足三份文件的处理方式"]
return [f"{k} 的允许范围与已批准需求不同，需核实"
        for k in ("design", "contract") if set(r[k]) != rules[0]]`,
    interpret: '忽略与拒绝都可能保护字段，却向调用方返回不同结果。先裁定请求能否继续，再用省略字段和显式传值的请求分测，核查其他字段是否提交。若项目有意允许实现缩小范围，登记批准的子集后另行比对，不能靠集合相交证明兼容。',
    sources: [
      ['OpenAPI 3.1.1 §4.8.24.3.2 · 只读与只写注解', 'https://spec.openapis.org/oas/v3.1.1.html#validating-readonly-and-writeonly', '只读注解本身不唯一规定忽略或报错，须把实际方向和失败语义写入项目契约。'],
      ['oasdiff · 破坏性变更与变更清单', 'https://github.com/oasdiff/oasdiff/blob/main/docs/BREAKING-CHANGES.md', '分别读取不兼容变更和完整差异。没有结构告警时仍复查被忽略字段对状态更新的影响。'],
    ],
  },
  'TD-P02': {
    title: '从提交历史找出被撤销的越界写入',
    capture: '只选规则明确禁止任何受保护写入的分支。expected 来自已签认决策表，reply 来自调用端。before 和 after 为隔离对象在操作前与处理窗口结束时的状态。由独立存储审计按该操作追踪整个窗口，protected_writes 只计已提交的受保护更改次数，排除允许的拒绝审计。complete 表示审计连续且已追到窗口末尾。',
    good: { expected: 'deny', reply: 'deny', before: 'ready', after: 'ready', protected_writes: 0, complete: true },
    bad: { protected_writes: 2 },
    code: `issues = []
if r["expected"] != "deny":
    raise ValueError("仅适用于必须拒绝的组合")
if r["reply"] != r["expected"]:
    issues.append("拒绝结果与决策表不符")
if r["before"] != r["after"]:
    issues.append(f'拒绝后状态从 {r["before"]} 变为 {r["after"]}')
if r["protected_writes"] != 0:
    issues.append(f'拒绝期间发生了 {r["protected_writes"]} 次受保护写入')
if not r["complete"]:
    if not issues:
        raise ValueError("审计记录未覆盖整个观察窗口")
    issues.append("另有审计缺口，须补查其余时段")
return issues`,
    interpret: '反例中两次提交把状态改回了原值。对照可见版本、通知和下游动作，确认期间有无其他主体读到中间值。恢复受影响对象后重放拒绝和相邻允许路径。没有提交也排除不了读取泄露、未提交的尝试或独立发出的消息。',
    sources: [
      ['XState v5 · 迁移条件', 'https://stately.ai/docs/xstate/v5/guards', '将迁移条件、条件求值顺序和后备分支分别列出，逐个切换前提检查实际路径。'],
      ['XState · 条件组合实现', 'https://github.com/statelyai/xstate/blob/main/packages/core/src/guards.ts', '检查多个条件的组合关系。判定条件成立与执行后的受保护状态分开核对。'],
      ['Pact · 提供方初始状态', 'https://docs.pact.io/getting_started/provider_states', '每次独立准备状态，避免上一条用例意外替本次建立前提。'],
    ],
  },
  'TD-P03': {
    title: '受理很快，完成声明有没有下游事实支持',
    capture: '只选承诺在生效后才可宣告完成的异步操作。以受理后的毫秒数记录同一观察端的证据，limit_ms 取已签认的完成时限，announcement_ms 是首次收到完成声明的时刻。声明到达后立即从保证能读到已提交结果的目标端查询生效笔数 at_announcement，观察结束后复查总笔数 at_close。若可能读到滞后副本，不能据零笔判定。',
    good: { limit_ms: 800, announcement_ms: 200, at_announcement: 1, at_close: 1 },
    bad: { at_announcement: 0 },
    code: `issues = []
if not 0 <= r["announcement_ms"] <= r["limit_ms"]:
    issues.append("完成声明不在约定时间内")
if r["at_announcement"] != 1:
    issues.append(f'宣告完成时，目标端已生效 {r["at_announcement"]} 笔')
if r["at_close"] != 1:
    issues.append(f'观察结束时，目标端已生效 {r["at_close"]} 笔')
return issues`,
    interpret: '目标端后来补齐一笔，先前的完成声明仍然过早。复测时暂停下游，确认上游保持未完成，再恢复并查终态。若查到一笔恰好发生在声明与查询之间，这个快照不能证明先后顺序，须补同一提交序列上的因果证据。未收到声明的情况另按时限判定。',
    sources: [
      ['RFC 9110 §15.3.3 · 202 Accepted', 'https://www.rfc-editor.org/rfc/rfc9110.html#section-15.3.3', '把受理和最终完成拆开，单独约定查询位置与未决处理。'],
      ['Azure 架构中心 · 异步请求与应答', 'https://learn.microsoft.com/en-us/azure/architecture/patterns/async-request-reply', '状态查询成功仍可能处于处理中，读取实际进度和最终资源。'],
      ['CloudEvents 1.0.2 · 事件标识', 'https://github.com/cloudevents/spec/blob/v1.0.2/cloudevents/spec.md#id', '来源与事件标识用于识别重复事件。多次投递是否属于同一原操作另建关联。'],
    ],
  },
  'TD-P04': {
    title: '找出并行排期里冲突的独占资源',
    capture: '以本轮开始为零点，单位为分钟。window 是获批窗口，reserve 是复测和恢复预留。slots 从排期逐项摘取独占资源编号 resource、任务 task、开始 start 和释放 end。占用从准备开始直到清理完成，采用左闭右开区间，释放瞬间允许下一项接手。',
    good: { window: 60, reserve: 15, slots: [{ task: 'integration', resource: 'device', start: 0, end: 25 }, { task: 'entry', resource: 'device', start: 25, end: 45 }] },
    bad: { slots: [{ task: 'integration', resource: 'device', start: 0, end: 25 }, { task: 'entry', resource: 'device', start: 20, end: 40 }] },
    code: `from itertools import combinations
if not r["slots"] or not 0 <= r["reserve"] <= r["window"]:
    raise ValueError("缺少独占排期，或预留时间超出窗口")
issues = []
for a in r["slots"]:
    if not 0 <= a["start"] < a["end"] <= r["window"] - r["reserve"]:
        issues.append(f'{a["task"]} 排期无效或占用了预留时间')
for a, b in combinations(r["slots"], 2):
    if a["resource"] != b["resource"]:
        continue
    overlap = min(a["end"], b["end"]) - max(a["start"], b["start"])
    if overlap > 0:
        issues.append(f'{a["task"]} 与 {b["task"]} 争用 {a["resource"]} {overlap} 分钟')
return issues`,
    interpret: '提前启动让总工期看似缩短，同一设备却有五分钟重叠。按释放时刻重排，再用真实排队与清理时长修正预留。该检查只找独占冲突，不能证明上游一定准时交付，也不能保证改用替身后还能发现同类故障。',
    sources: [
      ['GitLab CI/CD · 资源组并发控制', 'https://docs.gitlab.com/ci/resource_groups/', '把争用同一目标的作业排成互斥区间，区分等待队列与实际运行时间。'],
      ['pytest-xdist · 分发模式', 'https://github.com/pytest-dev/pytest-xdist/blob/master/docs/distribution.rst', '同组测试可绑定同一工作进程，但仍要跨流水线核对共享设备和外部资源。'],
    ],
  },
  'TD-P05': {
    title: '相对误差按参考值算，还是按两数中的较大值算',
    capture: '仅适用于按固定参考值验收且允许绝对或相对误差任一达标的规则。expected 由独立规则计算，actual 取未格式化的程序输出，两者和 abs_limit 均换算为同一最小计量单位的整数。rel_ppm 是批准的相对容差，单位为百万分之一，等号算合格。',
    good: { expected: 100, actual: 110, abs_limit: 1, rel_ppm: 100000 },
    bad: { actual: 111 },
    code: `delta = abs(r["actual"] - r["expected"])
if r["abs_limit"] < 0 or r["rel_ppm"] < 0:
    return ["容差不能为负"]
relative_ok = delta * 1_000_000 <= abs(r["expected"]) * r["rel_ppm"]
if delta <= r["abs_limit"] or relative_ok:
    return []
return [f'偏差 {delta} 超过绝对容差，也超过按参考值计算的相对容差']`,
    interpret: '偏差为 11。以参考值 100 计算只允许偏差 10，若用较大的实测值 111 作基数，就会放宽到 11.1。修正比较方式后重测等号、越界一格和参考值为零。若双方都是测量值，先重新确认是否应使用对称误差。',
    sources: [
      ['pytest · approx 比较语义', 'https://docs.pytest.org/en/stable/reference/reference.html#pytest.approx', '按预期值计算相对容差时检查参数方向，同时核实显式绝对容差对默认值的影响。'],
      ['Python · math.isclose', 'https://docs.python.org/3/library/math.html#math.isclose', '对称比较使用较大绝对值。直接替换比较函数可能改变边界判定。'],
      ['PEP 485 · 对称和非对称比较的取舍', 'https://github.com/python/peps/blob/main/peps/pep-0485.rst', '固定参考值和两次独立测量回答不同问题，先选择误差基数再选工具。'],
    ],
  },
  'TD-P06': {
    title: '按配置追查实际执行的断言',
    capture: '固定当前规则修订和构建。plan 来自独立清单，逐项列出用例 case、配置 config、应触发的断言 assertion。hits 由执行器在断言真正求值时记录相同三项，保留多次命中。配置须含影响预期的参数，不能用显示名称代替。',
    good: {
      plan: [{ case: 'C', config: 'new', assertion: 'final' }, { case: 'C', config: 'old', assertion: 'final' }],
      hits: [{ case: 'C', config: 'new', assertion: 'final' }, { case: 'C', config: 'old', assertion: 'final' }],
    },
    bad: { hits: [{ case: 'C', config: 'new', assertion: 'final' }, { case: 'C', config: 'old', assertion: 'received' }] },
    code: `def keys(rows):
    return {(x["case"], x["config"], x["assertion"]) for x in rows}
need = keys(r["plan"])
seen = keys(r["hits"])
if not need:
    raise ValueError("缺少应触发的断言清单")
return [f"{case}/{config} 未命中 {check}"
        for case, config, check in sorted(need - seen)]`,
    interpret: '旧配置只检查了受理，结束状态没有求值。追查条件跳过和提前返回，修复后重放两个配置，并让终态故意偏离一次。命中只说明执行经过该断言，尚需核对预期来源、断言结果和异常是否被吞掉。',
    sources: [
      ['Azure Test Plans · 测试点与执行历史', 'https://learn.microsoft.com/en-us/azure/devops/test/test-objects-overview?view=azure-devops', '同一用例可能产生多个测试点。导出时保留套件、配置和测试人，再按项目规则折算执行义务。'],
      ['Allure · 单次结果与历史标识', 'https://allurereport.org/docs/how-it-works-test-result-file/', '区分结果唯一标识与历史归组标识。缺失的断言轨迹需要从执行器补取。'],
      ['Allure Python · 历史标识计算', 'https://github.com/allure-framework/allure-python/blob/master/allure-pytest/src/utils.py', '历史标识的计算可以排除参数。影响预期的配置仍须进入独立清单。'],
    ],
  },
  'TD-P07': {
    title: '重试通过后，哪一组脚本和产品曾经失败',
    capture: '在两版脚本均适用的前提下，分别运行旧脚本旧产品 old_old、旧脚本新产品 old_new、新脚本旧产品 new_old 和新脚本新产品 new_new。数组按实际尝试顺序保留同一断言的 pass 或 fail。输入、配置与数据准备保持相同，执行中断单列。',
    good: { old_old: ['pass'], old_new: ['pass'], new_old: ['pass'], new_new: ['pass', 'pass'] },
    bad: { new_new: ['fail', 'pass'] },
    code: `cells = ("old_old", "old_new", "new_old", "new_new")
issues, failed, missing = [], [], []
for cell in cells:
    attempts = r[cell]
    if not attempts or not set(attempts) <= {"pass", "fail"}:
        missing.append(f"{cell} 对照不完整")
    if "fail" in attempts:
        failed.append(cell)
        issues.append(f"{cell} 第 {attempts.index('fail') + 1} 次出现失败")
if missing and not failed:
    raise ValueError("、".join(missing))
if not missing and failed == ["new_new"]:
    issues.append("仅新脚本与新产品同时使用时失败，重查交互条件")
return issues + missing`,
    interpret: '按每格最后一次结果汇总会丢掉首次失败。只有新版脚本与新版产品一起运行时出错，值得追查二者如何交互。样本少时仍无法排除调度或环境偶发干扰。恢复原并发与执行顺序后交错重跑四组，复核最早的偏差和修复后的同一断言。',
    sources: [
      ['Playwright · 重试与工作进程', 'https://playwright.dev/docs/test-retries', '重试可能在新进程中运行。保留首次失败和重试通过，并核对初始化是否重新执行。'],
      ['pytest-rerunfailures · 重试配置与优先级', 'https://github.com/pytest-dev/pytest-rerunfailures/blob/master/README.rst', '从用例标记、命令行和配置文件核实实际生效的重试策略，再解释尝试次数。'],
    ],
  },
  'TD-P08': {
    title: '按独立缺陷核对选测漏失',
    capture: '对齐候选制品、环境、数据和观察期。selected 与 full 分别从选测和全量的失败记录中提取经独立复核的根因编号，每条失败保留一项，允许同一根因重复。仅用于已完成归因、全量确实检出缺陷的对照轮。',
    good: { selected: ['cause-A', 'cause-B'], full: ['cause-A', 'cause-B'] },
    bad: { selected: ['cause-A', 'cause-A'] },
    code: `full, selected = set(r["full"]), set(r["selected"])
if not full:
    raise ValueError("全量没有确认缺陷，无法评价漏检率")
issues = []
missed = sorted(full - selected)
if missed:
    issues.append(f'选测漏掉 {", ".join(missed)}，漏检 {len(missed)}/{len(full)}')
for cause in sorted(selected - full):
    issues.append(f"仅选测发现 {cause}，需排查复现条件")
return issues`,
    interpret: '两次失败都指向 A，无法覆盖 B。先把触发 B 的配置和路径补回必测集，再检查依赖关系为何漏掉它。用新的同版对照轮验证修订后的规则。全量也会漏检，这个比例只针对对照轮中已确认的缺陷。',
    sources: [
      ['Azure Pipelines · 测试影响分析', 'https://learn.microsoft.com/en-us/azure/devops/pipelines/test/test-impact-analysis?view=azure-devops', '核对适用技术栈、选择范围和全量回归方式。无法追踪的变更须有扩大范围的路径。'],
      ['Nx · 受影响项目的反向遍历', 'https://github.com/nrwl/nx/blob/master/packages/nx/src/project-graph/affected/affected-project-graph.ts', '从被改组件反查依赖它的项目。动态入口和图外订阅者另从运行记录补齐。'],
    ],
  },
} satisfies Record<string, FieldCheck>;
