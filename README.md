# 软件与 AI 系统通用测试方案

面向新系统验收、版本变更和持续交付。测试负责人用总方案划定范围，按风险选择专项。每个测试方法说明所需环境与数据、操作顺序、判断条件、复测和交接记录。

[在线阅读总方案](https://wpowen.github.io/test-development-ai-course/#plan) · [浏览专项](https://wpowen.github.io/test-development-ai-course/#path) · [下载方案与模板](https://wpowen.github.io/test-development-ai-course/technical-plans.zip) · [仓库内阅读](docs/TECHNICAL-PLAN.md)

## 从一条故障查到现场用例

在目录选择方法后，完整方案直接显示在当前页。103 个测试方法也都可以单独下载。[现场用例总表](https://wpowen.github.io/test-development-ai-course/technical-plans/drill-catalog.csv)按专项列出前置条件、操作、观察位置、预期与收尾动作。可按风险关键词筛选，从最后两列进入对应方案和执行包。

- [前端响应错序](https://wpowen.github.io/test-development-ai-course/technical-plans/TD-PS04.html)可以手动放行两个响应，对比短暂正确和最终正确。
- [迁移中途切回旧库](https://wpowen.github.io/test-development-ai-course/technical-plans/TD-PS08.html)用两座独立数据库复查新增、修改和删除。两边合计相同时也查逐键差异。
- [智能体执行历史](https://wpowen.github.io/test-development-ai-course/technical-plans/TD-T15.html)检验前后两个快照能否证明执行期间遵守了授权。
- [模型评测的配对比较](https://wpowen.github.io/test-development-ai-course/technical-plans/TD-B03.html)保留同一输入在两版上的结果，观察置信区间怎样影响决定。

带压恢复 TD-PS10 按原包的 README 操作。其他 102 篇解压后进入含有 lab.py 的目录，运行以下命令。Python 3.9 及以上即可，不需要联网。

~~~sh
python3 -B lab.py verify
python3 -B lab.py run trial-01
python3 -B lab.py verify trial-01
python3 -B lab.py init work-01
~~~

先读 `trial-01/report.md`，将每项偏差与同名 JSON 对照。在 `plan.html` 中查阅条件变化的影响和推断限制，对应数值见 `trial-01/study.json`。[实验资料表](https://wpowen.github.io/test-development-ai-course/technical-plans/drill-sources.csv)说明引用资料改变了哪项测试设计。合成数据用来验证检查办法，现场执行要重新采集。

单篇实施时，按 `plan.html` 填好工作副本里的范围表和用例表，运行 `python3 -B lab.py prepare work-01 project-01`。所选用例漏行会阻止建立轮次。执行后填入 `project-01/results.csv`，运行 `python3 -B lab.py report project-01`。合并多个专题、增加项目特有用例时用下文的总包流程。

## 先复核一个容易漏掉的错误

方法页的“查看复算脚本”可以直接定位到检查条件、采集字段和两组可复制的输入。要用自己的数据，下载对应的 Python 文件，或在完整执行包的根目录运行。每支脚本只检查一项具体风险。

- [签认后内容被修改](https://wpowen.github.io/test-development-ai-course/#TD-F01)检查签认摘要与实际采用的内容是否一致。
- [智能体终态与操作历史](https://wpowen.github.io/test-development-ai-course/#TD-T15)能发现最终状态正确、途中多次改动的情况。
- [带压恢复完整方案](https://wpowen.github.io/test-development-ai-course/technical-plans/TD-PS10.html)包含本地 HTTP、流式响应和回流中再次失败的验证。[执行与证据包](https://wpowen.github.io/test-development-ai-course/technical-plans/TD-PS10.zip)附 PDF、原始记录和现场用例。

```sh
python3 checks/TD-F01.py
python3 checks/TD-F01.py --format
```

第一条应依次打印对照 0、反例 1、缺证 2、复测 0。第二条打印清单和一条记录的 JSON 格式。两行都是合成数据。核对项目时，复核人从批准范围导出 `expected.json`，执行人另从实测环境导出 `observed.jsonl`，每行一条。两份文件都准备好后再运行下面的命令。

```sh
python3 checks/TD-F01.py --check expected.json observed.jsonl
```

发现偏差返回 1。只有缺证或输入无效时返回 2。两者都有时分开列出，返回 1。返回 0 只说明这条检查未发现偏差，仍要查原始证据和本篇其他判据。

## 为当前版本制定测试计划

1. 在[项目计划与报告模板](docs/project-template.md)登记候选版本、变更范围、风险、资源、责任人和准入条件。
2. 从[方法索引](https://wpowen.github.io/test-development-ai-course/technical-plans/test-matrix.csv)选择适用项。将实际用例写入[空白清单](docs/case-plan.csv)，同一用例需要验证几种配置就列几行。
3. 评审通过后，解压[执行包](https://wpowen.github.io/test-development-ai-course/technical-plans.zip)，把填好的 `case-plan.csv` 放在解压目录。用 Python 3.9 或以上版本运行下面的命令，冻结清单并生成本轮记录表。

```sh
python3 run_plan.py prepare case-plan.csv round-01
```

4. 核对实际版本和环境，完成冒烟检查。执行用例，在 `round-01/results.csv` 填写实测信息和原始证据位置。随后生成报告。

```sh
python3 run_plan.py report round-01
```

5. 复核 `round-01/report.md` 中的缺口和失败，修复后另建轮次。发布前按完整清单核对实际构建、剩余风险与恢复条件。程序只核对执行记录，不代替实测与审批。

[![总流程、专项和测试方法的手机宽度预览](docs/images/test-plan-mobile.jpg)](https://wpowen.github.io/test-development-ai-course/#plan)

[查看桌面端总方案](docs/images/test-plan-desktop.jpg) · [手机上的执行与复测](docs/images/test-plan-run.jpg) · [查看时序图、权限矩阵与检索流程](docs/images/test-plan-methods.jpg)

总方案、13 份专项和 103 项测试方法共用 147 张技术图。手机会切换为窄屏排版，可点“放大”查看细节。单独下载的 Markdown 从站点加载图片。离线阅读请解压完整方案包，保留图和文档的相对位置。

## 专项测试方案

在[电脑目录](docs/images/plan-directory-desktop.jpg)或[手机目录](docs/images/plan-directory-mobile.jpg)里，点专项名称打开方案，点右侧数字展开测试方法。电脑按 `/` 可直接搜索，输入 `TTFT` 或 `TD-A03` 后按回车即可打开对应方法。

搜索后，点“返回目录”回到刚才浏览的位置。点“定位当前”会展开所属专项，[高亮正在读的方法](docs/images/plan-directory-current.jpg)。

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

专项可分别下载 Markdown。每份文件含适用范围、测试设计、验收方法、交付要求、工具选型和资料来源。执行包还包含独立的方法文档、空白项目模板、用例清单和记录核对工具。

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
