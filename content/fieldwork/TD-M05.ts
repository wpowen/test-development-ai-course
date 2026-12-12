import type { FieldCheck } from './types.ts';

export default {
  'TD-X602': {
    title: '总分持平时单查必须保住的能力',
    capture: '取同一配置、同一次封存评测。keep 是评审前签认的必保任务编号。pairs 每行对应一个独立任务 id，base 和 next 是盲审后稳定版和候选版的二元判定。未运行、未裁决的任务先与计划对账，不填成错误。',
    good: { keep: ['p'], pairs: [{ id: 'p', base: true, next: true }, { id: 'q', base: false, next: false }] },
    bad: { pairs: [{ id: 'p', base: true, next: false }, { id: 'q', base: false, next: true }] },
    code: `if not r['keep'] or not r['pairs']:
    raise ValueError('须取得必保清单和配对判定')
rows = r['pairs']
index = {x['id']: x for x in rows}
errors = []
if len(index) != len(rows):
    errors.append('同一任务重复配对')
for task in r['keep']:
    if task not in index:
        errors.append(f'{task} 缺少必保任务的配对判定')
    elif not index[task]['next']:
        kind = '新增错误' if index[task]['base'] else '两版均未达标'
        errors.append(f'{task} 必保能力失效，{kind}')
return errors`,
    interpret: '反例中 q 的修复恰好抵消 p 的退化。先回看 p 的输入、两个版本实际命中的组件和独立裁决，再单换组件复跑 p、q。此处只核必保集合。其他任务的净变化、配对区间与回退后的数据兼容性仍要分别验证。',
    sources: [
      ['statsmodels · McNemar 配对检验', 'https://www.statsmodels.org/stable/generated/statsmodels.stats.contingency_tables.mcnemar.html', '边际相同并不能说明两个版本逐项一致，须保留两个方向的不一致对。'],
      ['GitHub · statsmodels 配对列联表实现', 'https://github.com/statsmodels/statsmodels/blob/main/statsmodels/stats/contingency_tables.py', '实现直接取两个非对角格。检验结果不包含任务严重度，必保清单单独审核。'],
      ['SciPy · 配对重抽样', 'https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.bootstrap.html', '两个版本使用同一批抽样下标。相关会话要先按独立来源归组。'],
    ],
  },
  'TD-X601': {
    title: '申诉改判后，初次误拒还在报表里吗',
    capture: '在一个可比任务层内，由独立复核人提供每笔应允许与否 eligible。decisions 保留获准使用的组别 group、任务 id、原决定 first 和申诉结案后的结果 final，两个布尔值均以允许为真。report 是初判报表中的组别、应允许数 eligible 和其中被拒数 missed。仅取初判与终判均明确的二元决定，转人工和未结另列。',
    good: { decisions: [{ id: 'a', group: 'G', eligible: true, first: false, final: true }, { id: 'b', group: 'G', eligible: false, first: false, final: false }], report: [{ group: 'G', eligible: 1, missed: 1 }] },
    bad: { report: [{ group: 'G', eligible: 1, missed: 0 }] },
    code: `if not r['decisions'] or not r['report']:
    raise ValueError('须取得逐项初判与组别报表')
rows = r['decisions']
groups = {x['group'] for x in rows}
if len({x['id'] for x in rows}) != len(rows):
    return ['初判记录含重复任务']
if {x['group'] for x in r['report']} != groups or len(r['report']) != len(groups):
    return ['初判报表与受审组别未逐组对应']
errors = []
for line in r['report']:
    g = line['group']
    allowed = [x for x in rows if x['group'] == g and x['eligible']]
    ids = [x['id'] for x in allowed if not x['first']]
    if (line['missed'], line['eligible']) != (len(ids), len(allowed)):
        changed = [x['id'] for x in allowed if not x['first'] and x['final']]
        errors.append(f'{g} 初判误拒 {len(ids)}，应允许 {len(allowed)}，后改判 {changed}')
return errors`,
    interpret: 'a 申诉成功，最终误拒可以减少，初判误拒仍须保留。查原事件是否被更新覆盖，再向执行端核实新决定何时生效。此处复核已结样本的计数，分母为零时不估计误拒率。还要另查各组未结、放弃申诉与超期比例，才能评估全体受到的影响。',
    sources: [
      ['Fairlearn · MetricFrame 分组与控制变量', 'https://fairlearn.org/main/api_reference/generated/fairlearn.metrics.MetricFrame.html', '按控制条件分层保留各组结果，跨层汇总时另给目标权重。'],
      ['GitHub · Fairlearn 二元指标实现', 'https://github.com/fairlearn/fairlearn/blob/main/fairlearn/metrics/_base_metrics.py', '从正类标签和按真实类别归一的混淆矩阵核对误拒分母，初判与终判分别计算。'],
    ],
  },
  'TD-T20': {
    title: '作业显示成功，必测报告却来自上一次尝试',
    capture: '采用要求整轮重跑的门禁。need 来自受保护的必测清单。head 和 attempt 取自合并目标及当前运行，attempt 是本轮尝试序号。reports 由可信归档读取，每条含检查名 name、提交 head、序号 attempt 和原始结论 state。merged 取受限身份在隔离入口的合并回执。',
    good: { need: ['risk'], head: 'h', attempt: 2, reports: [{ name: 'risk', head: 'h', attempt: 2, state: 'pass' }], merged: true },
    bad: { reports: [{ name: 'risk', head: 'h', attempt: 1, state: 'pass' }] },
    code: `if not r['need'] or len(set(r['need'])) != len(r['need']):
    raise ValueError('必测清单缺失或检查名重复')
if not r['reports'] and not r['merged']:
    raise ValueError('入口已拦截，仍缺本轮报告')
errors = []
for name in r['need']:
    rows = [x for x in r['reports'] if x['name'] == name
            and x['head'] == r['head'] and x['attempt'] == r['attempt']]
    if len(rows) != 1:
        errors.append(f"{name} 第 {r['attempt']} 次应有一份报告，取到 {len(rows)} 份")
    if any(x['state'] != 'pass' for x in rows):
        errors.append(f'{name} 未明确通过')
if errors and r['merged']:
    errors.append('缺少合格凭据仍完成合并')
return errors`,
    interpret: '提交未变，报告序号落后一轮。先将该提交隔离，核实汇总器按什么键下载报告，再断开上报通道试合并。这里检查一批应当放行的报告及误放，遇缺报且入口正确阻断时仍列出缺报。允许部分重跑的项目应按每项获准继承的原运行逐一追溯，不能机械套用整轮序号。',
    sources: [
      ['GitHub Docs · 排查必需状态检查', 'https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks', '跳过和中性状态可能满足平台要求。合并队列需独立触发，必须核对本轮逐项报告。'],
      ['GitHub · upload-artifact 的空文件行为', 'https://github.com/actions/upload-artifact/blob/main/README.md', '未找到文件时默认可仅告警。加入无报告的反向测试，直接读取仓库是否允许合并。'],
    ],
  },
  'TD-T21': {
    title: '原始输出没变，同名评分规则能否替代原件',
    capture: '从受控运行登记表取规则文件的 SHA-256 十六进制摘要 rule_sha256。从复核环境按原字节读取未压缩规则文件，原件为无换行的 UTF-8 文本时可放进 rule_text。scores 逐项保存任务 id、原报告分数 archived 和对固定输出的复算分数 replay，此处限定确定性整数评分。',
    good: { rule_sha256: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad', rule_text: 'abc', scores: [{ id: 'k', archived: 1, replay: 1 }] },
    bad: { rule_text: 'abd' },
    code: `from hashlib import sha256
actual = sha256(r['rule_text'].encode('utf-8')).hexdigest()
errors = []
if actual != r['rule_sha256']:
    errors.append(f'本次读取的规则摘要 {actual} 与登记原件不符')
if not r['scores'] and not errors:
    raise ValueError('缺少固定输出的重评分记录')
for row in r['scores']:
    if row['archived'] != row['replay']:
        errors.append(f"{row['id']} 固定输出的评分变化")
return errors`,
    interpret: '换掉一个字符，当前任务仍可能同分。先从只读归档恢复规则文件，重验摘要后再评分。还要单独校验执行器、输出和逐项覆盖。摘要比对依赖登记表可信，不能验证文件签发者，也不能证明重新生成会得到相同输出。',
    sources: [
      ['MLflow · 数据集追踪', 'https://mlflow.org/docs/latest/ml/dataset/', '数据来源、数据集摘要和运行关联分别保存，另存实际参与评测的变换后数据。'],
      ['GitHub · MLflow 数据集基类', 'https://github.com/mlflow/mlflow/blob/master/mlflow/data/dataset.py', '数据集可带入已有摘要，不能拿它代替对评分文件原始字节的独立校验。'],
      ['GitHub · 归档制品摘要', 'https://github.com/actions/upload-artifact/blob/main/README.md', '归档制品的 SHA-256 有自己的计算对象，勿与解压后的单个规则文件直接比值。'],
    ],
  },
  'TD-T22': {
    title: '修复原故障后复查邻近的合法操作',
    capture: '从已确认的故障及独立规则各取一个触发条件和相邻合法条件。old_fault、new_fault 是原版与修复版在故障条件下写入目标的实际次数，此处应禁止该写入。old_ok、new_ok 是合法条件下的实际次数，合同要求恰好一次。按原操作从隔离目标的完整流水计数，等迟到写入核清再结算。',
    good: { old_fault: 1, new_fault: 0, old_ok: 1, new_ok: 1 },
    bad: { new_ok: 0 },
    code: `errors = []
if r['old_fault'] <= 0:
    errors.append('原版未复现禁止写入，不能证明检查能检出故障')
if r['new_fault'] != 0:
    errors.append('修复版仍有禁止写入')
if r['old_ok'] != 1:
    errors.append('原版合法路径的初态或预期需复查')
if r['new_ok'] != 1:
    errors.append(f"修复版合法路径应生效一次，实际 {r['new_ok']} 次")
return errors`,
    interpret: '只盯禁止路径，彻底禁写也能通过。对照授权决策、发出记录和目标流水，先找合法请求在哪一步消失。恢复相同初态，换一笔操作标识重跑两条路径。这里验证的是次数，实际写入对象、内容和对外通知仍需逐项检查。',
    sources: [
      ['Hypothesis · 固定输入与失败回放', 'https://hypothesis.readthedocs.io/en/latest/tutorial/replaying-failures.html', '把已知失效输入和相邻合法输入显式保留，避免回归依赖某台机器的历史缓存。'],
      ['GitHub · Hypothesis 失败复现实现', 'https://github.com/HypothesisWorks/hypothesis/blob/master/hypothesis/src/hypothesis/core.py', '按指定版本回放失败数据适合定位。长期回归另存人可读的条件、初态与终态断言。'],
    ],
  },
  'TD-T23': {
    title: '质量合格数与按时数相等，交付的是同一批任务吗',
    capture: '固定一个计费批次，先确认任务都已交付并取得独立质量判定。tasks 每行包含原任务 id、质量合格与否 quality、调用端从发起到完整交付的耗时 ms。limit 是约定的含边界时限，单位为毫秒。total 为该批全部结算费用，reported 为报表列出的单位成功成本，均用同一币种的最小货币单位，这里选用能整除的批次。',
    good: { tasks: [{ id: 'a', quality: true, ms: 7 }, { id: 'b', quality: true, ms: 8 }, { id: 'c', quality: false, ms: 12 }], limit: 10, total: 12, reported: 6 },
    bad: { tasks: [{ id: 'a', quality: true, ms: 7 }, { id: 'b', quality: true, ms: 12 }, { id: 'c', quality: false, ms: 8 }] },
    code: `rows = r['tasks']
if not rows or len({x['id'] for x in rows}) != len(rows):
    raise ValueError('实发任务缺失或编号重复')
if r['limit'] < 0 or any(x['ms'] < 0 for x in rows):
    raise ValueError('计时数据无效')
quality = {x['id'] for x in rows if x['quality']}
timely = {x['id'] for x in rows if x['ms'] <= r['limit']}
both = quality & timely
if not both:
    return ['没有同时按时且合格的任务，单位成功成本无定义']
if r['reported'] * len(both) != r['total']:
    return [f"合格但超期 {sorted(quality - timely)}，按时但不合格 {sorted(timely - quality)}",
            f"单位成功成本应为 {r['total']} 除以 {len(both)}"]
return []`,
    interpret: '只对调 b 和 c 的耗时，质量合格数、按时数和耗时分布都没变，同时满足两项的任务却从两笔变成一笔。按原任务编号关联交付与裁决后再除，单位成本翻倍。此处只复核交集，未交付、取消及迟到调用的费用还须与完整结算对账，质量和尾部时延也要分别验收。',
    sources: [
      ['Google SRE · 服务指标中的合格事件', 'https://sre.google/workbook/implementing-slos/', '为目标任务明确合格事件和观测点，质量与时效要能回到同一个事件。'],
      ['OpenAI API · 成本分组与计费项目', 'https://developers.openai.com/api/reference/resources/admin/subresources/organization/subresources/usage/methods/costs', '计费汇总用于核实同批总费用，实际交付数要从调用端和独立判定另取。'],
      ['GitHub · k6 阈值实现', 'https://github.com/grafana/k6/blob/master/metrics/thresholds.go', '单项阈值对各自指标判断。要认定同一任务同时达标，必须额外保留联合结果。'],
    ],
  },
  'TD-T24': {
    title: '按实际执行时刻检查例外是否到期',
    capture: '固定同一规则、制品和环境，让原规则持续不满足。start、end 为批准单的生效与失效时刻，使用含起点、不含终点的约定。probes 按发布端可信时钟记执行时刻 at、补偿措施是否有效 guarded、是否已撤销 revoked、入口是否按该例外实际放行 allowed，所有时间为同一基准的整数秒。',
    good: { start: 5, end: 10, probes: [{ at: 9, guarded: true, revoked: false, allowed: true }, { at: 10, guarded: true, revoked: false, allowed: false }] },
    bad: { probes: [{ at: 9, guarded: true, revoked: false, allowed: true }, { at: 10, guarded: true, revoked: false, allowed: true }] },
    code: `if not r['probes'] or r['start'] >= r['end']:
    raise ValueError('须有执行回执和有效的例外起止时间')
errors = []
for x in r['probes']:
    t = x['at']
    valid = r['start'] <= t < r['end'] and x['guarded'] and not x['revoked']
    if x['allowed'] and not valid:
        errors.append(f'{t} 秒执行时仍采用已失效的例外')
if not any(x['at'] == r['end'] for x in r['probes']):
    if not errors:
        raise ValueError('没有覆盖失效时刻的执行记录')
    errors.append('还缺少失效时刻的执行记录')
return errors`,
    interpret: '到期前入队的动作在截止点仍获放行。先停用该例外，查缓存、队列和执行端取时，再发起新的执行请求验证失效。保持原条件，分别撤销审批和停掉补偿措施复测。本检查只查非法沿用，原规则已满足时须从决策日志区分正常放行与旧许可仍生效。',
    sources: [
      ['Open Policy Agent · 当前时间的求值范围', 'https://www.openpolicyagent.org/docs/policy-reference/builtins/time', '单次策略求值内多次读取可得到同一时间，排队跨过截止点要在执行时重新求值。'],
      ['GitHub · OPA 时间内置函数', 'https://github.com/open-policy-agent/opa/blob/main/v1/topdown/time.go', '实现读取求值上下文的时间，测试时分别记录取时处、时间单位和放行处。'],
      ['Prometheus · 时间窗内无采样', 'https://prometheus.io/docs/prometheus/latest/querying/functions/', '用独立的缺样判断检测监控中断，不能把无数据折算为零错误。'],
    ],
  },
  'TD-X805': {
    title: '版本流量总数相符，分流对象却互换了版本',
    capture: '从同一灰度阶段取具备资格并已发起请求的分流单位。plan 为独立分配日志，每行有 unit 和目标版本 target。hits 是执行端逐请求回读的 unit、实际版本 served 和终态 state。此检查适用于要求同一单位固定命中、且没有授权回退的窗口。状态按完成 done、失败 failed、拒绝 refused 或未决 pending 归类。',
    good: { plan: [{ unit: 'u', target: 'A' }, { unit: 'v', target: 'B' }], hits: [{ unit: 'u', served: 'A', state: 'done' }, { unit: 'v', served: 'B', state: 'failed' }] },
    bad: { hits: [{ unit: 'u', served: 'B', state: 'done' }, { unit: 'v', served: 'A', state: 'failed' }] },
    code: `if not r['plan'] or not r['hits']:
    raise ValueError('分配与实际命中记录须齐全')
plan = {x['unit']: x['target'] for x in r['plan']}
errors = []
if len(plan) != len(r['plan']):
    errors.append('同一单位有多条分配')
seen = set()
for hit in r['hits']:
    unit = hit['unit']
    seen.add(unit)
    if plan.get(unit) != hit['served']:
        errors.append(f"{unit} 计划 {plan.get(unit)}，实际 {hit['served']}，终态 {hit['state']}")
    if hit['state'] not in ('done', 'failed', 'refused'):
        errors.append(f'{unit} 终态尚未核实')
for unit in sorted(set(plan) - seen):
    errors.append(f'{unit} 已发起但无命中记录')
return errors`,
    interpret: '两版各有一笔，分配比例没有变化，逐笔却都走错了。冻结扩量，从分配键、粘性路由到实际执行实例逐段核查，再开新的可比窗口。失败请求仍要对账。此处只验证单位归属和终态可查，不能证明每个请求都被采集，也不能代替质量门槛和样本比例检验。',
    sources: [
      ['Microsoft Research · 样本比例异常诊断', 'https://www.microsoft.com/en-us/research/articles/diagnosing-sample-ratio-mismatch-in-a-b-testing/', '按随机分配单位追踪资格、进入分析的过程与丢失原因，避免在偏样本上解释效果。'],
      ['Argo Rollouts · 灰度流量和副本数', 'https://argo-rollouts.readthedocs.io/en/stable/features/canary/', '副本数量与流量权重可分开设置，现场读取请求实际落点。'],
      ['GitHub · Argo Rollouts 流量控制逻辑', 'https://github.com/argoproj/argo-rollouts/blob/master/rollout/trafficrouting.go', '控制器处理期望权重，单个分流对象的真实版本另从服务端核对。'],
    ],
  },
} satisfies Record<string, FieldCheck>;
