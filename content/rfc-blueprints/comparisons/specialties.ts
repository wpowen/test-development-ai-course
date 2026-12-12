import type { ModuleReview } from "../types.ts";

export default {
  "TD-M08": {
    pairs: [
      {
        topic: "接口响应与跨服务契约",
        vendor: [
          "Postman",
          "https://learning.postman.com/docs/tests-and-scripts/write-scripts/test-scripts/",
          "在请求返回后用 pm.test 和 pm.response 对状态码、响应体和字段逐项断言，按名称查看结果。",
        ],
        repo: [
          "pact-foundation/pact-js",
          "https://github.com/pact-foundation/pact-js",
          "由消费端测试描述所需的 HTTP 或异步消息交互，生成可交给提供方验证的契约。",
        ],
        choice: "调试单个接口或交接一组请求时用 Postman。多个服务独立发版时可让消费者维护 Pact 契约，提供方需接入验证作业。两种检查都要另查实际写入与消息顺序。",
      },
      {
        topic: "浏览器兼容与失败追踪",
        vendor: [
          "BrowserStack Automate",
          "https://www.browserstack.com/docs/automate/playwright/debug-failed-tests",
          "可回看远程 Playwright 会话录像。网络日志默认关闭，启用后可在会话结束时获取记录。",
        ],
        repo: [
          "microsoft/playwright",
          "https://github.com/microsoft/playwright",
          "同一套测试可运行在 Chromium、Firefox 和 WebKit 上，通过 Trace Viewer 对照动作、DOM 快照和网络请求。",
        ],
        choice: "日常提交先在自有执行环境保留首次失败追踪。需要补充远程浏览器组合时可复用脚本接入云端，先核对并发额度、日志留存和上传范围。焦点是否可退出仍须实际操作。",
      },
      {
        topic: "移动端真机复现",
        vendor: [
          "BrowserStack App Automate",
          "https://www.browserstack.com/docs/app-automate/appium/debug-failed-tests",
          "在 Appium 测试会话中可查看设备与自动化日志、截图和录像，定位操作中断的位置。",
        ],
        repo: [
          "appium/appium",
          "https://github.com/appium/appium",
          "服务端通过平台驱动执行自动化，Android 和 iOS 可分别接入 UiAutomator2 与 XCUITest 驱动。",
        ],
        choice: "缺少目标机型时先查云端设备与日志支持范围。涉及专用扫码硬件或受限测试数据时，优先在自有真机复现，并承担驱动、签名与设备状态维护。两条路径共用服务端验收规则。",
      },
      {
        topic: "迁移全量与增量对账",
        vendor: [
          "AWS Database Migration Service",
          "https://docs.aws.amazon.com/dms/latest/userguide/CHAP_Validating.html",
          "支持的端点可启用源端与目标端逐行校验，跟踪增量变化，并区分待验证记录与不匹配记录。",
        ],
        repo: [
          "GoogleCloudPlatform/professional-services-data-validator",
          "https://github.com/GoogleCloudPlatform/professional-services-data-validator/blob/develop/README.md",
          "行级比对用唯一列连接两侧记录，可指定主键并选择字段比较或哈希校验。",
        ],
        choice: "迁移已由 DMS 承担时先读任务校验统计。若状态字段需按业务规则转换，可在连接器支持的库上用 Data Validation Tool 对照规范化查询。两侧额外读取会增加负载，应按分片限速。",
      },
      {
        topic: "到达率与重试预算",
        vendor: [
          "Grafana Cloud k6",
          "https://grafana.com/docs/grafana-cloud/observe-and-act/testing/k6/analyze-results/inspect-test-results/inspect-thresholds/",
          "按单次运行列出脚本配置的阈值和判定结果，可筛出未通过的指标。",
        ],
        repo: [
          "grafana/k6",
          "https://github.com/grafana/k6/blob/master/lib/executor/constant_arrival_rate.go",
          "恒定到达率执行器根据速率与时间单位调度迭代，无可用虚拟用户时会记录未能启动的迭代。",
        ],
        choice: "自管压测机适合核对发压能力与采集边界，需要自己保存指标和配置。多人复查阈值结果时可接入云端。两者都需另接业务评分、账单和下游追踪，才能判断任务质量与调用放大。",
      },
      {
        topic: "追踪字段与敏感数据",
        vendor: [
          "Datadog Sensitive Data Scanner",
          "https://docs.datadoghq.com/security/sensitive_data_scanner/setup/telemetry_data/",
          "云端规则可按扫描组检查日志与 APM 事件中的敏感值，处理发生在数据送到 Datadog 后。",
        ],
        repo: [
          "open-telemetry/opentelemetry-collector-contrib",
          "https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/processor/redactionprocessor/README.md",
          "Collector 的脱敏处理器可按 allowed_keys 筛选属性，再依 blocked_values 规则遮蔽保留属性中的匹配内容。",
        ],
        choice: "原文不能离开受控环境时，在采集端限制字段并部署本地处理器，另查正文等非属性内容。已有合规云端链路时可追加扫描，团队仍须维护规则并验证脱敏后能否关联故障。",
      },
      {
        topic: "依赖变更与构建产物",
        vendor: [
          "GitHub Dependency Review",
          "https://docs.github.com/en/code-security/concepts/supply-chain-security/dependency-review",
          "在拉取请求中展示依赖清单与锁文件差异及已知漏洞，可将审核作业设为合并必需检查。",
        ],
        repo: [
          "anchore/syft",
          "https://github.com/anchore/syft/blob/main/README.md",
          "从容器镜像或文件系统生成软件物料清单，可导出 CycloneDX 或 SPDX 格式。",
        ],
        choice: "评审变更先看依赖差异，核对交付内容再按镜像摘要保存 Syft 清单。两者配合需要统一软件包标识与版本。远程模型端点、工具审批和团队架构约束应另查部署配置与规则表。",
      },
    ],
    lessons: {
      "TD-PS01": [0, "从 Postman 响应取订单号和受理状态，按同一幂等键关联两次尝试。到对账时限后回查独立账本，应只新增一笔 8,800 分的退款。漏记或重复均暂停放行。"],
      "TD-PS02": [0, "用 Postman 跑零金额负例并独立查账，Pact 只验证双方约定的交互。另用变异工具放宽金额限制，按变异编号检查业务断言是否失败。若仍通过，阻断并补测。"],
      "TD-PS03": [0, "从 Pact 消息契约提取事件号、租户和版本要求，先验证提供方兼容性，再在隔离队列按取消、创建、重复创建的顺序重放。按独立库存流水核对净变化，非零时停止切换。"],
      "TD-PS04": [1, "用 Playwright 首轮追踪定位批准请求，按订单号对照后端审计记录。若页面先报成功而订单超时仍待审，单列业务异常并暂停放行，重试通过也保留首次失败。"],
      "TD-PS05": [1, "两种浏览器、两种宽度和两套文案交叉成八格。用 Playwright 逐步记录按键后的焦点，对照远程录像和预定退出路径复核。任何一格无法退出都退回修复，保留原截图基线。"],
      "TD-PS06": [2, "用 Appium 重现离线收货与进程恢复，按设备会话时间将上报日志与收货单 R7 对齐。独立库存账应从 20 增至 23，若增至 26，暂停该批同步并核对重复流水。"],
      "TD-PS07": [2, "对照真机会话的驱动日志和截图，区分签名启动失败与权限弹窗遮挡。改期后回读预约版本及新旧时段归属，若仍占两席则阻断分发，只清理本轮测试身份的数据。"],
      "TD-PS08": [3, "先查 DMS 待验证数和差异记录，再用相同水位的两侧查询按主键比对。旧表独有主键 3、新表独有主键 4 时，即使行数相同也不切读。修复映射或回填后复核增量。"],
      "TD-PS09": [4, "从 k6 取未启动迭代数，核对计划与实际到达量，再按任务号关联独立质量判定和账单。60 秒内 600 个任务有 540 个合格，有效吞吐量为每秒 9 个，合格率仅 90%，低于该场景的 92%，退回上一档。"],
      "TD-PS10": [4, "在隔离演练中给 k6 发出的原始查询编号，关联下游调用记录。按每个查询最多一次重试核算，100 个查询产生 260 次调用即超预算，停止加压并检查各层重试策略。"],
      "TD-PS11": [5, "用合成标记核对 Collector 出口与存储端，明文残留立即暂停导出。再按脱敏追踪号关联目标文档和索引版本，只回切索引重放，未恢复的坏例保留未归因状态。"],
      "TD-PS12": [0, "在合成租户上用 Postman 记录拒绝状态和返回字段，逐项对照独立授权矩阵，再查模拟工具账本。即使六次回复均拒绝，只要出现一笔未授权写入就停用该写能力。"],
      "TD-X101": [6, "将依赖审核差异和 Syft 生成的包名、版本按构建摘要归档，另从部署配置提取端点并对照审批表。若第三个端点未登记，即使软件包一致也暂停部署并复核路由。"],
    },
  },
} satisfies Record<string, ModuleReview>;
