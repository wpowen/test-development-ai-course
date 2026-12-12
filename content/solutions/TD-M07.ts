import type { Solution } from "./types.ts";

export default {
  title: "从需求变更到合并审批的版本校验",
  summary: "合并请求 !7 已从 A 更新到 B，旧流水线 9001 才传回三条成功记录。B 的有效结果仍是零条。用一次退款变更串起 Jira、GitLab 和临时环境，让团队能从评审单追到真正被测的代码、需求与账本。",
  sections: [
    {
      title: "先看这次合并为什么要等",
      blocks: [
        "订单团队修改了取消规则。示例需求 PAY-42 第 7 版只允许取消未支付订单，第 8 版增加了已支付、未发货订单的全额退款。B 实现了新分支。旧报告即使全绿，也没有验证重投消息是否会让一笔 80 元退款入账两次。",
        {
          headers: ["时间", "收到的记录", "合并请求上的有效结论"],
          rows: [
            ["10:00", "流水线 9001 以第 7 版和提交 A 启动", "等待 A 的结果"],
            ["10:06", "产品签认第 8 版，代码更新为 B", "撤销旧结论，等待 B 的新运行"],
            ["10:08", "9001 返回 3 条通过记录", "归档为过期，B 仍有 3 条待测"],
            ["10:12", "9002 测 B，重投用例跳过", "实跑 2/3，暂缓合入"],
            ["10:20", "9003 在新环境重跑 B，3 条均通过", "核对当前版本与清理回执后送审"],
          ],
        },
        "这里接入普通源分支流水线，报告只证明被测源提交的行为。若要求证明它与目标分支兼容，另跑合并结果流水线，记录源、目标和临时合并提交。目标前移时也须重测。平台负责核验和出具结论，业务上线仍由发布负责人批准。",
      ],
    },
    {
      title: "通知只负责唤醒，批准过的快照才是依据",
      blocks: [
        "接入服务收到 Jira 通知，先按租户和投递标识登记。相同标识、相同内容只处理一次，同键异文隔离核查。服务用只读权限回读 PAY-42，把验收条款、适用范围和附件版本按固定顺序序列化，保存原件与 SHA-256。第 8 版是团队签认的业务修订号，不取通知序号，也不靠到达时间推断。",
        "产品负责人签认快照，测试开发把条款逐条映射到稳定用例 ID。AI 可起草候选，未经复核的用例不进入必跑集合。若正文已变而修订号没变，旧签认立即失效。按更新时间定期补查，并对所有待合入请求在批准前强制回读一次。",
        {
          headers: ["第 8 版条款", "受控输入", "独立判据"],
          rows: [
            ["C01 未支付取消", "未支付订单 U1", "订单取消，退款账本无新增"],
            ["C02 全额退款", "实付 8,000 分、未发货的 P2", "订单进入已退款，匹配金额的入账恰好一笔"],
            ["C03 消息重投", "订单 P3，同一退款意图发两次消息", "核对两次消费及最终流水，仍只入账 8,000 分一次"],
          ],
        },
        "协调器创建运行时，把需求摘要、提交、必跑清单摘要、流水线及尝试号一并冻结。执行器记录镜像摘要和实际检出的提交。每次重试都在新目录生成 JUnit，原件、脱敏账本和环境回执按运行号保存到只追加的工件库。聚合器从受信任的作业读取原件并验摘要，不能采信合并请求描述里粘贴的结果。",
      ],
    },
    {
      title: "运行中断后，谁来收走环境",
      blocks: [
        "为每次运行创建独立命名空间，例如 `orders-mr7-r43`。分支名可以复用，资源 UID 不可混用。平台登记 UID、租约、专用账号、合成数据集、外部队列与存储前缀。先确认订单服务能访问本次隔离账本，且访问另一运行的账本被拒。任一探针不符合预期，立即隔离并停止测试。",
        "保留共享集群以减少冷启动和节点成本，但队列、数据库和对象存储须按运行隔离。网络策略无法生效或依赖只能共用写账号时，改用独立沙箱。临时构建容器销毁只结束了执行进程，外部写入和租约还要单独清理。",
        "将报告上传到环境外的工件库后，由编排服务触发停止作业。独立清理器每分钟核对已结束或到期的租约，按 UID 和归属条件删除，先撤销凭据与入口，再确认命名空间、卷和外部资源无残留。作业被取消也走同一路径。UID 不匹配时保留新对象，告警并核对旧资源清单。",
        "以关闭和租约到期中较早者为起点，按周统计已观察满 15 分钟的环境。200 个应回收、199 个按时确认，按时率为 99.5%。余下 1 个仍要跟踪，缺回执的运行不能签发最终报告。若凭据仍有效，立即隔离，不等周报。",
      ],
    },
    {
      title: "重算 9003 的结论，不能把 9001 的结果贴给 B",
      blocks: [
        "把 JUnit 中的失败、错误和跳过逐项保留。执行器另从隔离账本核对预期流水，差异也记作失败，查询中断记作缺证。以下最小判定器接收已验来源与摘要的规范化记录。样例缩写了环境 UID 和摘要，生产还需绑定租户、项目、合并请求、镜像与作业尝试号。",
        {
          language: "python", filename: "check_run.py",
          code: `required = {"C01", "C02", "C03"}

def check(current, observed, rows, job, cleanup):
    if current != observed:
        return "WAIT", "旧快照、旧提交或旧运行"
    failed = [k for k, v in rows if v in ("failed", "error")]
    if failed or job == "failed" or cleanup == "leak":
        return "BLOCK", (failed, job, cleanup)
    keys = [k for k, _ in rows]
    if len(keys) != len(set(keys)):
        return "WAIT", "同一次尝试有重复用例"
    passed = {k for k, v in rows if v == "passed"}
    if set(keys) != required or passed != required:
        return "WAIT", ("核对清单", sorted(required - passed),
                        sorted(set(keys) - required))
    if job != "success" or cleanup != "verified":
        return "WAIT", (job, cleanup)
    return "READY", "三项均通过，环境已回收"

# 需求摘要、提交、流水线、运行号、环境 UID
a = ("v7-h7", "A", 9001, "r41", "u41")
b1 = ("v8-h8", "B", 9002, "r42", "u42")
b2 = ("v8-h8", "B", 9003, "r43", "u43")
ok = [(k, "passed") for k in sorted(required)]
for current, report, rows, cleanup, expected in [
    (b1, a, ok, "verified", "WAIT"),
    (b1, b1, ok[:2] + [("C03", "skipped")], "verified", "WAIT"),
    (b2, b1, ok, "verified", "WAIT"),
    (b2, b2, ok[:2] + [("C03", "failed")], "verified", "BLOCK"),
    (b2, b2, ok + ok[:1], "verified", "WAIT"),
    (b2, b2, ok, "missing", "WAIT"),
    (b2, b2, ok, "verified", "READY")
]:
    state, why = check(current, report, rows, "success", cleanup)
    assert state == expected
    print(report[2], state, why)`,
        },
        "示例验证七条独立分支，全部符合预期时脚本退出 0。接到实际流水线时每次只判本次运行，只有 READY 返回 0，BLOCK 返回 1，WAIT 返回 2。将聚合作业设为必需且不允许失败。JUnit 展示与作业退出码分开核实。",
      ],
    },
    {
      title: "回写、审批与最后一次版本检查",
      blocks: [
        "聚合器在同一数据库事务中更新运行状态并写入待发事件。入口按消息来源和事件号去重。转发器按项目、运行号和结论版本回写合并状态，建缺陷单时则改用项目、运行号和故障指纹。同一运行的两条缺陷因此可以分别跟踪。目标端已收到但回执丢失时，先查原单再决定是否重发。相比直接回调，多维护一张待发表和一个转发进程，换来中断后可查、可补的投递记录。",
        "评审单示例为 PAY-42 第 8 版，!7，B，9003/r43，环境 u43 已回收，3/3 通过，未覆盖部分退款，关联 C03 消费记录和账本原件。复核人从工件库重算金额与次数。批准前重读需求和源 HEAD，按当前运行号条件更新。调用 GitLab 合并接口时附带 B 的完整 SHA，收到 409 就撤销本次批准，重新排队。",
        "GitLab 的 SHA 校验不能锁住 Jira。合并窗口内若需求再次变化，发布前再核对签认摘要，发现漂移就冻结交付并按新修订补跑。审批记录只追加，外部通知只传状态、编号和受控链接。",
        "先在一个仓库旁路比对，演练晚到报告、重复通知、跳过用例和清理中断。平台负责人核实每种异常都无法误放行，再启用强制检查。值班人员监控最老待发事件时长、过期报告数和未回收资源。解析器升级若出现结论冲突，暂停合入，退回兼容版本并重算原件。原件不可读就发起新运行，禁止复制上次成功状态。",
      ],
    },
  ],
  sources: [
    { label: "Jira Cloud · Webhook 重试", url: "https://developer.atlassian.com/cloud/jira/platform/webhooks/", use: "投递标识在租户内唯一，重试时保持不变，可用于去重。业务修订仍需回读并签认。" },
    { label: "GitLab · 单元测试报告", url: "https://docs.gitlab.com/ci/testing/unit_test_reports/", use: "JUnit 报告不改变作业状态，须由汇总脚本明确退出。" },
    { label: "GitLab · 合并请求 API", url: "https://docs.gitlab.com/api/merge_requests/", use: "合并时传入预期 SHA 可拒绝源提交已经变化的请求，需求与环境需另行校验。" },
    { label: "CSDN · Jenkins 与 Kubernetes 动态构建节点实践", url: "https://blog.csdn.net/m0_63756214/article/details/170411825", use: "借鉴按任务创建执行环境的思路，把构建节点生命周期与外部测试资源分开管理。" },
    { label: "GitLab · Review Apps", url: "https://docs.gitlab.com/ci/review_apps/", use: "用停止作业和自动停止作为清理入口，增加独立回读以确认资源状态。" },
    { label: "Kubernetes · 完成后自动清理 Job", url: "https://kubernetes.io/docs/concepts/workloads/controllers/ttlafterfinished/", use: "控制器的作用范围是已结束的 Job，无法据此确认整套环境已释放。" },
    { label: "Kubernetes · 对象名称与 UID", url: "https://kubernetes.io/docs/concepts/overview/working-with-objects/names/", use: "名称可复用，用 UID 区分同名资源的两次创建，避免旧运行误删新环境。" },
    { label: "CloudEvents · 事件标识", url: "https://github.com/cloudevents/spec/blob/main/cloudevents/spec.md#id", use: "按来源和事件号识别重复投递。一个故障可能触发不同事件，建单时还要单独核对业务键。" },
    { label: "GitHub · Eventuate Tram", url: "https://github.com/eventuate-tram/eventuate-tram-core", use: "参考它在业务事务内写待发事件、由独立进程发布的实现。目标端仍须处理重复投递。" },
  ],
} satisfies Solution;
