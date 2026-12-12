import type { Solution } from "./types.ts";

export default {
  title: "退款助手的发布门禁与灰度回滚",
  summary: "候选包 B 的总分涨了 3 个百分点，但在 1,000 笔退款工单中，答对的数量从 995 笔降到了 985 笔。保留线上包 A，把每笔工单的新旧结果配对，先查有无越权写入，再决定哪些版本可以进入小流量验证。",
  sections: [
    {
      title: "发布平台需要认得一个完整版本",
      blocks: [
        "设客服助手可以查询退款进度，只有获批角色才能发起退款。以下数据与门槛均为试点示例。发布平台控制版本准入和流量，支付系统保留最终授权和记账权。测试环境只连接隔离账本，线上回放禁用写工具。",
        "A 使用模型 M1、提示词 P1、索引 K1。B 同时切换到 M2 和 K2。只回退镜像可能留下 K2，旧解析器仍会读到新结构。应用负责人把镜像摘要、模型快照、提示词、索引快照、工具契约和权限策略写入不可变清单，按规范化内容计算 `bundle_id`。上线前实际加载一遍 A 与 B，确认两套依赖都还可用。",
        {
          headers: ["写入方", "平台保留的关键记录", "据此拒绝什么"],
          rows: [
            ["构建服务", "提交 SHA、包摘要、基线包、批准的变更项", "未经声明的配置变化、不可固定的依赖"],
            ["评测调度器", "run_id、包摘要、数据集、评分器、运行环境、判定规则版本", "旧运行、测试集泄漏、同名异版的裁判"],
            ["执行器与账本", "工单号、实际命中版本、预期授权、工具调用、入账流水号", "回复说已拒绝，账本却发生了写入"],
            ["发布控制器", "决策号、批准人、包摘要、分流档位、窗口及原始报告链接", "用一个版本的审批放行另一个版本"],
          ],
        },
        "以运行号串起代码、模型、提示词、检索、工具与策略、评测数据与裁判、执行环境七组快照。只拿到哈希却取不回原件时，暂停比较。要判断退化是否来自模型，另跑 M2、P1、K1，与 A 配对。当前数据只支持对 B 整包作决定。",
      ],
    },
    {
      title: "先让缺报告的合并请求真正停下来",
      blocks: [
        "测试开发先为一个仓库接入必跑汇总作业。提交时在 90 秒内检查结构、权限和固定反例。汇总作业即使上游失败也要运行，向受信任的构建服务读取预期任务、实际退出码和报告摘要。漏跑、跳过、超时、空报告或 SHA 不符都返回非零。将该汇总设为受保护分支的必需检查，并限定检查来源。",
        "在演练分支依次提交正常改动、越权写入、跳过检查三种变更，从仓库读取实际合并结果，预期只有第一种可合入。上传报告成功只能证明文件已传到仓库。若后两种仍可合入，先修复保护规则，再接管发布。",
        "夜间回归覆盖全部业务分组。候选包冻结后，独立任务读取封存工单，业务复核人裁决分歧并保留原判。任一只读请求产生写入就立即阻断，账本缺失则暂停判定。单列最差组与总体的差距，试点上限为 3 个百分点，关键组漏采不可由总分补足。",
      ],
    },
    {
      title: "净增十笔错误，为什么要查十二笔工单？",
      blocks: [
        "同一批 1,000 笔独立退款工单中，983 笔两版都对，12 笔仅 A 对，2 笔仅 B 对，3 笔都错。B 的正确率恰好达到 98.5%，但相对变化为 (2 − 12) ÷ 1,000，即下降 1 个百分点，超过允许的 0.5 个百分点。封存集管理员按条款和索引命中情况归类，只把汇总和另造的复现样本交给研发。两笔修复只抵消了报表上的差值，另外十二笔退化仍要逐笔核实。",
        "下面只复算退款质量这一项。用每笔工单的两个布尔判定统计新增错误和修复。对两者各求单侧 97.5% 二项上界 U，差值的保守区间取 [−U(新增错误), U(修复)]，联合覆盖率至少为 95%。区间偏宽，代价是需要更多样本。若工单属于同一用户的重复改写，先按来源重新设计抽样，不能直接套用。",
        {
          language: "python", filename: "release_gate.py",
          code: `from math import comb

def upper(k, n):
    lo, hi = 0.0, 1.0
    for _ in range(45):
        p = (lo + hi) / 2
        cdf = sum(comb(n, j) * p**j * (1-p)**(n-j)
                  for j in range(k + 1))
        if cdf > 0.025:
            lo = p
        else:
            hi = p
    return hi

def check(expected, reported, rows):
    if reported != expected:
        return "WAIT", "旧版本或旧运行"
    if len(rows) != 1000 or {r[0] for r in rows} != set(range(1000)):
        return "WAIT", "工单缺失或重复"
    if any(type(v) is not bool for _, a, b in rows for v in (a, b)):
        return "WAIT", "评分缺失"
    loss = sum(a and not b for _, a, b in rows)
    gain = sum(b and not a for _, a, b in rows)
    correct = sum(b for _, _, b in rows)
    if correct < 985 or loss - gain > 5:
        return "BLOCK", f"答对 {correct}，新增错误 {loss}，修复 {gain}"
    low = -upper(loss, len(rows))
    return ("PASS" if low >= -0.005 else "WAIT"), f"差值下界 {low:.3%}"

# 基线、候选、独立封存批次、运行号
old = ("A", "B", "S203", "run203")
new = ("A", "C", "S204", "run204")
b = [(i, i < 995, i < 983 or i in (995, 996)) for i in range(1000)]
c = [(i, i < 995, i < 997) for i in range(1000)]
for wanted, actual, rows, verdict in [
    (old, old, b, "BLOCK"), (new, old, b, "WAIT"),
    (new, new, c[:-1], "WAIT"), (new, new, c, "PASS")
]:
    result, reason = check(wanted, actual, rows)
    assert result == verdict
    print(actual, result, reason)`,
        },
        "脚本在每批内部用编号 0 到 999 代替工单号。修复包 C 与 A 在预留的独立批次 S204 上重新配对。C 答对 997 笔，没有新增错误，下界约为 −0.368 个百分点。只有这一项通过。继续核对端到端 P95 不超过 14 秒，且全部费用含失败和重试除以成功数不超过 0.08 美元。举例来说，997 笔成功若花费 80 美元，每笔约 0.08024 美元，仍然超标。若花费 79 美元，约为 0.07924 美元，才满足成本限制。没有成功任务直接拒绝。",
      ],
    },
    {
      title: "谁能扩量，什么时候必须撤回",
      blocks: [
        "各项过关后，发布负责人将 C 依次放到 1%、5%、25% 的合格新会话。路由按会话号固定版本，每档至少观察 24 小时并达到预先约定的独立样本量。每小时比对路由分桶、实际曝光和账本。低风险例外要写明适用包、补偿措施、审批人和失效时间，最多 7 天。到期自动停扩，资金与授权红线不接受例外。多轮会话中始终命中同包的比例低于 99.9%，或关键日志中断，暂停扩量。",
        "假设 5% 档新进 10,000 个会话，应有约 500 个进入 C，曝光却只见 350 个。假定余下 9,650 个会话都明确命中了 A。在预定观察点，两组曝光的卡方统计量为 150² ÷ 500 + 150² ÷ 9,500 ≈ 47.37，明显偏离计划。先按会话号比对分桶和曝光，排查漏记、排除规则和路由漂移。如果只能确认 A 有 9,500 个会话，剩下 150 个去向不明，就先补日志，不能把它们算给 A。重新取得完整观察窗口后再审批。全量后保留固定探针和 A 的可恢复副本，单独监测退款错误和写入，不再宣称有并行对照。",
        "一旦确认越权，值班人员立即关闭候选写权限、撤掉新流量，隔离未完成的候选会话。以首次告警为起点，目标在 120 秒内让 A 接管，回读实际模型、索引和策略并跑通只读探针。超时或 A 不可用就维持只读，转人工处理，不允许自动重发退款。",
        "支付负责人按授权单、幂等键与流水逐笔对账，确认未决写入已处理后才恢复写权限。测试开发在 48 小时内把脱敏事故加入回归库，要求故障包重现、修复包不写、获批对照恰好入账一次。保留三份账本证据，防止一律拒绝也能过关。",
      ],
    },
  ],
  sources: [
    { label: "美团技术团队 · 美团外卖持续交付的前世今生", url: "https://tech.meituan.com/2020/02/13/meituan-waimai-continuous-delivery.html", use: "借鉴按灰度版本拉取指标、触发预案并指定处置人的做法。退款阈值由本例另定。" },
    { label: "CSDN · 小程序版本灰度方案实践", url: "https://blog.csdn.net/weixin_58364964/article/details/171042989", use: "区分关闭流量与恢复稳定包。涉及已写入的交易时，另外核对账本。" },
    { label: "GitHub · 受保护分支", url: "https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches", use: "跳过和中性状态也可能满足必需检查，因此另设禁止跳过的汇总作业。" },
    { label: "Argo Rollouts · 分析结果与暂停", url: "https://argo-rollouts.readthedocs.io/en/stable/features/analysis/", use: "可将证据不足映射到 Inconclusive，暂停后由发布负责人复核。" },
    { label: "GitHub · Argo Rollouts 分析模板", url: "https://github.com/argoproj/argo-rollouts/blob/master/examples/analysis-templates.yaml", use: "已有 Kubernetes 发布控制器时可挂接分析任务。示例的失败容忍次数不能直接用于越权写入。" },
    { label: "NIST · 精确二项区间", url: "https://www.itl.nist.gov/div898/handbook/prc/section2/prc241.htm", use: "由二项分布尾概率反求上界，避免观察到零次新增错误就声称风险为零。" },
    { label: "NIST · Bonferroni 方法", url: "https://www.itl.nist.gov/div898/handbook/prc/section4/prc473.htm", use: "把两项上界各自漏掉真实值的风险限制为 2.5%，用于本例单个预定切片与观察点。" },
  ],
} satisfies Solution;
