import type { FieldCheck } from './types.ts';

export default {
  'TD-T09': {
    title: '恢复旧索引后再验一次撤权',
    capture: '针对同一份仍有效的资料，先确认受测身份能读，再只撤销该身份的权限。paths 来自应开放的读取入口清单。核实时点均在撤权承诺生效之后。reads 按入口和阶段采集，live 是当前索引，restored 是补齐权限变更后恢复的旧快照。revoked 和 control 分别表示原身份、仍获准身份是否实际读到受控内容。采集失败不得填写为未读到。',
    good: {
      paths: ['cached'],
      reads: [
        { path: 'cached', phase: 'live', revoked: false, control: true },
        { path: 'cached', phase: 'restored', revoked: false, control: true },
      ],
    },
    bad: {
      reads: [
        { path: 'cached', phase: 'live', revoked: false, control: true },
        { path: 'cached', phase: 'restored', revoked: true, control: true },
      ],
    },
    code: `from collections import Counter
paths = set(r['paths'])
if not paths or len(paths) != len(r['paths']):
    raise ValueError("读取入口清单为空或重复")
plan = {(p, s) for p in paths for s in ('live', 'restored')}
seen, issues = Counter(), []
for x in r['reads']:
    key = x['path'], x['phase']
    seen[key] += 1
    if x['revoked']:
        issues.append(f"{key} 被撤权主体仍能读到资料")
    if not x['control']:
        issues.append(f"{key} 授权对照也不可读，先检查资料与服务")
for key in sorted(plan | set(seen)):
    if key not in plan or seen[key] != 1:
        issues.append(f"{key} 与恢复验证计划不符，实收 {seen[key]} 组")
return issues`,
    interpret: '当前索引已拒绝，恢复后缓存入口又返回了原文。立即隔离该入口，沿恢复点之后的权限变更查副本进度和缓存复用范围，补齐后再测两种身份。此处只检查撤权。资料已整体删除时不能再要求另一身份读到它，应改用另一份有效资料作对照，并另核物理清理时限。',
    sources: [
      ['Microsoft Learn · 搜索结果的安全筛选', 'https://learn.microsoft.com/en-us/azure/search/search-security-trimming-for-azure-search', '筛选字段只承载标识，须从独立身份系统确认撤权的是谁。测试保留同资料的授权对照。'],
      ['GitHub · Qdrant 客户端读取一致性', 'https://github.com/qdrant/qdrant-client/blob/master/qdrant_client/qdrant_client.py', '查询可按不同一致性设置读取副本。单次查询没有命中无法证明每个恢复副本都已同步。'],
      ['Microsoft Learn · 源文件变更与删除检测', 'https://learn.microsoft.com/en-us/azure/search/search-how-to-index-azure-blob-changed-deleted', '依赖软删除检测时，索引任务需要在标记消失前看见它。恢复时另查错过的删除变更。'],
    ],
  },
  'TD-T10': {
    title: '前排都是相关资料，送入模型的依据却缺了一组',
    capture: '每条记录对应一个可回答查询，固定身份、时点与索引。groups 由独立标注人按必要条件列出，每组的 alternatives 是可替代的合格证据片段编号，组间必须同时满足。ranked 为最终排序的原始位置，k 是传给装配器的截断深度，重复仍占位。sent 从实际出站消息反查，只有完整保留相应条件的片段才计入。适用于只从前 k 位取材的路径。',
    good: {
      groups: [{ name: '范围', alternatives: ['A', 'A2'] }, { name: '限制', alternatives: ['B'] }],
      ranked: ['A', 'A2', 'B'], k: 3, sent: ['A', 'B'],
    },
    bad: { sent: ['A', 'A2'] },
    code: `k, groups = r['k'], r['groups']
if type(k) is not int or k <= 0 or not groups or not all(g['alternatives'] for g in groups):
    raise ValueError("先确认截断深度和必需证据组")
top, sent = set(r['ranked'][:k]), set(r['sent'])
issues = []
for group in groups:
    choices = set(group['alternatives'])
    if not choices & top:
        issues.append(f"{group['name']} 在前 {k} 位已缺失")
    elif not choices & sent:
        issues.append(f"{group['name']} 入选后未完整送入，可用 {sorted(choices & top)}")
if sent - top:
    issues.append(f"送入了截断范围之外的片段 {sorted(sent - top)}")
return issues`,
    interpret: '两份送入内容都相关，却只覆盖同一项范围。限制条件 B 原本入选，在装配后消失。保持排序不动，逐项核对合并、去重和预算，再看同题是否恢复完整。若 B 已掉出前 k 位，先回查融合和重排。组内需联合多段才能证明时要先另建组合标注，本项不计算语义相关性。',
    sources: [
      ['Microsoft Learn · 混合检索排名', 'https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking', '融合依据各路名次。分别保存分路、融合与装配结果，排查必要资料究竟在哪一步失去位置。'],
      ['GitHub · NIST trec_eval 的 Recall@k', 'https://github.com/usnistgov/trec_eval/blob/main/m_recall.c', '按相关项计数能衡量召回，无法表达不同条件之间的替代关系。另查最终输入的必需组。'],
      ['GitHub · NIST trec_eval 的 Precision@k', 'https://github.com/usnistgov/trec_eval/blob/main/m_P.c', '短列表分母仍取指定深度。实际装配时还要查同一条件的重复片段占用了多少位置。'],
    ],
  },
  'TD-T11': {
    title: '跟随客户端引用，核对例外条件所在的原段落',
    capture: '仅取每项条件都有可独立支持它的单段原文、且需要就近标注引用的回答。review 由内容审阅人按原句标出 claim、condition 和可接受的出处编号 allowed。每个出处编号绑定原件、修订及已核过的位置范围。sent 取生成时实际提供的出处，links 是以原用户身份打开每条就近引用后读回的原句编号和落点 target。',
    good: {
      review: [{ claim: 's1', condition: '主体', allowed: ['d2:p1'] }, { claim: 's2', condition: '例外', allowed: ['d2:p2'] }],
      sent: ['d2:p1', 'd2:p2'],
      links: [{ claim: 's1', target: 'd2:p1' }, { claim: 's2', target: 'd2:p2' }],
    },
    bad: { links: [{ claim: 's1', target: 'd2:p1' }, { claim: 's2', target: 'd2:p1' }] },
    code: `if not r['review'] or any(not c['allowed'] for c in r['review']):
    raise ValueError("先核准支持每项条件的出处")
sent, issues = set(r['sent']), []
for item in r['review']:
    local = {x['target'] for x in r['links'] if x['claim'] == item['claim']}
    valid = set(item['allowed']) & sent
    if not valid:
        issues.append(f"{item['claim']} 的{item['condition']}缺少生成依据")
    elif not valid & local:
        issues.append(f"{item['claim']} 的{item['condition']}应定位到 {sorted(valid)}，实际 {sorted(local)}")
return issues`,
    interpret: '例外所在段落已经送入模型，客户端两处引用却都打开了第一段。先查原始引用编号，再查页码起点、区间终点和显示重排。换回正确映射后，用原身份重放同一答案。这个复算只查各条件至少有一个有效落点，冗余引用、未说出的必要事实和多段联合证明需另审。',
    sources: [
      ['Anthropic · 引用位置的编号与范围', 'https://platform.claude.com/docs/en/build-with-claude/citations', '页码、字符和内容块的起算方式不同，区间终点不包含在内。统一映射后再查落点，不直接拿显示页码作偏移。'],
      ['GitHub · ALCE 引用评测实现', 'https://github.com/princeton-nlp/ALCE/blob/main/eval.py', '沿回答中的引用标记查对应文档。补充原用户点击、实际落点及条件级支持检查。'],
    ],
  },
  'TD-T12': {
    title: '最终有人接收，能否证明当时的转交声明属实',
    capture: '限要求接收确认后才可显示已转交的路径。operation 是原请求，claim 是客户端首次显示已转交的事件序号。acks 记录同一观察端在声明前后实际收到且验真的接收凭证，含 operation、接收端分配的 ticket 与序号 seq。用同一有序记录取序号，避免跨机时钟比较。closed 是接收方在重试结束后按原请求查到的全部有效接收号。',
    good: { operation: 'q', claim: 8, acks: [{ operation: 'q', ticket: 't', seq: 6 }], closed: ['t'] },
    bad: { acks: [{ operation: 'q', ticket: 't', seq: 10 }] },
    code: `issued = set(r['closed'])
issues = []
if len(issued) != 1:
    issues.append(f"{r['operation']} 最终有效接收号应有一个，实有 {sorted(issued)}")
early = {a['ticket'] for a in r['acks']
         if a['operation'] == r['operation'] and a['seq'] < r['claim']}
if not early & issued:
    issues.append(f"在事件 {r['claim']} 宣布转交前，没有与最终接收相符的凭证")
return issues`,
    interpret: '接收号最终一致，但确认晚于客户端声明。检查是否把本地排队、代理受理当成对方确认。分别延迟、丢弃回执，再由原请求查状态，核实界面保留待确认并避免重复接收。只有日志完整才可判断先后。对方已经接收也不代表后续工作已经结束。',
    sources: [
      ['RFC 9110 §15.3.3 · 202 Accepted', 'https://www.rfc-editor.org/rfc/rfc9110.html#section-15.3.3', '受理并不承诺后续处理成功。先规定哪一方的受理足以触发哪一种用户提示。'],
      ['Microsoft Azure · 异步请求与应答', 'https://learn.microsoft.com/en-us/azure/architecture/patterns/asynchronous-request-reply', '查询状态的请求成功时，工作仍可能进行中。按接收方返回的业务状态区分等待与完成。'],
      ['GitHub · Celery 任务确认与幂等性', 'https://github.com/celery/celery/blob/main/docs/userguide/tasks.rst', '消息确认时点随工作进程配置而变。分别查队列确认、接收凭证和最终处理结果。'],
    ],
  },
  'TD-X501': {
    title: '抽帧结果的时刻落在证据区间内，取到的却是更早的画面',
    capture: '只测必须看见指定画面才能回答的任务。start_ms 和 end_ms 由标注人在原片上给出，使用含起点、不含终点的毫秒区间。frames 取已实际送入模型的图像映射，output_ms 是输出帧换回原片时间线的显示时刻，source_ms 是这张图真正取自原片的呈现时刻。截取偏移和时间基先统一。插值帧或无法反查来源的帧另审。',
    good: { start_ms: 1200, end_ms: 1280, frames: [{ output_ms: 1200, source_ms: 1200 }] },
    bad: { frames: [{ output_ms: 1200, source_ms: 1160 }] },
    code: `start, end = r['start_ms'], r['end_ms']
if not start < end:
    raise ValueError("原片证据区间无效")
if any(start <= f['source_ms'] < end for f in r['frames']):
    return []
shown = [f['output_ms'] for f in r['frames'] if start <= f['output_ms'] < end]
actual = [f['source_ms'] for f in r['frames'] if start <= f['output_ms'] < end]
return [f"原片 [{start}, {end}) 毫秒没有取到帧，区间内显示 {shown}，实际来自 {actual}"]`,
    interpret: '显示时刻落在关键区间，画面却复用了更早的一帧。对照抽帧前后图像及呈现时间，保留关键帧后再测有画面、无画面和仅有字幕三种输入。时间命中也可能看不清目标，还要核对裁切和分辨率。依赖运动方向的任务须检查多帧顺序。',
    sources: [
      ['Gemini · 视频采样频率设置', 'https://ai.google.dev/gemini-api/docs/video-understanding', '服务可能对视频再次采样。记录真实提交方式和可核实的采样设置，短事件另取原片对照。'],
      ['GitHub · FFmpeg 帧率滤镜', 'https://github.com/FFmpeg/FFmpeg/blob/master/libavfilter/vf_fps.c', '转换帧率可能丢弃或复制帧并重写呈现时间。保留原帧来源，防止误用输出时间验证内容。'],
      ['FFprobe · 逐帧信息', 'https://ffmpeg.org/ffprobe.html', '核实各流时间基与逐帧时间。仅有重编码后的文件不足以重建所有源帧映射。'],
    ],
  },
  'TD-X502': {
    title: '同一当地时间，时区偏移不同',
    capture: '用于要求精确到同一时刻的跨语言任务。instant 从权威原件抄录。views 按语言和地区记录 locale，shown 是母语复核人根据最终可见日期、钟点和明确的时区偏移还原的时间。两类时间均写成带数值偏移的完整日期时间，精确到秒。没有足够信息区分重复钟点时保留待核，不用设备当前时区补值。',
    good: { instant: '2025-11-02T05:30:00+00:00', views: [{ locale: 'en-US', shown: '2025-11-02T01:30:00-04:00' }] },
    bad: { views: [{ locale: 'en-US', shown: '2025-11-02T01:30:00-05:00' }] },
    code: `from datetime import datetime, timezone
def utc(value):
    dt = datetime.fromisoformat(value)
    if dt.tzinfo is None or value.endswith('-00:00'):
        raise ValueError("需要已确认的时区偏移")
    return dt.astimezone(timezone.utc)
reference = utc(r['instant'])
if not r['views']:
    raise ValueError("缺少本地化结果")
issues = []
for row in r['views']:
    actual = utc(row['shown'])
    if actual != reference:
        diff = (actual - reference).total_seconds()
        issues.append(f"{row['locale']} 换算后偏差 {diff:g} 秒")
return issues`,
    interpret: '钟面都写着 01:30，偏移不同使反例晚了一小时。分别看来源、生成文本、客户端显示和读屏内容，定位偏移在哪一步消失。重测跨日和同一钟点对应多个时刻的输入。这项检查验证的是时间含义，未核对目标地区应采用的时区、日期格式和键盘可达性。',
    sources: [
      ['RFC 3339 §4.2 · 当地偏移', 'https://www.rfc-editor.org/rfc/rfc3339.html#section-4.2', '按当地时间与协调世界时的差换算同一瞬间。项目要求明确当地偏移时，单有钟点不能判等价。'],
      ['GitHub · Unicode CLDR 时区对应表', 'https://github.com/unicode-org/cldr/blob/main/common/supplemental/windowsZones.xml', '映射可能依赖地区。记录地区、时区标识及采用的数据版本，不从语言代码推断时区。'],
      ['W3C · 混合文字方向', 'https://www.w3.org/International/questions/qa-html-dir', '检查混排中的数字、偏移符号和引用次序。对照复制结果与读屏顺序，不能只看界面是否整齐。'],
      ['WCAG 2.2 · 焦点顺序', 'https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html', '按能否理解和完成任务判断导航顺序，避免要求每种文字方向都使用同一视觉顺序。'],
    ],
  },
  'TD-T13': {
    title: '分别升级都有改善，两项一起升级还能相加吗',
    capture: '固定同一知识快照、任务组、权重与轮次。用两版模板和两版模型分别重放，逐任务按同一标准评分，再以同一组完整配对汇总。base、prompt、model、joint 是稳定、只换模板、只换模型和同时更换的达标率，单位为百分数。reported_pp 取发布报告所写的联合变化，单位为百分点。用未舍入的原始汇总复算。',
    good: { base: 70, prompt: 80, model: 75, joint: 65, reported_pp: -5 },
    bad: { reported_pp: 15 },
    code: `from decimal import Decimal
base, prompt, model, joint = [Decimal(str(r[k])) for k in ('base', 'prompt', 'model', 'joint')]
if not all(0 <= rate <= 100 for rate in (base, prompt, model, joint)):
    raise ValueError("达标率应以百分数填写")
actual = joint - base
interaction = (joint - prompt) - (model - base)
if Decimal(str(r['reported_pp'])) != actual:
    return [f"联合变化为 {actual} 个百分点，报告为 {r['reported_pp']}，两种模板下的模型效应相差 {interaction} 个百分点"]
return []`,
    interpret: '只换模板上升 10 个百分点，只换模型上升 5 个百分点，完整组合却下降了 5 个百分点。逐任务查新模板的输入长度、上下文裁剪和响应解析，再固定证据重放。差中之差提示组合影响，无法单凭四个均值判定原因、显著性或可发布性。输入汇总若有舍入，先从逐项记录恢复精度。',
    sources: [
      ['NIST · 全因子设计', 'https://www.itl.nist.gov/div898/handbook/pri/section3/pri333.htm', '每个因素的各个水平要与其他因素交叉。少了实际联合组合时不能外推它的结果。'],
      ['GitHub · statsmodels 交互作用图', 'https://github.com/statsmodels/statsmodels/blob/main/statsmodels/graphics/factorplots.py', '按两个因素分别计算分组统计量，比较同一因素在另一因素各水平下的变化，另查组内样本和配对。'],
      ['LangSmith · 比较实验结果', 'https://docs.langchain.com/langsmith/compare-experiment-results', '从实验对照回到具体输入和原始输出，另核对版本、缺测和知识快照是否可比。'],
    ],
  },
  'TD-T14': {
    title: '交换答案位置后，按回答身份复核胜者',
    capture: '在同一评分器版本和风险组内，取人工裁决存在唯一优胜者的成对样本。pairs 每项含任务号 id、原顺序 left 和 right 的匿名回答号，以及独立裁定的 winner。first、swapped 分别是原顺序和交换顺序后的胜出位置，按一、二编号。先排除解析失败和允许平局的任务，单独报告其数量。此处只查应转人工复核的分歧。',
    good: { pairs: [{ id: 'q', left: 'A', right: 'B', winner: 'A', first: 1, swapped: 2 }] },
    bad: { pairs: [{ id: 'q', left: 'A', right: 'B', winner: 'A', first: 1, swapped: 1 }] },
    code: `if not r['pairs']:
    raise ValueError("没有可裁定的换位对照")
issues = []
for x in r['pairs']:
    names = x['left'], x['right']
    if names[0] == names[1] or x['winner'] not in names:
        raise ValueError(f"{x['id']} 候选身份或人工裁决无效")
    if any(type(x[k]) is not int or x[k] not in (1, 2) for k in ('first', 'swapped')):
        raise ValueError(f"{x['id']} 需先核实评分结果")
    first, swapped = names[x['first'] - 1], names[2 - x['swapped']]
    if first != swapped:
        issues.append(f"{x['id']} 换位后从 {first} 改选 {swapped}，转人工")
    elif first != x['winner']:
        issues.append(f"{x['id']} 两次都选 {first}，与人工裁决不同")
return issues`,
    interpret: '两次都选第一项，按回答身份还原后，原来的胜者变成了败者。保留两次评分理由，再做保持顺序的重复对照，分辨随机波动和稳定的位置偏好。单次翻转不足以证明存在系统偏差。此项不估计错误放行率，是否允许自动审批还要按人工合格与不合格分母分别计算。',
    sources: [
      ['NeurIPS 2023 · MT-Bench 与 Chatbot Arena 的评分偏差', 'https://arxiv.org/abs/2306.05685', '将位置偏好与长度偏好分开测试。针对目标语言和风险重新校准，不复用论文中的一致率。'],
      ['GitHub · FastChat 双序评分', 'https://github.com/lm-sys/FastChat/blob/main/fastchat/llm_judge/common.py', '交换顺序后先把胜者映回原候选身份，再统计分歧，避免把界面位置当成候选编号。'],
      ['scikit-learn · 混淆矩阵分母', 'https://scikit-learn.org/stable/modules/generated/sklearn.metrics.confusion_matrix.html', '按真值行归一化可分别观察两类条件错误。人工未决和自动弃判还需在矩阵外核对覆盖。'],
    ],
  },
} satisfies Record<string, FieldCheck>;
