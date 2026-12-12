import type { FieldCheck } from './types.ts';

export default {
  'TD-T05': {
    title: '从共享组件反查漏测入口',
    capture: '只查存在跨组件调用的变更。在同一部署范围内，changed 来自版本和配置差异，edges 是架构登记与运行记录交叉确认的调用关系，每项由 caller 调用 dependency。entries 是独立维护的启用入口，reviewed 列出风险评审确实处理过的入口，含附理由排除的入口。用组件标识关联，边的方向不能倒置。',
    good: {
      changed: ['shared'], entries: ['front', 'worker'],
      edges: [{ caller: 'front', dependency: 'shared' }, { caller: 'adapter', dependency: 'shared' }, { caller: 'worker', dependency: 'adapter' }],
      reviewed: ['front', 'worker'],
    },
    bad: { reviewed: ['front'] },
    code: `from collections import defaultdict
if not r["changed"] or not r["entries"] or not r["edges"]:
    raise ValueError("缺少变更、启用入口或跨组件调用关系")
callers = defaultdict(set)
for edge in r["edges"]:
    callers[edge["dependency"]].add(edge["caller"])
affected = set(r["changed"])
pending = list(affected)
while pending:
    node = pending.pop()
    new = callers[node] - affected
    affected.update(new)
    pending.extend(new)
missing = (affected & set(r["entries"])) - set(r["reviewed"])
return [f"{entry} 可达变更组件，尚未评审" for entry in sorted(missing)]`,
    interpret: '后台入口隔了一层适配器，文件差异里没有它。回查运行中的路由和参数，补上能触发变化的条件与断言，或提供该配置隔离的依据。反向遍历只找已登记的路径，图外的订阅者、共享数据读取方和漏掉的条款还要单独查。',
    sources: [
      ['GitHub · 合并请求中的分支比较', 'https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/about-comparing-branches-in-pull-requests', '三点比较起于共同祖先。发布影响还要对照在用制品，防止遗漏目标端独有差异。'],
      ['Nx · 受影响项目遍历实现', 'https://github.com/nrwl/nx/blob/master/packages/nx/src/project-graph/affected/affected-project-graph.ts', '按反向依赖继续查间接调用方，保留访问记录以处理循环依赖。'],
      ['paths-filter · 分支与合并请求的差异来源', 'https://github.com/dorny/paths-filter/blob/master/README.md', '按触发类型核对比较基线与修改文件。路径筛选没有覆盖的运行依赖另列。'],
    ],
  },
  'TD-T06': {
    title: '工具报出新增检出，究竟是目标断言触发还是执行器超时',
    capture: '只取两组都在正确实现和恢复轮通过的有效变体。rows 每行一个变体 id。target 是预先登记的目标断言，before 和 after 取两组第一条能归因的断言编号，未失败记 pass，执行器超时记 timeout。claimed 是待审报告宣称新增检出的变体编号。保留原始堆栈供查证。',
    good: { rows: [{ id: 'A', target: 'state', before: 'pass', after: 'state' }, { id: 'B', target: 'range', before: 'range', after: 'range' }], claimed: ['A'] },
    bad: { rows: [{ id: 'A', target: 'state', before: 'pass', after: 'timeout' }, { id: 'B', target: 'range', before: 'range', after: 'range' }] },
    code: `if not r["rows"]:
    raise ValueError("没有可配对的变体")
issues, gained, seen = [], set(), set()
for row in r["rows"]:
    key, target = row["id"], row["target"]
    old, new = row["before"], row["after"]
    if target in {"pass", "timeout"}:
        raise ValueError("目标断言编号不能与状态同名")
    if key in seen:
        issues.append(f"{key} 有重复对照")
    seen.add(key)
    if old not in {"pass", target} or new not in {"pass", target}:
        issues.append(f"{key} 不能配对计分，原有组 {old}，合并组 {new}")
    elif old == "pass" and new == target:
        gained.add(key)
    elif old == target and new == "pass":
        issues.append(f"{key} 原有检出丢失")
for key in sorted(gained ^ set(r["claimed"])):
    issues.append(f"{key} 新增检出与报告不符")
return issues`,
    interpret: 'A 的执行器超时，报告却把它当成新断言拦住的错误。保留超时原值，查资源和最后到达的语句，再在相同限时下重跑两组。若要验证处理时限，须用独立计时和明确的时限断言。这里只核对增量与损失，必检清单及变体是否真的改变行为另审。',
    sources: [
      ['Stryker · 变体状态与计分', 'https://stryker-mutator.io/docs/mutation-testing-elements/mutant-states-and-metrics/', '工具把超时计入 detected。评审断言能力时另算由预定断言确认的检出。'],
      ['Mutation Testing Elements · 报告结构', 'https://github.com/stryker-mutator/mutation-testing-elements/blob/master/packages/report-schema/src/mutation-testing-report-schema.json', 'coveredBy、killedBy 和实际完成数描述不同事实。定位到测试后还须从原始报告取断言。'],
      ['Meta Engineering · 变异引导的测试生成，2025 年 2 月', 'https://engineering.fb.com/2025/02/05/security/revolutionizing-software-testing-llm-powered-bug-catchers-meta-ach/', '按尚未检出的目标错误设计增补用例，独立保留终审变体，不把行覆盖增长直接折算成收益。'],
    ],
  },
  'TD-T07': {
    title: '剔除非法组合后，重新计算参数对覆盖',
    capture: '选一组能完整枚举的小输入域。valid 是复核人根据规则独立列出的全部合法三元组，ran 是执行端确认到达目标的实际三元组。每行的 mode、path、flag 依次为模式、入口和开关。同名值按参数位置区分，拒绝测试另记。',
    good: {
      valid: [{ mode: 'A', path: 'X', flag: true }, { mode: 'A', path: 'Y', flag: false }, { mode: 'B', path: 'X', flag: false }],
      ran: [{ mode: 'A', path: 'X', flag: true }, { mode: 'A', path: 'Y', flag: false }, { mode: 'B', path: 'X', flag: false }],
    },
    bad: { ran: [{ mode: 'A', path: 'X', flag: true }, { mode: 'A', path: 'Y', flag: false }, { mode: 'B', path: 'Y', flag: false }] },
    code: `from itertools import combinations
def tuples(rows):
    return {(x["mode"], x["path"], x["flag"]) for x in rows}
def pairs(rows):
    names = ("mode", "path", "flag")
    return {(names[i], row[i], names[j], row[j])
            for row in rows for i, j in combinations(range(3), 2)}
valid, ran = tuples(r["valid"]), tuples(r["ran"])
if not valid:
    raise ValueError("缺少独立确认的合法组合")
issues = [f"正向结果含非法组合 mode={m}、path={p}、flag={f}"
          for m, p, f in sorted(ran - valid)]
for a, v, b, w in sorted(pairs(valid) - pairs(ran & valid)):
    issues.append(f"缺少可达组合 {a}={v} 与 {b}={w}")
return issues`,
    interpret: '反例各列的每个取值都出现了，B 与 Y 却不允许共存。这一行连带的其他参数对也不能计作合法覆盖。保留错误行，补测合法的 B、X、关闭组合。参数对齐全仍可能漏掉三项同时满足才触发的故障，关键高阶条件按整行另核。',
    sources: [
      ['Microsoft PICT · 约束、种子与组合覆盖', 'https://github.com/microsoft/pict/blob/main/doc/pict.md#constraints', '把约束写入生成过程。生成后直接删行可能丢掉其他可达交互，按实跑记录复核。'],
      ['Hypothesis · 有状态测试', 'https://hypothesis.readthedocs.io/en/latest/stateful.html', '为操作声明可执行前提，并在状态变化后核对不变量。只有被生成和执行的序列才能提供证据。'],
    ],
  },
  'TD-T08': {
    title: '同一组里有成员换了失败位置，能否一并关闭',
    capture: 'group 取首次失败归组时冻结的成员编号，controls 取相同环境中原本正常的组外对照。retest 每项含成员 id 和本次首个偏差位置 first，完整执行且无偏差记 pass。只比较同一修复轮，保留原始结果和调用轨迹。',
    good: { group: ['A', 'B'], controls: ['C'], retest: [{ id: 'A', first: 'pass' }, { id: 'B', first: 'pass' }, { id: 'C', first: 'pass' }] },
    bad: { retest: [{ id: 'A', first: 'pass' }, { id: 'B', first: 'final-state' }, { id: 'C', first: 'pass' }] },
    code: `group, controls = set(r["group"]), set(r["controls"])
if not group or not controls or group & controls:
    raise ValueError("需要互不重叠的原失败组和正常对照")
issues, seen = [], set()
for row in r["retest"]:
    key = row["id"]
    if key in seen or key not in group | controls:
        issues.append(f"{key} 重复或不属于本次复测")
    seen.add(key)
    if row["first"] != "pass":
        role = "原组残留" if key in group else "组外异常"
        issues.append(f'{role} {key}，首个偏差 {row["first"]}')
for key in sorted((group | controls) - seen):
    issues.append(f"缺少 {key} 的复测记录")
return issues`,
    interpret: '原先的共同故障排除后，B 走到了更晚的检查点，仍不能关闭。拿 B 的输入单跑，再和组内已恢复成员交换数据及顺序，查明是原有问题被遮住还是修复引入。全组恢复也只能说明这轮未再出现异常，仍须有单因素对照才能确认共同根因。',
    sources: [
      ['Sentry · 事件指纹与问题归组', 'https://docs.sentry.io/concepts/data-management/event-grouping/', '相同指纹会进入同一问题。保留成员明细和独立的根因判断。'],
      ['Sentry · 分组策略实现', 'https://github.com/getsentry/sentry/blob/master/src/sentry/grouping/api.py', '记录分组配置及规则差异，防止策略改变造成的拆组或合组被误读为缺陷增减。'],
      ['pytest · 运行阶段报告', 'https://docs.pytest.org/en/stable/reference/reference.html#pytest.hookspec.pytest_runtest_protocol', '分别提取准备、执行和清理的报告，防止清理失败覆盖先前的断言异常。'],
    ],
  },
} satisfies Record<string, FieldCheck>;
