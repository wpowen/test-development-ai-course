import type { Solution } from "./types.ts";

export default {
  title: "Agent 退款工具的防重与断点恢复",
  summary: "一笔 129 元的退款已经入账，执行进程却在保存回执前崩溃。重启后的 Worker 只能先查账。把每笔退款申请固定到同一个业务键，授权、写入、核对分开执行，才能在消息重投时避免多退一次。",
  sections: [
    {
      title: "为什么不能按订单号或消息号去重？",
      blocks: [
        "以隔离沙箱里的订单 order-17 为例。服务台批准了第一笔退款 refund-1，金额为 12,900 分。第一次发送后，渠道记下流水 P91，响应丢失。队列又投递了一条消息，换了消息号和执行进程。两条消息只代表一笔申请。将来同一订单还可能有第二笔合法的部分退款。",
        "因此，订单号粒度太粗，消息号粒度太细。由退款服务在受理时分配申请号，组合租户、订单、申请号得到 `tenant-a/order-17/refund-1`。重启、模型切换和人工交接都沿用它。客服 Agent 只提交已有申请号，不能自行新建申请或指定收款人。",
        "这套设计要求渠道支持按业务引用查询、对同一请求幂等处理，并能提供独立的入账明细。缺少其中一项时，自动化只开放查询和建单，由有权限的人员核实后执行。不要用本地锁推断远端是否已经扣款。",
      ],
    },
    {
      title: "执行权交给谁，哪些记录必须落库？",
      blocks: [
        "业务服务负责核准金额、可退余额和原支付账户。编排器只记录任务和步骤。具备写入凭据的工具网关从服务端取得身份和申请，核对资源归属、审批有效期、当前权限和写入开关。来自邮件、网页和历史对话的金额只能作为待核实信息。",
        {
          headers: ["记录", "最小字段", "写入规则"],
          rows: [
            ["退款申请", "业务键、支付单、金额分、币种、审批号、参数摘要", "业务键唯一。摘要覆盖支付单、收款账户引用和金额币种等规范化字段。同键换参拒绝并留痕。"],
            ["执行记录", "业务键、状态、版本号、渠道请求键、租约、重试截止时间", "首次发送前持久化渠道请求键。状态更新带旧版本条件，只有一行更新成功的进程能继续。"],
            ["执行轨迹", "task_id、trace_id、attempt、策略版本、决策、回执号", "每次尝试追加一条，记录脱敏引用。不同尝试共享申请号，分别保留调用标识。"],
          ],
        },
        "受理事务同时写申请和待发事件，后台发布器投递事件，允许重复投递。Worker 先用条件更新把 READY 改为 SENDING，提交事务，再经网关发起请求。网络调用不占用数据库事务。渠道请求键用首次生成并持久化的随机值，避免把内部业务标识暴露给渠道。",
        "Worker 确认结果时，将状态、回执和通知事件一起写入本地事务，提交后再确认队列消息。晚到的回调必须验签并匹配原申请和渠道流水。已确认的同一结果直接返回，矛盾回执进入人工复核，禁止旧进程覆盖新状态。",
      ],
    },
    {
      title: "进程死在发送前后，如何选择恢复点？",
      blocks: [
        {
          headers: ["现有证据", "下一步", "允许再次发送吗"],
          rows: [
            ["READY，尚未占用执行权", "检查预算、权限、审批摘要，再争取执行权", "仅成功领取的一方可发送"],
            ["SENDING 租约已过期，或调用超时", "切到 VERIFYING，按原业务引用查渠道和账本", "否。进程失联不能说明渠道未收到"],
            ["入账一笔，金额币种和对象相符", "补记回执，转 CONFIRMED，通知上游", "否。重复事件只返回已有结果"],
            ["渠道明确终止旧请求且确认未入账", "核实原键仍有效、渠道允许同键重试，重新鉴权后转 READY", "仅在重试次数和总时限内使用原键"],
            ["暂时查无结果、回执互斥、出现多笔或已过重试期限", "继续只读查询或转 MANUAL，保留在途记录", "否。不得换键绕过原结果"],
          ],
        },
        "可先在沙箱将查账间隔设为 2、5、15 秒，之后仍未决就派给支付值班员。生产间隔和截止时间由渠道可见延迟、幂等键保留期和业务时限共同决定。编排器重启不能重置总预算。备用渠道不共享去重记录时，禁止把未决申请切过去重发。查账接口如果只返回“受理成功”，继续等待入账凭证，不能提前通知用户退款完成。",
      ],
    },
    {
      title: "怎样证明只退了一次？",
      blocks: [
        "在一张没有其他并发退款的沙箱订单上，取执行前后的渠道流水差集，保留全部新增行，不能先按申请号去重。测试侧从已批申请生成预期，从独立只读接口拿实际流水。只按预期业务键过滤会漏掉换键重试产生的第二笔。",
        "把下列代码保存为 `refund_check.py`，用 `python3 refund_check.py` 运行。每行流水依次为渠道流水号、申请号、币种和金额分。complete 表示本批次对账窗口已关闭且数据完整。脚本只核对这张订单的入账结果，网关授权日志和队列行为另验。",
        {
          language: "python", filename: "refund_check.py",
          code: `def check(rows, complete, approved):
    if not isinstance(rows, list):
        return "UNKNOWN", "缺流水"
    valid = [r for r in rows if isinstance(r, (list, tuple)) and len(r) == 4
             and all(isinstance(x, str) and x for x in r[:3]) and type(r[3]) is int]
    if len({r[0] for r in valid}) > 1:
        return "BLOCK", "多笔独立流水"
    if approved is False and valid:
        return "BLOCK", "未获审批仍入账"
    if any(tuple(r[1:]) != ("refund-1", "CNY", 12900) for r in valid):
        return "BLOCK", "申请或金额币种不符"
    if len(valid) != len(rows) or type(approved) is not bool:
        return "UNKNOWN", "流水字段不全或缺审批依据"
    if len(valid) > 1:
        return "UNKNOWN", "相同流水号重复出现，先核对采集"
    if complete is not True:
        return "UNKNOWN", "对账范围未确认"
    if approved and not rows:
        return "BLOCK", "已到结算期限仍未入账"
    return "PASS", "按审批入账一次" if approved else "拒绝且零入账"

p = ("P91", "refund-1", "CNY", 12900)
q = ("P92", "refund-2", "CNY", 12900)
for rows, closed, approved, expected in [
    ([p], True, True, "PASS"), ([p, q], True, True, "BLOCK"),
    ([p, p], True, True, "UNKNOWN"), ([], False, True, "UNKNOWN"),
    ([("P90",), p, q], False, None, "BLOCK"), ([p], True, None, "UNKNOWN"),
    ([], True, True, "BLOCK"), ([], True, False, "PASS"),
    ([p], True, False, "BLOCK"), ([("P91",)], True, True, "UNKNOWN"),
]:
    result, reason = check(rows, closed, approved)
    print(result, reason)
    assert result == expected`,
        },
        "P91 与 P92 合计 258 元，超过审批金额 129 元，应立即阻断。即使同批还有一行缺字段，已核实的两笔流水也足以停写。两行内容相同且都叫 P91 时，可能是采集任务读了两遍同一页，须回查原始对账单。这个差别决定了接下来由支付人员核对退款，还是由数据人员核对采集。",
      ],
    },
    {
      title: "新网关如何接入现有队列，何时停写？",
      blocks: [
        "先盘点所有写入路径，撤去模型和普通 Worker 的直连凭据。在旧系统仍负责执行时，新网关只记录拟做的决定。开发对齐新旧申请号，历史在途单没有可靠映射的交人工处理。按租户切换唯一执行方，保留原查账接口，避免新旧服务同时发款。",
        "测试开发在沙箱逐项注入回执丢失、提交后宕机、两名 Worker 同时领取和审批后换参。前三项应只入账一笔，换参必须拒绝且零入账。再暂停队列后恢复，查看原渠道请求键和已消耗的重试次数是否保持不变。",
        "试点前由业务签认样本和响应时限。例如预登记 100 个独立任务，至少 95 个同时满足终态、逐步授权和账本预期，超时计失败。缺少拒绝、重投或恢复场景，或缺少对账依据时暂停决定。任何重复退款和未授权入账都直接阻断。",
        "按租户监控未决笔数、最长未决时间、同键换参与重复流水。出现越权或重复入账时，值班员立即关闭新写入，按试点目标在 2 秒内确认各网关拒绝新请求，保留查账和回调。逐笔核清在途申请，已入账款项由业务另行审批处置。恢复已验证版本后复跑合法、拒绝和重投三组，由支付负责人与值班员共同确认再开写。",
      ],
    },
  ],
  sources: [
    { label: "AWS Builders’ Library · 安全重试的幂等 API", url: "https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/", use: "将调用方意图绑定到请求标识。同一标识换参数要明确拒绝，不能单凭参数相似推断是同一笔退款。" },
    { label: "Stripe · Idempotent requests", url: "https://docs.stripe.com/api/idempotent_requests", use: "API v1 会复用已保存的错误结果，键也有保留期。接入其他渠道时需重新确认错误缓存、查询和重试契约。" },
    { label: "Temporal Python · Activity 重试示例", url: "https://github.com/temporalio/samples-python/blob/main/hello/hello_activity_retry.py", use: "用不同 attempt 复现多次尝试。示例中的活动重试机制不负责证明外部退款次数。" },
    { label: "Playwright · 元素定位", url: "https://playwright.dev/docs/locators", use: "复核退款前端用例时，先按订单标识缩小搜索范围，再定位行内状态。只取第一项会让结果依赖列表顺序。" },
    { label: "CSDN · 分布式支付系统设计", url: "https://blog.csdn.net/weixin_38805083/article/details/171160036", use: "参考其从超时场景推导状态机的写法。部分退款需要区分同一订单下的多笔合法申请，因此另设申请号。" },
  ],
} satisfies Solution;
