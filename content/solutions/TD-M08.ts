import type { Solution } from "./types.ts";

export default {
  title: "退款查询迁表与多端一致性验证",
  summary: "用户在网页提交退款，手机却显示“已到账”，客服查到的仍是“处理中”。这次改造只切换查询路径，旧库继续承接写入。先用同一订单还原三端读到的版本，再按相同的增量位置核对新旧表，决定哪些租户可以切流。",
  sections: [
    {
      title: "同一笔退款，三种显示各来自哪里",
      blocks: [
        "用隔离租户 A 的合成订单 O17 演示。网页收到 HTTP 202 时，退款单 R17 处于版本 7，状态为处理中。支付通道确认 8000 分已经入账后，订单服务才发布版本 8。客户端、客服和查询服务都要保存订单版本，否则一张截图无法区分提前报喜、缓存过期和数据复制延迟。",
        { headers: ["采集位置", "需要保留的记录", "怎样定位差异"], rows: [
          ["支付侧只读流水", "原支付单、流水号、分、币种和入账时间", "先确认是否真有一笔入账。两份表完全相同也可能同时记错"],
          ["订单库与新查询表", "租户、退款号、状态版本、增量位置、删除标记", "旧库已到版本 8，新表仍为 7，先看复制进度"],
          ["查询接口", "实际命中的表、缓存命中、响应版本和请求号", "新表已到 8，接口仍回 7，检查读路由及缓存失效"],
          ["Web、真机与客服", "构建号、最后收到的响应、可见文案、追踪号", "接口返回 7 但页面显示已到账，查终态映射和本地缓存"],
        ] },
        "联合记录只保存测试标识和必要字段，设备日志不保留授权凭据、用户姓名或客服原文。来自不同租户、不同候选构建的数据不能拼成一条证据。跨端用专用账号查询同一单，涉及重复提交的场景单独分配新订单，避免相互污染。",
      ],
    },
    {
      title: "保留一个写入点，分两步接管读取",
      blocks: [
        "直接让应用同时写两套表，任一写入超时都需要补偿，旧客户端也可能绕开新逻辑。这里保持订单库为唯一写入点，先建立一致性快照及起始日志位置，缓存后续变更，分片回填完成后按提交顺序追平。新表按租户与退款号定位记录，只有更新的订单版本可以覆盖旧值，软删除也要传递版本。",
        "第一步只做旁路对读，以旧查询结果响应，抽样读取新表记录差异。增加的读流量设独立上限，超预算就暂停比对并记录未覆盖范围。第二步在通过验收的租户上按稳定路由切读，按版本隔离缓存。写入和退款执行始终走原链路，便于单独撤回读路径。",
        "旁路读到不同状态时，先看两次读取之间有没有发生合法更新。正式核对要在每个分片选择同一提交位置 W，取得旧库在 W 的一致性副本和新表应用完 W、尚未应用后续事件的副本。可以在独立回放库截停，不停线上写入。只有时间戳相近、无法定位同一批变更时，结论为待核查。",
      ],
    },
    {
      title: "两边都是三行，仍然可能丢了一笔退款",
      blocks: [
        "下面只检查租户 A 的单个分片。本轮冻结的源端清单为 R15、R16 和 R17。每行依次为退款号、金额分、币种、状态、版本和软删除标记。采集器逐页读取两份只读副本，核实分片、页码和末页标识后，才传入 complete=True。按项目状态表转换枚举，未知状态须先补齐映射。",
        "把代码保存为 `compare_refunds.py`，执行 `python3 compare_refunds.py`。第二组用 R18 替换 R17，两边的行数和金额合计都没有变。第四组只改变 R17 的状态，检查能否在主键相同的情况下发现字段错配。",
        { language: "python", filename: "compare_refunds.py", code: `def compare(old, new, old_w, new_w, complete=False):
    if complete is not True or not all(type(w) is int and w >= 0 for w in (old_w, new_w)) or old_w != new_w:
        return "UNKNOWN", "快照不全或日志位置不一致"
    for rows in (old, new):
        if not isinstance(rows, list):
            return "UNKNOWN", "缺少分片记录"
        for row in rows:
            if not isinstance(row, (tuple, list)) or len(row) != 6:
                return "UNKNOWN", "导出列数与约定不一致"
            key, cents, currency, state, version, deleted = row
            if not (isinstance(key, str) and key.strip() and type(cents) is int
                    and isinstance(currency, str) and currency.strip()
                    and state in ("PENDING", "CLOSED", "REFUNDED")
                    and type(version) is int and type(deleted) is bool):
                return "UNKNOWN", "字段缺失、类型错误或超出本例映射范围"
    left = {r[0]: tuple(r[1:]) for r in old}
    right = {r[0]: tuple(r[1:]) for r in new}
    if set(left) != {"R15", "R16", "R17"}:
        return "UNKNOWN", "源端与预先冻结的清单不符"
    if len(left) != len(old) or len(right) != len(new):
        return "UNKNOWN", "主键重行，先核查源数据和导出过程"
    missing = sorted(left.keys() - right.keys())
    added = sorted(right.keys() - left.keys())
    changed = sorted(k for k in left.keys() & right.keys() if left[k] != right[k])
    if missing or added or changed:
        return "BLOCK", f"缺少 {missing}，多出 {added}，字段变化 {changed}"
    return "PASS", f"{len(left)} 行逐项一致"

src = [("R15", 900, "CNY", "PENDING", 2, False),
       ("R16", 100, "CNY", "CLOSED", 4, True),
       ("R17", 8000, "CNY", "REFUNDED", 8, False)]
other = src[:2] + [("R18",) + src[-1][1:]]
wrong = src[:2] + [("R17", 8000, "CNY", "PENDING", 8, False)]
assert compare(src, src, 51, 51)[0] == "UNKNOWN"
assert compare(src[:2], src[:2], 51, 51, True)[0] == "UNKNOWN"
for target, w, want in [(src, 51, "PASS"), (other, 51, "BLOCK"),
                        (src, 50, "UNKNOWN"), (wrong, 51, "BLOCK"),
                        ([("R15",)], 51, "UNKNOWN")]:
    verdict, detail = compare(src, target, 51, w, complete=True)
    assert verdict == want
    print(verdict, detail)` },
        "第二组报告缺少 R17、多出 R18。先查主键转换和跨租户映射，禁止直接在目标表补一行。第三组只应用到位置 50，必须追平到 51 后再比。第五组只导出了退款号，不能据此宣称丢单。脚本逐行比较币种，状态只接受本例的三个映射值。空分片另以分片目录和完整导出核实。",
      ],
    },
    {
      title: "切流前，由不同团队复现同一段状态变化",
      blocks: [
        "测试开发在预发环境冻结服务提交、事件版本、应用构建、设备列表和分片清单。接口先回 7，再回 8，最后重放迟到的 7。额外准备两份负例，一份让未入账订单显示完成，另一份让模拟账本出现两笔。任何一个负例没有被检出，都要先修核对程序。",
        { headers: ["责任人", "复验动作", "不能放行的信号"], rows: [
          ["接口与数据负责人", "新事件交给旧消费者，再重放相同消息。用租户 B 查询 A 的测试单", "状态从 8 倒退到 7、二次入账、返回他人记录，或同位置任一关键字段不同"],
          ["Web 负责人", "在两种浏览器、390 与 1280 像素、长短文案下，用键盘打开并退出详情", "八组中任一组按钮遮挡、焦点困住或未入账就提示成功"],
          ["移动端负责人", "Android 真机断网后重连，iOS 真机从后台恢复。检查最后响应、缓存和重试队列", "重连触发第二次写入、晚到响应覆盖新状态。缺少指定真机结果则暂缓"],
          ["客服与值班负责人", "让查询依赖变慢，比较直查结果与助手引用的版本。只读降级时禁止发起新退款", "查不到状态却声称已到账，或查询超时触发写入"],
        ] },
        "界面检查等待明确的状态变化并设超时，保存首轮追踪，不能靠重试到绿覆盖首次失败。若查询服务总时限为 2 秒、每次最多重试一次，100 个查询最多发出 200 次下游调用。把客户端和网关的尝试一起数，260 次说明至少有一层预算没有生效。",
      ],
    },
    {
      title: "撤回读路由后，怎样证明已经恢复",
      blocks: [
        "试点只对获准租户切读。值班人按路由分组观察复制延迟、版本倒退、查无此单、重试次数和账实差异。任一确定错账、越权或状态倒退立即停止扩量，错账同时暂停关联退款写入。证据中断时保留原路由，先恢复采集。",
        "发布负责人下令回退并开始计时。切回旧库、隔离新缓存，保留复制日志和差异主键。检查请求实际命中旧库，在真机和网页重查 R17，再核对全部在途退款与拒绝样本。示例目标为 15 分钟内完成回切和对账，之后在同等负载下连续两个 5 分钟窗口确认队列与错误率回到基线范围。未经数据和客户端负责人复核，不恢复切流。",
      ],
    },
  ],
  sources: [
    { label: "Stripe Engineering · Online migrations at scale", url: "https://stripe.com/blog/online-migrations", use: "借鉴分步迁移与新旧读结果比对。本方案只更换查询路径，采用单写加日志回放，避免扩大改动面。" },
    { label: "AWS DMS 数据验证", url: "https://docs.aws.amazon.com/dms/latest/userguide/CHAP_Validating.html", use: "区分待验证和已确认不一致的记录。使用已有迁移任务时还要核实其端点与校验限制。" },
    { label: "GoogleCloudPlatform/professional-services-data-validator", url: "https://github.com/GoogleCloudPlatform/professional-services-data-validator/blob/develop/README.md", use: "可用行级对照核查主键和字段。跨库枚举映射及一致性快照由数据负责人另行准备。" },
    { label: "Playwright 自动重试断言", url: "https://playwright.dev/docs/test-assertions", use: "用于等待界面达到预期状态，不能替代支付流水核对和原生真机验证。" },
  ],
} satisfies Solution;
