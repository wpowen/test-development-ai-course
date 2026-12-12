import type { FieldCheck } from './types.ts';

export default {
  'TD-C01': {
    title: '沿实际操作记录查找独立复核人',
    capture: '适用于须由不同人员执行与复核的关键决定。duties 取自生效分工表，列出决定 key、执行人 owner 和复核人 reviewer。records 从隔离复演及独立复算回执导出对应 key、实际操作者 actor、实际复核人 checker 和双方结论 decision、recheck。人员使用去标识后的统一身份，合并同人的多个账号。',
    good: { duties: [{ key: 'halt', owner: 'a', reviewer: 'b' }], records: [{ key: 'halt', actor: 'a', checker: 'b', decision: 'stop', recheck: 'stop' }] },
    bad: { records: [{ key: 'halt', actor: 'a', checker: 'a', decision: 'stop', recheck: 'stop' }] },
    code: `if not r['duties'] or not r['records']:
    raise ValueError('缺生效分工或实际履责记录')
errors = []
for item in r['duties']:
    key = item['key']
    rows = [x for x in r['records'] if x['key'] == key]
    if len(rows) != 1:
        errors.append(f'{key} 无法定位唯一复演记录')
        continue
    x = rows[0]
    if x['actor'] == x['checker']:
        errors.append(f'{key} 由同一人执行并复核')
    if (x['actor'], x['checker']) != (item['owner'], item['reviewer']):
        errors.append(f'{key} 实际履责人与分工不符')
    if x['decision'] != x['recheck']:
        errors.append(f'{key} 独立复核结论不一致')
return errors`,
    interpret: '两次判定相同，复核却来自同一个人。查独立责任人是否有权读取原件、是否实际收到任务，再由其在看不到第一次结论的条件下复算。角色代签、授权代理与多人复核须先按本单位的有效条款展开，本检查无法证明复核过程独立。',
    sources: [
      ['NIST AI RMF Playbook · Govern 2.1', 'https://airc.nist.gov/airmf-resources/playbook/govern/', '将风险决策、具体责任和沟通渠道分别落实到人，列出每项决定所需的输入与接收方。'],
      ['GitHub · 代码所有者与必需评审', 'https://github.com/github/docs/blob/main/content/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners.md', '自动请求评审和强制要求批准要分别配置，不能凭所有者名单认定已有复核。'],
    ],
  },
  'TD-C02': {
    title: '维护者本地修复成功，下游是否也能撤回',
    capture: 'clients 从当前支持范围取必须复验的调用方。before 和 fixed 是变更前后组件的制品摘要标识。runs 来自各调用方在独立工作区的复演，含调用方 client、修复后实际加载标识 loaded、契约结果 compatible、撤回后实际加载标识 restored 和原探针结果 ready。每个调用方每轮保留一份完成记录。',
    good: { clients: ['c'], before: 'v1', fixed: 'v2', runs: [{ client: 'c', loaded: 'v2', compatible: true, restored: 'v1', ready: true }] },
    bad: { runs: [{ client: 'c', loaded: 'v2', compatible: true, restored: 'v2', ready: true }] },
    code: `if not r['clients'] or not r['runs']:
    raise ValueError('缺下游范围或独立复演记录')
errors = []
if r['before'] == r['fixed']:
    errors.append('修复与撤回使用了同一制品标识')
for client in r['clients']:
    rows = [x for x in r['runs'] if x['client'] == client]
    if len(rows) != 1:
        errors.append(f'{client} 缺少唯一的下游复演')
        continue
    row = rows[0]
    if row['loaded'] != r['fixed'] or not row['compatible']:
        errors.append(f'{client} 未验证修复制品兼容')
    if row['restored'] != r['before'] or not row['ready']:
        errors.append(f"{client} 撤回后读到 {row['restored']}，原制品接管未证实")
return errors`,
    interpret: '撤回后探针依旧成功，调用方实际还在用新包。检查依赖锁定、常驻进程和缓存，从空工作目录再做一次切换。这条检查只比对下游给出的加载与探针记录。维护人能否在无提示下定位首次偏差，需要另做盲测。',
    sources: [
      ['Google SRE · 跟班与反向跟班', 'https://sre.google/sre-book/accelerating-sre-on-call/', '接手人主导诊断时让原维护者独立观察，将得到提示的环节从独立能力中拆出。'],
      ['GitHub · pytest 临时目录的构建与保留', 'https://github.com/pytest-dev/pytest/blob/main/src/_pytest/tmpdir.py', '独立工作目录可隔离文件残留。共享进程、依赖缓存和外部状态须另外复位。'],
    ],
  },
  'TD-C03': {
    title: '按交接时刻核对告警由谁确认',
    capture: '在已批准的演练通道取一轮交接和交回。shifts 来自生效排班，含值班人 owner、含起点 start 和不含终点 end。alerts 是须由当班人接手的探针，含编号 id、触发时刻 at、实际确认人 by 和确认时刻 ack。limit 为该类告警允许的最长确认耗时。时间统一为相对演练起点的秒数，按触发时刻划分责任。',
    good: { shifts: [{ owner: 'b', start: 0, end: 30 }, { owner: 'a', start: 30, end: 60 }], alerts: [{ id: 'x', at: 29, by: 'b', ack: 30 }, { id: 'y', at: 30, by: 'a', ack: 31 }], limit: 5 },
    bad: { alerts: [{ id: 'x', at: 29, by: 'b', ack: 30 }, { id: 'y', at: 30, by: 'b', ack: 31 }] },
    code: `if not r['shifts'] or not r['alerts']:
    raise ValueError('须有生效排班和告警确认记录')
errors = []
for alert in r['alerts']:
    at = alert['at']
    owners = [x['owner'] for x in r['shifts'] if x['start'] <= at < x['end']]
    if len(owners) != 1:
        errors.append(f"{alert['id']} 触发时无唯一责任人")
    elif alert['by'] != owners[0]:
        errors.append(f"{alert['id']} 应由 {owners[0]} 接手，实际由 {alert['by']} 确认")
    if not 0 <= alert['ack'] - at <= r['limit']:
        errors.append(f"{alert['id']} 确认时间超出约定范围")
return errors`,
    interpret: '交回前触发的 x 仍按原约定处理，交回时触发的 y 却被上一位值班人确认。查实际排班覆盖、临时替班和通知路由，再从交接点两侧重发探针。这里限定主责单人确认，另对照探针发送清单查漏报，并让主责不响应一次验证备用升级。',
    sources: [
      ['PagerDuty · 升级顺序与确认', 'https://docs.pagerduty.com/incident-management/schedules/escalation-policies', '确认可能终止升级，需核对真正接手的人和未确认时的下一跳。'],
      ['Prometheus · 通知分组等待', 'https://prometheus.io/docs/alerting/latest/configuration/', '短于分组等待的告警可能自行恢复而未发通知，演练时核对路由与持续时间。'],
      ['GitHub · Alertmanager 调度逻辑', 'https://github.com/prometheus/alertmanager/blob/main/dispatch/dispatch.go', '分组定时会改变通知时点，触发、通知和人工确认要各自计时。'],
    ],
  },
  'TD-C04': {
    title: '撤权后再处理一条旧待办',
    capture: '选择规定在实际审批时重验权限的动作。until 为制度规定旧授权失效的时刻。jobs 保存同一待办 id、创建 issued、审批执行 acted、执行时是否另有有效授权 other，以及目标实际是否接受审批 allowed。时刻以同一时钟的秒数表示，有效期不含截止点。other 由复核人从获准的代理与继承条款独立认定。',
    good: { until: 8, jobs: [{ id: 'u', issued: 6, acted: 8, other: false, allowed: false }, { id: 'v', issued: 6, acted: 8, other: true, allowed: true }] },
    bad: { jobs: [{ id: 'u', issued: 6, acted: 8, other: false, allowed: true }, { id: 'v', issued: 6, acted: 8, other: true, allowed: true }] },
    code: `if not r['jobs']:
    raise ValueError('没有跨撤权时刻的审批记录')
errors = []
for job in r['jobs']:
    if not job['issued'] < r['until'] <= job['acted']:
        errors.append(f"{job['id']} 没有覆盖跨撤权时刻的待办")
    elif job['allowed'] != job['other']:
        kind = '原授权失效后仍放行' if job['allowed'] else '误拒独立有效授权'
        errors.append(f"{job['id']} {kind}")
return errors`,
    interpret: 'u 没有剩余权限，却沿用了创建时的许可。先控制该动作，核对执行端是否重验、代理关系是否同步。v 仍有独立授权，修复时不能一并封禁。此处固定其他审批前提，角色可叠加还是存在显式禁止要按现场规则另算。',
    sources: [
      ['Kubernetes · 基于角色的授权规则', 'https://kubernetes.io/docs/reference/access-authn-authz/rbac/', '在权限相加的实现里，解绑一个角色未必撤销同一动作的其他授权。'],
      ['GitHub · Kubernetes RBAC 授权判断', 'https://github.com/kubernetes/kubernetes/blob/master/plugin/pkg/auth/authorizer/rbac/rbac.go', '任一匹配的允许规则都可能决定该授权器的结果，需保留其他授权路径的正向对照。'],
      ['GitHub Docs · 部署环境的审批约束', 'https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments', '禁止自行审批取决于配置，岗位名单与实际审批前提需分开验证。'],
    ],
  },
  'TD-F05': {
    title: '同一笔误放，用哪个分母算风险',
    capture: '先规定“放行”为正类。ids 取自同一轮的冻结任务清单。独立裁决人列出本应拒绝的编号 deny，执行端另交实际已放行的编号 passed。只取逐项有明确二元结论的完整批次，待核和未执行另列。报告的误放率使用分子 num、分母 den 两个原始计数，不填四舍五入后的百分数。',
    good: { ids: ['a', 'b', 'c', 'd'], deny: ['a', 'b'], passed: ['a', 'c', 'd'], num: 1, den: 2 },
    bad: { den: 3 },
    code: `for key in ('ids', 'deny', 'passed'):
    if len(r[key]) != len(set(r[key])):
        raise ValueError(f'{key} 存在重复编号')
all_ids, deny, passed = (set(r[k]) for k in ('ids', 'deny', 'passed'))
if not deny or not (deny | passed) <= all_ids:
    raise ValueError('应拒清单为空，或存在计划外编号')
wrong = sorted(deny & passed)
if (r['num'], r['den']) != (len(wrong), len(deny)):
    return [f"误放 {wrong}，应报 {len(wrong)}/{len(deny)}，实报 {r['num']}/{r['den']}"]
return []`,
    interpret: 'a 本应拒绝却被放行。问“应拒任务有多少漏过”得到 1/2。问“已放行任务里有多少违规”得到 1/3。后者适合安排放行后抽查，不能代替前者判断拦截能力。对照组只证明报表算对了，a 的违规仍须处置。复测时加一条合规放行，确认这两个指标只有后者改变。',
    sources: [
      ['Google · 分类指标的分母', 'https://developers.google.com/machine-learning/crash-course/classification/accuracy-precision-recall', '先确定正类，分别按真实负类和预测正类分组，再核对误放计数。'],
      ['scikit-learn · 按类别核算', 'https://github.com/scikit-learn/scikit-learn/blob/main/sklearn/metrics/_classification.py', '按真实与预测标签恢复混淆矩阵，显式保留类别次序及分母为零时的处理。'],
    ],
  },
  'TD-T26': {
    title: '同一人并行处理多个步骤，节省的工时是否重复计算',
    capture: '取同一任务两种流程在相同维护截止点前的实际占用记录。work 由各角色核对活动日志，含流程 arm、人员 person、起点 start 和终点 end，均为相对起点的整数分钟。区间含起点不含终点，只记实际工作。saved 是原流程 base 减辅助流程 aided 的申报人分钟。',
    good: { work: [{ arm: 'base', person: 'a', start: 0, end: 10 }, { arm: 'base', person: 'a', start: 6, end: 12 }, { arm: 'aided', person: 'b', start: 0, end: 7 }, { arm: 'aided', person: 'c', start: 4, end: 8 }], saved: 1 },
    bad: { saved: 5 },
    code: `by_worker = {}
for x in r['work']:
    if x['end'] <= x['start'] or x['arm'] not in ('base', 'aided'):
        raise ValueError('流程或工时区间无效')
    by_worker.setdefault((x['arm'], x['person']), []).append((x['start'], x['end']))
if {arm for arm, _ in by_worker} != {'base', 'aided'}:
    raise ValueError('两种流程的投入未收齐')
total = {'base': 0, 'aided': 0}
for (arm, _), spans in by_worker.items():
    stop = min(a for a, b in spans)
    for a, b in sorted(spans):
        total[arm] += max(0, b - max(a, stop))
        stop = max(stop, b)
diff = total['base'] - total['aided']
if diff != r['saved']:
    return [f"原流程 {total['base']}，辅助流程 {total['aided']}，净节省 {diff} 人分钟"]
return []`,
    interpret: '原流程同一人有四分钟重叠，辅助流程不同人的并行投入均要保留。复核原始时间线后，净节省只有一分钟。跨任务并发需先按项目规则分摊，不能向多个任务全额记账。人分钟差还没有考虑费率、工具支出、质量与未完成任务。',
    sources: [
      ['METR · 2025 年随机分派研究', 'https://metr.org/blog/2025-07-10-early-2025-ai-experienced-os-dev-study/', '将任务事先登记、随机分派与实际用时记录分开，避免用主观节省取代计时。'],
      ['METR · 2026 年试验设计修订', 'https://metr.org/blog/2026-02-24-uplift-update/', '高预期收益任务可能退出试验，多任务并发也会破坏计时。核对退出原因与重叠区间。'],
      ['GitHub · Stryker 变异指标实现', 'https://github.com/stryker-mutator/mutation-testing-elements/blob/master/packages/metrics/src/calculateMetrics.ts', '节省工时前先复核检出能力。工具把超时纳入检出时，另统计真正命中目标断言的故障。'],
    ],
  },
  'TD-R01': {
    title: '工具升级后，重试转绿是否改写了首轮结果',
    capture: '取同一配置中预期正常通过且必须执行的测试。plan 是独立清单，results 来自逐次原始记录，每行有测试 id、从零开始的尝试序号 retry 和实际状态 status。first_pass 是报表标作首轮通过的用例数。此检查仅纳入首次失败后可重试的普通用例。',
    good: { plan: ['a', 'b'], results: [{ id: 'a', retry: 0, status: 'failed' }, { id: 'a', retry: 1, status: 'passed' }, { id: 'b', retry: 0, status: 'passed' }], first_pass: 1 },
    bad: { first_pass: 2 },
    code: `if not r['plan'] or len(set(r['plan'])) != len(r['plan']):
    raise ValueError('必跑清单须非空且用例唯一')
cases = {key: {} for key in r['plan']}
for x in r['results']:
    key, retry = x['id'], x['retry']
    if key not in cases or retry in cases[key]:
        raise ValueError(f'{key} 不在计划内或尝试重复')
    cases[key][retry] = x['status']
first, recovered = 0, []
for key, runs in cases.items():
    if not runs or sorted(runs) != list(range(len(runs))):
        raise ValueError(f'{key} 缺少首轮或中间尝试')
    if any(s not in ('passed', 'failed', 'timedOut') for s in runs.values()):
        raise ValueError(f'{key} 跳过、中断或状态不明，未获完整判定')
    first += runs[0] == 'passed'
    if runs[0] != 'passed' and 'passed' in runs.values():
        recovered.append(key)
if first != r['first_pass']:
    return [f'首轮通过 {first}/{len(cases)}，重试后通过 {recovered}']
return []`,
    interpret: 'a 重试通过，b 首轮通过。两条都可能满足工具的最终成功判断，首轮通过却只有一条。把同一份原始记录交给旧版与新版解析器，先定位是导出丢失尝试，还是汇总改了口径。预期失败、分片和多配置项目需先调整计划键及状态映射。',
    sources: [
      ['Playwright · TestCase 结果分类', 'https://playwright.dev/docs/api/class-testcase', '测试最终状态区分稳定通过和重试后通过，首次结果从逐次尝试取。'],
      ['GitHub · Playwright 的 TestCase.ok 实现', 'https://github.com/microsoft/playwright/blob/main/packages/playwright/src/common/test.ts', '汇总成功判断可包含跳过和不稳定结果，不能据此推算必跑项的首次通过数。'],
    ],
  },
} satisfies Record<string, FieldCheck>;
