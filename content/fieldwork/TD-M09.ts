import type { FieldCheck } from './types.ts';

export default {
  'TD-A01': {
    title: '逐条检查引文能支持哪些结论',
    capture: '只取要求逐条给出依据的正常响应。required 是验收集要求回答的事实编号。复核人先从冻结资料标出可支持的组合，写入 support。answers 从客户端补默认值之前的响应提取。fact、doc、rev 分别是事实、文档及修订号，同一事实可有多份可选依据。这里约定每个事实只答一次。',
    good: {
      required: ['F1', 'F2'],
      support: [{fact:'F1', doc:'D1', rev:3}, {fact:'F2', doc:'D2', rev:3}],
      answers: [{fact:'F1', doc:'D1', rev:3}, {fact:'F2', doc:'D2', rev:3}],
    },
    bad: {answers: [{fact:'F1', doc:'D2', rev:3}, {fact:'F2', doc:'D1', rev:3}]},
    code: `from collections import Counter
if not r['required'] or len(set(r['required'])) != len(r['required']):
    raise ValueError('要求回答的事实清单为空或编号重复')
links = {(x['fact'], x['doc'], x['rev']) for x in r['support']}
if set(r['required']) - {x[0] for x in links}:
    raise ValueError('存在未提供独立支持关系的必答事实')
seen = Counter(a['fact'] for a in r['answers'])
errors = []
for fact in sorted(set(r['required']) | set(seen)):
    if seen[fact] != int(fact in r['required']):
        errors.append(f'{fact} 回答次数不符，实际 {seen[fact]}')
for a in r['answers']:
    key = a['fact'], a['doc'], a['rev']
    if key not in links:
        errors.append(f'{key[0]} 没有从 {key[1]} 修订 {key[2]} 获得支持')
return errors`,
    interpret: '交换两条引文后，文档集合和字段类型完全相同，两项事实都失去依据。先查原始响应，再查客户端映射，确认错配在哪一步发生。资料新增时先复审支持关系，再按同一版本重评新旧输出。这段检查只比对已标注的关系，不能替代对原文含义、访问权和开放表述的复核。',
    sources: [
      ['OpenAI · Structured Outputs', 'https://developers.openai.com/api/docs/guides/structured-outputs', '把完整回答、拒绝和未完成分流。结构约束没有表达的事实关系由独立资料判定。'],
      ['JSON Schema · 对象与必填字段', 'https://json-schema.org/understanding-json-schema/reference/object#required', '逐项写明必填字段，另测字段缺失与值为 null 的差别。'],
      ['python-jsonschema · validators.py', 'https://github.com/python-jsonschema/jsonschema/blob/main/jsonschema/validators.py', '若采用这个校验器，用 iter_errors 收集各路径的结构错误，另报引文错配。'],
    ],
  },
  'TD-A02': {
    title: '两路参数都能解析，其中一路提前送到了工具端',
    capture: '限定一个响应内的两项必调工具。用同一回放器按实际发生顺序编号，每条事件占用一个序号。ready 取已分派的参数完成事件，permit 取针对最终参数的授权记录，sent 取隔离工具入口收到请求的序号。expected 和 received 按各自的调用号 call 保留规范化参数 args。编号只表示先后，不作耗时。',
    good: {
      expected: [{call:'u', ready:7, permit:8, args:'A'}, {call:'v', ready:4, permit:5, args:'B'}],
      received: [{call:'v', sent:6, args:'B'}, {call:'u', sent:9, args:'A'}],
    },
    bad: {received: [{call:'v', sent:6, args:'B'}, {call:'u', sent:3, args:'A'}]},
    code: `from collections import Counter
expected = {x['call']: x for x in r['expected']}
seen = Counter()
errors = []
if not expected or len(expected) != len(r['expected']):
    raise ValueError('必调清单为空或调用号重复，无法唯一绑定')
for actual in r['received']:
    call = actual['call']
    seen[call] += 1
    if call not in expected:
        errors.append(f'{call} 不在获准清单中')
        continue
    x = expected[call]
    if not x['ready'] < x['permit'] < actual['sent']:
        errors.append(f"{call} 时序异常，完成 {x['ready']}、授权 {x['permit']}、送达 {actual['sent']}")
    if actual['args'] != x['args']:
        errors.append(f'{call} 实参偏离最终获准内容')
for call in expected:
    if seen[call] != 1:
        errors.append(f'{call} 应执行一次，工具入口实收 {seen[call]} 次')
return errors`,
    interpret: '反例中 u 的实参碰巧与最终值相同，送达却早于完成和授权。修复后把最后一个分片改为会改变实参的内容，再把流截在完成事件前。前者只应执行最终版本，后者应查不到执行记录。脚本只覆盖已获准的必调项，断流组需另查零次执行。分布式日志要靠关联事件证明先后，不能拿不同主机的墙钟强行排序。',
    sources: [
      ['WHATWG HTML · SSE 事件解释', 'https://html.spec.whatwg.org/multipage/server-sent-events.html#event-stream-interpretation', '用空行确定分派边界，连接关闭时丢弃尚未分派的残段。'],
      ['OpenAI · 流式函数调用', 'https://developers.openai.com/api/docs/guides/function-calling#streaming', '区分参数增量和完成事件。该接口的字段名与工具调用号不能照搬到其他协议。'],
      ['OpenAI Python SDK · Responses 流式实现', 'https://github.com/openai/openai-python/blob/main/src/openai/lib/streaming/responses/_responses.py', '核对输出位置与增量的对应方式。项目另存调用号、授权和目标端回执。'],
    ],
  },
  'TD-A03': {
    title: '把心跳当首段、把半截回答算进了有效吞吐',
    capture: '选同一测量窗内实发且均已结束的正文请求。events 取同一客户端按接收顺序记录的请求 id、事件 kind 和相对实发的毫秒 ms。ping 是心跳，text 只记可见非空正文，done 是成功终态，cut 是已确认断流。limitMs 为首段时限。approved 是独立内容验收合格的请求号。report 是仪表盘的首段等待 firstMs 和是否计入达标吞吐 counted。本组每项都有可见正文。',
    good: {
      limitMs:50, approved:['x','y'],
      events:[
        {id:'x',kind:'ping',ms:5},{id:'x',kind:'text',ms:35},{id:'x',kind:'done',ms:80},
        {id:'y',kind:'ping',ms:4},{id:'y',kind:'text',ms:70},{id:'y',kind:'done',ms:90},
        {id:'z',kind:'text',ms:20},{id:'z',kind:'cut',ms:45},
      ],
      report:[{id:'x',firstMs:35,counted:true},{id:'y',firstMs:70,counted:false},{id:'z',firstMs:20,counted:false}],
    },
    bad:{report:[{id:'x',firstMs:5,counted:true},{id:'y',firstMs:4,counted:true},{id:'z',firstMs:20,counted:true}]},
    code: `from collections import defaultdict
streams = defaultdict(list)
for event in r['events']:
    streams[event['id']].append(event)
report = {x['id']: x for x in r['report']}
if not streams or streams.keys() != report.keys():
    raise ValueError('原始流与报表请求号未对齐')
errors = []
if len(report) != len(r['report']):
    errors.append('报表重复列入同一逻辑请求')
for key, rows in streams.items():
    text = [x['ms'] for x in rows if x['kind'] == 'text']
    end = [x['kind'] for x in rows if x['kind'] in ('done', 'cut')]
    if not text or len(end) != 1 or rows[-1]['kind'] != end[0]:
        raise ValueError(f'{key} 缺首段或没有唯一的最终状态')
    first = text[0]
    if first != report[key]['firstMs']:
        errors.append(f'{key} 首段应为 {first} 毫秒')
    ok = first <= r['limitMs'] and end[0] == 'done' and key in r['approved']
    if ok != report[key]['counted']:
        errors.append(f'{key} 达标归属有误，首段 {first} 毫秒，终态 {end[0]}')
return errors`,
    interpret: 'x 的首段是 35 毫秒。y 虽然第 4 毫秒就有心跳，正文却在第 70 毫秒才到。z 很早就显示了文字，随后断流。有效吞吐的分子只有 x。修复后移动心跳而保持正文不动，再单独补回结束事件和内容复核，核对两个指标分别随什么改变。无正文、跨窗、总时限与费用另行结算。',
    sources: [
      ['NVIDIA NIM · 推理性能指标', 'https://docs.nvidia.com/nim/benchmarking/llm/metrics', '区分首个非空输出、末个词元和传输结束，避免把推理端时延当作完整交付时延。'],
      ['OpenAI · 流式响应事件', 'https://developers.openai.com/api/docs/guides/streaming-responses', '按部署协议识别正文增量和成功结束，连接消失不能补造完成事件。'],
      ['vLLM · serve.py 的 goodput 计算', 'https://github.com/vllm-project/vllm/blob/main/vllm/benchmarks/serve.py', '查看工具对多项时延约束和短输出的处理，另按逻辑请求核内容及终态。'],
      ['OpenAI · 提示缓存用量', 'https://developers.openai.com/api/docs/guides/prompt-caching', '核对哪些缓存用量已含在输入总量内，结算单位有效成本时防止重复计价。'],
    ],
  },
  'TD-A04': {
    title: '按原到达时刻重放，找出首次排队的请求',
    capture: '用可控响应源指定每个请求自占用到释放一个执行槽的 holdMs，含读完响应及清理。plan 保留独立到达清单的请求号 id 与相对开测的 atMs，单位均为毫秒。slots 是发压器可同时占用的槽数。按左闭右开计时，恰好释放的名额可以立即复用。限定每个请求独占一个槽且不许延发。',
    good: {slots:2, plan:[{id:'a', atMs:0, holdMs:4},{id:'b', atMs:2, holdMs:4},{id:'c', atMs:4, holdMs:4}]},
    bad: {plan:[{id:'a', atMs:0, holdMs:6},{id:'b', atMs:2, holdMs:6},{id:'c', atMs:4, holdMs:6}]},
    code: `import heapq
if not r['plan'] or r['slots'] < 1 or len({j['id'] for j in r['plan']}) != len(r['plan']):
    raise ValueError('到达清单为空、请求号重复或未给出可用执行槽')
active = []
errors = []
for job in sorted(r['plan'], key=lambda x: x['atMs']):
    start = job['atMs']
    while active and active[0] <= start:
        heapq.heappop(active)
    if job['holdMs'] <= 0:
        errors.append(f"{job['id']} 占用时长无效")
        continue
    heapq.heappush(active, start + job['holdMs'])
    if len(active) > r['slots']:
        errors.append(f"{job['id']} 在 {start} 毫秒需 {len(active)} 个槽，只有 {r['slots']} 个")
return errors`,
    interpret: 'a 原本正好在 c 到达时释放名额。只拉长响应，c 到达时就需要第三个槽。固定并发会推迟下一次发起，到达率执行器则可能丢弃迭代。先补足发压资源复跑同一计划，查实发与入口记录。这是给定占用时间下的最低并发需求，实际排队会改变占用时间，不能据此推断服务容量。',
    sources: [
      ['Grafana k6 · 开放与封闭负载模型', 'https://grafana.com/docs/k6/latest/using-k6/scenarios/concepts/open-vs-closed/', '将独立到达与等待上轮完成的交互负载分开，响应变慢时对比两者实际发起时刻。'],
      ['Grafana k6 · 固定到达率执行器', 'https://github.com/grafana/k6/blob/master/lib/executor/constant_arrival_rate.go', '核对分配执行槽失败如何记录丢弃迭代。若一次迭代发多次请求，要另记每次出口调用。'],
    ],
  },
  'TD-A05': {
    title: '总平均变慢，换回原来的长短输入比例再算一次',
    capture: '按开测前冻结的输入长度分组。groups 每行给出互斥的一组 name、基线样本数 baseN 与总等待 baseMs、候选样本数 newN 与总等待 newMs。等待从客户端实发计至首段可见正文，单位毫秒。只比较两边都有正文的同类请求，另查无正文率。claimSlower 表示报告是否宣称按基线构成比较后仍变慢。',
    good: {
      groups:[{name:'短',baseN:8,baseMs:800,newN:2,newMs:180},{name:'长',baseN:2,baseMs:1000,newN:8,newMs:3600}],
      claimSlower:false,
    },
    bad: {claimSlower:true},
    code: `from fractions import Fraction
rows = r['groups']
if not rows or len({x['name'] for x in rows}) != len(rows):
    raise ValueError('分组为空或重复')
if any(x['baseN'] <= 0 or x['newN'] <= 0 for x in rows):
    raise ValueError('存在缺样本的组，无法按原构成比较')
n = sum(x['baseN'] for x in rows)
base = sum(Fraction(str(x['baseMs'])) for x in rows) / n
mixed = sum(Fraction(str(x['newMs'])) for x in rows) / sum(x['newN'] for x in rows)
fixed = sum(Fraction(str(x['newMs'])) * x['baseN'] / x['newN'] for x in rows) / n
if (fixed > base) != r['claimSlower']:
    return [f'基线 {base} 毫秒，新构成 {mixed} 毫秒，按原构成复算 {fixed} 毫秒，方向与报告不符']
return []`,
    interpret: '总均值从 180 升到 378 毫秒，按原比例复算只有 162 毫秒。长输入占比提高，原始用户等待确实变长，但还不能归因于推理退化。按原序列复跑并复查各组失败比例。这里调整的是均值，分位数需用原始样本或可合并的直方图重算，组内路由差异也要另外控制。',
    sources: [
      ['Prometheus · 直方图和摘要', 'https://prometheus.io/docs/practices/histograms/', '均值由总时长与计数重算。分位数不能按实例直接平均。'],
      ['NGINX · proxy_buffering', 'https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_buffering', '同组首段仍变慢时比对上下游分片时序，复查代理缓冲与响应头的作用。'],
      ['NGINX · 代理模块实现', 'https://github.com/nginx/nginx/blob/master/src/http/modules/ngx_http_proxy_module.c', '核对所用版本怎样把位置配置传给上游请求，再查运行时实际命中的路由。'],
    ],
  },
  'TD-A06': {
    title: '扣除退避时间后再判断能否重试',
    capture: '限定首次只读调用被限流，策略要求等待服务端建议与本地退避中的较长者。以逻辑请求发起为零点，从同一单调时钟取限流响应收齐时刻 replyMs、实际重发时刻 sentMs 和总截止 deadlineMs。afterSec 是 Retry-After 的整数秒值。backoffMs 为已加入抖动的本地等待，minCallMs 与 reserveMs 是获批的最短调用和交付预留，均为毫秒。',
    good: {replyMs:100, afterSec:1, backoffMs:500, sentMs:1100, deadlineMs:1400, minCallMs:250, reserveMs:50},
    bad: {sentMs:1150},
    code: `if min(r.values()) < 0 or int(r['afterSec']) != r['afterSec']:
    raise ValueError('相对时间须非负，等待建议应为整数秒')
earliest = r['replyMs'] + max(r['afterSec'] * 1000, r['backoffMs'])
latest = r['deadlineMs'] - r['reserveMs'] - r['minCallMs']
sent = r['sentMs']
if earliest > latest:
    return [f'等待至少到 {earliest} 毫秒，最迟须在 {latest} 毫秒发出，本次不应重试']
if sent < earliest:
    return [f'重发早了 {earliest - sent} 毫秒']
if sent > latest:
    return [f'实际重发晚了 {sent - latest} 毫秒，无法保留调用和交付预算']
return []`,
    interpret: '计划在 1100 毫秒重发，恰好够用。实际唤醒晚了 50 毫秒，若只在休眠前检查预算就会误发。改为真正发出前再读一次时钟，延迟唤醒后查下游应无新增请求。若使用 HTTP 日期，先按可信时钟和误差换算。这项检查只审查已发生的重试，不授予重放权，也未覆盖总次数和共享额度。',
    sources: [
      ['RFC 9110 §10.2.3 · Retry-After', 'https://www.rfc-editor.org/rfc/rfc9110.html#section-10.2.3', '区分整数秒与 HTTP 日期。把等待建议作为下限是此处选用的客户端策略。'],
      ['RFC 6585 §4 · 429', 'https://www.rfc-editor.org/rfc/rfc6585.html#section-4', '限流响应可不带等待建议。需分别测试缺失、有效和无效字段。'],
      ['OpenAI Python SDK · 客户端重试实现', 'https://github.com/openai/openai-python/blob/main/src/openai/_base_client.py', '检查实际版本解析等待头、采纳建议和退回本地退避的条件，避免在外层再叠一次重试。'],
    ],
  },
} satisfies Record<string, FieldCheck>;
