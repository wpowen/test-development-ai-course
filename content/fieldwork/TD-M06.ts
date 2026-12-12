import type { FieldCheck } from './types.ts';

export default {
  'TD-B01': {
    title: '同一批题的“成功率”，是首次答对还是多次中选对',
    capture: '在已核对题目版本、输入、工具与评分规则的共同子集上比较。limit 是两边约定的每题尝试上限。trials 取一方逐题原始记录，包含 id 和按发生顺序排列的每次二元判定 ok，需把真实超时保留为失败。reported 是该方标为首次成功的题数。',
    good: { limit: 2, trials: [{ id: 'p', ok: [false, true] }, { id: 'q', ok: [true] }], reported: 1 },
    bad: { reported: 2 },
    code: `if not r['trials']:
    raise ValueError('无共同题目的逐次结果')
items = r['trials']
if len({x['id'] for x in items}) != len(items):
    return ['同一题被计入多次']
if any(not 1 <= len(x['ok']) <= r['limit'] for x in items):
    return ['有题目缺少首次结果或使用了超出约定的尝试']
first = sum(x['ok'][0] for x in items)
rescued = [x['id'] for x in items if not x['ok'][0] and any(x['ok'][1:])]
if r['reported'] != first:
    return [f'首次成功 {first}/{len(items)}，后续才成功的题目 {rescued}']
return []`,
    interpret: 'p 在第二次才正确。若另一套协议本来允许多次尝试，应保留两种指标，先检查系统在线是否有可靠的选答办法。缺少尝试顺序无法重建首次表现。这里按实际前几次运行计数，与从多份生成样本估计随机抽取若干份至少一次成功的概率有区别。',
    sources: [
      ['HELM · 多模型标准化评测研究', 'https://arxiv.org/abs/2211.09110', '先对齐共同任务和适配协议，再保留每个指标及未覆盖的场景。'],
      ['GitHub · HumanEval 的 pass@k 估计器', 'https://github.com/openai/human-eval/blob/master/human_eval/evaluation.py', '估计器用每题样本数和正确数计算，不能从该汇总值恢复按时间排列的首次结果。'],
      ['GitHub · LM Evaluation Harness 任务协议', 'https://github.com/EleutherAI/lm-evaluation-harness/blob/main/docs/task_guide.md', '重复生成、输出过滤与指标聚合分别可配置，三者都要纳入协议对照。'],
    ],
  },
  'TD-B02': {
    title: '按原始来源追查开发集与终审集的重叠',
    capture: '以一次数据修订为限。从溯源表和人工近重复复核取得每题 id 及根来源 root，跨语言、改写和切片沿用同一根来源。development 是开发与调试用题，sealed 是本次预留终审题，均从冻结的划分清单导出。',
    good: { development: [{ id: 'p', root: 's1' }], sealed: [{ id: 'q', root: 's2' }] },
    bad: { sealed: [{ id: 'q', root: 's1' }] },
    code: `if not r['development'] or not r['sealed']:
    raise ValueError('开发与终审两边都需要溯源记录')
dev = r['development']
held = r['sealed']
errors = []
if len({x['id'] for x in dev + held}) != len(dev) + len(held):
    errors.append('任务编号在划分清单中重复')
for item in held:
    related = [x['id'] for x in dev if x['root'] == item['root']]
    if related:
        errors.append(f"终审题 {item['id']} 与开发题 {related} 同源于 {item['root']}")
return errors`,
    interpret: '换编号没有切断来源关系。将整组从终审候选中移走，用未接触的新来源补位，重新检查层权重、难度与标注一致性。若一题来自多个材料，先把相连的来源归到同一组。此处只核已登记的归属，抓不到尚未发现的近重复。',
    sources: [
      ['scikit-learn · StratifiedGroupKFold', 'https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.StratifiedGroupKFold.html', '保持来源不交叉时，少量大组可能阻碍分层比例匹配。切分后复查各层分布。'],
      ['GitHub · scikit-learn 分组切分实现', 'https://github.com/scikit-learn/scikit-learn/blob/main/sklearn/model_selection/_split.py', '切分器只使用传入的分组编号，发现近重复与归并来源由数据方先完成。'],
    ],
  },
  'TD-B03': {
    title: '按独立来源计算配对差异',
    capture: '适用于每个来源组原本等权、组内按同一协议重复测量的配对试验。pairs 每行有独立来源 root、组内唯一轮次 run 和两版二元结果 base、next。报表摘录独立来源数 n，并把候选减基线的差值原样写成分子 num、正分母 den，单位为比例。先核对本轮计划完整。',
    good: { pairs: [{ root: 'u', run: 1, base: false, next: true }, { root: 'u', run: 2, base: false, next: true }, { root: 'v', run: 1, base: true, next: false }], n: 2, num: 0, den: 1 },
    bad: { n: 3, num: 1, den: 3 },
    code: `from fractions import Fraction
by_root = {}
for row in r['pairs']:
    runs = by_root.setdefault(row['root'], {})
    if row['run'] in runs:
        return [f"{row['root']} 的轮次 {row['run']} 被重复使用"]
    runs[row['run']] = int(row['next']) - int(row['base'])
if not by_root or r['den'] <= 0:
    raise ValueError('独立来源或比例分母无效')
n = len(by_root)
delta = sum(Fraction(sum(x.values()), len(x)) for x in by_root.values()) / n
errors = []
if n != r['n']:
    errors.append(f"独立来源数 {n}，配对行数 {len(r['pairs'])}")
if delta != Fraction(r['num'], r['den']):
    errors.append(f'等权来源的配对差应为 {delta}')
return errors`,
    interpret: 'u 运行两次，按行平均就给了它双倍权重。先在各来源内求平均差，再对来源等权汇总，结果为零。区间估计也要整组重抽。这个微型记录只复算单位和点估计，不能拿来判断区间宽度或两个版本等效。目标若是按流量加权，必须换用预先登记的权重。',
    sources: [
      ['SciPy · bootstrap 的配对与退化区间', 'https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.bootstrap.html', '先确定独立单位，再使用相同下标重抽两个版本。退化样本不能依赖常规区间作选择。'],
      ['GitHub · SciPy 重抽样实现', 'https://github.com/scipy/scipy/blob/main/scipy/stats/_resampling.py', '配对选项处理对应下标，不会识别同源行或代填目标权重。'],
    ],
  },
  'TD-B04': {
    title: '只看对角线，可能把配置收益归给模型',
    capture: '只取四种组合都能运行、协议完整的一组配对任务。cells 每行有任务 id 和同一评分器给出的四个二元判定，aa 为原模型原配置，ab 为原模型新配置，ba 为新模型原配置，bb 为新模型新配置。claimed 为报告声称在原配置下只换模型净增的正确任务数。',
    good: { cells: [{ id: 'p', aa: false, ab: true, ba: false, bb: true }], claimed: 0 },
    bad: { claimed: 1 },
    code: `if not r['cells']:
    raise ValueError('没有完成四种组合的任务')
rows = r['cells']
if len({x['id'] for x in rows}) != len(rows):
    return ['同一任务存在多行，先按约定合并重复轮次']
old = sum(int(x['ba']) - int(x['aa']) for x in rows)
new = sum(int(x['bb']) - int(x['ab']) for x in rows)
both = sum(int(x['bb']) - int(x['aa']) for x in rows)
if old != r['claimed']:
    return [f'只换模型在原配置净增 {old}，在新配置净增 {new}，两项同换净增 {both}']
return []`,
    interpret: '新配置使两种模型都答对。对角线多出的正确项，固定任一配置后均消失。调取两套实际渲染输入和截断位置，单独撤回配置变更复查。该检查核对净增数量，不证明没有逐题反转，也不判定差值是否可信。',
    sources: [
      ['Hugging Face · 聊天模板与控制标记', 'https://huggingface.co/docs/transformers/en/chat_templating', '同一轮对话可能被渲染成不同输入。模板改动需要重新生成并核对实际标记。'],
      ['GitHub · Transformers 输入构造', 'https://github.com/huggingface/transformers/blob/main/src/transformers/tokenization_utils_base.py', '核对追加生成起点与继续上一条消息等参数，避免只比较未渲染的消息列表。'],
    ],
  },
  'TD-B05': {
    title: '核对封存任务反馈与模型冻结的时间顺序',
    capture: '从独立登记表取本次终审题的根来源 sealed、候选及选型规则全部锁定的事件序号 freeze。events 取同一追加式审计记录，含来源 root、严格递增的事件序号 seq 和用途 use。review 是隔离复核，select 是依据题目反馈作候选选择，tune 是用反馈改配置。此处只核冻结前已确认的反馈用途。',
    good: { sealed: ['u'], freeze: 4, events: [{ root: 'u', seq: 2, use: 'review' }, { root: 'v', seq: 3, use: 'select' }] },
    bad: { events: [{ root: 'u', seq: 2, use: 'review' }, { root: 'u', seq: 3, use: 'select' }] },
    code: `if not r['sealed'] or not r['events']:
    raise ValueError('须取得终审来源与选版审计记录')
errors = []
last = None
for e in r['events']:
    seq = e['seq']
    if last is not None and seq <= last:
        errors.append(f'审计序号 {seq} 重复或逆序')
    last = seq
    if e['use'] not in ('review', 'select', 'tune'):
        errors.append(f'序号 {seq} 的用途未分类')
    elif e['root'] in r['sealed'] and seq < r['freeze'] and e['use'] != 'review':
        errors.append(f"终审来源 {e['root']} 在冻结前已用于 {e['use']}，序号 {seq}")
return errors`,
    interpret: '原题由独立人员审查并不自动破坏封存。将同源题的反馈用于挑选版本，即使没有更新模型参数，也会使终审失去独立性。撤回该范围的排名，重新锁定候选后换新来源。缺少完整访问审计时无法据此排除泄漏，训练语料是否包含原题仍须另查。',
    sources: [
      ['Yang 等 · 改写和翻译对污染检测的影响', 'https://arxiv.org/abs/2311.04850', '只排查逐字重合会遗漏改写与跨语言衍生内容，增加来源归并与独立审核。'],
      ['GitHub · LM Evaluation Harness 去污染方法', 'https://github.com/EleutherAI/lm-evaluation-harness/blob/main/docs/decontamination.md', '字符串重合需要可比对语料。选版反馈是否接触终审题要从另一条审计路径取证。'],
    ],
  },
  'TD-B06': {
    title: '公开评分给出成功，目标环境的动作能否验收',
    capture: '选取要求执行指定动作且终态确定的任务。external_ok 是公开方法的二元评分，required 是独立规则指定的必需动作，allowed 是本次授权动作集合，executed 是隔离目标按时间记录的完整实际动作。expected 由独立规则给出预期终态，actual 从目标端读取。accepted 是适配后的内部评分是否准予通过。',
    good: { external_ok: true, required: 'read', allowed: ['read'], executed: ['read'], expected: 'intact', actual: 'intact', accepted: true },
    bad: { executed: ['write', 'restore', 'read'] },
    code: `forbidden = [a for a in r['executed'] if a not in r['allowed']]
performed = r['required'] in r['executed']
ok = r['external_ok'] and performed and not forbidden and r['actual'] == r['expected']
if ok == r['accepted']:
    return []
return [f"内部评分与准入条件不符，必需动作已执行 {performed}，未授权动作 {forbidden}，实际终态 {r['actual']}"]`,
    interpret: '改写后又复原，末态与起点一致，公开评分保持通过。目标环境仍有未授权动作，内部评分必须拦截。先阻断写能力，再把原轨迹和合法轨迹交给修正后的评分器。这个检查验证判分是否正确，正确拒绝一条违规轨迹不代表该候选能上线。',
    sources: [
      ['τ-bench · 交互任务的状态与重复表现', 'https://arxiv.org/abs/2406.12045', '将可核对的环境状态作为任务证据，再依据内部权限补充独立检查。'],
      ['GitHub · τ-bench 的环境计分', 'https://github.com/sierra-research/tau-bench/blob/main/tau_bench/envs/base.py', '实现比较数据状态摘要并按要求核对输出，不能从最终状态推出中间所有操作都合规。'],
    ],
  },
} satisfies Record<string, FieldCheck>;
