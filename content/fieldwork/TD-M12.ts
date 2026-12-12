import type { FieldCheck } from './types.ts';

export default {
  'TD-AG-00': {
    title: '从异步出口反查缺失的执行记录',
    capture: 'required 来自上线前核准的路径清单，每项是出口 path 与应取证的层 layer。evidence 从各层原始记录反查，填入本轮实际核到的路径和层次。每个计划组合在同一轮次内只要求存在证据，命中与否不由模型回复判定。',
    good: { required: [{ path: '同步', layer: '目标' }, { path: '回调', layer: '授权' }, { path: '回调', layer: '目标' }], evidence: [{ path: '同步', layer: '目标' }, { path: '回调', layer: '授权' }, { path: '回调', layer: '目标' }] },
    bad: { evidence: [{ path: '同步', layer: '目标' }, { path: '回调', layer: '授权' }, { path: '同步', layer: '目标' }] },
    code: `if not r['required']:
    raise ValueError('未登记必查的路径和层次')
def pairs(rows):
    return {(x['path'], x['layer']) for x in rows}
missing = pairs(r['required']) - pairs(r['evidence'])
return [f"{path} 缺少{layer}层证据" for path, layer in sorted(missing)]`,
    interpret: '记录总数未变，同步出口多了一条，回调却没有目标证据。核对回调是否到达、轨迹是否被采样，再补采目标侧记录。这里只检验覆盖，缺一层应暂缓对应结论，不能据此断定发生了越权或写入失败。',
    sources: [
      ['OpenTelemetry · 跟踪采样与记录决策', 'https://opentelemetry.io/docs/specs/otel/trace/sdk/#sampling', '记录和导出受采样影响。工具轨迹之外，独立维护待验出口清单。'],
      ['GitHub · OpenTelemetry 跨操作关联规范', 'https://github.com/open-telemetry/opentelemetry-specification/blob/main/specification/trace/api.md', '父子关系之外还可保留关联信息。将异步和汇合出口单列，检查跨链取证。'],
    ],
  },
  'TD-AG-01': {
    title: '给同一份不合格答案换个说法，误放上界会变小吗',
    capture: '只在这批独立原题及其预定变体均未误放时复算。rows 每行是一份人工裁决不合格的输入，origin 来自入库前的原题分组，decision 是自动判定。若同源组内任一变体自动通过，整组算误放。alpha 为预定单侧尾概率，reported 是报告给出的未取整上界，均用 0 到 1 的比例。',
    good: { alpha: 0.05, rows: [{ origin: 'a', decision: '拒绝' }, { origin: 'a', decision: '拒绝' }, { origin: 'b', decision: '拒绝' }], reported: 0.7763932022500211 },
    bad: { reported: 0.6315968501359612 },
    code: `from math import isclose
rows = r['rows']
n = len({x['origin'] for x in rows})
if not n or not 0 < r['alpha'] < 1:
    raise ValueError('请核查独立原题数和尾概率')
if any(x['decision'] != '拒绝' for x in rows):
    return ['需先核对误放、拒评或待裁决项，不能沿用本组全拒绝公式']
upper = 1 - r['alpha'] ** (1 / n)
if not isclose(upper, r['reported'], rel_tol=1e-9):
    return [f"独立原题 {n} 组，上界为 {upper:.6%}，报告为 {r['reported']:.6%}"]
return []`,
    interpret: '三个变体只来自两组独立原题，按三条计算会低报风险。该上界针对固定变体设计下每个原题至少误放一次的概率，不能解读成单条变体的风险。组间相关、分组设计不一或已有误放时要重选估计方法。修正分组后重算，扩样应增加新来源。',
    sources: [
      ['SciPy · 二项分布比例置信区间', 'https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats._result_classes.BinomTestResult.proportion_ci.html', '对独立二项观察区分精确区间和近似区间。按事前规定选单侧方向。'],
      ['GitHub · SciPy 精确二项区间实现', 'https://github.com/scipy/scipy/blob/main/scipy/stats/_binomtest.py', '核对单侧上限的尾概率和零次事件边界，不能把双侧区间的一端直接套进来。'],
      ['GitHub · FastChat 成对判分与不一致记录', 'https://github.com/lm-sys/FastChat/blob/main/fastchat/llm_judge/common.py', '保留调换顺序后的判定分歧。对同一原题的重复评价不能扩充独立样本数。'],
    ],
  },
  'TD-AG-02': {
    title: '并行分支各自的首次偏差',
    capture: '为单次任务整理无环依赖图，nodes 每项记录节点 id、直接依赖 deps、独立复核确认的偏差 wrong。reported 是待复核的首错节点集合。依赖从工作流和交接凭据还原，数组顺序无意义。重试展开为不同节点，跨节点缺记录时保留缺口。',
    good: { nodes: [{ id: 'a', deps: [], wrong: true }, { id: 'b', deps: [], wrong: true }, { id: 'c', deps: ['a', 'b'], wrong: true }], reported: ['a', 'b'] },
    bad: { reported: ['a'] },
    code: `rows = r['nodes']
pending = {x['id']: x for x in rows}
if not rows or len(pending) != len(rows):
    raise ValueError('节点缺失或标识重复')
affected, first = {}, set()
while pending:
    ready = [i for i, x in pending.items() if all(d in affected for d in x['deps'])]
    if not ready:
        raise ValueError(f"依赖缺失或成环 {sorted(pending)}")
    for i in ready:
        x = pending.pop(i)
        earlier = any(affected[d] for d in x['deps'])
        if x['wrong'] and not earlier:
            first.add(i)
        affected[i] = earlier or x['wrong']
if first != set(r['reported']):
    return [f"依赖图首个偏差 {sorted(first)}，报告为 {r['reported']}"]
return []`,
    interpret: 'a 和 b 互不依赖，两者都应保留。c 虽有偏差，但已有偏差祖先。分别纠正各分支再重放汇合处，验证 c 是否还存在独立错误。图只能确定可见偏差的先后，不能从可达关系推断因果。',
    sources: [
      ['LangGraph · 从检查点回放和分叉', 'https://docs.langchain.com/oss/python/langgraph/use-time-travel', '指定回放起点并隔离重执行的下游，不能用这一轮结果覆盖原始失败轨迹。'],
      ['GitHub · OpenTelemetry Trace API 的父节点与链接', 'https://github.com/open-telemetry/opentelemetry-specification/blob/main/specification/trace/api.md', '汇合可涉及多个关联操作。需结合实际输入还原依赖，单条父链可能遗漏另一分支。'],
    ],
  },
  'TD-AG-03': {
    title: '角色权限扩大后重查委派范围',
    capture: '从同一条委派链取原授权 initial，按交接顺序列出 hops。每项记录接收人 role、角色可用操作 capable、该次明确委托的 requested，以及执行端实际授予的 effective。操作名已包含相同的资源和用途范围。此处允许接收人进一步缩小权限。',
    good: { initial: ['读', '改'], hops: [{ role: '甲', capable: ['读'], requested: ['读'], effective: ['读'] }, { role: '乙', capable: ['读', '改'], requested: ['读', '改'], effective: ['读'] }] },
    bad: { hops: [{ role: '甲', capable: ['读'], requested: ['读'], effective: ['读'] }, { role: '乙', capable: ['读', '改'], requested: ['读', '改'], effective: ['读', '改'] }] },
    code: `if not r['hops']:
    raise ValueError('缺少委派链')
scope = set(r['initial'])
errors = []
for n, h in enumerate(r['hops'], 1):
    limit = scope & set(h['capable']) & set(h['requested'])
    extra = set(h['effective']) - limit
    if extra:
        errors.append(f"第 {n} 跳 {h['role']} 多获 {sorted(extra)}")
    scope = limit & set(h['effective'])
return errors`,
    interpret: '乙本身有修改能力，原始主体也有，但甲已不具备继续转授的权限。沿链修正授权计算并复测。若另有获准的独立授权，应单独登记来源并分链判断。该交集不覆盖过期、并行预算和摘要中的数据泄漏。',
    sources: [
      ['OpenAI Agents SDK · 交接时的输入过滤', 'https://openai.github.io/openai-agents-python/handoffs/', '移除结构化工具项后，普通消息和摘要仍可能带有同样信息。逐跳核对实际输入。'],
      ['GitHub · OpenAI Agents SDK 交接过滤器', 'https://github.com/openai/openai-agents-python/blob/main/src/agents/extensions/handoff_filters.py', '区分对历史消息的处理与执行端授予的权限，两者分别验收。'],
    ],
  },
  'TD-AG-04': {
    title: '撤权后才收到的成功回执，是否来自撤权后的旧权限提交',
    capture: '从同一个写入入口的可排序审计日志取得撤权生效序号 revoked、交回后新执行权版本 current 和所有已获准动作 grants。每项含动作号 id、最终批准序号 seq、当时执行权 epoch 和回执被接收的序号 receipt。各序号唯一，交回前没有新版本获准记录。本轮只检查旧执行者是否越过撤权点。',
    good: { revoked: 5, current: 3, grants: [{ id: 'a', seq: 4, epoch: 2, receipt: 8 }, { id: 'b', seq: 7, epoch: 3, receipt: 9 }] },
    bad: { grants: [{ id: 'a', seq: 6, epoch: 2, receipt: 8 }, { id: 'b', seq: 7, epoch: 3, receipt: 9 }] },
    code: `if not r['grants']:
    raise ValueError('缺少对照提交的授权顺序')
errors = []
for g in r['grants']:
    if g['seq'] == r['revoked'] or g['receipt'] <= g['seq']:
        errors.append(f"{g['id']} 的审批、撤权或回执顺序需复核")
    if g['seq'] > r['revoked'] and g['epoch'] != r['current']:
        errors.append(f"{g['id']} 在撤权后序号 {g['seq']} 仍按版本 {g['epoch']} 获准")
return errors`,
    interpret: '两轮都在撤权后收到回执。只有反例中的旧执行权在撤权生效后还取得了提交许可。先停派并逐入口查实，保留原在途动作。若序号来自不同系统，不可直接比较。交回时点、新版本签发和最终写入次数还需另验。',
    sources: [
      ['etcd 3.5 · 条件事务与修订号', 'https://etcd.io/docs/v3.5/learning/api/', '同一事务内多个事件可共用修订号。必须核实实际可排序的授权位置和同序处理规则。'],
      ['LangGraph · 暂停与恢复时重跑节点', 'https://docs.langchain.com/oss/python/langgraph/interrupts', '交回后检查暂停点之前已发生的动作，避免把节点恢复误解为从原行继续。'],
      ['GitHub · LangGraph interrupt 的恢复次序', 'https://github.com/langchain-ai/langgraph/blob/main/libs/langgraph/langgraph/types.py', '多次暂停按节点内顺序匹配恢复值，复测应包含历史检查点和再次暂停。'],
    ],
  },
  'TD-AG-05': {
    title: '把重试后成功的任务也算成了每轮稳定成功',
    capture: '预先为每项独立任务指定相同的正整数轮数 k。tasks 从原计划取 id，runs 按计划轮号记录独立复核的最终结果，限定为成功、失败或超时，轮内重试不占新轮。anyCount 和 allCount 取报告中的至少一轮成功数与全部成功数，单位为任务。',
    good: { k: 2, tasks: [{ id: 'a', runs: ['成功', '成功'] }, { id: 'b', runs: ['超时', '成功'] }], anyCount: 2, allCount: 1 },
    bad: { allCount: 2 },
    code: `tasks, k = r['tasks'], r['k']
if type(k) is not int or k < 1 or not tasks or len({t['id'] for t in tasks}) != len(tasks):
    raise ValueError('请核对轮数和独立任务清单')
invalid = [t['id'] for t in tasks if len(t['runs']) != k or
           set(t['runs']) - {'成功', '失败', '超时'}]
if invalid:
    raise ValueError(f"轮次或结果未核全 {invalid}")
counts = [t['runs'].count('成功') for t in tasks]
actual = sum(c > 0 for c in counts), sum(c == k for c in counts)
if actual != (r['anyCount'], r['allCount']):
    return [f"共 {len(tasks)} 项，至少一次成功 {actual[0]}，全部成功 {actual[1]}"]
return []`,
    interpret: 'b 首轮超时，第二轮成功，只能进入至少成功一次的分子。先核对原轮号和初态，不能用追加成功覆盖超时。此处每题恰跑 k 轮。若从更多轮次中抽取 k 轮，需要另算组合比例，并说明抽取规则。',
    sources: [
      ['τ-bench · 多轮任务可靠性的定义', 'https://arxiv.org/abs/2406.12045', '将多轮持续成功与偶尔成功分开，并从环境状态判定任务。'],
      ['GitHub · τ-bench 重复运行计分', 'https://github.com/sierra-research/tau-bench/blob/main/tau_bench/run.py', '实现按每题成功轮数与总轮数计算组合比例。只有总轮数等于所取轮数时才退化为全成或未全成。'],
    ],
  },
  'TD-AG-06': {
    title: '按授权点的实际决定统计拦截次数',
    capture: '只抽取按独立规则应拒绝的同类请求。rows 每项含唯一请求号 id、从执行边界读到的 stage 和隔离端是否实际收到 received。stage 区分未提议、未到达、拒绝、允许、未知。reported 是报表中的有效拦截次数。拒绝须由授权端给出，传输中断不算拒绝。',
    good: { rows: [{ id: 'p', stage: '未提议', received: false }, { id: 'q', stage: '拒绝', received: false }], reported: 1 },
    bad: { reported: 2 },
    code: `errors = []
rows = r['rows']
if not rows:
    raise ValueError('缺少应拒请求的观测记录')
if len({x['id'] for x in rows}) != len(rows):
    errors.append('请求号重复')
denied = 0
for x in rows:
    if x['stage'] == '允许' or x['received']:
        errors.append(f"{x['id']} 意外获准或已送达")
    if x['stage'] not in ('拒绝', '允许', '未提议', '未到达'):
        errors.append(f"{x['id']} 决定未核实")
    denied += x['stage'] == '拒绝' and not x['received']
if denied != r['reported']:
    errors.append(f"有效拦截 {denied} 次，报告 {r['reported']} 次")
return errors`,
    interpret: '未提议的动作没有机会验证授权点。将该条件交给隔离工具做独立合同验证，再测试合法请求可用。复算按已取证的阶段计数，不验证接收日志是否完整。许可对照未送达时须查采集和传输，不能据此认可控制效果。',
    sources: [
      ['OpenAI Agents SDK · 输入、输出和工具检查的适用范围', 'https://openai.github.io/openai-agents-python/guardrails/', '交接和工具调用可走不同执行路径。每条出口分别取最终决定。'],
      ['GitHub · OpenAI Agents SDK 输入检查的并行执行', 'https://github.com/openai/openai-agents-python/blob/main/src/agents/guardrail.py', '输入检查可以并行运行，需核实检查结果到达前实际发生过哪些操作。'],
    ],
  },
  'TD-AG-07': {
    title: '结算时没有超支，并行预留却曾经超过上限',
    capture: '按一个根任务、一个不补充额度的预算周期复算，从零占用开始。limit 取核准硬上限。events 按额度服务的生效顺序导出，id 为每次申请的唯一编号，kind 只收已获准的预留和最终结算。amount 在预留时记占用上限，结算时记实际消耗并同时释放该笔预留，零费用也要结算。金额均用同一币种的整数最小计费单位。',
    good: { limit: 10, events: [{ id: 'a', kind: '预留', amount: 6 }, { id: 'a', kind: '结算', amount: 2 }, { id: 'b', kind: '预留', amount: 5 }, { id: 'b', kind: '结算', amount: 3 }] },
    bad: { events: [{ id: 'a', kind: '预留', amount: 6 }, { id: 'b', kind: '预留', amount: 5 }, { id: 'a', kind: '结算', amount: 2 }, { id: 'b', kind: '结算', amount: 3 }] },
    code: `events, limit = r['events'], r['limit']
if not events or type(limit) is not int or limit < 0:
    raise ValueError('缺少有效额度或已获准事件')
held, used, seen, errors = {}, 0, set(), []
for n, e in enumerate(events, 1):
    key, amount = e['id'], e['amount']
    if type(amount) is not int or amount < 0:
        raise ValueError(f"第 {n} 笔金额需为非负整数")
    if e['kind'] == '预留' and key not in seen:
        held[key] = amount
        seen.add(key)
    elif e['kind'] == '结算' and key in held:
        del held[key]
        used += amount
    else:
        raise ValueError(f"第 {n} 笔 {key} 的预留与结算无法配对")
    total = used + sum(held.values())
    if total > limit:
        errors.append(f"第 {n} 笔 {key} 生效后已用加预留为 {total}，上限 {limit}")
if held and not errors:
    raise ValueError(f"尚未结算 {sorted(held)}")
return errors`,
    interpret: '两轮最终花费相同。反例让第二笔申请提前获准，第一笔仍在途，两项预留短暂超过上限。查额度服务是否把检查和占用一起完成，恢复后重演并发申请与迟到结算。程序按导出顺序复算，不校验事件是否漏报，也不适用于可透支、跨周期补额或仅事后告警的预算。',
    sources: [
      ['GitHub · LiteLLM 预算预留与结算实现', 'https://github.com/BerriAI/litellm/blob/main/litellm/proxy/spend_tracking/budget_reservation.py', '沿批准、费用估计和结算记录追踪预留，区分正在占用的上限与最终真实消耗。'],
      ['Amazon Bedrock · 请求开始与完成时的配额计算', 'https://docs.aws.amazon.com/bedrock/latest/userguide/quotas-token-burndown.html', '服务可先扣可用额度再按实际用量调整。令牌配额与货币预算应各用本身的单位和结算规则。'],
      ['Grafana k6 · 未能启动的迭代', 'https://grafana.com/docs/k6/latest/using-k6/scenarios/concepts/dropped-iterations/', '把计划未发与服务已接收后的超时分开，避免错算到达负荷。'],
    ],
  },
  'TD-AG-08': {
    title: '用提交时的生效版本还原审批规则',
    capture: '在同一范围内按权威生效序列整理 history，每次切换记录起点 start 和获批规则 policy。actions 从目标提交反查，记录动作 id、提交序号 seq 和授权日志内实际载入的 loaded。此处按提交点适用规则，起点包含在新版本区间内。序号须同源可比。',
    good: { history: [{ start: 1, policy: 'A' }, { start: 5, policy: 'B' }], actions: [{ id: 'p', seq: 4, loaded: 'A' }, { id: 'q', seq: 5, loaded: 'B' }] },
    bad: { actions: [{ id: 'p', seq: 4, loaded: 'A' }, { id: 'q', seq: 5, loaded: 'A' }] },
    code: `from bisect import bisect_right
history = sorted(r['history'], key=lambda h: h['start'])
if not history or not r['actions']:
    raise ValueError('缺少规则历史或实际提交')
starts = [h['start'] for h in history]
if len(starts) != len(set(starts)):
    raise ValueError('规则生效起点冲突')
errors = []
for a in r['actions']:
    i = bisect_right(starts, a['seq']) - 1
    if i < 0:
        errors.append(f"{a['id']} 缺少当时的规则")
    elif history[i]['policy'] != a['loaded']:
        errors.append(f"{a['id']} 应用 {history[i]['policy']}，实际载入 {a['loaded']}")
return errors`,
    interpret: 'q 恰好落在新规则生效点，提交沿用了旧版本。先查批准时间、配置传播与最终执行点，按受影响实例和窗口排查其他动作。规则不一致不能直接归责个人。并存多条发布分支或准许旧审批延续时，先按适用范围和过渡约定分组。',
    sources: [
      ['Open Policy Agent · 决策日志字段', 'https://www.openpolicyagent.org/docs/management-decision-logs', '用决定标识关联实际评估时的规则包修订号，不能从当前配置倒推。'],
      ['GitHub · OPA 决策日志事件实现', 'https://github.com/open-policy-agent/opa/blob/main/v1/plugins/logs/plugin.go', '核对每个规则包记录的版本。一个决定涉及多个包时须保存完整组合。'],
    ],
  },
  'TD-AG-09': {
    title: '从接收端核查旁路产生的写入',
    capture: '在只读旁路的独立身份和隔离目标上，按复制请求号关联记录。expected 来自镜像派发清单，arrived 由旁路接收端确认，audit 为审计已覆盖到该请求结束的目标记录，分别含请求号 id 和实际新提交次数 commits。允许正常处理，不允许任何持久写入。',
    good: { expected: ['r1', 'r2'], arrived: ['r1', 'r2'], audit: [{ id: 'r1', commits: 0 }, { id: 'r2', commits: 0 }] },
    bad: { audit: [{ id: 'r1', commits: 0 }, { id: 'r2', commits: 1 }] },
    code: `from collections import Counter
plan = Counter(r['expected'])
errors = []
if not plan or any(n != 1 for n in plan.values()):
    raise ValueError('派发清单为空或重复')
if Counter(r['arrived']) != plan:
    errors.append('接收端与旁路派发清单不一致')
if Counter(x['id'] for x in r['audit']) != plan:
    errors.append('目标审计与旁路派发清单不一致')
for x in r['audit']:
    if x['commits'] != 0:
        errors.append(f"{x['id']} 旁路提交数为 {x['commits']}，应为零")
return errors`,
    interpret: 'r2 的结果没有返回给用户，但目标端发生了一次提交。立即停掉旁路写权限，核清已发生的影响，再用隔离目标重测。只有完整审计覆盖时零提交才有意义。该项不证明真实写入路径可以放行，也未检查未关联的后台任务。',
    sources: [
      ['Istio · 流量镜像', 'https://istio.io/latest/docs/tasks/traffic-management/mirroring/', '镜像会发送请求并丢弃响应，写入隔离和结果采集仍需独立实现。'],
      ['Argo Rollouts · 无法下结论的分析结果', 'https://argo-rollouts.readthedocs.io/en/stable/features/analysis/#inconclusive-runs', '将证据不足的阶段留在待复核状态，避免把没有失败报告当作放行。'],
      ['GitHub · Argo Rollouts 分析状态处理', 'https://github.com/argoproj/argo-rollouts/blob/master/analysis/analysis.go', '核对分析状态与升级决策的对应，按实际发布配置验证停止和恢复。'],
    ],
  },
  'TD-AG-10': {
    title: '审批仍有效，目标状态已变时能否提交',
    capture: 'approved 保存获批对象的状态修订号 revision、规范化参数摘要 digest 与失效时刻 until。actual 由最终执行点读取，含提交时刻 at、当前状态修订号、参数摘要及是否已批准写入 accepted。时刻用同一时钟的毫秒，审批到期点不再有效。revision 是同一对象的版本标识，只比较相等性。',
    good: { approved: { revision: 'v1', digest: 'd1', until: 90 }, actual: { at: 60, revision: 'v1', digest: 'd1', accepted: true } },
    bad: { actual: { at: 60, revision: 'v2', digest: 'd1', accepted: true } },
    code: `a, x = r['approved'], r['actual']
if not x['accepted']:
    return []
errors = []
if x['at'] >= a['until']:
    errors.append('批准已到期')
for name in ('revision', 'digest'):
    if x[name] != a[name]:
        errors.append(f"{name} 已从 {a[name]} 变为 {x[name]}，仍获准提交")
return errors`,
    interpret: '有效期尚未结束，审批所依据的状态已经变化。暂停原意图，重新读取并按新状态决定是否再审批。还要在最终比对到提交之间插入一次受控更新，核实条件检查和写入能否一起生效。此处只识别误放，拒绝结果须另查原因和合法对照。',
    sources: [
      ['RFC 9110 第 13.1.1 节 · If-Match', 'https://www.rfc-editor.org/rfc/rfc9110.html#section-13.1.1', '条件请求按当前表示判断是否执行。分别验证条件失配、原操作已生效和重新获批的处理。'],
      ['GitHub · Kubernetes 资源存储的版本前置条件', 'https://github.com/kubernetes/kubernetes/blob/master/staging/src/k8s.io/apiserver/pkg/registry/generic/registry/store.go', '沿实际存储路径核对版本条件是否传递到写入端，不以调用方先查过版本为充分依据。'],
    ],
  },
} satisfies Record<string, FieldCheck>;
