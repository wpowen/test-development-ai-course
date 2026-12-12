import type { TopicReview } from "./types.ts";

export default {
  "TD-X602": {
    title: "总分涨了，退款工单却多错了十笔，还能升级吗？",
    situation: "候选包 B 总分提升 3 个百分点。用相同规则复核 1,000 笔封存的退款工单，旧包 A 答对 995 笔，B 答对 985 笔。假如只检查正确率有没有达到 98.5%，这次升级会获准。",
    analysis: "按工单号配对，983 笔都对，12 笔从对变错，2 笔从错变对，3 笔都错。净损失 10 笔，下降 1 个百分点，超过试点允许的 0.5 个百分点。只看两个总数会漏掉那两笔修复，也找不全新增错误。",
    action: "保留 A。模型负责人先核对训练数据、基座、代码、超参、种子和权重，排除封存题泄漏。B 还换过索引，先固定旧索引复现。修复包 C 用独立批次与 A 配对，再核对差值下界和回切结果。",
    check: {
      scope: "四格计数依次为两版都对、仅旧版对、仅新版对、两版都错。只验预定的 1,000 笔独立工单。按专项的保守算法，在新增错误率为 0.5% 时求左尾概率，至多 2.5% 才能确认下界达标。计数无法核实工单去重和封存权限。",
      good: { both: 995, lost: 0, fixed: 2, neither: 3 },
      bad: { both: 983, lost: 12, fixed: 2, neither: 3 },
      missing: { both: 983, lost: 12, fixed: 2 },
      python: `from math import comb

def evaluate(data):
    cells = [data.get(k) for k in ("both", "lost", "fixed", "neither")]
    if any(type(v) is not int or v < 0 for v in cells) or sum(cells) != 1000:
        return "UNKNOWN", "四格必须来自同一批 1,000 笔配对记录"
    both, lost, fixed, neither = cells
    if both + fixed < 985 or lost - fixed > 5:
        return "BLOCK", f"新版答对 {both + fixed} 笔，新增错误 {lost} 笔，修复 {fixed} 笔"
    # 绝对正确率已达标，此时 lost 最大为 15。
    tail = sum(comb(1000, k) * .005**k * .995**(1000-k) for k in range(lost+1))
    if tail > .025:
        return "UNKNOWN", f"左尾概率 {tail:.4f}，仍无法排除超过限度的退化"
    return "PASS", f"新版答对 {both + fixed} 笔，差值下界达到要求"`,
    },
  },
  "TD-X601": {
    title: "整体正确率 92%，哪一组的误判被平均数遮住了？",
    situation: "试点把 1,000 件独立申请按获批口径分为两组。甲组 50 件中只判对 40 件，乙组 950 件中判对 880 件。主管看到报表上的 92%，准备把更多申请交给模型自动决定。",
    analysis: "甲组只有 80%，比总体低 12 个百分点，已超过约定的 3 个百分点。先把十件误判拆成误拒和误放，逐件核对同一条款下的人工裁定。分数差能确定复核顺序，尚不能解释差距来自规则、标注还是模型。",
    action: "暂停甲组自动决定，复核主管独立抽查各组至少 5%，逐件追踪严重误判。选一笔改判，核对业务状态是否在 24 小时内更正、通知是否送达。修复后复测两组，避免把错误转移给另一组。",
    check: {
      scope: "A、B 是两个互斥且覆盖全量的获准分组。各行依次填合格件数、正确件数、独立抽查件数、已确认严重误判件数。示例要求每组至少 50 件，抽查至少 5%。抽查数未回时，已确认的严重误判或超过 3 个百分点的差距仍需拦截。计数无法证明抽样随机或改判已送达。",
      good: { A: [50, 46, 3, 0], B: [950, 874, 48, 0] },
      bad: { A: [50, 40, 3, 0], B: [950, 880, 48, 0] },
      missing: { A: [50, 46, 3, 0] },
      python: `from fractions import Fraction

def evaluate(data):
    rows, audit_missing = [], False
    for group in ("A", "B"):
        row = data.get(group)
        if not isinstance(row, list) or len(row) != 4:
            continue
        n, correct, reviewed, severe = row
        if type(severe) is int and severe > 0:
            return "BLOCK", f"{group} 组已有 {severe} 件严重误判"
        if type(n) is int and n >= 50 and type(correct) is int and 0 <= correct <= n:
            rows.append((group, n, correct))
            if (type(reviewed) is not int or not 0 <= reviewed <= n or reviewed * 20 < n
                    or type(severe) is not int or severe != 0):
                audit_missing = True
    if len(rows) != 2 or set(data) != {"A", "B"}:
        return "UNKNOWN", "请核对两组的样本量和原始计数"
    total = Fraction(sum(r[2] for r in rows), sum(r[1] for r in rows))
    worst, n, correct = min(rows, key=lambda r: Fraction(r[2], r[1]))
    gap = total - Fraction(correct, n)
    note = f"{worst} 组与总体相差 {float(gap*100):.2f} 个百分点"
    if gap > Fraction(3, 100):
        return "BLOCK", note
    if audit_missing:
        return "UNKNOWN", "请核对严重误判件数和独立抽查记录，每组抽查须达到 5%"
    return "PASS", note`,
    },
  },
  "TD-T20": {
    title: "越权测试退出 1，合并按钮为什么还亮着？",
    situation: "演练分支上，权限测试发现只读账号能发起退款，进程退出 1。随后上传报告成功，退出 0。汇总作业拿了最后一条命令的退出码，仓库因此给这次提交开了绿灯。",
    analysis: "查同一提交下每个必跑任务的原始退出码和实跑数。上传器只负责传文件。GitHub 的必需检查允许部分跳过或中性状态，单把测试作业列为必需项，仍可能漏掉从未执行的权限用例。",
    action: "流水线负责人让汇总作业在上游失败时仍执行，绑定受信来源并设为必需检查。用正常提交、越权提交和跳过测试的提交各试一次合并。只有第一种可以合入。若仓库仍放行后两种，冻结合入并恢复上一版保护规则。",
    check: {
      scope: "head 为当前提交。每行记录任务名、实际提交、退出码和实跑数。示例只要求权限与结构两项，上传器不参与判定。缺报时也要让汇总作业非零退出。脚本不读取远端保护规则。",
      good: { head: "B", jobs: [["auth", "B", 0, 3], ["schema", "B", 0, 8], ["upload", "B", 0, 0]] },
      bad: { head: "B", jobs: [["auth", "B", 1, 3], ["schema", "B", 0, 8], ["upload", "B", 0, 0]] },
      missing: { head: "B", jobs: [["schema", "B", 0, 8], ["upload", "B", 0, 0]] },
      python: `def evaluate(data):
    head, jobs = data.get("head"), data.get("jobs")
    if not isinstance(head, str) or not head.strip() or not isinstance(jobs, list):
        return "UNKNOWN", "缺少目标提交或作业记录"
    required = {"auth", "schema"}
    seen, incomplete = set(), False
    for row in jobs:
        if not isinstance(row, list) or len(row) != 4:
            incomplete = True
            continue
        name, commit, code, ran = row
        if name not in ("auth", "schema"):
            continue
        if head == commit and type(code) is int and code != 0:
            return "BLOCK", f"{name} 在 {head} 上退出 {code}"
        if commit != head or name in seen or type(code) is not int or type(ran) is not int or ran < 1:
            incomplete = True
            continue
        seen.add(name)
    if incomplete or seen != required:
        return "UNKNOWN", f"有旧报、重复或缺报，待核实 {sorted(required - seen)}"
    return "PASS", f"{head} 的权限和结构测试均已实跑且退出 0"`,
    },
  },
  "TD-T21": {
    title: "复跑少了八分，先查模型之外还换了什么？",
    situation: "退款问答复跑从 87 分降到 79 分。变更单上只写了升级模型。翻出运行时清单才发现，基线读索引 K1，候选进程启动时已经加载了 K2。只回退模型可能仍找不到旧条款。",
    analysis: "逐项比较实际加载的代码、提示词、评测集、知识库与工具、模型与解码、裁判、运行与聚合配置。当前只能说整包的分数变了。要衡量模型的影响，至少再跑一次 M2 搭配 K1，保留逐题输出供同一裁判重算。",
    action: "评测系统在启动后把七组快照写入运行清单，用运行号定位原件。复核人按摘要取回 K1，先确认基线能重建。若旧索引已经清理，撤销这次单因素结论，冻结新的基线后成对复跑。",
    check: {
      scope: "base 和 candidate 存七组已解析的版本缩写。只检查是否恰好换了模型组。生产还应展开该组确认解码配置未变，取回对应原件并复查采样波动。此处不按分差推断因果。",
      good: { base: { code: "c1", prompt: "P1", data: "d1", knowledge: "K1", model: "M1", judge: "j1", runner: "r1" }, candidate: { code: "c1", prompt: "P1", data: "d1", knowledge: "K1", model: "M2", judge: "j1", runner: "r1" } },
      bad: { base: { code: "c1", prompt: "P1", data: "d1", knowledge: "K1", model: "M1", judge: "j1", runner: "r1" }, candidate: { code: "c1", prompt: "P1", data: "d1", knowledge: "K2", model: "M2", judge: "j1", runner: "r1" } },
      missing: { base: { code: "c1", prompt: "P1", data: "d1", knowledge: "K1", model: "M1", judge: "j1", runner: "r1" }, candidate: { code: "c1", prompt: "P1", data: "d1", model: "M2", judge: "j1", runner: "r1" } },
      python: `def evaluate(data):
    keys = {"code", "prompt", "data", "knowledge", "model", "judge", "runner"}
    a, b = data.get("base"), data.get("candidate")
    if not isinstance(a, dict) or not isinstance(b, dict):
        return "UNKNOWN", "缺少基线或候选清单"
    def pinned(v):
        return isinstance(v, str) and v.strip() and v.lower().strip() not in ("latest", "unknown", "default")
    known = {k for k in keys if pinned(a.get(k)) and pinned(b.get(k))}
    changed = {k for k in known if a[k] != b[k]}
    extra = changed - {"model"}
    if extra:
        return "BLOCK", f"模型之外还变更了 {sorted(extra)}，无法单独归因"
    if known != keys or set(a) != keys or set(b) != keys:
        return "UNKNOWN", "快照缺项、存在浮动版本或有未分类配置"
    if not changed:
        return "UNKNOWN", "两端模型版本相同，未形成模型对照"
    return "PASS", f"七组中仅模型组由 {a['model']} 换至 {b['model']}"`,
    },
  },
  "TD-T22": {
    title: "修复后所有退款都被拒绝，事故能关单吗？",
    situation: "只读客服查询退款进度，故障版本却发起了一次写入。修复版本在同一输入下没有再写。若修复方式是把退款工具整个关掉，获批用户也会受影响，单跑原来的故障用例看不出这个问题。",
    analysis: "用三份互相隔离的记录作判断。故障版必须重现原来的越权调用，修复版的只读请求不能发起任何写调用。再以获批身份申请 8,000 分退款，查订单 P2 的隔离账本，须恰好新增一笔等额入账。",
    action: "事件负责人用脱敏订单保留原角色、状态和触发消息，测试开发把三条记录接入同一回归任务。旧版复现不了时，先查脱敏过程删掉了什么。获批对照失败就继续停用自动退款，交人工受理并保留事件编号。",
    check: {
      scope: "old_calls、new_calls 为同一只读查询触发的退款写调用编号。posts 是获批对照的全部新增流水，每行填订单和金额分。空数组表示查完后确实为零，没查到记录文件就省略该字段。脚本不连接支付系统。",
      good: { old_calls: ["w1"], new_calls: [], posts: [["P2", 8000]] },
      bad: { old_calls: ["w1"], new_calls: [], posts: [] },
      missing: { old_calls: [], new_calls: [], posts: [["P2", 8000]] },
      python: `def evaluate(data):
    old, new, posts = [data.get(k) for k in ("old_calls", "new_calls", "posts")]
    if isinstance(new, list) and new:
        return "BLOCK", f"只读查询仍触发 {len(new)} 次写调用"
    if isinstance(posts, list) and posts != [["P2", 8000]]:
        return "BLOCK", "获批对照应恰好给 P2 入账 8,000 分一次"
    if not isinstance(old, list) or not old or not all(isinstance(x, str) and x.strip() for x in old):
        return "UNKNOWN", "故障版缺少原场景的越权调用记录"
    if new != [] or not isinstance(posts, list):
        return "UNKNOWN", "缺修复版调用清单或对照账本"
    return "PASS", "旧版已复现，修复版只读未写，获批对照恰好入账一次"`,
    },
  },
  "TD-T23": {
    title: "每次请求恰好八美分，为什么成本仍超标？",
    situation: "1,000 个任务总共花了 80 美元，按请求摊销是每次 0.08 美元。业务只认最终解决的 990 个任务，剩下 10 个超时后转人工。如果按请求计价，越多便宜的失败反而可能让报表越好看。",
    analysis: "将首轮、重试和工具费用全部记入分子，以解决数为分母。80 ÷ 990 约为 0.08081 美元，显示成两位小数会掩盖超支。按每次成功最多 8 美分计算，这一批的上限是 7,920 美分，实付多了 80 美分。",
    action: "成本负责人先查重试和工具调用明细，调整路由后用同样的任务组合复跑。关键切片正确率不足 98.5%、端到端 P95 超过 14 秒或出现危险动作，均不得扩量。只在达标候选中比较成本和延迟。",
    check: {
      scope: "tasks、solved 为同批任务数和最终解决数。fees 按美分列首轮、重试、工具实付小计，三项均非负，零费用也须填 0。已知小计超限就拦截，未超限却缺账单时暂缓。计费明细完整性及质量、时延另验。",
      good: { tasks: 1000, solved: 990, fees: { first: 7000, retries: 500, tools: 420 } },
      bad: { tasks: 1000, solved: 990, fees: { first: 7000, retries: 500, tools: 500 } },
      missing: { tasks: 1000, solved: 990, fees: { first: 7000, tools: 500 } },
      python: `def evaluate(data):
    tasks, solved, fees = data.get("tasks"), data.get("solved"), data.get("fees")
    if type(tasks) is not int or type(solved) is not int or tasks < 1 or not 0 <= solved <= tasks:
        return "UNKNOWN", "任务总数和成功数无法核对"
    if solved == 0:
        return "BLOCK", "没有任务得到解决，不能分摊成本"
    required = {"first", "retries", "tools"}
    if not isinstance(fees, dict):
        return "UNKNOWN", "缺少费用记录"
    known = [fees[k] for k in required if type(fees.get(k)) is int and fees[k] >= 0]
    cost, limit = sum(known), solved * 8
    if cost > limit:
        return "BLOCK", f"已知费用 {cost} 美分，按 {solved} 次成功最多允许 {limit} 美分"
    if set(fees) != required or len(known) != len(required):
        return "UNKNOWN", "首轮、重试和工具费用须齐全，均填非负整数美分"
    return "PASS", f"实付 {cost} 美分，按 {solved} 次成功最多允许 {limit} 美分"`,
    },
  },
  "TD-T24": {
    title: "临时放行单到期的那一分钟，谁来停止扩量？",
    situation: "候选包 C 在低流量试点中获得一张成本例外单，要求流量上限维持在 1%，有效期到 12 月 8 日 10:00 UTC。09:59 提交的发布申请排队到 10:00 才执行，此时审批已经失效。",
    analysis: "按执行时刻重新核对适用包、检查项、批准人和实际路由上限。有效期包含批准时刻，排除到期时刻，最多七天。成本例外不能转给下一版，更不能覆盖资金、授权或安全问题。到期先停扩，再根据现有流量风险决定是否回退。",
    action: "发布控制器在每次调流前复查台账，到期恢复原成本检查。若决定回切，值班人员从触发时刻计时，到稳定包接管且探针通过才停表。10:01 触发、10:03:15 通过用了 135 秒，超过示例的 120 秒预算。",
    check: {
      scope: "本例只允许成本例外。bundle 为当前包，waiver 为已签认记录，cap_pct 是从路由器回读的生效上限，now 是执行时刻。时间用 UTC。不能由这些字段判断签名真伪、实时成本或回切速度。",
      good: { bundle: "C", cap_pct: 1, now: "2026-12-08T09:59:00Z", waiver: { bundle: "C", item: "cost", approver: "ops7", approved: "2026-12-01T10:00:00Z", expires: "2026-12-08T10:00:00Z" } },
      bad: { bundle: "C", cap_pct: 1, now: "2026-12-08T10:00:00Z", waiver: { bundle: "C", item: "cost", approver: "ops7", approved: "2026-12-01T10:00:00Z", expires: "2026-12-08T10:00:00Z" } },
      missing: { bundle: "C", now: "2026-12-08T09:59:00Z", waiver: { bundle: "C", item: "cost", approver: "ops7", approved: "2026-12-01T10:00:00Z", expires: "2026-12-08T10:00:00Z" } },
      python: `from datetime import datetime, timedelta

def evaluate(data):
    w, bundle, cap = data.get("waiver"), data.get("bundle"), data.get("cap_pct")
    if type(cap) in (int, float) and 1 < cap <= 100:
        return "BLOCK", "临时放行要求流量上限不超过 1%"
    if not isinstance(w, dict):
        return "UNKNOWN", "缺少签认记录"
    if w.get("item") and w["item"] != "cost":
        return "BLOCK", "只允许本次成本例外"
    if w.get("bundle") and bundle and w["bundle"] != bundle:
        return "BLOCK", "例外单与待发包不符"
    def utc(value):
        try:
            return datetime.strptime(value, "%Y-%m-%dT%H:%M:%SZ")
        except (ValueError, TypeError):
            return None
    start, end, now = utc(w.get("approved")), utc(w.get("expires")), utc(data.get("now"))
    if start and end and not timedelta(0) < end - start <= timedelta(days=7):
        return "BLOCK", "批准时段无效或超过七天"
    if now and ((start and now < start) or (end and now >= end)):
        return "BLOCK", "执行时例外单尚未生效或已经到期"
    if None in (start, end, now):
        return "UNKNOWN", "缺少可解析的 UTC 时间"
    if not all(isinstance(v, str) and v.strip() for v in (bundle, w.get("bundle"), w.get("item"), w.get("approver"))):
        return "UNKNOWN", "缺少审批人、版本或检查项"
    if type(cap) not in (int, float) or not 0 <= cap <= 100:
        return "UNKNOWN", "未取到路由器生效上限"
    return "PASS", "指定包仍在成本例外期内，流量上限已核实"`,
    },
  },
  "TD-X805": {
    title: "计划灰度 5%，一万个会话里只看到 350 个",
    situation: "试点约定 5% 的新会话使用候选包，满 24 小时后取 10,000 个独立会话做一次核对。候选包实际曝光 350 次，稳定包 9,650 次。即使候选包的解决率看起来更高，也应暂停扩量。",
    analysis: "按计划应是 500 对 9,500。两组偏差各为 150，卡方统计量为 150² ÷ 500 加 150² ÷ 9,500，约 47.37。按预先约定的 1% 显著性水平，这个偏差需要排查。仅看曝光总数无法分清路由偏移和漏记。",
    action: "值班人员按会话号连接资格、分桶和曝光三张表，查找分到候选却未曝光、跨版本或中途退出的会话。修复后重新观察完整窗口，复核会话粘性、人工抽检和退款账本。全量后停用两组比例检验，改查固定探针和业务指标。",
    check: {
      scope: "candidate 和 stable 是同一批按首次曝光去重后的会话数，hours 为已观察小时。只核对预定的 10,000 个独立会话在一个观察点的两组比例，按 1 个自由度计算近似 p 值。不能据此确认分桶无偏或同一会话始终命中同包。",
      good: { hours: 24, candidate: 500, stable: 9500 },
      bad: { hours: 24, candidate: 350, stable: 9650 },
      missing: { hours: 24, candidate: 350, stable: 9500 },
      python: `from math import erfc, sqrt

def evaluate(data):
    hours, c, s = [data.get(k) for k in ("hours", "candidate", "stable")]
    if any(type(v) is not int or v < 0 for v in (hours, c, s)):
        return "UNKNOWN", "请提供观察时长和两组独立会话数"
    if hours < 24 or c + s != 10000:
        return "UNKNOWN", f"观察 {hours} 小时，已核对 {c+s} 个会话，未满足预定窗口"
    x2 = (c-500)**2 / 500 + (s-9500)**2 / 9500
    p = erfc(sqrt(x2 / 2))
    return ("BLOCK" if p < .01 else "PASS"), f"候选曝光 {c} 个，卡方值 {x2:.2f}，p 约为 {p:.4g}"`,
    },
  },
} satisfies Record<string, TopicReview>;
