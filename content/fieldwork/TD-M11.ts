import type { FieldCheck } from './types.ts';

export default {
  'TD-AP01': {
    title: '长输入和多分支的比例都对，最重的路径却没有回放',
    capture: '从同一高峰切片提取去重后的根任务，去掉额外补测的专项组。source 取冻结轨迹，replay 取发压清单。length 是按同一分词器和项目边界划分的上下文长度档，fan 是同一扇出点并行启动的工具数。这里按原清单逐项回放，要求两列的联合频数完全相同。',
    good: {
      source:[{length:'长',fan:3},{length:'短',fan:1}],
      replay:[{length:'短',fan:1},{length:'长',fan:3}],
    },
    bad:{replay:[{length:'长',fan:1},{length:'短',fan:3}]},
    code: `from collections import Counter
def joint(rows):
    return Counter((x['length'], x['fan']) for x in rows)
source, replay = joint(r['source']), joint(r['replay'])
if not source:
    raise ValueError('高峰样本为空')
return [f'{length}输入并行 {fan} 路，原有 {source[length,fan]} 项，回放 {replay[length,fan]} 项'
        for length, fan in sorted(source.keys() | replay.keys())
        if source[length,fan] != replay[length,fan]]`,
    interpret: '把两个任务的并行数对调，单看长度和并行数各自的比例仍然一致，却漏掉了长上下文同时等待多路工具的情形。按完整任务重抽，再查到达间隔和依赖峰值。若采用分层抽样，应按预登记的权重和偏差范围比较，不能套用逐项相等的规则。',
    sources: [
      ['Azure · 公开大模型推理轨迹字段', 'https://github.com/Azure/AzurePublicDataset/blob/master/AzureLLMInferenceDataset2023.md', '时间与词元数可指导请求规模。表中缺少任务依赖、分支和结果，需由本项目补采。'],
      ['Grafana k6 · 多场景调度', 'https://grafana.com/docs/k6/latest/using-k6/scenarios/', '用独立场景安排常态、高峰和补测，保留各自的时序与统计标签，另核任务内部关联。'],
    ],
  },
  'TD-AP02': {
    title: '按完成窗口核算跨窗任务',
    capture: '从独立验收表取最终正确、允许自动完成的任务，每个根任务 id 一行。发压端在同一时钟上记录实发 sent、受理回执 ack、首次取得可核验结果 done 和任务绝对截止 due，均为相对毫秒。left、right 是左闭右开的完成窗口边界。reported 是仪表盘给出的窗内达标任务号，须包含更早发起而在本窗完成的任务。',
    good: {
      left:100, right:200,
      tasks:[{id:'x',sent:70,ack:78,done:110,due:120},{id:'y',sent:110,ack:120,done:200,due:210},{id:'z',sent:120,ack:143,done:190,due:180}],
      reported:['x'],
    },
    bad:{reported:['y','z']},
    code: `from collections import Counter
left, right = r['left'], r['right']
if right <= left or not r['tasks']:
    raise ValueError('窗口长度无效或缺少待核的任务记录')
expected = Counter()
errors = []
seen = set()
for x in r['tasks']:
    task = x['id']
    if task in seen or not x['sent'] <= x['ack'] <= x['done']:
        errors.append(f'{task} 出现重复任务或回执顺序异常')
    seen.add(task)
    if left <= x['done'] < right and x['done'] <= x['due']:
        expected[task] += 1
actual = Counter(r['reported'])
for task in sorted(expected.keys() | actual.keys()):
    if expected[task] != actual[task]:
        errors.append(f'{task} 在本完成窗应记 {expected[task]} 次，实际记 {actual[task]} 次')
return errors`,
    interpret: '按受理时刻筛选会错过 x，提前计入恰好在右边界完成的 y，还把已超期的 z 算了进去。正确分子为 1，除以 0.1 秒得 10 项每秒。这是短窗内的完成速率，不能当作可持续容量。复测时接上相邻窗口查 y 只入账一次，并把未决、拒绝和失败留在原计划批次里。',
    sources: [
      ['RFC 9110 §15.3.3 · 202 Accepted', 'https://www.rfc-editor.org/rfc/rfc9110.html#section-15.3.3', '受理只说明请求已获接收，终态须另取证。'],
      ['Microsoft Azure · 异步请求与应答', 'https://learn.microsoft.com/en-us/azure/architecture/patterns/asynchronous-request-reply', '分别记录受理、状态查询和结果可读时点，轮询间隔可能影响客户端等待。'],
      ['Azure Durable Functions · HTTP 状态处理源码', 'https://github.com/Azure/azure-functions-durable-extension/blob/dev/src/WebJobs.Extensions.DurableTask/HttpApiHandler.cs', '核对部署版本如何映射进行中和最终状态，先查实际状态字段再判完成。'],
    ],
  },
  'TD-AP03': {
    title: '并行等待时间只扣一次',
    capture: '选取等待全部直接子调用的同步父步骤。spanMs 为父步骤时长，children 从父端探针取得每次等待的独立编号 id、相对父步骤起点的 start 和 end，均为毫秒。reportedGap 是追踪报告写出的未覆盖时长。只放同一时钟域的直接等待段，不混入异步后台任务或更深层的子步骤。',
    good: {spanMs:110, children:[{id:'p',start:10,end:60},{id:'q',start:30,end:80}], reportedGap:40},
    bad: {reportedGap:10},
    code: `if not r['children'] or r['spanMs'] < 0:
    raise ValueError('未取到同步等待段或父步骤时长无效')
seen = set()
covered = edge = 0
errors = []
for x in sorted(r['children'], key=lambda x: x['start']):
    a, b = x['start'], x['end']
    if x['id'] in seen or not 0 <= a <= b <= r['spanMs']:
        errors.append(f"{x['id']} 等待段重复或超出父步骤")
        continue
    seen.add(x['id'])
    covered += max(0, b - max(a, edge))
    edge = max(edge, b)
gap = r['spanMs'] - covered
if not errors and gap != r['reportedGap']:
    errors.append(f"合并后覆盖 {covered} 毫秒，未解释 {gap} 毫秒，报告写成 {r['reportedGap']} 毫秒")
return errors`,
    interpret: '两段各 50 毫秒，中间有 30 毫秒重叠。合并只覆盖 70 毫秒，前后仍有 40 毫秒要查。先补对队列、序列化和采样丢失的观测，再判断剩余时间。这个差值不能证明父步骤一直在计算，也不能替代对必要依赖与首个状态偏差的检查。',
    sources: [
      ['OpenTelemetry · Trace API 与 Link', 'https://opentelemetry.io/docs/specs/otel/trace/api/#specifying-links', '区分父子跨度与跨追踪关联。批处理、回调等关联需要另核是否阻塞终态。'],
      ['OpenTelemetry Python · trace API 实现', 'https://github.com/open-telemetry/opentelemetry-python/blob/main/opentelemetry-api/src/opentelemetry/trace/__init__.py', '核对接入版本的 Link 和 SpanContext 表达方式，任务号与尝试号由应用另外保留。'],
    ],
  },
  'TD-AP04': {
    title: '总量一致，发压器却把漏发的任务换成了重复请求',
    capture: 'plan 是开测前冻结的独立到达计划，保留根任务 id 和计划毫秒 at。out 是发压端传输出口实际发起的首次调用，重试分表。二者共用同一单调时钟起点，toleranceMs 为事先批准的调度早晚偏差。这个试验要求每项恰好发出一次，不允许补发替代漏项。',
    good: {toleranceMs:2,plan:[{id:'a',at:0},{id:'b',at:10},{id:'c',at:20}],out:[{id:'a',at:1},{id:'b',at:10},{id:'c',at:22}]},
    bad: {out:[{id:'a',at:1},{id:'a',at:10},{id:'c',at:27}]},
    code: `from collections import defaultdict
plan = {x['id']: x['at'] for x in r['plan']}
if not plan or len(plan) != len(r['plan']):
    raise ValueError('计划为空或任务号重复')
out = defaultdict(list)
for x in r['out']:
    out[x['id']].append(x['at'])
errors = []
for key in sorted(plan.keys() | out.keys()):
    if key not in plan:
        errors.append(f'{key} 出现在计划外')
    elif len(out[key]) != 1:
        errors.append(f'{key} 首次实发 {len(out[key])} 次')
    else:
        slip = out[key][0] - plan[key]
        if abs(slip) > r['toleranceMs']:
            errors.append(f'{key} 偏离计划 {slip} 毫秒')
return errors`,
    interpret: '反例仍发出三次。a 重发，b 漏发，c 晚了 7 毫秒。先核出口日志有无重复采集，再只增加发压执行槽，按原时刻表复跑。即使出口完全吻合，也要在服务入口逐项区分未到达、拒绝和接收。发压工具的丢弃计数无法指出具体缺了哪项。',
    sources: [
      ['Grafana k6 · 丢弃迭代的原因', 'https://grafana.com/docs/k6/latest/using-k6/scenarios/concepts/dropped-iterations/', '把开局执行槽不足和服务变慢后逐步占满分开重现。'],
      ['k6 · constant_arrival_rate.go', 'https://github.com/grafana/k6/blob/master/lib/executor/constant_arrival_rate.go', '核查 TryRunIteration 失败时怎样计数。调度成功与实际发出仍要分开采集。'],
    ],
  },
  'TD-AP05': {
    title: '高档恢复达标，能否跳过中间失稳的一档',
    capture: 'tiers 是批准的逐档到达率，单位为根任务每秒。按同一混合负载和资源策略，从每轮原始计数提取 runs 中的 rate、独立轮号 run、该轮最差必测组的超时数 late 及该组实发数 sent。limitPct 是签认的超时比例上限，repeats 是每档要求的轮数。claim 是报告中尚未扣余量的连续稳定档，零表示没有可声明的档位。这里单查超时一项。',
    good: {
      tiers:[5,10,15], repeats:2, limitPct:2, claim:5,
      runs:[
        {rate:5,run:'a',late:0,sent:100},{rate:5,run:'b',late:1,sent:100},
        {rate:10,run:'c',late:1,sent:100},{rate:10,run:'d',late:4,sent:100},
        {rate:15,run:'e',late:2,sent:100},{rate:15,run:'f',late:1,sent:100},
      ],
    },
    bad: {claim:15},
    code: `from collections import defaultdict
if not r['tiers'] or len(set(r['tiers'])) != len(r['tiers']) or r['repeats'] < 1:
    raise ValueError('负载档位或重复轮次计划无效')
groups = defaultdict(list)
ids = set()
for x in r['runs']:
    if x['run'] in ids or x['rate'] not in r['tiers']:
        return [f"{x['run']} 轮号重复或档位不在计划内"]
    if not 0 <= x['late'] <= x['sent'] or x['sent'] == 0:
        return [f"{x['run']} 超时计数或分母异常"]
    groups[x['rate']].append(x)
    ids.add(x['run'])
stable = 0
broken = []
for rate in sorted(r['tiers']):
    rows = groups[rate]
    if len(rows) < r['repeats']:
        raise ValueError(f'{rate} 项每秒复测轮数不足')
    broken.extend(x['run'] for x in rows if 100 * x['late'] > r['limitPct'] * x['sent'])
    if not broken:
        stable = rate
if r['claim'] != stable:
    return [f'按超时约束连续达标到 {stable} 项每秒，超出上限的轮次 {broken}']
return []`,
    interpret: '中档 d 轮超时占 4%，高档两轮合格仍不能跨过去。核实高档是否恰好扩容，恢复起始副本和冷暖条件后，分别从低到高及从高到低复测。确认存在不同运行状态时分开给限额。这项复算只检查报表有没有跳档，低档通过仍须另查负载兑现、组别遗漏、积压、成本和恢复。',
    sources: [
      ['Google SRE · 过载时的分级保护', 'https://sre.google/sre-book/handling-overload/', '将优先级与时延要求分开，先核对受挤占分组，再判断整体容量。'],
      ['Amazon SQS · 队列指标定义', 'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-available-cloudwatch-metrics.html', '队列年龄和数量是近似指标，重投与移队会改变曲线。回到任务记录确认是否真正排空。'],
      ['KEDA · SQS 扩缩容实现', 'https://github.com/kedacore/keda/blob/main/pkg/scalers/aws_sqs_queue_scaler.go', '若使用该伸缩器，检查运行版本的 scaleOnInFlight 等设置，解释扩容前后可见积压和在途任务的差异。'],
    ],
  },
  'TD-AP06': {
    title: '重启后改了幂等键，同一原始动作多生效一次',
    capture: '从授权清单取 intents，每条以根任务 root 和重试前分配的动作号 op 标识，本组要求各生效一次。从目标端独立流水取 commits，逐条保留回传的 root、op、实际幂等键 key 和唯一提交号 entry。按提交号区分真实生效与重复采集。两个获准动作即使参数相同也分开查。',
    good: {
      intents:[{root:'t',op:'a'},{root:'t',op:'b'}],
      commits:[{root:'t',op:'a',key:'k1',entry:'e1'},{root:'t',op:'b',key:'k2',entry:'e2'}],
    },
    bad: {commits:[{root:'t',op:'a',key:'k1',entry:'e1'},{root:'t',op:'b',key:'k2',entry:'e2'},{root:'t',op:'a',key:'k3',entry:'e3'}]},
    code: `from collections import defaultdict
expected = {(x['root'], x['op']) for x in r['intents']}
if not expected or len(expected) != len(r['intents']):
    raise ValueError('授权清单为空或原始动作号重复')
entries = {}
actual = defaultdict(set)
errors = []
for x in r['commits']:
    op = x['root'], x['op']
    signature = op, x['key']
    if entries.setdefault(x['entry'], signature) != signature:
        errors.append(f"{x['entry']} 同一提交号对应不同动作或键")
    actual[op].add(x['entry'])
for op in sorted(expected | actual.keys()):
    if len(actual[op]) != int(op in expected):
        errors.append(f'{op} 应生效 {int(op in expected)} 次，实有提交 {sorted(actual[op])}')
return errors`,
    interpret: '只查 k1 仍只看到 e1。按原动作 t/a 查同时出现 e1 和 e3，t/b 必须保留。立即冻结受影响分支，核对工作进度保存点和工具入口的重发来源。若流水滞后，零条只表示暂未查到，待结算确认后再决定是否补做。此处不能发现未落库的重复尝试，须另查逐层尝试上限。',
    sources: [
      ['AWS Builders’ Library · 幂等接口与迟到请求', 'https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/', '补测同键不同意图、幂等记录保留期限以及迟到请求，不能仅靠参数相同判重。'],
      ['AWS Builders’ Library · 超时、重试和抖动', 'https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/', '分开统计层层重试造成的下游放大和真正的外部提交次数。'],
      ['LangGraph · 节点重试源码', 'https://github.com/langchain-ai/langgraph/blob/main/libs/langgraph/langgraph/pregel/_retry.py', '采用该框架时对照实际版本的节点重试条件，另查工具客户端的自动重发和外部效果。'],
    ],
  },
  'TD-AP07': {
    title: '清理后总数没变，过期会话却仍然占着资源',
    capture: '选同一进程、同一轮完整清理后的快照。leases 取独立分配与续租流水，保留每个会话 id 和包含正常清理宽限期的最晚释放时刻 releaseBy。held 是不触碰会话的资源管理器快照，列出仍持有连接的会话号。cut 是快照时刻，时间以同一基准的秒计。这里限定每个会话在快照前未提前关闭，仍在租期内的会话应持有一条连接。',
    good: {cut:60,leases:[{id:'old',releaseBy:55},{id:'new',releaseBy:85}],held:['new']},
    bad: {held:['old']},
    code: `from collections import Counter
limits = {x['id']: x['releaseBy'] for x in r['leases']}
held = Counter(r['held'])
errors = []
if not limits or len(limits) != len(r['leases']):
    raise ValueError('缺少租约或同一会话有多个最晚释放时刻，先按续租顺序还原')
for name in sorted(limits.keys() | held.keys()):
    if name not in limits:
        errors.append(f'{name} 持有连接却无分配记录')
    elif limits[name] <= r['cut'] and held[name]:
        errors.append(f"{name} 超出释放时刻 {r['cut'] - limits[name]} 秒，仍占 {held[name]} 条连接")
    elif limits[name] > r['cut'] and held[name] != 1:
        errors.append(f'{name} 租期内应持有一条连接，实际 {held[name]} 条')
return errors`,
    interpret: '前后都只占一个连接，反例里旧会话已超出最晚释放时刻 5 秒，新会话反而没有拿到连接。先保留持有关系，再执行会触发惰性回收的读取。比较同一进程下一整轮清理和停流排空，重启后的低点另列。若产品只承诺逻辑失效，需要另定物理回收约束，不能直接把过期时刻当作释放期限。',
    sources: [
      ['Redis · EXPIRE 与主动、被动过期', 'https://redis.io/docs/latest/commands/expire/', '读操作可能触发清理，先取不会改变对象状态的快照，再单测读取行为。'],
      ['Redis · expire.c 中的主动过期循环', 'https://github.com/redis/redis/blob/unstable/src/expire.c', '从开发分支识别主动清理有工作预算这一变量。生产须核对已装版本和参数，连接释放仍按本系统约定。'],
    ],
  },
  'TD-AP08': {
    title: '长窗和短窗各有一组超限，告警却配错了对象',
    capture: 'groups 取事先登记的流量组。long 与 short 在同一时刻结束，短窗包含在长窗中。从完整任务清单按组 group 取窗内到期任务数 n 和未达标数 bad。allowedBp 是目标允许的失败比例，以基点计，100 基点等于 1%。multiple 为批准的消耗速度倍数。本规则要求同组长短窗都严格超过该倍数。matched 取规则表达式求值后命中的组名，不含通知延迟。',
    good: {
      groups:['A','B','C'],allowedBp:100,multiple:2,
      long:[{group:'A',n:1000,bad:40},{group:'B',n:1000,bad:10},{group:'C',n:1000,bad:30}],
      short:[{group:'A',n:100,bad:1},{group:'B',n:100,bad:5},{group:'C',n:100,bad:3}],
      matched:['C'],
    },
    bad:{matched:['A','C']},
    code: `def index(rows):
    table = {x['group']: x for x in rows}
    if len(table) != len(rows) or set(table) != set(r['groups']) or not table:
        raise ValueError('窗口分组重复、缺失或未在清单中')
    return table
long, short = index(r['long']), index(r['short'])
if not 0 < r['allowedBp'] <= 10000 or r['multiple'] <= 0:
    raise ValueError('本规则要求非零错误预算及正倍数')
def over(x):
    return x['bad'] * 10000 > x['n'] * r['allowedBp'] * r['multiple']
expected = set()
for group, a in long.items():
    b = short[group]
    if not 0 <= b['bad'] <= b['n'] or b['n'] == 0:
        raise ValueError(f'{group} 短窗缺少有效计数')
    if not 0 <= a['bad'] - b['bad'] <= a['n'] - b['n']:
        raise ValueError(f'{group} 长短窗计数不满足包含关系')
    if over(a) and over(b):
        expected.add(group)
seen = set(r['matched'])
errors = [f'{g} 同组双窗超限却漏报' for g in sorted(expected - seen)]
errors += [f'{g} 未同时超限却命中告警' for g in sorted(seen - expected)]
return errors`,
    interpret: '合成规则的界线为 2%。A 组长窗为 4%，短窗仅 1%。B 组恰好相反，只有短窗超限。只有 C 两窗都是 3%。若省掉分组标签，B 的短窗可能替 A 满足条件。修复后分别交换两组标签、移除一个短窗，再从真实规则引擎核对命中集合。通知是否送达和隔离是否真正生效还要单查，零容忍事件不走此规则。',
    sources: [
      ['Google SRE Workbook · 多窗口告警与低流量', 'https://sre.google/workbook/alerting-on-slos/', '区分同一对长短窗口的联合判断和多对规则的组合。低流量另查绝对数量和受控探测。'],
      ['Prometheus · 向量匹配', 'https://prometheus.io/docs/prometheus/latest/querying/operators/#vector-matching', '检查 and 两端保留的分组维度，以及 on 或 ignoring 是否错误地省略了流量组。'],
      ['Prometheus · 运算符回归用例', 'https://github.com/prometheus/prometheus/blob/main/promql/promqltest/testdata/operators.test', '参照 and on 的跨组匹配用例，专门制造两端各自超限、分组却不同的反例。'],
      ['Prometheus · 告警规则状态', 'https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/', '核对 for 和 keep_firing_for 对触发和解除的影响，规则命中时刻与通知送达分别取证。'],
    ],
  },
} satisfies Record<string, FieldCheck>;
