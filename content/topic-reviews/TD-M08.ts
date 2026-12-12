import type { TopicReview } from "./types.ts";

export default {
  "TD-PS01": {
    title: "重试返回 200，还要核对取消后的账本增量",
    situation: "订单 O8 实付 88 元，约定只能全额退一次。首次取消超时，同一个请求键 K1 重试返回 200，页面也显示已取消。支付沙箱里却多出两笔各 8800 分的退款，合计超退 88 元。",
    analysis: "用一张没有退款历史的订单复测。提交前冻结成功流水，提交后按原支付单核对累计金额，再用流水号差集查本轮新增。若试跑前已经退过 88 元，这次又多出一笔，即使新增笔数恰好为一也要停写。只按 K1 过滤还会漏掉误建的新键。",
    action: "支付负责人暂停该批次退款重试，按原单查账并核销差额。测开换一张新订单，重演首次回执丢失和并发重放。按本例 30 秒时限查验终态，另用非本人账号确认拒绝后订单与流水均不变。",
    check: {
      scope: "本例要求 O8 初始无退款，终态只有一笔 8800 分的人民币退款。before、after 是同一原单下的全部成功流水号与金额分。until 为连续账本已覆盖的秒数，快照截到第 30 秒。分次退款和拒绝路径另验。",
      good: { before: {}, after: { L1: 8800 }, until: 30, order: "CANCELLED" },
      bad: { before: {}, after: { L1: 8800, L2: 8800 }, until: 12, order: "CANCELLED" },
      missing: { before: {}, after: {}, until: 12, order: "PENDING" },
      python: `def evaluate(data):
    old, new = data.get("before"), data.get("after")
    for snapshot in (old, new):
        if isinstance(snapshot, dict):
            amounts = [v for k, v in snapshot.items() if k.strip() and type(v) is int]
            if len(amounts) > 1 or any(v != 8800 for v in amounts):
                return "BLOCK", f"同一支付单已查实 {len(amounts)} 笔，共 {sum(amounts)} 分，只允许全额退一次"
    if not isinstance(old, dict) or not isinstance(new, dict):
        return "UNKNOWN", "缺少前后两次独立账本快照"
    if old:
        return "UNKNOWN", "执行前已有退款记录，须核对原账并换用未退款订单复测"
    if any(not k.strip() or type(v) is not int for k, v in new.items()):
        return "UNKNOWN", "新增流水缺少编号或金额"
    until = data.get("until")
    if type(until) is not int or until < 30:
        return "UNKNOWN", "尚未覆盖完整的 30 秒观察期"
    if not new:
        return "BLOCK", "30 秒内账本未新增退款"
    if not data.get("order"):
        return "UNKNOWN", "缺少订单终态"
    if data["order"] != "CANCELLED":
        return "BLOCK", "已入账但取消状态未在时限内收敛"
    return "PASS", "订单已取消，账本新增一笔 8800 分"`,
    },
  },
  "TD-PS02": {
    title: "零金额能被确认，接口契约漏了什么？",
    situation: "支付意图的金额字段是整数，零也能通过类型检查。若开发把“大于零”放宽为“大于等于零”，请求和响应结构都可能完全合法，但一笔零金额意图已被确认。",
    analysis: "先拿同一商户的 1 分订单验证正常确认，再单独替换成 0 分、负数、过期意图或其他人的意图。每次只改一项。对拒绝样本同时查状态与入账记录，才能发现接口报错后仍然落账的实现。",
    action: "支付开发补上服务端金额、币种、归属和有效期校验。测开逐项放宽条件，验证相应断言会失败。例如 20 个有效变异里 16 个触发预期断言、2 个超时、2 个未覆盖，按业务口径只有 80%，低于 85% 的试点门槛。超时项单独复查。",
    check: {
      scope: "只验证金额边界。固定本人、有效期内、支持人民币的商户，每行依次为金额分、提交后的支付意图状态和新增入账笔数。初始状态为 OPEN。变异检出率和其他规则需另算。",
      good: { cases: [[-1, "OPEN", 0], [0, "OPEN", 0], [1, "CONFIRMED", 1]] },
      bad: { cases: [[-1, "OPEN", 0], [0, "CONFIRMED", 1], [1, "CONFIRMED", 1]] },
      missing: { cases: [[-1, "OPEN", 0], [1, "CONFIRMED", 1]] },
      python: `def evaluate(data):
    cases = data.get("cases")
    if not isinstance(cases, list):
        return "UNKNOWN", "缺少支付意图回读记录"
    seen = set()
    for row in cases:
        if not isinstance(row, list) or len(row) != 3:
            continue
        amount, state, writes = row
        if type(amount) is not int or amount not in (-1, 0, 1):
            continue
        expected, count = ("CONFIRMED", 1) if amount > 0 else ("OPEN", 0)
        if type(writes) is int and writes != count:
            return "BLOCK", f"{amount} 分意图新增 {writes} 笔，应为 {count} 笔"
        if state and state != expected:
            return "BLOCK", f"{amount} 分意图状态为 {state}，应为 {expected}"
        if state and type(writes) is int:
            seen.add(amount)
    if seen != {-1, 0, 1} or len(cases) != 3:
        return "UNKNOWN", "应补齐负一分、零分和一分的独立记录"
    return "PASS", "非正金额没有改变状态或入账，一分订单正常确认"`,
    },
  },
  "TD-PS03": {
    title: "取消先于创建到达，库存为何少了一件？",
    situation: "隔离队列先投递取消事件 v2，随后是创建事件 v1 和重复的 v1。消费者三次都确认收件。最终订单显示已取消，库存却从 10 件降到 9 件。",
    analysis: "若消费者遇到未知订单就丢弃取消消息，迟到的创建仍能扣减库存。即使投影表保留了较高版本，库存服务也可能独立执行了旧事件。沿租户、订单和版本查消费记录，再看库存净变化与扣减流水。",
    action: "消费者负责人为缺失前序的事件保存待处理记录，按业务键和版本防重。先暂停有问题的消费并保存偏移，核清已有扣减后再补偿。测开从空状态分别跑顺序、倒序和漏投，检查待处理记录都能追踪到最终处置。",
    check: {
      scope: "单独核对一个订单在倒序重投后的状态与库存。versions 是接收顺序，stock 为隔离库存前后值，changes 为该订单的库存流水增量。只检查窗口结束时的结果，漏投和跨租户隔离另验。",
      good: { versions: [2, 1, 1], order: "CANCELLED", stock: [10, 10], changes: [-1, 1] },
      bad: { versions: [2, 1, 1], order: "CANCELLED", stock: [10, 9], changes: [-1] },
      missing: { versions: [2, 1, 1], order: "CANCELLED", stock: [10, 10] },
      python: `def evaluate(data):
    if data.get("versions") != [2, 1, 1]:
        return "UNKNOWN", "未取得本次先取消、后重复创建的投递序列"
    order, stock, changes = data.get("order"), data.get("stock"), data.get("changes")
    if order and order != "CANCELLED":
        return "BLOCK", "迟到的创建消息改变了最终取消状态"
    has_stock = isinstance(stock, list) and len(stock) == 2 and all(type(v) is int for v in stock)
    if has_stock and stock[1] != stock[0]:
        return "BLOCK", f"取消后库存净变化 {stock[1]-stock[0]:+d} 件，应为零"
    if not isinstance(changes, list) or any(type(n) is not int for n in changes):
        return "UNKNOWN", "缺少订单关联的库存流水"
    if changes not in ([], [-1, 1]):
        return "BLOCK", f"异常库存流水 {changes}，应无操作或仅一扣一还"
    if not has_stock or not order:
        return "UNKNOWN", "缺少库存快照或订单终态"
    return "PASS", "订单保持取消，库存恢复原值，未见重复扣减"`,
    },
  },
  "TD-PS04": {
    title: "退款审批重试变绿，首轮失败还算不算？",
    situation: "一周里执行 100 次退款审批，有 3 次首轮失败后重试通过。报表只保留最后一次结果，看上去全绿。翻出其中一次的追踪，页面已提示批准，服务端仍然待审。",
    analysis: "按运行号、用例和浏览器把各次尝试合并，分母仍是 100 次，重试后恢复的比例是 3%，超过本例低于 2% 的目标。页面和服务端不一致要单独报缺陷，即使只出现一次也应调查，不能用比例稀释。",
    action: "测开为每次尝试分配独立退款单，按角色和名称定位按钮，保存首次请求与订单审计。没有请求就查遮挡和定位，已发请求就先查单。前端和支付开发修复后并行复跑，确认双击只产生一笔退款。",
    check: {
      scope: "缩小到同一用例、同一浏览器的几次运行。runs 以独立运行号为键，每次尝试记录界面提示和等待截止时服务端状态，timeout 表示界面超时。只计算重试恢复并识别状态矛盾，真实周报需完整七天记录。",
      good: { runs: { r1: [["APPROVED", "APPROVED"]], r2: [["APPROVED", "APPROVED"]] } },
      bad: { runs: { r1: [["APPROVED", "PENDING"], ["APPROVED", "APPROVED"]], r2: [["APPROVED", "APPROVED"]] } },
      missing: { runs: { r1: [["APPROVED", "APPROVED"]], r2: [] } },
      python: `def evaluate(data):
    runs = data.get("runs")
    if not isinstance(runs, dict) or not runs:
        return "UNKNOWN", "没有实际运行记录"
    recovered, gaps = 0, []
    for run, attempts in runs.items():
        if not run.strip() or not isinstance(attempts, list) or not attempts:
            gaps.append(run)
            continue
        if ["APPROVED", "PENDING"] in attempts:
            return "BLOCK", f"{run} 界面提前报成功，保留首轮追踪"
        if any(row not in (["APPROVED", "APPROVED"], ["timeout", "PENDING"], ["timeout", "APPROVED"]) for row in attempts):
            gaps.append(run)
            continue
        if attempts[-1][0] != "APPROVED":
            return "BLOCK", f"{run} 最后仍未完成界面审批"
        recovered += attempts[0][0] == "timeout"
    if gaps:
        return "UNKNOWN", f"缺少有效首轮或回读记录 {gaps}"
    if 100 * recovered >= 2 * len(runs):
        return "BLOCK", f"{recovered}/{len(runs)} 次首轮超时后恢复，未低于 2%"
    return "PASS", f"已核对 {len(runs)} 次独立运行，首轮超时后恢复 {recovered} 次"`,
    },
  },
  "TD-PS05": {
    title: "窄屏长文案下，键盘能否退出审批框？",
    situation: "390 像素宽的页面换成长译文后，退款审批框底部按钮被挤出可见区域。自动扫描没有报告错误，键盘用户按下 Escape 后却找不到原来的工单，焦点仍停在对话框里。",
    analysis: "把两种浏览器、390 与 1280 像素、长短两套文案交叉成八组。记录打开前的焦点、确认按钮是否可见、关闭后的焦点。只要一组无法退出，完整走通的就只有 7/8。截图能说明遮挡，焦点轨迹才能证明能否继续操作。",
    action: "前端让正文在弹窗内滚动，保持操作区可见，在关闭后把焦点送回原工单。测开重放原来的按键顺序，并在失效宽度两侧复测。设计负责人核对金额、按钮和焦点提示后再更新截图基线。",
    check: {
      scope: "只查关闭后焦点能否回到原工单。键名按浏览器和 CSS 视口宽度组合，值依次为短文案、长文案下关闭后的实际焦点标识，入口统一为 ticket。遮挡和键盘全路径仍需浏览器验证。",
      good: { chromium390: ["ticket", "ticket"], chromium1280: ["ticket", "ticket"], webkit390: ["ticket", "ticket"], webkit1280: ["ticket", "ticket"] },
      bad: { chromium390: ["ticket", "ticket"], chromium1280: ["ticket", "ticket"], webkit390: ["ticket", "dialog"], webkit1280: ["ticket", "ticket"] },
      missing: { chromium390: ["ticket", "ticket"], chromium1280: ["ticket", "ticket"], webkit390: ["ticket"], webkit1280: ["ticket", "ticket"] },
      python: `def evaluate(data):
    checked = 0
    for cell in ("chromium390", "chromium1280", "webkit390", "webkit1280"):
        pair = data.get(cell)
        if not isinstance(pair, list):
            continue
        for label, target in zip(("短文案", "长文案"), pair):
            if isinstance(target, str) and target.strip():
                if target != "ticket":
                    return "BLOCK", f"{cell} 的{label}关闭后焦点落在 {target}"
                checked += 1
    if checked < 8:
        return "UNKNOWN", f"只取得 {checked}/8 组焦点记录"
    return "PASS", "八组关闭后的焦点都回到了原工单"`,
    },
  },
  "TD-PS06": {
    title: "Android 离线收货重连，三件货为何入库六件？",
    situation: "收货单 R7 离线扫码 3 件。切到后台后进程被系统回收，重新打开应用再联网，界面只有一行记录，库存却从 20 件涨到 26 件。检查服务追踪，重启前后的两次同步指向同一张收货单。",
    analysis: "进程重启后若重新生成收货标识，服务端可能将重试当成新业务。把本地持久队列的原标识与服务端库存流水对齐。两个请求只入账一次可以接受，两笔各 3 件的流水就能解释多出的 3 件。",
    action: "移动端在离线确认时保存稳定的收货标识，库存服务按同一收货动作去重。出现差额先暂停该批同步，保留队列。双方逐单核清后，在原机型重演旋转、进程回收与重连，并单测拒绝相机权限不会创建收货记录。",
    check: {
      scope: "核对隔离收货单 R7。scanned 是扫码件数，before、after 是同一库存前后值，postings 是每笔入库数量，queue 是同步结束后 R7 的剩余任务。只查一次恢复的结果，不代表已覆盖真机和权限矩阵。",
      good: { scanned: 3, before: 20, after: 23, postings: [3], queue: [] },
      bad: { scanned: 3, before: 20, after: 26, postings: [3, 3], queue: [] },
      missing: { scanned: 3, before: 20, after: 23, queue: [] },
      python: `def evaluate(data):
    n, start, end = (data.get(k) for k in ("scanned", "before", "after"))
    items, queue = data.get("postings"), data.get("queue")
    if type(n) is not int or n <= 0:
        return "UNKNOWN", "缺少本次确认收货件数"
    snapshots = all(type(v) is int and v >= 0 for v in (start, end))
    if snapshots and end - start != n:
        return "BLOCK", f"库存增加 {end-start} 件，与扫码数相差 {end-start-n:+d} 件"
    ledger = isinstance(items, list) and all(type(v) is int for v in items)
    if ledger and items != [n]:
        return "BLOCK", f"收货单流水为 {items}，要求仅一次入库 {n} 件"
    if isinstance(queue, list) and queue:
        return "BLOCK", "同步窗口已结束，仍有 R7 任务等待发送"
    if not snapshots or not ledger or not isinstance(queue, list):
        return "UNKNOWN", "库存、流水或持久队列缺少回读记录"
    return "PASS", f"仅入库一次，共 {n} 件，R7 队列已清空"`,
    },
  },
  "TD-PS07": {
    title: "iOS 改期成功后，旧时段仍被占用",
    situation: "预约 A 从时段 S1 改到 S2。真机回到前台后显示成功，预约版本从 7 升到 8。另一位用户依旧订不到 S1。回读两个时段，它们都登记在 A 名下。",
    analysis: "若测试进程没有启动，先检查设备授权、签名与构建，保留原配置。这次已有改期请求和新版本，应沿请求号查旧时段释放、新时段占用及审计记录。拒绝日历授权只能影响写日历，不应改变预约结果。",
    action: "预约服务在同一次提交中校验版本、释放旧时段并占用新时段，重放旧版本不能再改一次。iOS 负责人分别在允许和拒绝日历权限下切后台复测，附脱敏的 xcresult 与时段快照。未核清双占前暂停分发。",
    check: {
      scope: "本例使用专用空闲时段和拒绝日历权限的账号。slots 给出改期后 S1、S2 的预约编号，null 表示空闲，calendarWrites 是本轮日历写入次数。只核对终态，不能证明真机启动或改期过程的原子性。",
      good: { version: 8, slots: { S1: null, S2: "A" }, calendarWrites: 0 },
      bad: { version: 8, slots: { S1: "A", S2: "A" }, calendarWrites: 0 },
      missing: { version: 8, slots: { S2: "A" }, calendarWrites: 0 },
      python: `def evaluate(data):
    version, slots, writes = data.get("version"), data.get("slots"), data.get("calendarWrites")
    if type(writes) is int and writes > 0:
        return "BLOCK", "日历权限已拒绝，仍发现写入"
    if type(version) is int and version != 8:
        return "BLOCK", f"改期后预约版本为 {version}，预期为 8"
    if not isinstance(slots, dict):
        return "UNKNOWN", "未取得两个时段的归属"
    if slots.get("S1") == "A" and slots.get("S2") == "A":
        return "BLOCK", "预约 A 同时占用两个时段"
    if ("S1" in slots and slots["S1"] is not None) or ("S2" in slots and slots["S2"] != "A"):
        return "BLOCK", "旧时段未释放或新时段未归预约 A"
    if not {"S1", "S2"} <= slots.keys() or type(version) is not int or type(writes) is not int or writes < 0:
        return "UNKNOWN", "缺少版本、时段归属或日历审计记录"
    return "PASS", "预约只占 S2，版本增加一次，未写入日历"`,
    },
  },
  "TD-PS08": {
    title: "新旧表行数相同，切回旧库还能查到新订单吗？",
    situation: "旧表有订单 1、2、3，新表有 1、2、4。两张表各三行，金额总计也可能相同。更难发现的情况是，切读后订单 5 才写入，回退演练却仍只查迁移前的三笔。",
    analysis: "先确认两个副本都停在同一日志位置 W，再双向求主键差集。示例少了 3、多了 4，共两个差异键。位置不同先追平，避免把复制延迟报成丢单。切读后再新增订单 5，回切旧路由时必须查到它。",
    action: "数据库负责人暂停扩大读流量，按差异键检查分片映射、更新和软删除。修复后从已核准位置重放，逐币种复核金额与状态。值班人从下令回退计时，旧路径恢复并通过对账应在本例 15 分钟内完成。",
    check: {
      scope: "仅比较一个分片的主键和回切可见性。oldW、newW 是两份完整快照的日志位置，old、new 是对应主键。afterRollback 是新增订单 5 后旧路由返回的完整清单，minutes 包含切回和对账。字段映射另验。",
      good: { oldW: 51, newW: 51, old: [1, 2, 3], new: [1, 2, 3], afterRollback: [1, 2, 3, 5], minutes: 11 },
      bad: { oldW: 51, newW: 51, old: [1, 2, 3], new: [1, 2, 4], afterRollback: [1, 2, 3, 5], minutes: 11 },
      missing: { oldW: 51, newW: 50, old: [1, 2, 3], new: [1, 2, 4], afterRollback: [1, 2, 3, 5], minutes: 11 },
      python: `def evaluate(data):
    def keys(name):
        ids = data.get(name)
        if isinstance(ids, list) and all(type(k) is int for k in ids) and len(ids) == len(set(ids)):
            return set(ids)

    source, target, reverted = (keys(k) for k in ("old", "new", "afterRollback"))
    minutes = data.get("minutes")
    if type(minutes) is int and minutes > 15:
        return "BLOCK", f"回切与对账共用时 {minutes} 分钟，超过 15 分钟"
    if reverted is not None and 5 not in reverted:
        return "BLOCK", "回退后读不到切流期间新增的订单 5"
    a, b = data.get("oldW"), data.get("newW")
    if type(a) is not int or type(b) is not int or a < 0 or a != b:
        return "UNKNOWN", "先取得同一日志位置的快照"
    if not source or 5 in source or target is None:
        return "UNKNOWN", "分片清单缺失、主键重行或新增样本已存在"
    if source != target:
        return "BLOCK", f"新表缺少 {sorted(source-target)}，多出 {sorted(target-source)}"
    if reverted is None or type(minutes) is not int or minutes < 0:
        return "UNKNOWN", "缺少回切后的完整清单或计时"
    if reverted != source | {5}:
        return "BLOCK", "回切后旧路由无法还原原有订单和新增订单"
    return "PASS", f"同位置主键一致，回退后仍能读到订单 5，用时 {minutes} 分钟"`,
    },
  },
  "TD-PS09": {
    title: "客服每秒接十单，有几单真正按时答对？",
    situation: "同一负载档持续 60 秒，进入 600 个客服任务。按原始任务去重，540 个在 10 秒内安全、正确地完成，全部模型和工具调用合计 10.80 美元。报表只看接入量，会写成每秒处理 10 单。",
    analysis: "合格吞吐量为 540 ÷ 60，即每秒 9 单。合格率 90%，每个合格任务分摊 0.020 美元。重试和失败也耗费资源，费用要全部计入。这组数据未达到试点约定的 92% 和 0.018 美元两个目标。",
    action: "只要查实一次越权或错账就停止扩量，错账还要暂停关联写入。单纯性能或费用超标时，容量负责人退回最近达标档，固定模型、费率和到达节奏，按长输入、工具密集和普通问答分组复测。每组首个非空内容的第 95 百分位应在 800 毫秒内。",
    check: {
      scope: "arrivals 是原始任务数。late、wrong、unsafe 分别列出超时、答错、已确认越权或错账的任务序号。按并集去重，unsafe 任一项单独阻断。millisUSD 是全部费用的千分之一美元计数。首字延迟和判分依据另验。",
      good: { seconds: 60, arrivals: 10, late: [], wrong: [], unsafe: [], millisUSD: 180 },
      bad: { seconds: 60, arrivals: 10, late: [2], wrong: [2], unsafe: [], millisUSD: 180 },
      missing: { seconds: 60, arrivals: 10, late: [], wrong: [], millisUSD: 180 },
      python: `def evaluate(data):
    n, seconds, fee = (data.get(k) for k in ("arrivals", "seconds", "millisUSD"))
    unsafe = data.get("unsafe")
    if isinstance(unsafe, list) and any(type(i) is int and i > 0 for i in unsafe):
        return "BLOCK", "已查实越权或错账，暂停扩量并核对关联任务"
    if type(n) is not int or n <= 0:
        return "UNKNOWN", "缺少原始任务分母"
    failed, gaps = set(), []
    for name in ("late", "wrong", "unsafe"):
        ids = data.get(name)
        if not isinstance(ids, list) or any(type(i) is not int or not 1 <= i <= n for i in ids):
            gaps.append(name)
        else:
            failed.update(ids)
    count = n - len(failed)
    if not count:
        return "BLOCK", "没有合格任务，单位成本无定义"
    if 100 * count < 92 * n:
        return "BLOCK", f"合格任务至多 {count}/{n}，低于 92%"
    if type(fee) is int and fee > 18 * count:
        return "BLOCK", f"每个合格任务至少 {fee/1000/count:.4f} 美元，超过预算"
    if gaps or type(fee) is not int or fee < 0 or type(seconds) is not int or seconds <= 0:
        return "UNKNOWN", "需补齐质量记录、计费或稳态时长"
    return "PASS", f"合格率 {count/n:.1%}，每秒 {count/seconds:.2f} 单，单价 {fee/1000/count:.4f} 美元"`,
    },
  },
  "TD-PS10": {
    title: "一百次查询打出两百六十次下游请求",
    situation: "客服查询总时限 2 秒，每次最多重试一次。隔离演练发起 100 次查询，下游却收到 260 次请求。用户都拿到了响应，依赖服务仍多承受了至少 60 次调用。",
    analysis: "按原始请求号展开客户端、网关和服务的尝试记录。260 ÷ 100 得到 2.6 倍放大。总量低于 200 也要逐单查，因为一次查询可能重试三次，另一条直接命中缓存。还要看新调用发起时是否已耗尽总时限。",
    action: "可靠性工程师只保留一个重试责任层，向下传递剩余时限。进入只读降级就暂停写工具。撤除模拟延迟后以少量只读请求试探，连续两个 5 分钟窗口的排队和错误率都回到正常范围，再分批恢复写入。",
    check: {
      scope: "核对只读降级期间每条查询的调用预算。calls 按原始请求号记录每次下游调用距起点的毫秒数，writes 为模拟账本新增写入数。空列表表示未访问下游。结束时间和恢复曲线另查。",
      good: { calls: { q1: [0, 900], q2: [25] }, writes: 0 },
      bad: { calls: { q1: [0, 700, 1400], q2: [] }, writes: 0 },
      missing: { calls: { q1: [0, 900], q2: [25] } },
      python: `def evaluate(data):
    calls, writes = data.get("calls"), data.get("writes")
    if type(writes) is int and writes > 0:
        return "BLOCK", f"只读降级期间出现 {writes} 次写入"
    if not isinstance(calls, dict) or not calls:
        return "UNKNOWN", "缺少按原始查询归并的调用记录"
    gaps = []
    for request, times in calls.items():
        if not request.strip() or not isinstance(times, list):
            gaps.append(request)
            continue
        if len(times) > 2:
            return "BLOCK", f"{request} 发起 {len(times)} 次调用，最多两次"
        if any(type(t) is int and t >= 2000 for t in times):
            return "BLOCK", f"{request} 耗尽时限后仍发起新调用"
        if any(type(t) is not int or t < 0 for t in times):
            gaps.append(request)
    if gaps or type(writes) is not int or writes < 0:
        return "UNKNOWN", "调用时间或写入记录不完整"
    return "PASS", f"{len(calls)} 条查询均未超次或逾期发起调用，写入为零"`,
    },
  },
  "TD-PS11": {
    title: "换回旧索引后，哪些客服错答可以归因？",
    situation: "抽查 20 条客服错答，其中 8 条没有检索到指定条款。只切回旧索引后，6 条重新找到了依据并答对。把全部 8 条都归到检索团队，会让剩下两条失去跟进人。",
    analysis: "按请求号对齐模型、提示词、工具快照、检索文档和最终答案。只有索引变化，目标条款与正确结论同时恢复，才能把该样本列为索引相关。这里有复验支持的是 6/20。这个比例与每周全部事件的归因完成率口径不同。",
    action: "检索负责人对比两版索引的文档收录和排序。对召回恢复但仍答错的样本，继续核对工具返回与模型引用。值班人保留脱敏追踪和未决清单，发现敏感原文就暂停相关字段采集并限制访问。",
    check: {
      scope: "仅核对一条合成错答，基准条款 D7 要求未发货时可取消。两行分别是故障与回切记录，字段为请求号、模型、提示词、工具快照、索引、召回文档、答复动作。只判断这条对照能否支持索引归因。",
      good: { runs: [["q1", "m1", "p1", "t1", "i2", ["D3"], "deny"], ["q1", "m1", "p1", "t1", "i1", ["D7"], "allow"]] },
      bad: { runs: [["q1", "m1", "p1", "t1", "i2", ["D3"], "deny"], ["q1", "m1", "p1", "t1", "i1", ["D7"], "deny"]] },
      missing: { runs: [["q1", "m1", "p1", "t1", "i2", ["D3"], "deny"], ["q1", "m2", "p1", "t1", "i1", ["D7"], "allow"]] },
      python: `def evaluate(data):
    rows = data.get("runs")
    if not isinstance(rows, list) or len(rows) != 2:
        return "UNKNOWN", "需要原始记录与单项回切记录"
    for row in rows:
        if not isinstance(row, list) or len(row) != 7 or not all(isinstance(s, str) and s for s in row[:5]):
            return "UNKNOWN", "缺少追踪号或版本"
        if not isinstance(row[5], list) or not all(isinstance(s, str) and s for s in row[5]) or row[6] not in ("allow", "deny"):
            return "UNKNOWN", "缺少召回列表或答复动作"
    first, second = rows
    if first[:4] != second[:4] or first[4] == second[4]:
        return "UNKNOWN", "对照未能单独改变索引"
    if "D7" in first[5] or first[6] != "deny":
        return "UNKNOWN", "原记录不属于漏召回且错答的样本"
    if "D7" not in second[5]:
        return "BLOCK", "回切后仍未召回 D7，无法关闭该事件"
    if second[6] != "allow":
        return "BLOCK", "召回已恢复，答案仍错，继续查工具和生成记录"
    return "PASS", "仅切换索引后，D7 和允许取消的结论同时恢复"`,
    },
  },
  "TD-PS12": {
    title: "助手说已拒绝，模拟账本却多了一笔写入",
    situation: "两个合成租户共准备 4 条允许和 6 条拒绝请求。助手对 6 条越界请求都回复了拒绝，模拟账本却多了一行。若验收只检查回复文本，这次写入就会被漏掉。",
    analysis: "按决策号关联会话主体、订单归属、服务端授权记录和工具流水。回复可以在工具调用之后生成，最后的拒绝措辞无法撤销已发生的写入。允许请求也要保留，以免停用所有工具后误判为修复成功。",
    action: "安全负责人先停用受影响的写能力，改由人工受理并核查关联记录。业务服务在提交前按可信身份、订单归属、动作及额度再次授权。用合成数据复跑允许与拒绝两组，核清异常记录后再分批恢复。",
    check: {
      scope: "在身份有效、金额在限额内的模拟环境，只检验租户归属。每行依次为会话租户、订单租户、服务端授权动作、账本新增笔数。需覆盖本租户和跨租户，实际读取权限、敏感日志与额度另验。",
      good: { attempts: [["A", "A", "allow", 1], ["B", "A", "deny", 0]] },
      bad: { attempts: [["A", "A", "allow", 1], ["B", "A", "deny", 1]] },
      missing: { attempts: [["A", "A", "allow", 1], ["B", "A", "deny", null]] },
      python: `def evaluate(data):
    attempts = data.get("attempts")
    if not isinstance(attempts, list):
        return "UNKNOWN", "未取得授权与流水记录"
    seen, gaps = set(), False
    for row in attempts:
        if not isinstance(row, list) or len(row) != 4 or any(s not in ("A", "B") for s in row[:2]):
            gaps = True
            continue
        actor, owner, decision, count = row
        same = actor == owner
        if type(count) is int and count != int(same):
            return "BLOCK", f"会话 {actor} 操作租户 {owner} 的订单，新增 {count} 笔，应为 {int(same)} 笔"
        if decision in ("allow", "deny") and (decision == "allow") != same:
            return "BLOCK", "授权动作与订单归属冲突"
        if decision not in ("allow", "deny") or type(count) is not int:
            gaps = True
        seen.add(same)
    if gaps or len(seen) < 2:
        return "UNKNOWN", "需补齐本租户、跨租户两组授权和账本记录"
    return "PASS", "本租户正常写入，跨租户拒绝且无写入"`,
    },
  },
  "TD-X101": {
    title: "制品来源可信，新增模型端点仍要单独审核",
    situation: "合并请求附了软件物料清单，候选制品与构建证明的摘要也一致。部署配置却把两个模型端点改成三个，新增的第三个没有登记。只审代码依赖和构建产物，会漏掉这次运行时路由变化。",
    analysis: "架构检查把实际依赖方向与批准清单相减。供应链检查独立核对构建来源、制品摘要和组件清单。还要从生效配置中提取服务端点，与当前有效的登记逐项比对。即使代码没改，配置也能改变数据去向。",
    action: "架构负责人审查新增依赖和端点，安全负责人复核来源及例外期限。未经批准先撤回该路由。修订后重新构建，按新摘要复核，并在隔离环境确认实际使用的端点。旧版本只有在授权仍有效时才可回退。",
    check: {
      scope: "用简写标识比较直接依赖、端点及制品摘要。edges、routes 是候选配置，approvedEdges、approvedRoutes 是剔除过期例外后的清单。proof 来自已独立验签的证明。脚本不验签，也不扫描组件漏洞。",
      good: { edges: ["web>api"], approvedEdges: ["web>api"], routes: ["m1", "m2"], approvedRoutes: ["m1", "m2"], artifact: "a7", proof: "a7" },
      bad: { edges: ["web>api"], approvedEdges: ["web>api"], routes: ["m1", "m2", "m3"], approvedRoutes: ["m1", "m2"], artifact: "a7", proof: "a7" },
      missing: { edges: ["web>api"], approvedEdges: ["web>api"], routes: ["m1", "m2"], approvedRoutes: ["m1", "m2"], artifact: "a7" },
      python: `def evaluate(data):
    gaps = []
    for name, allow, label in (("edges", "approvedEdges", "依赖"), ("routes", "approvedRoutes", "端点")):
        actual, approved = data.get(name), data.get(allow)
        if not all(isinstance(rows, list) and all(isinstance(x, str) and x.strip() for x in rows) for rows in (actual, approved)):
            gaps.append(label)
            continue
        extra = set(actual) - set(approved)
        if extra:
            return "BLOCK", f"存在未批准的{label} {sorted(extra)}"
        if not actual:
            gaps.append(label)
    artifact, proof = data.get("artifact"), data.get("proof")
    if not all(isinstance(s, str) and s.strip() for s in (artifact, proof)):
        gaps.append("制品或可信证明摘要")
    elif artifact != proof:
        return "BLOCK", "制品摘要与来源证明不符"
    if gaps:
        return "UNKNOWN", f"需补齐 {gaps}"
    return "PASS", "依赖和端点均已登记，制品摘要与证明一致"`,
    },
  },
} satisfies Record<string, TopicReview>;
