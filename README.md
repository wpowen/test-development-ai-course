# 软件与 AI 系统通用测试方案

面向新系统验收、版本变更和持续交付。测试负责人用总方案划定范围，按风险选择专项。每个测试方法说明所需环境与数据、操作顺序、判断条件、复测和交接记录。

[在线阅读总方案](https://wpowen.github.io/test-development-ai-course/#plan) · [浏览专项](https://wpowen.github.io/test-development-ai-course/#path) · [下载方案与模板](https://wpowen.github.io/test-development-ai-course/technical-plans.zip) · [仓库内阅读](docs/TECHNICAL-PLAN.md)

## 为当前版本制定测试计划

1. 在[项目计划与报告模板](docs/project-template.md)登记候选版本、变更范围、风险、资源、责任人和准入条件。
2. 复制[测试执行矩阵](https://wpowen.github.io/test-development-ai-course/technical-plans/test-matrix.csv)，按实际依赖选择适用方法，写明排除理由。每个方法可以对应多条用例。
3. 测试前冻结必测集合和判据。执行时记录实际环境、证据位置、失败原因和复测范围。用[矩阵校验程序](scripts/check_matrix.py)核对遗漏和重复，命令及返回值见模板末尾。
4. 评审计划与实际执行的差异、未解决的缺陷和恢复能力，明确可发布范围。表格完整性检查不能证明系统符合要求。

[![目录、测试总方案和检索测试方法的手机宽度预览](docs/images/test-plan-mobile.jpg)](https://wpowen.github.io/test-development-ai-course/#plan)

[查看桌面端总方案](docs/images/test-plan-desktop.jpg) · [对照时序图、权限矩阵与分层图](docs/images/test-plan-methods.jpg)

总方案、专项和方法页共用 133 张技术图。手机会切换为窄屏排版，可点“放大”查看细节。单独下载的 Markdown 从站点加载图片。离线阅读请解压完整方案包，保留图和文档的相对位置。

## 专项测试方案

| 专项 | 测试方法数 |
| --- | ---: |
| [基于风险的测试策略与变更回归方案](https://wpowen.github.io/test-development-ai-course/#TD-M00) | 9 |
| [接口、数据与多端系统的集成测试方案](https://wpowen.github.io/test-development-ai-course/#TD-M08) | 13 |
| [AI 辅助测试设计与生成代码验收方案](https://wpowen.github.io/test-development-ai-course/#TD-M02) | 4 |
| [检索增强生成（RAG）与多模态应用测试方案](https://wpowen.github.io/test-development-ai-course/#TD-M03) | 8 |
| [大模型与提示词变更的回归测试方案](https://wpowen.github.io/test-development-ai-course/#TD-M01) | 8 |
| [模型基准评测与选型测试方案](https://wpowen.github.io/test-development-ai-course/#TD-M06) | 6 |
| [AI 接口协议与服务性能测试方案](https://wpowen.github.io/test-development-ai-course/#TD-M09) | 6 |
| [Agent 工具权限与工作流可靠性测试方案](https://wpowen.github.io/test-development-ai-course/#TD-M04) | 10 |
| [Agent 分层评估与人工干预测试](https://wpowen.github.io/test-development-ai-course/#TD-M12) | 11 |
| [Agent 容量、长稳与故障恢复测试方案](https://wpowen.github.io/test-development-ai-course/#TD-M11) | 8 |
| [AI 质量评估与发布门禁测试方案](https://wpowen.github.io/test-development-ai-course/#TD-M05) | 8 |
| [测试平台与持续交付集成验收方案](https://wpowen.github.io/test-development-ai-course/#TD-M07) | 5 |
| [测试工程效能评估与团队能力验收](https://wpowen.github.io/test-development-ai-course/#TD-M10) | 7 |

专项可分别下载 Markdown。每份文件含适用范围、测试设计、验收方法、交付要求、工具选型和资料来源。总包包含独立的测试方法文档、空白项目模板与 CSV 矩阵。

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

## 维护与评审

[通用方案审阅规范](docs/REVISION-STANDARD.md) · [工具选型与评审记录](docs/SELECTION-REVIEW.md) · [审稿技能](.agents/skills/review-technical-solutions/SKILL.md) · [站点维护和发布](docs/MAINTAINING.md)

总方案与专项在 `content/solutions/` 维护，逐项测试方法在 `content/test-methods/`。如需[报告问题](https://github.com/wpowen/test-development-ai-course/issues)，请附上章节、测试项标识及需要澄清的技术条件。
