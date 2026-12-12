# 测试开发 × AI

取消订单的接口返回了 202，退款到账了吗？模型漏答了一条规定，问题出在检索还是回答生成？这套课从这些问题讲起。你会用模拟数据复现故障，核对原始记录，再把能发现问题的检查写进测试计划。

**[在线阅读](https://wpowen.github.io/test-development-ai-course/#path)** · **[从第一课开始](https://wpowen.github.io/test-development-ai-course/#TD-F01)** · **[查阅术语表](https://wpowen.github.io/test-development-ai-course/#glossary)**

## 技术方案与复验

[打开技术方案评审与实施手册](docs/TECHNICAL-PLAN.md) · [产品与开源选型评审](docs/SELECTION-REVIEW.md) · [运行退款核对样例](public/examples/refund-review/)

在任意一课点「下载模块方案」，就能拿到可编辑的 Markdown 文件。第 2 节讲分工和工具选型，第 5 节按课号列出命令、预期结果和故障处理方法，第 6 节是项目复核表。验收自己的系统前，先根据实际测试结果和业务风险确定阈值。

本地导出后，13 份方案位于 `dist-github-pages/technical-plans/`。

## 先看看课程

共 **13 个模块、103 节课**。点击截图可以直接打开相应页面。

### 选择起点

第一次接手发布评审，可以先看[谁来确认退款结果](https://wpowen.github.io/test-development-ai-course/#TD-F01)。排查知识库问答，可以直接看[检索漏掉了哪份文档](https://wpowen.github.io/test-development-ai-course/#TD-T10)。

[![课程总览：课程介绍、学习建议与模块入口](docs/images/course-overview.png)](https://wpowen.github.io/test-development-ai-course/#path)

[打开课程总览 →](https://wpowen.github.io/test-development-ai-course/#path)

### 跑一次实验

打开第一课，运行实验命令。正常、故障、修复三轮的退出码应分别为 0、1、0。第二轮报错时，打开报告，查找 `human_release_owner`，确认测试发现了发布责任人缺失。

[![首课阅读器：课程目录、学习目标、架构图与本页导航](docs/images/course-reader.png)](https://wpowen.github.io/test-development-ai-course/#TD-F01)

[阅读第一课 →](https://wpowen.github.io/test-development-ai-course/#TD-F01) · [浏览实验资料](public/materials/)

### 查术语

术语表收录 342 个词条，可按关键词和分类查找。45 个核心术语附有原理、例子、常见误区和来源。点词条下方的课号可以回到使用这个词的地方。

[![术语表：术语搜索、分类筛选与解释](docs/images/course-glossary.png)](https://wpowen.github.io/test-development-ai-course/#glossary)

[打开术语表 →](https://wpowen.github.io/test-development-ai-course/#glossary)

## 能学到什么

点击模块名称，可查看流程图、技术方案和课程目录。

| 模块 | 课数 | 学习内容 |
| --- | ---: | --- |
| [完整测试生命周期](https://wpowen.github.io/test-development-ai-course/#TD-M00) | 9 | 需求依据、风险、测试设计、自动化、执行与发布 |
| [传统测试专项](https://wpowen.github.io/test-development-ai-course/#TD-M08) | 13 | 接口、Web / 移动端、数据、安全、可靠性与可观测性 |
| [大模型与 AI 系统基础](https://wpowen.github.io/test-development-ai-course/#TD-M01) | 8 | 模型运行、Token、上下文、RAG、工具与 Agent |
| [AI 帮你做传统测试](https://wpowen.github.io/test-development-ai-course/#TD-M02) | 4 | 生成用例与代码、检查预期结果、验证缺陷检测力 |
| [AI 接口、性能与可靠性](https://wpowen.github.io/test-development-ai-course/#TD-M09) | 6 | 流式响应、结构化输出、延迟、吞吐、重试与降级 |
| [测试 LLM 和 RAG](https://wpowen.github.io/test-development-ai-course/#TD-M03) | 8 | 评测数据、检索质量、回答质量与自动评分 |
| [测试 Agent、Worker 与 Workflow](https://wpowen.github.io/test-development-ai-course/#TD-M04) | 10 | 执行轨迹、状态、权限、工具调用与多 Agent 协作 |
| [建设 AI 质量系统](https://wpowen.github.io/test-development-ai-course/#TD-M05) | 8 | CI 门禁、版本记录、线上回归与回滚决策 |
| [Benchmark 与分数工程](https://wpowen.github.io/test-development-ai-course/#TD-M06) | 6 | 数据集、评分方法、统计区间、污染与分数复现 |
| [专业专题与 Capstone](https://wpowen.github.io/test-development-ai-course/#TD-M07) | 5 | 需求系统、流水线、测试环境与综合质量报告 |
| [职业演进](https://wpowen.github.io/test-development-ai-course/#TD-M10) | 7 | 能力自评、岗位方向、90 天计划与作品集 |
| [Agent 性能与稳定性工程](https://wpowen.github.io/test-development-ai-course/#TD-M11) | 8 | 工作负载、Trace、容量、长稳、SLO 与故障处置 |
| [Agent 测试架构](https://wpowen.github.io/test-development-ai-course/#TD-M12) | 11 | 评估器、轨迹、交接、人工接管、安全与业务治理 |

## 怎么使用

1. **查找课程**　手机上先点「目录」，搜索需求、RAG、TTFT 或 Agent，也可以按阅读任务筛选。
2. **运行实验**　点「在页面运行」。首次加载 Python 需要联网。想在本地复测，可以展开课末的「本课资料」，下载实验包并按 README 操作。
3. **试用提示词**　点「打开完整 Prompt」，先看本课练习和模拟输入。要核对原始模板、输出格式或评测规则，可以切换标签。练习内容由你选择是否复制到获准使用的模型。
4. **保存进度**　对照检查项完成练习后，点「标记本课完成」。进度只保存在当前浏览器。

课程使用模拟数据复现故障。真实模型的表现、企业系统集成和生产收益仍需在项目中验证，课程也尚未完成独立的从业者评审。

## 本地运行

需要 Node.js 22.13 或更高版本和 npm，建议使用 Node.js 24。运行随课实验与完整站点检查还需要 Python 3，已在本机 Python 3.9.6 验证。

```bash
git clone https://github.com/wpowen/test-development-ai-course.git
cd test-development-ai-course
npm ci
npm run dev
```

打开终端显示的本地地址。以下命令可以导出与在线学习站一致的静态版。

```bash
npm run export:static
python3 -m http.server 8080 --directory dist-github-pages
```

然后打开 [本地课程总览](http://localhost:8080/#path)。请通过 HTTP 服务预览，页面会按需加载课程数据。

## 开发与内容维护

- [SVG 图片维护](scripts/visuals/README.md)：126 个图形资源的正文绑定、生成与渲染检查。[新版课程图设计与发布记录](docs/svg-redesign-2026-12-02/DELIVERY.md)。
- [维护说明](docs/MAINTAINING.md)：目录结构、公开仓库检查、完整工程验证与发布方式。
- [报告问题或提出改进](https://github.com/wpowen/test-development-ai-course/issues)：请附课页编号、问题描述，以及涉及实验时的复现步骤。

本仓库包含学习站、公开课程数据和随课物料。课程正文的源 JSON 与投影生成器位于独立的完整工程中；`content/modules/` 是生成结果，修改课程正文前请先阅读维护说明。
