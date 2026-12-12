# 测试开发 × AI 质量工程技术方案

客服先回答退款时限，再按用户确认提交退款。支付渠道已经入账，执行进程却没收到回执。队列重投时，哪个服务有权重试？怎么确认只退了一次？上线后发现错账，怎样只停写入、保留查询？

[读项目总方案](docs/TECHNICAL-PLAN.md) · [在线查阅](https://wpowen.github.io/test-development-ai-course/#path) · [打包下载全部方案与脚本](https://wpowen.github.io/test-development-ai-course/technical-plans.zip) · [产品与开源选型](docs/SELECTION-REVIEW.md)

[![退款防重、检索排序与流水线核验，三个 390 像素宽的页面](docs/images/topics-mobile.jpg)](https://wpowen.github.io/test-development-ai-course/#TD-QP02)

[桌面预览 · 沿工具调用记录排查退款上限被读错的原因](docs/images/topics-desktop.jpg)

## 先核对一笔 129 元的退款

在仓库或方案包根目录执行以下命令。只需要 Python 3 标准库。

~~~sh
cd public/examples/refund-review
python3 gate.py plan.json observed.json
~~~

原始记录应返回 `PASS`。把 `observed.json` 复制一份，在副本的 `retry.postings` 数组中再加一条相同记录，保持 `plan.json` 不变。用副本复跑，应返回 `BLOCK` 和 `retry/LEDGER`。若只把原始记录的 `run_id` 改成旧批次，结果应为 `UNKNOWN`，需要重新取证。

## 查一份看似通过的报告

[TD-QP02](https://wpowen.github.io/test-development-ai-course/#TD-QP02) 的三条通过记录都来自旧提交 A。要批准 B，先查当前流水线究竟检出了什么版本，再核对测试报告来自哪次作业。下载整包后，在 `technical-plans/topics/` 目录执行以下命令。

~~~sh
python3 TD-QP02.py --sample bad > case.json
python3 TD-QP02.py case.json
~~~

第二行应返回 `BLOCK`，指出报告来自 A 的 9001/r41，本次应为 B 的 9003/r43。将 `bad` 换成 `good` 再执行两行即可核对正确记录。换成 `missing` 后，程序会提示缺哪项实跑证据。

每个专题都提供独立 Markdown、Python 和三份可修改的输入。可下载[全部专题的判断结果与索引](https://wpowen.github.io/test-development-ai-course/technical-plans/RESULTS.md)。[修改计划与验收标准](docs/REVISION-STANDARD.md)记录了每类问题要如何复核。

## 13 份专项方案

每份正文围绕一次改造，给出设计取舍、关键记录、异常分支和上线条件。点击标题可以在线阅读，页首可下载 Markdown。核对脚本可直接运行，附录保留流程图、工具选型、估算依据和 103 个相关专题。

| 编号 | 方案 |
| --- | --- |
| TD-M00 | [异步退款防重设计与上线验收](https://wpowen.github.io/test-development-ai-course/#TD-M00) |
| TD-M08 | [退款查询迁表与多端一致性验证](https://wpowen.github.io/test-development-ai-course/#TD-M08) |
| TD-M02 | [用已知缺陷检验 AI 生成的测试代码](https://wpowen.github.io/test-development-ai-course/#TD-M02) |
| TD-M03 | [RAG 漏答定位与检索链路改造](https://wpowen.github.io/test-development-ai-course/#TD-M03) |
| TD-M01 | [客服模型升级的请求回放与版本核对](https://wpowen.github.io/test-development-ai-course/#TD-M01) |
| TD-M06 | [模型采购前的基准评测与差异分析](https://wpowen.github.io/test-development-ai-course/#TD-M06) |
| TD-M09 | [模型网关的流式响应验收与高峰限流](https://wpowen.github.io/test-development-ai-course/#TD-M09) |
| TD-M04 | [Agent 退款工具的防重与断点恢复](https://wpowen.github.io/test-development-ai-course/#TD-M04) |
| TD-M12 | [Agent 的自动评分、操作审计与人工接管](https://wpowen.github.io/test-development-ai-course/#TD-M12) |
| TD-M11 | [客服 Agent 混合负载的容量核定与故障隔离](https://wpowen.github.io/test-development-ai-course/#TD-M11) |
| TD-M05 | [退款助手的发布门禁与灰度回滚](https://wpowen.github.io/test-development-ai-course/#TD-M05) |
| TD-M07 | [从需求变更到合并审批的版本校验](https://wpowen.github.io/test-development-ai-course/#TD-M07) |
| TD-M10 | [AI 辅助测试的工时、成本与漏检评估](https://wpowen.github.io/test-development-ai-course/#TD-M10) |

示例中的金额、时限、流量和结果均用于复算。正式上线前需自行确认业务规则、数据权限、基线和停止条件。模拟结果不能证明企业接入或生产效果。

## 本地运行

需要 Node.js 22.13 或更高版本和 npm，建议使用 Node.js 24。运行核对程序与完整站点检查还需要 Python 3，已在本机 Python 3.9.6 验证。

```bash
git clone https://github.com/wpowen/test-development-ai-course.git
cd test-development-ai-course
npm ci
npm run dev
```

打开终端显示的本地地址。以下命令可以导出与在线站点一致的静态版。

```bash
npm run export:static
python3 -m http.server 8080 --directory dist-github-pages
```

然后打开 [本地方案目录](http://localhost:8080/#path)。请通过 HTTP 服务预览，页面会按需加载方案和专题。

## 开发与内容维护

- [SVG 图片维护](scripts/visuals/README.md)　126 个图形资源的正文绑定、生成与渲染检查。[图稿设计与发布记录](docs/svg-redesign-2026-12-02/DELIVERY.md)。
- [维护说明](docs/MAINTAINING.md)　目录结构、公开仓库检查、完整工程验证与发布方式。
- [报告问题或提出改进](https://github.com/wpowen/test-development-ai-course/issues)　请附方案或专题编号、问题描述，以及涉及实验时的复现步骤。

技术方案在 `content/solutions/` 维护，评审附录来自 `content/rfc-blueprints/`。103 个专题的正文和脚本在 `content/topic-reviews/`。原始演示的基础数据保存在 `content/modules/`，由外部工程生成。修改前请阅读维护说明。
