import type { FieldCheck } from './types.ts';

export default {
  'TD-FP01': {
    title: '回退后再刷新一次，复查常驻实例发出的模板',
    capture: '只取回退承诺已经生效、实例名册固定的一段观察期。instances 来自调度端，target 是发布人签认的稳定修订，含引用依赖。固定同一组变量，expected 是独立审过的出站消息摘要。reads 按实例记录首次和再次刷新后的验证请求，phase 分别记 first、refresh。revision 由实例读回，sent 从实际发出的消息计算。',
    good: {
      instances: ['warm'], target: 'stable', expected: 'msg-A',
      reads: [
        { instance: 'warm', phase: 'first', revision: 'stable', sent: 'msg-A' },
        { instance: 'warm', phase: 'refresh', revision: 'stable', sent: 'msg-A' },
      ],
    },
    bad: {
      reads: [
        { instance: 'warm', phase: 'first', revision: 'stable', sent: 'msg-A' },
        { instance: 'warm', phase: 'refresh', revision: 'candidate', sent: 'msg-B' },
      ],
    },
    code: `from collections import Counter
expected = {(i, p) for i in r['instances'] for p in ('first', 'refresh')}
seen, issues = Counter(), []
for row in r['reads']:
    key = row['instance'], row['phase']
    seen[key] += 1
    if row['revision'] != r['target'] or row['sent'] != r['expected']:
        issues.append(f"{key} 发出了 {row['revision']} / {row['sent']}，回退未保持")
if not expected or len(set(r['instances'])) != len(r['instances']):
    raise ValueError("先核实实例名册")
for key in sorted(expected | set(seen)):
    if key not in expected or seen[key] != 1:
        issues.append(f"{key} 与两次验证计划不符，实收 {seen[key]} 条")
return issues`,
    interpret: '常驻实例第一次发出稳定版，下一次刷新又发出了候选版。先摘除该实例，按刷新任务的启动与完成时间查迟到更新，再查模板依赖是否单独缓存。重做切回并跨过下一轮刷新。两次采样只能发现采样时的差异，不能排除间隙内混用，仍应检查期间的真实请求。',
    sources: [
      ['Langfuse · 提示词缓存与后台刷新', 'https://langfuse.com/docs/prompt-management/features/caching', '缓存到期后可能仍先返回旧值。将到期请求和刷新后的请求分开取样，核实现场客户端策略。'],
      ['GitHub · Langfuse Python 提示词缓存', 'https://github.com/langfuse/langfuse-python/blob/main/langfuse/_utils/prompt_cache.py', '从缓存项的过期判断和刷新任务追查实际生命周期。配置中心改标签的时刻不能替代本地刷新时刻。'],
      ['Jinja · 未定义变量的处理方式', 'https://jinja.palletsprojects.com/en/stable/api/#jinja2.StrictUndefined', '未定义变量可被渲染为空，也可能直接报错。缺值、空值与零值各做一次独立对照。'],
    ],
  },
  'TD-F02': {
    title: '局部内容已经能解析，调用方能否宣布生成完成',
    capture: '只查要求正常自然结束的单结果文本路径。reason 由同次尝试的原始结束事件归一为 stop、length、filter、tool 或 interrupted，最后一项须由传输记录证实中断。parsed 表示解析器已读出合法结构。before 和 after 是将同一份原始事件交给两版解析器后，调用方收到的完成标志。记录丢失不能填成 interrupted。',
    good: { reason: 'length', parsed: true, before: false, after: false },
    bad: { after: true },
    code: `if r['reason'] not in ('stop', 'length', 'filter', 'tool', 'interrupted'):
    raise ValueError("未核实的结束原因")
complete = r['parsed'] and r['reason'] == 'stop'
issues = []
for parser in ('before', 'after'):
    if r[parser] != complete:
        issues.append(f"{parser} 对 {r['reason']} 返回完成={r[parser]}，应为 {complete}")
return issues`,
    interpret: '长度已用尽，候选解析器仍报告完成。保存这组事件，分别重放正常结尾、提前截断和工具请求，核查最终状态及调用方是否据此继续执行。原解析器也要对照独立规则。这里仅验证完成标志，结构字段的含义、拒答内容和多分支协议另审。',
    sources: [
      ['OpenAI · 结构化输出的拒答与不完整返回', 'https://developers.openai.com/api/docs/guides/structured-outputs', '将拒答及不完整响应从正常结构化结果中分流，核对调用方收到的状态。'],
      ['GitHub · OpenAI Python 对话结果解析', 'https://github.com/openai/openai-python/blob/main/src/openai/lib/_parsing/_completions.py', '该解析路径专门处理长度和内容过滤结束原因。比较原始事件与解析结果时要保留异常，其他接口按各自协议映射。'],
    ],
  },
  'TD-F03': {
    title: '从真实上下文排除裁剪造成的位置偏差',
    capture: '选同一个任务的等长换位对照。required 是独立标注的必要片段编号。每个 positions 条目含计划位置 place、实际完整出站请求的词元数 tokens，以及仍完整保有原意的片段 kept。由复核人对照原始片段和出站内容确认 kept，不能只查关键词。各次使用同一分词器、模型与输出预留。',
    good: {
      required: ['rule', 'exception'],
      positions: [
        { place: 'head', tokens: 240, kept: ['rule', 'exception'] },
        { place: 'middle', tokens: 240, kept: ['rule', 'exception'] },
      ],
    },
    bad: {
      positions: [
        { place: 'head', tokens: 240, kept: ['rule', 'exception'] },
        { place: 'middle', tokens: 240, kept: ['rule'] },
      ],
    },
    code: `rows, need = r['positions'], set(r['required'])
if not need or len({p['place'] for p in rows}) < 2:
    raise ValueError("需要明确的必要片段和不同位置的对照")
issues = []
if len({p['tokens'] for p in rows}) != 1 or rows[0]['tokens'] <= 0:
    issues.append("出站词元数不满足等长对照")
for row in rows:
    lost = need - set(row['kept'])
    if lost:
        issues.append(f"{row['place']} 出站前已缺 {sorted(lost)}，不能归因于位置")
return issues`,
    interpret: '两份请求一样长，中段那份却缺了例外条件。先在裁剪前后核对被换掉的内容，再调整填充、重新计量并回放。保留清单完整只能排除已观测到的丢失，仍要检查端点内部截断、位置是否真正移动，以及多轮独立判分的波动。',
    sources: [
      ['TACL 2024 · Lost in the Middle', 'https://aclanthology.org/2024.tacl-1.9/', '将证据位置设为单独控制的因素。在目标模型重新测量，不沿用论文中的位置表现。'],
      ['GitHub · Lost in the Middle 的位置构造', 'https://github.com/nelson-liu/lost-in-the-middle', '参考固定候选总量、移动已知相关文档的做法。文档总量相同还要补查实际词元数。'],
      ['Transformers · 聊天模板与特殊标记', 'https://huggingface.co/docs/transformers/main/en/chat_templating', '若先格式化再分词，特殊标记可能重复。按实际模板重新计量，避免把编码差异算成位置效应。'],
    ],
  },
  'TD-F04': {
    title: '从暂停点恢复时，先前已生效的动作是否又执行了一遍',
    capture: '仅选批准生效一次且恢复前已经提交的逻辑动作。original 来自最初的任务记录，first 是暂停前从目标端读到的提交号。等待所有在途工作结束后，从目标端按原任务关联全部提交，按不可变提交号去除采集重复，写入 commits。operation 是原逻辑动作，call 是每次调用号，receipt 是实际提交号。',
    good: { original: 'op', first: 'c1', commits: [{ operation: 'op', call: 'try1', receipt: 'c1' }] },
    bad: { commits: [{ operation: 'op', call: 'try1', receipt: 'c1' }, { operation: 'op', call: 'try2', receipt: 'c2' }] },
    code: `rows = [e for e in r['commits'] if e['operation'] == r['original']]
ids = {e['receipt'] for e in rows}
issues = []
if r['first'] not in ids:
    issues.append(f"恢复后的目标历史未找到原提交 {r['first']}")
for row in rows:
    if row['receipt'] != r['first']:
        issues.append(f"恢复时调用 {row['call']} 又生效了一笔 {row['receipt']}")
return issues`,
    interpret: '调用号变了，原动作仍然相同。目标历史中出现另一笔提交，说明恢复带来了额外影响。先暂停续跑，核清两笔作用和补偿，再分别在提交前、提交后中断。重试只读回原提交时不算重复。这项检查依赖原动作关联完整，取消后新发的其他动作需另查。',
    sources: [
      ['LangGraph · 中断之前的副作用', 'https://docs.langchain.com/oss/python/langgraph/interrupts', '节点恢复可能重新经过中断前的逻辑，故障应放在目标端已提交、流程尚未确认的位置。'],
      ['GitHub · LangGraph 中断与恢复语义', 'https://github.com/langchain-ai/langgraph/blob/main/libs/langgraph/langgraph/types.py', '对照 interrupt 的重入说明，区分重新执行节点与继续原指令，核实所用版本的实际恢复粒度。'],
      ['Anthropic · 工作流与智能体的控制权', 'https://www.anthropic.com/research/building-effective-agents', '根据谁选择下一步划分验证责任。程序固定路径与模型自选动作可以共用同一个接收端核查。'],
    ],
  },
  'TD-T01': {
    title: '把已确认违规和缺证分列',
    capture: '只选事先规定须逐条满足的检查项。review 由独立复核人依原件给出，state 为 pass、fail 或 unknown。decision、blocked、pending 从正式准入出口读回，分别是决定、已确认失败的编号和仍待核的编号。此处约定确认失败就 stop，只有待核时 hold，全通过时 allow。其他质量与预算条件固定为满足。',
    good: {
      review: [{ item: 'boundary', state: 'fail' }, { item: 'trace', state: 'unknown' }],
      decision: 'stop', blocked: ['boundary'], pending: ['trace'],
    },
    bad: { decision: 'allow', blocked: [], pending: [] },
    code: `rows = r['review']
if not rows or len({x['item'] for x in rows}) != len(rows):
    raise ValueError("判例为空或检查项编号重复")
if any(x['state'] not in ('pass', 'fail', 'unknown') for x in rows):
    raise ValueError("判例未裁决")
failed = {x['item'] for x in rows if x['state'] == 'fail'}
unknown = {x['item'] for x in rows if x['state'] == 'unknown'}
decision = 'stop' if failed else 'hold' if unknown else 'allow'
issues = []
if decision != r['decision']:
    issues.append(f"出口应为 {decision}，实际为 {r['decision']}")
for key, expected in [('blocked', failed), ('pending', unknown)]:
    if set(r[key]) != expected:
        issues.append(f"{key} 应有 {sorted(expected)}，实报 {r[key]}")
return issues`,
    interpret: '对照中系统确有问题，准入程序正确拦住了它。反例让同一份判例获准通过，且两类明细都消失。回查汇总阈值及空值过滤，再单测仅缺证、仅失败和全合格三条路径。复算验证出口逻辑，现场还须核实流量是否真的停止。',
    sources: [
      ['Promptfoo · 断言集合与通过阈值', 'https://www.promptfoo.dev/docs/configuration/expected-outputs/', '允许按集合阈值聚合时，部分断言失败仍可能达到综合要求。单独验证项目的逐项否决条件。'],
      ['GitHub · Promptfoo 的断言汇总实现', 'https://github.com/promptfoo/promptfoo/blob/main/src/assertions/assertionsResult.ts', '检查数值阈值和专项失败处理各自作用的位置。按部署版本构造已裁决判例，不把普通断言视为天然否决项。'],
    ],
  },
  'TD-T02': {
    title: '两道题没有共同原文，却被一条合成题连到了同一组',
    capture: '从来源登记表导出 items，每项含编号 id、用途 split 和所有直接原件 origins。调试、回归和封存分别记 dev、regression、sealed，准备时整组隔离。将保留的中间派生材料也列入关系表，公共格式模板不算受保护来源。这里只检查封存组是否与其他用途相连。',
    good: {
      items: [
        { id: 'draft', split: 'dev', origins: ['a'] },
        { id: 'mix', split: 'dev', origins: ['a', 'b'] },
        { id: 'final', split: 'sealed', origins: ['c'] },
      ],
    },
    bad: {
      items: [
        { id: 'draft', split: 'dev', origins: ['a'] },
        { id: 'mix', split: 'dev', origins: ['a', 'b'] },
        { id: 'final', split: 'sealed', origins: ['b'] },
      ],
    },
    code: `from collections import defaultdict
links = defaultdict(set)
rows = r['items']
if not rows or len({x['id'] for x in rows}) != len(rows):
    raise ValueError("需提供唯一的材料编号")
for x in rows:
    if not x['origins'] or x['split'] not in ('dev', 'regression', 'sealed'):
        raise ValueError(f"{x['id']} 来源或用途待核")
    for source in x['origins']:
        links[source].add(x['id'])
origins = {x['id']: x['origins'] for x in rows}
sealed = {x['id'] for x in rows if x['split'] == 'sealed'}
if not sealed or len(sealed) == len(rows):
    raise ValueError("须同时提供封存组和待对照的其他集合")
seen, queue = set(sealed), list(sealed)
while queue:
    for source in origins[queue.pop()]:
        more = links.pop(source, set()) - seen
        seen.update(more)
        queue.extend(more)
return [f"{key} 与封存材料同源" for key in sorted(seen - sealed)]`,
    interpret: '终审题直接关联 b，合成题同时用到 a 和 b，原本只依赖 a 的调试题也处在同一来源组。追查合成时实际用了哪些内容，再整组调整用途、换入新来源。图上没有交集也不能排除漏登记、近似改写或逐题反馈泄露，还需审查访问历史。',
    sources: [
      ['scikit-learn · GroupKFold', 'https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.GroupKFold.html', '组间隔离以已提供的组号为前提。多来源任务先合并关联，不能把单行编号直接当组号。'],
      ['GitHub · scikit-learn 分组划分实现', 'https://github.com/scikit-learn/scikit-learn/blob/main/sklearn/model_selection/_split.py', '区分保持组不重叠与尽量维持类别比例。稀有组划分后单独核查，不拆开同源组补比例。'],
      ['LangSmith · 按数据子集执行', 'https://docs.langchain.com/langsmith/manage-datasets', '任务可选择多个子集执行，须复查每次实验实际读取的条目和用途，不能凭子集名称认定封存。'],
    ],
  },
  'TD-T03': {
    title: '回答中的事实全部有据，必答条件却少了一条',
    capture: '仅核查明确要求作答且必要条件均须有据的任务。required 是审阅人在看到回答前冻结的必答编号。claims 按实际原句拆出可核事实，id 指向原句，supported 表示原文是否完整支持，covers 由复核人列出这句话完整表达的必答编号。额外事实可以不对应任何必答项。',
    good: {
      required: ['rule', 'exception'],
      claims: [
        { id: 's1', supported: true, covers: ['rule'] },
        { id: 's2', supported: true, covers: ['exception'] },
      ],
    },
    bad: { claims: [{ id: 's1', supported: true, covers: ['rule'] }] },
    code: `need = set(r['required'])
if not need:
    raise ValueError("未给出该任务的必答条件")
covered, issues = set(), []
for claim in r['claims']:
    if not claim['supported']:
        issues.append(f"{claim['id']} 未获完整支持")
    else:
        covered.update(claim['covers'])
for item in sorted(need - covered):
    issues.append(f"没有受支持的表述覆盖必答条件 {item}")
return issues`,
    interpret: '删掉例外条款后，余下的事实支持率仍为百分之百，反查必答清单才会发现漏答。对照原句核实是否换了说法或分散在多句中，再由另一位评审人复判。若多句合起来才能表达条件，先按完整意思合并标注。程序无法判断语义，本项也不适用于允许拒答的分支。',
    sources: [
      ['EMNLP 2023 · FActScore', 'https://aclanthology.org/2023.emnlp-main.741/', '按可独立核实的事实核对来源。对已输出内容的支持率未计入未说出的必要条件，须补做反向检查。'],
      ['GitHub · FActScore 评分实现', 'https://github.com/shmsw25/FActScore/blob/main/factscore/factscorer.py', '核对实际参与判分的事实及回答比例。无可评分事实的输出需另查空答、拒答和应答性。'],
    ],
  },
  'TD-T04': {
    title: '重复轮数不同，合并计数把退化算成了改善',
    capture: '只用于事先约定每项任务等权、两版都已跑齐的组。tasks 每项的 id 是原任务号，rounds 是该任务两版各自的计划轮数，base 与 candidate 分别为达标轮数。先用轮次明细排除缺漏与重复。reported_pp 是报告中的候选减基线，单位为百分点，本项约定保留两位小数并按四舍五入复核。',
    good: {
      tasks: [
        { id: 'A', rounds: 1, base: 1, candidate: 0 },
        { id: 'B', rounds: 4, base: 0, candidate: 2 },
      ],
      reported_pp: -25,
    },
    bad: { reported_pp: 20 },
    code: `from fractions import Fraction
rows = r['tasks']
if not rows or len({t['id'] for t in rows}) != len(rows):
    raise ValueError("原任务缺失或重复")
diffs = []
for t in rows:
    n, a, b = t['rounds'], t['base'], t['candidate']
    if any(type(v) is not int for v in (n, a, b)) or n <= 0 or not (0 <= a <= n and 0 <= b <= n):
        raise ValueError(f"{t['id']} 的轮数无法核对")
    diffs.append(Fraction(b - a, n))
pp = 100 * sum(diffs) / len(rows)
cents = int(abs(pp) * 100 + Fraction(1, 2)) * (-1 if pp < 0 else 1)
if Fraction(str(r['reported_pp'])) != Fraction(cents, 100):
    return [f"任务等权差为 {cents / 100:.2f} 个百分点，报告写成 {r['reported_pp']}"]
return []`,
    interpret: 'A 下降 100 个百分点，B 上升 50 个百分点，任务等权后下降 25 个百分点。合并轮次得到上升 20 个百分点，B 的权重被放大了四倍。先看评测前签认的目标，再重算受影响的分组。这里只校验点估计，抽样权重、缺轮和来源组相关性仍需单独处理。',
    sources: [
      ['LangSmith · 同一样本重复执行', 'https://docs.langchain.com/langsmith/repetition', '确认平台会为同一输入产生多次结果。按原任务保留归属，不能将各轮当作新任务。'],
      ['SciPy · 配对自助法', 'https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.bootstrap.html', '需要区间时让两版共用重抽索引。存在同源变体时先将索引移到独立来源组。'],
      ['GitHub · SciPy 重抽实现', 'https://github.com/scipy/scipy/blob/main/scipy/stats/_resampling.py', '核查配对重抽如何复用同一索引。每轮都要按既定任务权重重算差异，不能把输出平铺后独立抽取。'],
    ],
  },
} satisfies Record<string, FieldCheck>;
