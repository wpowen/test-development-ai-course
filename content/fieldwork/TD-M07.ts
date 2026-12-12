import type { FieldCheck } from './types.ts';

export default {
  'TD-QP01': {
    title: '附件变了，正文修订号没变',
    capture: '只选附件属于验收依据的条款。signed 是签认时保存的修订 rev、正文摘要 body、适用范围 scope 和附件清单 files，live 从权威端独立回读。附件按稳定编号 id 和原件字节摘要 digest 配对，按编号去除排序影响。permitted 是平台对沿用原签认的实际决定。',
    good: {
      signed: { rev: 'R', body: 'text-A', scope: 'S', files: [{ id: 'guide', digest: 'part-A' }] },
      live: { rev: 'R', body: 'text-A', scope: 'S', files: [{ id: 'guide', digest: 'part-A' }] },
      permitted: true,
    },
    bad: { live: { rev: 'R', body: 'text-A', scope: 'S', files: [{ id: 'guide', digest: 'part-B' }] } },
    code: `old, now = r["signed"], r["live"]
if not old["files"]:
    raise ValueError("缺少签认时的附件清单")
changed = [k for k in ("rev", "body", "scope") if old[k] != now[k]]
def files(snapshot):
    return sorted((f["id"], f["digest"]) for f in snapshot["files"])
if files(old) != files(now):
    changed.append("附件清单或内容")
if changed and r["permitted"]:
    return ["沿用了失效签认，变更项为 " + "、".join(changed)]
return []`,
    interpret: '附件编号相同，内容摘要已经改变。先排除下载错误、访问受限或读取期间再次换版，确认变化后撤销旧许可，补审差异并重跑受影响项。复算只检查发生变化后是否仍放行，未覆盖签认人的权限、遗漏附件或无变化时的误拦。',
    sources: [
      ['Jira Cloud · Webhook 重试标识', 'https://developer.atlassian.com/cloud/jira/platform/webhooks/', '通知标识在租户内唯一且重试沿用。识别重复投递后仍需回读内容，不能把通知编号当成条款修订。'],
      ['Jira Cloud REST v3 · 条目变更历史', 'https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issues/#api-rest-api-3-issue-issueidorkey-changelog-get', '按变更历史分页补查通知缺口。完整附件和有效签认从各自权威来源取得。'],
      ['jira-python · 条目和附件资源实现', 'https://github.com/pycontribs/jira/blob/main/jira/resources.py', '附件可单独获取。区分附件元数据与下载内容，用授权读取得到的原件核对签认。'],
    ],
  },
  'TD-QP02': {
    title: '同一次运行重试后，汇总器是否拼进了上次的报告',
    capture: '限定在要求整批重跑、不能复用前次结果的运行。run 和 attempt 取调度系统的运行编号与本次尝试序号，required 取独立必跑分片清单。reports 从被汇总器采纳的原始工件元数据回读所属 run、attempt 和分片 shard。每个分片只应有一份原件，先核实提交、构建和环境一致。',
    good: { run: 'R', attempt: 2, required: ['left', 'right'], reports: [{ run: 'R', attempt: 2, shard: 'left' }, { run: 'R', attempt: 2, shard: 'right' }] },
    bad: { reports: [{ run: 'R', attempt: 2, shard: 'left' }, { run: 'R', attempt: 1, shard: 'right' }] },
    code: `from collections import Counter
if not r["required"] or len(set(r["required"])) != len(r["required"]):
    raise ValueError("必跑分片清单为空或重复")
received, issues = Counter(), []
for report in r["reports"]:
    shard = report["shard"]
    if (report["run"], report["attempt"]) != (r["run"], r["attempt"]):
        issues.append(f'{shard} 误用了 {report["run"]} 第 {report["attempt"]} 次的原件')
        continue
    received[shard] += 1
for key in sorted(set(r["required"])):
    if received[key] != 1:
        issues.append(f"{key} 本次应有一份原件，实际 {received[key]} 份")
return issues`,
    interpret: '两份报告同属 R，右分片来自第一次尝试。隔离旧原件，按工件标识重新收集本次输出，缺少的分片按重跑策略补齐。原件齐全后还要核对里面的用例、参数、退出状态和实际许可。获批的局部复用要逐分片登记来源，不能直接套用整批规则。',
    sources: [
      ['GitHub Actions · 运行与重试变量', 'https://docs.github.com/en/actions/reference/workflows-and-actions/variables', '重跑会增加运行尝试序号。仅凭运行编号不能把每次输出分开。'],
      ['actions/download-artifact · 按工件编号下载', 'https://github.com/actions/download-artifact/blob/main/README.md', '按明确的工件标识取回原件，同时检查它实际由哪个作业和尝试生成。'],
      ['GitLab · 合并结果流水线', 'https://docs.gitlab.com/ci/pipelines/merged_results_pipelines/', '临时合并提交来自源和目标两端。需核对真实流水线类型和检出结果。'],
      ['GitLab · 单元测试报告', 'https://docs.gitlab.com/ci/testing/unit_test_reports/', '同名测试可能只展示第一条，平台展示不能替代原件差集与作业退出状态。'],
    ],
  },
  'TD-QP03': {
    title: '旧租约到期时保护同名的新环境',
    capture: '在独立测试范围制造一次同名重建。expired 取旧租约对应的资源唯一标识，successor 取新资源创建回执。cleanup_target 取旧清理任务提交的删除前置条件。present 是核验期限到达后由控制面完整列出的存活标识，含仍在删除中的对象。按同一资源类型与命名范围比对。',
    good: { expired: 'uid-A', successor: 'uid-B', cleanup_target: 'uid-A', present: ['uid-B'] },
    bad: { cleanup_target: 'uid-B', present: [] },
    code: `old, new = r["expired"], r["successor"]
if old == new:
    raise ValueError("未构成同名重建对照")
issues = []
if r["cleanup_target"] != old:
    issues.append(f'旧清理任务指向了 {r["cleanup_target"]}')
if old in r["present"]:
    issues.append(f"已到期对象 {old} 仍在")
if new not in r["present"]:
    issues.append(f"新对象 {new} 已不可见，立即核查删除审计")
return issues`,
    interpret: '先核对删除请求里的唯一标识，再核对新资源是否仍可用。反例中按名称重新寻找目标，旧任务命中了新对象。停止旧回收器并查控制面审计，恢复新环境后再释放残留。对象不可见不等于查明删除者，凭据、外部存储与队列仍须独立查验。',
    sources: [
      ['Kubernetes · 对象名称与 UID', 'https://kubernetes.io/docs/concepts/overview/working-with-objects/names/#uids', '同名重建产生新的资源身份。记录创建回执，不能按名称决定所有权。'],
      ['Kubernetes API · 删除前置条件', 'https://github.com/kubernetes/apimachinery/blob/master/pkg/apis/meta/v1/types.go', '删除选项可携带目标 UID 等条件，应查实际请求，避免查询与删除之间资源被换掉。'],
      ['Kubernetes · 终结器与删除过程', 'https://kubernetes.io/docs/concepts/overview/working-with-objects/finalizers/', '设置删除时间后对象仍可存在。把受理、删除中和核实释放分开。'],
      ['GitLab · 环境的自动停止', 'https://docs.gitlab.com/ci/environments/#stop-an-environment-after-a-certain-time-period', '自动停止触发作业，实际释放时间须从资源提供方回读。'],
    ],
  },
  'TD-QP04': {
    title: '生效总数与计划吻合，是否同时存在重复和遗漏',
    capture: '针对应各生效一次的一批独立操作。approved 来自签认清单，每项含原操作 op 和目标内容摘要 digest。applied 由目标审计按唯一提交号 commit 还原，保留原操作及实际摘要。先消除审计采集的重复行，再按同一来源与运行核对整批。投递号不充当原操作编号。',
    good: { approved: [{ op: 'P', digest: 'alpha' }, { op: 'Q', digest: 'beta' }], applied: [{ op: 'P', digest: 'alpha', commit: 'one' }, { op: 'Q', digest: 'beta', commit: 'two' }] },
    bad: { applied: [{ op: 'P', digest: 'alpha', commit: 'one' }, { op: 'P', digest: 'alpha', commit: 'two' }] },
    code: `from collections import Counter
if not r["approved"] or len({x["op"] for x in r["approved"]}) != len(r["approved"]):
    raise ValueError("签认清单为空或原操作重复")
def counts(rows):
    return Counter((x["op"], x["digest"]) for x in rows)
need, actual = counts(r["approved"]), counts(r["applied"])
commits = [x["commit"] for x in r["applied"]]
if len(set(commits)) != len(commits):
    raise ValueError("提交号重复，先查采集重投或同号冲突")
issues = []
for key in sorted(need.keys() | actual.keys()):
    if actual[key] != need[key]:
        issues.append(f"操作 {key[0]}，摘要 {key[1]}，应生效 {need[key]} 次，实际 {actual[key]} 次")
return issues`,
    interpret: '总计两次生效，P 有两个独立提交，Q 一次也没有。先暂停相关补发，核对原操作与目标历史，按授权纠正多余影响，再补尚未生效且仍有效的操作。若只能读当前状态，重复覆盖相同内容可能完全不可见，需要补提交审计。',
    sources: [
      ['CloudEvents 1.0.2 · 来源和事件编号', 'https://github.com/cloudevents/spec/blob/v1.0.2/cloudevents/spec.md#id', '来源和编号识别事件，另取原操作标识来识别不同事件携带的同一决定。'],
      ['AWS · 事务发件箱模式', 'https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html', '本地更新与待发记录一起持久化后，转发仍可能重复。补测目标操作的实际次数。'],
      ['Eventuate Tram · 事务消息与转发实现', 'https://github.com/eventuate-tram/eventuate-tram-core/blob/master/README.adoc', '区分写入发件表的事务与后续独立转发，分别在提交前、提交后和目标回执前中断。'],
    ],
  },
  'TD-T25': {
    title: '总体成绩正确，为什么关键分组少算了一条失败',
    capture: '固定评测集修订和评分规则，选择一个可同时归入多个风险组、每个任务只有一次最终裁决的批次。plan 取封存清单中的任务 id 和全部必报分组 groups。judged 取独立裁决的任务 id 和合格标记 ok。report 从待审报告摘录每组 group 的合格数 passed 与分母 total，all 为全体保留名。组内按任务去重。',
    good: {
      plan: [{ id: 'A', groups: ['entry', 'long'] }, { id: 'B', groups: ['entry'] }, { id: 'C', groups: ['long'] }],
      judged: [{ id: 'A', ok: false }, { id: 'B', ok: true }, { id: 'C', ok: true }],
      report: [{ group: 'all', passed: 2, total: 3 }, { group: 'entry', passed: 1, total: 2 }, { group: 'long', passed: 1, total: 2 }],
    },
    bad: { report: [{ group: 'all', passed: 2, total: 3 }, { group: 'entry', passed: 1, total: 2 }, { group: 'long', passed: 1, total: 1 }] },
    code: `plan = {x["id"]: set(x["groups"]) for x in r["plan"]}
result = {x["id"]: x["ok"] for x in r["judged"]}
report = {x["group"]: (x["passed"], x["total"]) for x in r["report"]}
if not plan or len(plan) != len(r["plan"]) or len(result) != len(r["judged"]):
    raise ValueError("任务清单为空，或存在重复任务")
if plan.keys() != result.keys() or len(report) != len(r["report"]):
    raise ValueError("裁决与任务清单不对应，或报告重复列组")
groups = set().union(*plan.values())
if not groups or "all" in groups:
    raise ValueError("缺少必报分组或使用了保留名")
issues = []
for group in sorted(groups | {"all"}):
    ids = [k for k in plan if group == "all" or group in plan[k]]
    passed = sum(result[k] for k in ids)
    if report.get(group) != (passed, len(ids)):
        issues.append(f"{group} 组应报 {passed}/{len(ids)}，请核对分组原件")
return issues`,
    interpret: 'A 同时属于两个风险组，报告只把这条失败计入第一个组。总体仍是三项中两项合格，长输入组却被写成全部合格。核对导出筛选条件和标签是否只取首值，按封存版本重建各组，重签受影响结论。组间可以重叠，不能把组分母相加推算总数。核对计数仍不能证明评分本身正确。',
    sources: [
      ['LangSmith · 评测集分组和版本', 'https://docs.langchain.com/langsmith/evaluation-concepts', '一个样本可以属于多个评测分组。保留封存时的完整成员关系，整体去重、组内分别复算。'],
      ['LangSmith SDK · 样本元数据与版本结构', 'https://github.com/langchain-ai/langsmith-sdk/blob/main/python/langsmith/schemas.py', '核对样本元数据和评测集版本来自哪份快照，不能按当前标签反推历史成员。'],
      ['lm-evaluation-harness · 逐样本输出', 'https://github.com/EleutherAI/lm-evaluation-harness/blob/main/docs/interface.md', '保留可复查的逐样本输入输出，再关联独立裁决和分组清单。只持有汇总分数无法发现误分。'],
    ],
  },
} satisfies Record<string, FieldCheck>;
