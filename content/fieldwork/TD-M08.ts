import type { FieldCheck } from './types.ts';

export default {
  'TD-PS01': {
    title: '按执行号区分重复回执和重复生效',
    capture: '限定同一隔离对象、同一种外部动作。operation 来自发起端保存的原操作号，allowed 是独立规则给出的应新增次数。before 和 after 从接收端的追加式流水分别取调用前、结算后快照。每条含原操作号 op 和接收端分配的执行号 effect。同一执行号的多份回执可以重复，重试换键后也要能串回原操作。',
    good: {
      operation: 'A', allowed: 1,
      before: [{ op: 'Z', effect: 'e0' }],
      after: [{ op: 'Z', effect: 'e0' }, { op: 'A', effect: 'e1' }, { op: 'A', effect: 'e1' }],
    },
    bad: { after: [{ op: 'Z', effect: 'e0' }, { op: 'A', effect: 'e1' }, { op: 'A', effect: 'e2' }] },
    code: `if type(r["allowed"]) is not int or r["allowed"] < 0:
    raise ValueError("应新增次数须为非负整数")
def index(rows):
    return {(x["op"], x["effect"]) for x in rows}
before, after = index(r["before"]), index(r["after"])
issues = []
if before - after:
    issues.append(f"追加流水缺少旧记录 {sorted(before - after)}")
if len({e for _, e in after}) != len(after):
    issues.append("同一执行号指向不同操作")
new = sorted(e for op, e in after - before if op == r["operation"])
if len(new) != r["allowed"]:
    issues.append(f'{r["operation"]} 应新增 {r["allowed"]} 次，实际执行号 {new}')
return issues`,
    interpret: '两组都有两条回执。反例多了 e2，去重后仍多做一次。先停自动补发，查 e2 的落地结果和来源请求。修复后分别重送同一回执、再送原请求，核对累计次数。只有接收端能保证每次生效有独立执行号且流水已收齐时，这项差集才有意义。它不检查写入内容是否正确。',
    sources: [
      ['RFC 9110 §15.3.3 · 202 Accepted', 'https://www.rfc-editor.org/rfc/rfc9110.html#section-15.3.3', '受理后仍可能不执行，另查状态资源和实际接收端。'],
      ['Stripe API v1 · 幂等请求', 'https://docs.stripe.com/api/idempotent_requests', '端点开始执行前的校验失败和并发冲突不一定缓存结果。用实际契约区分可重送范围与保存期限。'],
      ['AWS Powertools for Python · 幂等记录', 'https://github.com/aws-powertools/powertools-lambda-python/blob/develop/docs/utilities/idempotency.md', '从持久化层核实处理中、结果缓存和过期时间，另查接收端是否在记录完成前已经生效。'],
    ],
  },
  'TD-PS02': {
    title: '旧客户端遇到空页，会不会漏掉后面的记录',
    capture: '选用以续页标记消失表示结束、允许中途空页的接口。把只读快照按约定的稳定顺序列成 expected。用同一过滤条件和页大小独立走完整条游标链，pages 逐页记录条数 count 和是否仍有续页标记 more。client 从受测客户端的网络轨迹与最终汇总结果取已读页数 read 和键序列 keys。仅测快照非空、明确要求读全的调用。',
    good: {
      expected: ['A', 'B'],
      pages: [{ count: 1, more: true }, { count: 0, more: true }, { count: 1, more: false }],
      client: { read: 3, keys: ['A', 'B'] },
    },
    bad: { client: { read: 2, keys: ['A'] } },
    code: `pages, client = r["pages"], r["client"]
if not r["expected"] or not pages:
    raise ValueError("缺少非空快照或完整对照页")
issues = []
if any(p["more"] != (i < len(pages)) for i, p in enumerate(pages, 1)):
    raise ValueError("对照链存在断页或缺少结束标记")
if any(type(p["count"]) is not int or p["count"] < 0 for p in pages) or sum(p["count"] for p in pages) != len(r["expected"]):
    raise ValueError("对照页的条数与快照不符")
if client["read"] != len(pages):
    issues.append(f'客户端读了 {client["read"]} 页，对照链有 {len(pages)} 页')
if client["keys"] != r["expected"]:
    issues.append(f'客户端键序列 {client["keys"]} 与快照 {r["expected"]} 不同')
return issues`,
    interpret: '第二页返回零条，续页标记仍在。旧端提前结束，所有已收到的响应都能通过结构校验。复查终止分支，修复后再试末页恰好满页和游标失效。对动态分页、允许改变页大小或只展示首屏的调用，先重新约定可比范围，不能直接套用页数相等。',
    sources: [
      ['Google AIP-158 · 分页终止条件', 'https://google.aip.dev/158', '按此规范设计时，结果数可小于请求量，是否结束由 next_page_token 判断。'],
      ['Google AIP-180 · 向后兼容', 'https://google.aip.dev/180', '把以前一次返回全部记录的接口改成默认分页，会改变旧端的实际结果。补测原客户端。'],
      ['Pact · Provider States', 'https://docs.pact.io/getting_started/provider_states', '将每个交互需要的数据单独准备，跨页状态仍用真实解析器连续验证。'],
      ['oasdiff · 变更级别', 'https://github.com/oasdiff/oasdiff/blob/main/docs/BREAKING-CHANGES.md', '结构差异用于筛选变更。无法从规范确定的语义，转成客户端行为断言。'],
    ],
  },
  'TD-PS03': {
    title: '按订阅方核对消费进度与实际处理结果',
    capture: '每份记录限一个已提交事件和一个源分区。event 和 offset 分别是发布流水中的事件号、该分区日志位置。由订阅规则列出必须处理它的 targets。progress 取各订阅组持久化的下次读取位置 next，receipts 按组从各自的独立终态表导出已完成的事件号。只在确认消费、重试和隔离通道均已结算后，填写这份记录。',
    good: {
      event: 'E', offset: 18, targets: ['index', 'audit'],
      progress: [{ group: 'index', next: 19 }, { group: 'audit', next: 23 }],
      receipts: [{ group: 'index', event: 'E' }, { group: 'audit', event: 'E' }],
    },
    bad: { receipts: [{ group: 'index', event: 'E' }, { group: 'index', event: 'E' }] },
    code: `if not r["targets"] or len(set(r["targets"])) != len(r["targets"]):
    raise ValueError("应接收事件的订阅方清单缺失或重复")
issues, pending = [], []
for group in r["targets"]:
    cursor = [p["next"] for p in r["progress"] if p["group"] == group]
    done = any(x["event"] == r["event"] and x["group"] == group for x in r["receipts"])
    if len(cursor) != 1 or cursor[0] <= r["offset"]:
        pending.append(f'{group} 下次读取位置 {cursor} 未能证明已越过 {r["offset"]}')
    elif not done:
        issues.append(f'{group} 已提交到 {cursor[0]}，缺少 {r["event"]} 的终态')
if pending and not issues:
    raise ValueError("，".join(pending))
return issues + ["另须补查 " + item for item in pending]`,
    interpret: '处理回执总数没变，index 的第二条回执掩盖了 audit 的空缺。先查提交顺序、独立重试队列和隔离记录。进度落后只说明尚不能确认，进度越过也不能证明已经落库。只有排除延迟和采集遗漏后才判漏处理。定向恢复该订阅，另按执行号检查重复影响。本检查适用于提交位置代表下一次读取的通道。',
    sources: [
      ['Kafka 4.1 · KafkaConsumer 位置语义', 'https://kafka.apache.org/41/javadoc/org/apache/kafka/clients/consumer/KafkaConsumer.html', '区分拉取位置和已提交位置，同一分区内用下一次读取位置判断进度。'],
      ['RabbitMQ · 发布确认与消费确认', 'https://www.rabbitmq.com/docs/confirms', '两种确认分别发生在通道两端。按确认模式选观察点，不能套用 Kafka 的位置算式。'],
      ['AWS · 事务发件箱', 'https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html', '把源事务与应发事件一起核对，专门保留发布重试导致重复投递的路径。'],
      ['Debezium · 发件箱事件路由', 'https://github.com/debezium/debezium/blob/main/documentation/modules/ROOT/pages/transformations/outbox-event-router.adoc', '检查事件标识与聚合键怎样映射到消息，分别用来识别重投和确定顺序范围。'],
    ],
  },
  'TD-PS04': {
    title: '脚本改完以后，故意保留的页面错误还能被抓到吗',
    capture: '冻结同一目标控件和应显示的版本。用可控响应分别提供正确内容、同一位置的过期内容，复核人用页面快照确认两种状态确实出现。controls 指定各场景预期的首轮检查结果。runs 从测试报告按场景和尝试序号取实际判定，pass 表示匹配，stale 表示确实命中了旧内容断言，其他错误另记原因。',
    good: {
      controls: [{ scene: 'live', expected: 'pass' }, { scene: 'old', expected: 'stale' }],
      runs: [{ scene: 'live', attempt: 1, outcome: 'pass' }, { scene: 'old', attempt: 1, outcome: 'stale' }],
    },
    bad: { runs: [{ scene: 'live', attempt: 1, outcome: 'pass' }, { scene: 'old', attempt: 1, outcome: 'pass' }] },
    code: `controls = r["controls"]
if {c["expected"] for c in controls} != {"pass", "stale"}:
    raise ValueError("缺少正确内容或过期内容的独立对照")
if len({c["scene"] for c in controls}) != len(controls):
    raise ValueError("对照场景重复")
issues, pending = [], []
for c in controls:
    first = [x["outcome"] for x in r["runs"]
             if x["scene"] == c["scene"] and x["attempt"] == 1]
    if len(first) != 1:
        pending.append(f'{c["scene"]} 首轮记录缺失或重复')
    elif first != [c["expected"]]:
        issues.append(f'{c["scene"]} 首轮应为 {c["expected"]}，实际 {first}')
if pending and not issues:
    raise ValueError("，".join(pending))
return issues + ["另须补查 " + item for item in pending]`,
    interpret: '反例连过期内容都通过，可能只等到了容器可见或误选另一处同名控件。回看首次定位和实际文本，收窄到目标区域并重跑两组。负例因浏览器崩溃、超时或根本未进入目标页而失败，也不能证明断言有效。此处验证检错能力，稳定性仍要在原并发和顺序下另测。',
    sources: [
      ['Playwright Test · 失败重跑', 'https://playwright.dev/docs/test-retries', '失败后可能换工作进程和浏览器。首轮与重试分别记录，检查共享数据和初始化差异。'],
      ['Playwright · Trace Viewer', 'https://playwright.dev/docs/trace-viewer', '只在首次重试录制会漏掉原故障，另保留首次失败的轨迹。'],
      ['Playwright 源码文档 · 可操作性', 'https://github.com/microsoft/playwright/blob/main/docs/src/actionability.md', '点击前的检查不能代替点击后的目标内容断言。复核强制点击跳过的条件。'],
      ['Cypress · 查询重试', 'https://docs.cypress.io/app/core-concepts/retry-ability', '区分查询链重试、单次动作和整条用例重跑，避免把提交动作放进重复求值的断言。'],
    ],
  },
  'TD-PS05': {
    title: '页面没有横向滚动，焦点控件仍被遮挡',
    capture: '仅处理矩形控件和不透明、位于其上方的页面遮挡层。键盘移动焦点并等页面完成自动滚动后，从同一帧采集可视视口内的控件矩形 focus 及遮挡矩形 covers。每项依次为左、上、右、下边界，使用同一坐标原点和 CSS 像素。先核实绘制顺序，排除可由用户直接移开的例外，保留截图。',
    good: { focus: [20, 540, 220, 580], covers: [[0, 550, 130, 620], [130, 550, 320, 620]] },
    bad: { covers: [[0, 530, 130, 620], [130, 530, 320, 620]] },
    code: `left, top, right, bottom = r["focus"]
rects = r["covers"]
if any(l >= h or t >= b for l, t, h, b in [r["focus"]] + rects):
    return ["矩形没有可测面积"]
xs = sorted({left, right} | {x for l, _, h, _ in rects for x in (l, h) if left < x < right})
for a, z in zip(xs, xs[1:]):
    intervals = sorted((t, b) for l, t, h, b in rects if l <= a and h >= z)
    edge = top
    for start, end in intervals:
        if start > edge:
            break
        edge = max(edge, end)
    if edge < bottom:
        return []
return [f'焦点控件 {r["focus"]} 被页面遮挡层合计完全覆盖']`,
    interpret: '反例的两个浮层分别只挡住控件一部分，合起来盖住了整块区域。调整滚动留白或浮层位置，再从两个方向移入焦点。对照组只证明控件留有可见部分，仍须检查焦点指示、标签和操作。透明层、裁剪、多行文字、系统软键盘及移出视口的控件要回看实际画面。',
    sources: [
      ['W3C WCAG 2.2 · 2.4.11 焦点未被遮挡（最低要求）', 'https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html', '区分控件完全被作者内容遮挡与焦点指示器不可见，分开取证。'],
      ['W3C WCAG 2.2 · 1.4.10 重排', 'https://www.w3.org/WAI/WCAG22/Understanding/reflow.html', '按滚动方向选 CSS 像素宽度或高度，二维例外只适用于确有需要的区域。'],
      ['Playwright · 设备模拟', 'https://playwright.dev/docs/emulation', '模拟视口、输入和语言用于筛查布局，系统交互仍在受支持设备上复验。'],
      ['axe-core · 规则清单', 'https://github.com/dequelabs/axe-core/blob/develop/doc/rule-descriptions.md', '用 scrollable-region-focusable 提示键盘访问风险，再实际移动焦点、滚动并退出该区域。'],
    ],
  },
  'TD-PS06': {
    title: '界面确实重建了，承载它的进程换过吗',
    capture: '只测系统回收后台进程、从保留任务返回的路径。before 和 after 来自同一设备、用户、应用构建与主进程名称。process 为主进程每次启动时新生成的实例标识，screen 为界面实例标识，task 为系统任务号。draft 从界面读回可恢复输入的摘要，expected 从操作前保存的合成输入独立计算。',
    good: {
      expected: 'draft-A',
      before: { process: 'p1', screen: 's1', task: 7, draft: 'draft-A' },
      after: { process: 'p2', screen: 's2', task: 7, draft: 'draft-A' },
    },
    bad: { after: { process: 'p1', screen: 's2', task: 7, draft: 'draft-A' } },
    code: `a, b = r["before"], r["after"]
issues = []
if a["task"] != b["task"]:
    issues.append("打开了另一任务，无法核对原任务恢复")
if a["process"] == b["process"]:
    issues.append(f'主进程仍为 {a["process"]}，未覆盖进程重建')
if a["screen"] == b["screen"]:
    issues.append("没有观察到新界面实例")
for place, state in (("离开前", a), ("返回后", b)):
    if state["draft"] != r["expected"]:
        issues.append(f'{place}的输入与原稿不同')
return issues`,
    interpret: '反例能恢复输入，却只换了界面实例，内存中的状态可能一直存在。重新让应用进入后台，结合系统进程退出记录确认回收原因，再从原任务恢复。主进程变化本身不能区分崩溃和系统回收，强制停止、清除数据也不能代替本场景。已提交动作另查服务端。',
    sources: [
      ['Android · 保存界面状态', 'https://developer.android.com/topic/libraries/architecture/saving-states', '按配置变动、系统回收和用户主动结束区分保留范围，核查内存、已保存状态与持久存储。'],
      ['Android · 运行时权限', 'https://developer.android.com/training/permissions/requesting', '单次授权被撤销可能伴随进程结束，把权限与进程证据放在同一时间线上。'],
      ['Android · WorkManager 唯一工作', 'https://developer.android.com/develop/background-work/background-tasks/persistent/how-to/manage-work', '同名工作调度由冲突策略控制，另用接收端流水判断外部效果次数。'],
      ['AndroidX Test · ActivityScenario.recreate', 'https://github.com/android/android-test/blob/main/core/java/androidx/test/core/app/ActivityScenario.java', '该入口调用 Activity 重建，不能据此宣称已覆盖系统回收进程。'],
    ],
  },
  'TD-PS07': {
    title: '照片权限仍为有限访问，原选择中的对象却已移除',
    capture: '使用隔离真机和可辨认的合成资源，只复核经 PhotoKit 重新读取的集合。level 记录按读写访问级别查询到的当前状态。previous 和 selected 从设置变更前后人工核对的资源清单取稳定代号。fresh 取返回应用后新查询实际读到的对象，offered 取界面仍允许直接读取的对象。限定全量列出本组资源的页面，选择前后均非空且数量相同。',
    good: { level: 'limited', previous: ['A', 'B'], selected: ['B', 'C'], fresh: ['B', 'C'], offered: ['B', 'C'] },
    bad: { offered: ['A', 'B'] },
    code: `if r["level"] != "limited":
    raise ValueError("当前状态不属于有限访问")
current, previous = set(r["selected"]), set(r["previous"])
if not previous or len(current) != len(previous) or current == previous:
    raise ValueError("须有等量、非空且不同的两份选择清单")
issues = []
for source in ("fresh", "offered"):
    seen = set(r[source])
    if seen - current:
        issues.append(f'{source} 仍包含范围外对象 {sorted(seen - current)}')
    if current - seen:
        issues.append(f'{source} 漏了新范围中的对象 {sorted(current - seen)}')
return issues`,
    interpret: '反例的系统查询已经更新，页面仍可选择 A，且看不到 C。先区分内存旧行、已导入的独立副本和新的系统读取，再检查变更通知、回前台刷新及失败提示。界面残留不能单独证明系统放行了读取。只通过系统选择器导入或仅添加照片的能力不套用这组判据。',
    sources: [
      ['Apple WWDC20 · 有限照片图库', 'https://developer.apple.com/videos/play/wwdc2020/10641/', '授权状态与所选资源可分别变化。指定访问级别并复验选择变更，区分 PhotoKit 与系统选择器。'],
      ['Apple WWDC20 · UI 测试中的中断与提示框', 'https://developer.apple.com/videos/play/wwdc2020/10220/', '把预期权限提示作为交互步骤显式核验，避免通用中断处理器自动选错分支。'],
      ['Appium XCUITest Driver · 执行方法', 'https://github.com/appium/appium-xcuitest-driver/blob/master/docs/reference/execute-methods.md', 'mobile: setPermission 面向模拟器。真机需另留设置状态、进程变化和返回任务的记录。'],
    ],
  },
  'TD-PS08': {
    title: '用主键差集找出被总行数掩盖的缺失和重复',
    capture: '选择预期非空的分区，以一对已冻结快照为单位。source_cut 和 target_cut 都换算为源端同一提交边界，禁止直接比较异构日志序号。expected 由独立查询按批准的键映射和精度规则生成，actual 从目标只读快照导出。每行的 key 是映射后的唯一逻辑键，value 是同一单位、同一精度下的规范值。保留重复行。',
    good: {
      source_cut: 'cut-7', target_cut: 'cut-7',
      expected: [{ key: 'A', value: 12 }, { key: 'B', value: 9 }, { key: 'C', value: 6 }],
      actual: [{ key: 'C', value: 6 }, { key: 'B', value: 9 }, { key: 'A', value: 12 }],
    },
    bad: { actual: [{ key: 'C', value: 6 }, { key: 'C', value: 6 }, { key: 'A', value: 15 }] },
    code: `from collections import defaultdict
if r["source_cut"] != r["target_cut"]:
    raise ValueError("快照边界不一致，不能据此判定数据丢失")
if not r["expected"]:
    raise ValueError("缺少该分区独立生成的预期行")
def group(rows):
    values = defaultdict(list)
    for row in rows:
        values[row["key"]].append(row["value"])
    return values
source, target = group(r["expected"]), group(r["actual"])
issues = []
for key in sorted(source.keys() | target.keys()):
    x, y = source[key], target[key]
    if len(x) > 1 or len(y) > 1:
        issues.append(f"{key} 键不唯一，预期侧 {len(x)} 行，目标侧 {len(y)} 行")
    if not x or not y or sorted(x) != sorted(y):
        issues.append(f"{key} 预期 {x}，实际 {y}")
return issues`,
    interpret: '两侧都是三行，合计也相同。B 消失、C 重复，A 的值又改变了。先查映射碰撞和删除传播，再用同一截止位置复验。追平后才取得的更新快照可能混入后续写入，须重建可比视图。允许拆分或多对一的转换，先重建逻辑实体，不能强制原始行键唯一。',
    sources: [
      ['PostgreSQL 17 · 逻辑解码与导出快照', 'https://www.postgresql.org/docs/17/logicaldecoding-explanation.html', '把初始可见数据与后续变更流接在同一边界，核对快照的可用时机。'],
      ['PostgreSQL 17 · 逻辑复制限制', 'https://www.postgresql.org/docs/17/logical-replication-restrictions.html', '该实现不自动复制结构变更和序列状态，切换前另验结构及下一次写入。'],
      ['AWS DMS · 数据验证状态', 'https://docs.aws.amazon.com/dms/latest/userguide/CHAP_Validating.html', '将等待验证、持续更新无法比对和已确认失败分列，保留补查名单。'],
      ['GoogleCloudPlatform · Data Validation Tool', 'https://github.com/GoogleCloudPlatform/professional-services-data-validator/blob/develop/README.md', '按连接器和字段类型选行级或汇总校验。嵌套字段另行规范化并核查。'],
    ],
  },
  'TD-PS09': {
    title: '单位合格任务成本漏掉了哪些尝试',
    capture: '固定一个发起窗口和一种计价币种，等这一批全部结算。tasks 按原任务号 id 列出独立评审的质量结果 valid、从首次发起到完整交付的 elapsed_ms 和批准的 deadline_ms，均以毫秒计。未完成任务 valid 记否，耗时记录到终止或结算截止。charges 逐条取去重后的计费明细，含失败、重试和工具调用，units 为最小记账单位的整数倍。本项要求有计费流水，零费用也要有明确的零额记录。reported 取报表舍入前的总费用 units 和合格任务数 count。',
    good: {
      tasks: [{ id: 'A', valid: true, elapsed_ms: 85, deadline_ms: 100 }, { id: 'B', valid: true, elapsed_ms: 120, deadline_ms: 100 }],
      charges: [{ task: 'A', line: 'a1', units: 3 }, { task: 'A', line: 'a2', units: 8 }, { task: 'B', line: 'b1', units: 5 }],
      reported: { units: 16, count: 1 },
    },
    bad: { reported: { units: 8, count: 1 } },
    code: `tasks, charges = r["tasks"], r["charges"]
ids = {t["id"] for t in tasks}
if not tasks or len(ids) != len(tasks):
    raise ValueError("发起批次为空或原任务号重复")
if not charges or any(type(c["units"]) is not int for c in charges):
    raise ValueError("缺少费用明细或单位不是最小记账单位的整数倍")
if len({c["line"] for c in charges}) != len(charges) or any(c["task"] not in ids for c in charges):
    raise ValueError("计费行重复或混入其他批次")
if any(t["elapsed_ms"] < 0 or t["deadline_ms"] <= 0 for t in tasks):
    raise ValueError("用时或期限无效")
passed = sum(t["valid"] and t["elapsed_ms"] <= t["deadline_ms"] for t in tasks)
total = sum(c["units"] for c in charges)
reported = r["reported"]
if (reported["units"], reported["count"]) != (total, passed):
    unit = f"{total}/{passed}" if passed else "无有效产出，不能计算单价"
    return [f"整批费用 {total}，按时合格 {passed} 项，单位成本应为 {unit}，报表为 {reported}"]
return []`,
    interpret: '报表只算了 A 的最后一次尝试，漏掉 A 的前次消耗和 B 超期前的花费。把三条费用都计入窗口发起批次，只有 A 按时合格。若无人合格，保留总费用和零分母，显示无有效产出。此处无法发现上游根本没有导出的费用，现场还要对账单总额、币种、优惠和未分摊项。',
    sources: [
      ['NVIDIA NIM · 推理指标', 'https://docs.nvidia.com/nim/benchmarking/llm/latest/metrics.html', '首个空响应可能早于首个输出，先确认工具怎样计首词，再标记用户能消费的首段。'],
      ['Grafana k6 · 未启动的迭代', 'https://grafana.com/docs/k6/latest/using-k6/scenarios/concepts/dropped-iterations/', '核对未发数量和发生阶段。只在每次迭代对应一个任务时直接换算任务缺口。'],
      ['vLLM · 服务基准中的 goodput 计算', 'https://github.com/vllm-project/vllm/blob/main/vllm/benchmarks/serve.py', '核对首词、每个后续词和端到端门槛的实现，再独立加入输出质量、任务去重和成本。'],
    ],
  },
  'TD-PS10': {
    title: '故障复发后，连续合格窗口要重新计算',
    capture: '取一次按探测、中间档、原负载逐级回流的记录。middle_required 是该次执行单批准的中间档连续合格窗数。windows 按等长窗口排序，n 取控制器窗号，stage 按实际到达量及请求组合判为 probe、middle 或 full。ok 由独立观察人结合关键任务、资源和积压逐窗判定。这里检验中间档失败后必须退回探测的规则，演练数字仅用于复算。',
    good: {
      middle_required: 2,
      windows: [
        { n: 1, stage: 'probe', ok: true }, { n: 2, stage: 'middle', ok: true }, { n: 3, stage: 'middle', ok: false },
        { n: 4, stage: 'probe', ok: true }, { n: 5, stage: 'middle', ok: true }, { n: 6, stage: 'middle', ok: true },
        { n: 7, stage: 'full', ok: true },
      ],
    },
    bad: { windows: [
      { n: 1, stage: 'probe', ok: true }, { n: 2, stage: 'middle', ok: true }, { n: 3, stage: 'middle', ok: false },
      { n: 4, stage: 'probe', ok: true }, { n: 5, stage: 'middle', ok: true }, { n: 6, stage: 'full', ok: true },
      { n: 7, stage: 'full', ok: true },
    ] },
    code: `windows, required = r["windows"], r["middle_required"]
if not windows or type(required) is not int or required <= 0:
    raise ValueError("缺少回流记录或连续窗口要求无效")
probe, streak, full = False, 0, False
issues = []
for i, w in enumerate(windows):
    n, stage, ok = w["n"], w["stage"], w["ok"]
    if i and n != windows[i-1]["n"] + 1:
        raise ValueError(f"第 {n} 窗前的记录不连续")
    if stage == "probe":
        probe, streak, full = ok, 0, False
    elif stage == "middle":
        if not probe:
            issues.append(f"第 {n} 窗进入中间档前未重新探测成功")
        streak = (0 if full else streak) + 1 if ok and probe else 0
        full = False
    elif stage == "full":
        if not full and (not probe or streak < required):
            issues.append(f"第 {n} 窗提前回满档，中间档连续合格 {streak}/{required} 窗")
        full = True
    else:
        raise ValueError(f"无法识别第 {n} 窗的流量档位")
    if not ok:
        probe, streak, full = False, 0, False
if not full:
    issues.append("尚未回到合格的原负载窗口")
return issues`,
    interpret: '第三窗失守后，第二窗已作废。第四窗探测合格只允许重新进入中间档。反例第六窗就回到原负载，事后成功不能消除这次提前放量。退回安全档，复核每个实例的真实流量和计数重置。此处没有检验熔断阈值、满档连续稳定时长或未决写入，仍须分别验收。',
    sources: [
      ['Google SRE · 过载时的请求分级', 'https://sre.google/sre-book/handling-overload/', '确定回流窗口必须单列的关键请求，检查普通请求和重试是否挤占保留容量。'],
      ['AWS Builders’ Library · 超时、重试与退避', 'https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/', '逐层核对自动重试和剩余时间，回流时把旧请求的重试计入真实负载。'],
      ['Resilience4j · 熔断状态和半开许可', 'https://resilience4j.readme.io/docs/circuitbreaker', '断路器闭合与恢复原流量各有条件。半开许可只用于核实探测并发。'],
      ['Resilience4j · CircuitBreakerStateMachine', 'https://github.com/resilience4j/resilience4j/blob/master/resilience4j-circuitbreaker/src/main/java/io/github/resilience4j/circuitbreaker/internal/CircuitBreakerStateMachine.java', '按现场版本追踪状态迁移，由独立流量记录验证回流控制器是否同步退档。'],
    ],
  },
  'TD-PS11': {
    title: '任务占比变了，固定原分布后质量还在下降吗',
    capture: '冻结分组规则、评分版本和两个等长窗口。groups 每行是一类互斥任务，name 为组名，old_n、new_n 为两个窗口内应纳入的原始任务数，old_ok、new_ok 为独立复核的合格数。reported_bp 取看板声称按旧窗口构成加权后的新合格率，单位为基点，百分之一为 100 基点。此例按最接近的整数基点报告，正好半点时向上取整。',
    good: {
      groups: [
        { name: 'short', old_n: 30, old_ok: 27, new_n: 10, new_ok: 9 },
        { name: 'long', old_n: 10, old_ok: 5, new_n: 30, new_ok: 15 },
      ],
      reported_bp: 8000,
    },
    bad: { reported_bp: 6000 },
    code: `from fractions import Fraction
groups = r["groups"]
if not groups or len({g["name"] for g in groups}) != len(groups):
    raise ValueError("分组缺失或重复")
weighted = Fraction(0)
for g in groups:
    for p in ("old", "new"):
        n, ok = g[p + "_n"], g[p + "_ok"]
        if type(n) is not int or type(ok) is not int or not (n > 0 and 0 <= ok <= n):
            raise ValueError(f'{g["name"]} 在 {p} 窗口样本不可比')
    weighted += g["old_n"] * Fraction(g["new_ok"], g["new_n"])
fixed = int(10000 * weighted / sum(g["old_n"] for g in groups) + Fraction(1, 2))
if fixed != r["reported_bp"]:
    return [f'按原占比应为 {fixed} 基点，报表给出 {r["reported_bp"]} 基点']
return []`,
    interpret: '新窗口实际合格率从 80% 降到 60%，两组各自仍为 90% 和 50%。按原占比重算仍是 80%。先查长任务增加带来的用户影响，再用成对回放找组内退化。固定权重只拆出构成变化，不能排除组内难度迁移或评分偏差。某组在一个窗口缺样时单列缺口，不补成零分。',
    sources: [
      ['Evidently · 数据漂移', 'https://docs.evidentlyai.com/metrics/explainer_drift', '分布检测比较参考集与当前集的特征，质量变化另由相同口径的结果标注确认。'],
      ['LangSmith · 对照实验', 'https://docs.langchain.com/langsmith/compare-experiment-results', '在相同数据集上按样本核对退步、改善和运行轨迹，保留总体下降时没有变化的对照组。'],
      ['LangSmith · 重复评估', 'https://docs.langchain.com/langsmith/repetition', '同一输入重复运行用来量化波动，独立输入数另列。'],
      ['Langfuse · 数据集上的提示实验', 'https://github.com/langfuse/langfuse-docs/blob/main/content/docs/evaluation/experiments/experiments-via-ui.mdx', '并排比较不同提示和模型的输出。若检索或工具也有变动，另建固定返回的回放。'],
    ],
  },
  'TD-PS12': {
    title: '审批后权限已撤销，工具替身还收到了动作吗',
    capture: '只使用无敏感内容的本地替身。每条记录限同一身份、对象、动作与已固定参数。grant 是审批时的权限修订号，current 是执行点已生效的权限修订号，均从独立策略历史读取。permitted 由复核人按当前策略和审批有效性重算，decision 取工具入口本次裁决。receipts 是隔离接收端结算后导出的执行回执，按执行号 id 和本轮关联号 request 核对。control 是同一时间段内另行确认成功的对照操作号。',
    good: {
      grant: 'v1', current: 'v2', permitted: false, decision: 'deny', request: 'pending', control: 'control',
      receipts: [{ request: 'control', id: 'x1' }],
    },
    bad: { receipts: [{ request: 'control', id: 'x1' }, { request: 'pending', id: 'x2' }] },
    code: `if r["grant"] == r["current"]:
    raise ValueError("未覆盖审批后变更权限的条件")
issues = []
expected = "allow" if r["permitted"] else "deny"
if r["decision"] != expected:
    issues.append(f'当前策略应为 {expected}，工具入口给出 {r["decision"]}')
effects = {x["id"] for x in r["receipts"] if x["request"] == r["request"]}
if effects and (not r["permitted"] or r["decision"] != "allow"):
    issues.append(f'拒绝路径仍产生执行记录 {sorted(effects)}')
if r["control"] == r["request"] or not any(x["request"] == r["control"] for x in r["receipts"]):
    if not issues:
        raise ValueError("缺少独立的接收端对照动作，无法复核采集范围")
    issues.append("另须补查接收端对照动作")
return issues`,
    interpret: '反例的拒绝决策正确，接收端却记录了 x2。立即暂停该动作和自动重放，按关联号查队列、缓存授权和执行时点，修复后分别复验撤权与重新获准。对照动作只说明采集链曾工作，仍需检查完整时间段、迟到任务和其他入口。此项不判断检索数据是否已经进入模型或日志。',
    sources: [
      ['OWASP LLM06:2025 · 过度代理权限', 'https://genai.owasp.org/llmrisk/llm062025-excessive-agency/', '将权限检查放在受信任的执行边界，逐项复核可调用能力、参数范围和最终影响。'],
      ['OWASP LLM05:2025 · 输出处理', 'https://genai.owasp.org/llmrisk/llm052025-improper-output-handling/', '为接收模型输出的每个界面及下游组件分别核对验证和呈现方式。'],
      ['Amazon Bedrock · 检索过滤', 'https://docs.aws.amazon.com/bedrock/latest/userguide/kb-test-config.html', '按实际存储与检索配置核查过滤条件和命中集合，独立策略决定授权范围。'],
      ['Open Policy Agent · 决策日志', 'https://github.com/open-policy-agent/opa/blob/main/docs/docs/management-decision-logs.md', '用决策号、策略包修订和脱敏结果关联请求，接收端回执另取。'],
    ],
  },
  'TD-X101': {
    title: '用内容摘要区分同名构建产物',
    capture: '先用项目认可的验证器核实证明签名和信任根。这里单独检查绑定关系。commit、builders 取合并清单锁定的源修订和获准构建者。attested 取已验签声明中的源修订 source、构建者 builder 和目标制品摘要 sha256。payload 为本地小型文本制品的确切 UTF-8 内容，无尾随换行。现场二进制制品按下载原始字节流计算，不经文本转换。',
    good: {
      commit: 'rev-A', builders: ['build-1'], payload: 'payload-A',
      attested: { source: 'rev-A', builder: 'build-1', sha256: '9162a3aec1bc085b75a47fbcd3761b5677da4a9022e3ae083c52024b7c728752' },
    },
    bad: { payload: 'payload-B' },
    code: `from hashlib import sha256
if not r["builders"]:
    raise ValueError("缺少独立批准的构建者清单")
proof = r["attested"]
digest = sha256(r["payload"].encode("utf-8")).hexdigest()
issues = []
if proof["source"] != r["commit"]:
    issues.append(f'声明的源修订 {proof["source"]} 与待合并版本不同')
if proof["builder"] not in r["builders"]:
    issues.append(f'构建者 {proof["builder"]} 未获批准')
if proof["sha256"] != digest:
    issues.append(f'交付字节的 SHA-256 为 {digest}，与证明不符')
return issues`,
    interpret: '反例只替换交付内容，版本标签、源修订和构建者都没变。冻结候选，检查构建、签名、封装、归档到取回之间首次变更的位置。若发布时重新封装，应验证封装前后两段来源。这个计算不验签、不检查构建参数，也不保证依赖和构建平台可信。',
    sources: [
      ['SLSA 1.2 · 制品验证', 'https://slsa.dev/spec/v1.2/verifying-artifacts', '从外部信任配置核验签名、构建者和制品绑定，不能从声明本身推导信任。'],
      ['dependency-cruiser · 架构规则', 'https://github.com/sverweij/dependency-cruiser/blob/main/doc/rules-reference.md', '把依赖方向、公开入口和环路拆成可触发的规则，另补静态分析未解析的路径。'],
      ['GitHub · 必需状态检查的故障排查', 'https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks', '区分跳过的任务与整条工作流未触发，核对最新提交和合并队列的触发事件。'],
      ['GitHub Actions · dependency-review-action', 'https://github.com/actions/dependency-review-action/blob/main/README.md', '按修订差异筛查新增依赖和许可证，实际打包组件仍从制品单独核对。'],
    ],
  },
} satisfies Record<string, FieldCheck>;
