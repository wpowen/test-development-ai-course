# 站点维护说明

## 目录与编辑边界

| 位置 | 用途 |
| --- | --- |
| `app/` | 动态阅读器、方案总览、术语解释与实验台 |
| `content/site.ts` | 动态版与静态版共用的方案介绍及仓库链接 |
| `content/curated/` | 阅读器采用的原始演示及实验说明，保留底层资料与版本合同 |
| `content/test-methods/`、`app/topic-view.ts` | 方法范围、测试准备、步骤、判定与交付，同源生成网页、矩阵和下载稿 |
| `content/solutions/`、`app/solution-view.ts` | 总方案与 13 份专项的网页正文、表格和引用 |
| `content/rfc-blueprints/` | 模块方案、专题判据、调研来源与下载文件生成逻辑 |
| `public/examples/refund-review/` | 独立预期与观测结果的跨模块演练 |
| `content/course.ts` | 公开目录、页面合同与发布范围 |
| `content/modules/` | 旧资料投影，源 JSON 位于独立的完整工程 |
| `public/materials/` | 可公开下载的实验、模板和压缩包 |
| `scripts/export-static.ts` | 独立静态站生成器，输出 `dist-github-pages/` |
| `docs/images/` | README 使用的真实静态站截图 |
| `.github/workflows/pages.yml` | 验证并发布 GitHub Pages |

站点介绍、界面与 README 可在此维护。修改原始资料投影时，需在完整工程的 `methodology/dimensions/_sources/*.json` 修改并重新生成，再同步到此仓库。直接修改 `content/modules/` 会被下次生成覆盖。保留稳定页面 ID，避免已有链接失效。

## 默认阅读页的技术图

图稿在 `content/plan-diagrams/`。专项主图与测试方法图按公开 ID 绑定，`sections.ts` 用章节标题绑定段落图。改标题时一并更新映射。`app/plan-plots.ts` 输出宽、窄两种布局，`app/plan-figure.ts` 负责正文图题、图注和放大查看。目录范围图单独用于导航。总流程、恢复流程和专项执行步骤维护在 `content/execution/`，专项步骤的测试方法编号必须完整且互不重复。

单篇 Markdown 使用站点绝对地址。`scripts/package-solutions.py` 将压缩包内的图片改成相对路径，并收录相同的 SVG。`npm run test:site` 会检查默认阅读内容、移动版、放大控件、图文对应及解压后的引用。下文的 126 个旧图资源属于历史演示，不能据此断言通用方案已展示图形。

## 技术方案修订

先读[通用方案审阅规范](REVISION-STANDARD.md)与[项目审稿技能](../.agents/skills/review-technical-solutions/SKILL.md)。`content/solutions/overview.ts` 是测试总方案的正文来源。总方案有变化时，在仓库根目录执行以下命令同步 Markdown。打包会检查两者是否相同。

```sh
node --input-type=module -e 'import { overview } from "./content/solutions/overview.ts"; import { solutionMarkdown } from "./content/solutions/markdown.ts"; console.log(solutionMarkdown("总方案", overview))' > docs/TECHNICAL-PLAN.md
```

专项与方法分开维护。每个公开专题 ID 必须对应一个测试方法。测试矩阵按公开目录和方法正文生成，判定条件取自 `criteria`，每次发布核对 CSV 与正文。方法选择与用例执行分别核对。`scripts/check_matrix.py` 只校验方法工作表。`docs/project-template.md` 和 `docs/case-plan.csv` 对应 `scripts/run_plan.py` 的实际列名与运行顺序。每轮只接受同一候选版本，必测单位是用例编号和配置。用 `python3 -B tests/test-run-plan.py` 从执行包检查漏跑、缺证、重复、跨轮次和失败记录。调整列名时同步修改导出器、校验程序和测试。

`content/rfc-blueprints/comparisons/` 中的工具事实、适用条件与取舍进入选型附录。历史算例、原提示词、旧样本和模拟结果不进入测试方案与方案包。`content/topic-reviews/` 保留上一版脚本供历史回归。为维护既有图稿和实验，已有的资料浏览器可在本地加 `?archive=1` 打开，默认阅读路径不显示这些材料。历史实验通过不能作为项目验收依据。默认静态站只加载 `plan-pages/` 的专项与方法正文。术语释义由 `content/glossary-presentation.ts` 读取 `content/glossary-notes/`。`core.ts` 逐条维护含义、机制、核查与误判，其他文件用原词名维护定义与核查方法。原始 `content/glossary.ts` 保留别名和专题编号，不直接改动生成的术语源。

单文件版先运行 `npm run test:site`，再运行 `python3 scripts/verify-lesson-labs.py clean-room.json` 和 `python3 scripts/export-offline.py clean-room.json output/reader.html`。抽查总方案、专项、方法和矩阵的离线下载，确认各项文件可打开。历史资源的来源记录继续单独核验。

## 逐项复算与交付

每个方法在 `content/fieldwork/TD-Mxx.ts` 维护一项易误判的检查。先按[专项流程](专项测试方案编写与复核流程.md)找出能独立采集的对照和事实。用 `capture` 写清每个字段的来源与计量单位，`interpret` 解释哪里会看错、如何复查、还不能证明什么。引用须落到具体判断。分母和被检查的记录尽可能取自不同系统。

`good` 是合成记录，`bad` 只覆盖要改变的字段。`code` 是 Python 3.9 标准库函数体，参数 `r`，返回偏差描述列表。缺少必要的比较组、分母或前提时抛出 `ValueError`。区分“采集缺失”和“有记录证明确实为零”。仅在确实允许零事件的地方接受空清单。嵌套记录使用稳定字段集合，动态主键写进列表。外部文件只作为数据解析。

网页短命令与下载脚本复用 `content/fieldwork/program.ts`。导出时把公共核对程序 `scripts/field_check.py` 追加到各方法的函数和合成记录后。每个文件都可以单独下载。修改后运行 `npm run test:site`，其中 `tests/test-fieldwork.py` 直接从新解压的包比对网页、方法和专项 Markdown 的命令，再核对各项输入和退出码。

### 独立阅读页与执行包

[TD-PS10 交付原件](special-topics/README.md)保留独立的 HTTP 服务、压测与恢复流程。其余 102 项按[专题维护说明](drills/README.md)维护。以 TD-PS04 为例，`docs/drills/TD-PS04.py` 负责操作说明、取证顺序、故障机制、现场用例和独立对照，`TD-PS04.html` 提供可选的浏览器操作页。页面正文、原方法图和项目复算脚本沿用各自的来源。公开前清掉个人标识、凭据和现场记录。

更新后先运行 `python3 -B scripts/drill-index.py --write`，连同 `content/drill-index.json` 一起提交。`npm run test:site` 会检查索引、重新导出并从最终总包解压复跑。单查已构建的包可用 `python3 -B tests/test-drills.py`。它会比对浏览器与离线资料、执行独立实验、逐项删证、修改版本与摘要，并演练现场清单遗漏和配置核对。源文件不是可信代码时先审查，验证器会执行仓库中的实验逻辑。

导出过程由 `scripts/export-static.ts` 交接方法正文、图和采集说明，`scripts/publish_drills.py` 运行实验，`scripts/drill_reader.py` 输出可打印 HTML 和 Markdown。完整总包和分包共用同一套原始数据。要核实一项结果，先看实验输入与程序，再用随包 `lab.py` 复算。现场结论只读独立的项目轮次。

## 公开仓库验证

```bash
npm ci
npm run test:site
```

`test:site` 检查类型、资料结构与可执行性、静态导出、公开物料与静态文件及 ZIP 的一致性、离线实验，以及静态页面和浏览器实验合同。它使用物料校验器已有的 `--skip-source` 参数，因为独立仓库不包含上游课程源目录；不代表完成了上游源文件到公开物料的一致性检查。

公开目录、静态文件和 ZIP 核对一致后，`scripts/portable_materials.py` 仅在待发布副本中把两份旧图稿的本机来源改为文件名，将旧报告引用改为包内相对路径。脚本再次比对目录与 ZIP 内的元数据，随后用实际发布副本复跑所有实验。原始图稿和历史收据保持不变。

静态测试中的 canonical source projection 检查仍保留，只有这项依赖外部源工程的测试在 `test:site` 中明确跳过。引用校验的 `--public-only` 同时检查基础页和最终阅读页，但不读取外部源目录。完整工程的 `validate:projection` 还会比对源目录与公开页 ID。

动态站还可运行：

```bash
npm run build
node --test tests/rendered-html.test.mjs
```

`npm test` 和 `validate:release:workspace` 保留完整工程验证用途；其中的源投影、完整物料闭包、语义与晋级收据检查，需要仓库外的 `courses/`、`methodology/`、研究记录及上游脚本，不能作为独立克隆的快速入门命令。

## 发布与链接

在线地址为 <https://wpowen.github.io/test-development-ai-course/>。默认显示测试总方案（`#plan`），方案目录用 `#path`，术语表用 `#glossary`，专项和专题直接使用稳定 ID，如 `#TD-M03`、`#TD-F01`。

GitHub Pages 使用 GitHub Actions 发布。`main` 分支推送或手动运行 Pages workflow 时，先执行 `npm run test:site`，再将 `dist-github-pages/` 上传并发布。PR 只运行检查。部署有自己的 `github-pages` 环境；以 workflow 成功及线上读取为发布依据。

动态版和静态版应同步修改公开文案、源码链接与交互。静态版采用相对资源路径，以支持仓库子路径。

## README 截图

[手机宽度预览](images/test-plan-mobile.jpg)包含总流程、专项与测试方法。[桌面预览](images/test-plan-desktop.jpg)展示测试总方案。用浏览器打开静态导出后截图，布局检查与真机验收分别记录。

## SVG 图片维护

图片生成和发布分为候选、审查、替换三个阶段，命令与正文绑定契约见[SVG维护入口](../scripts/visuals/README.md)。`visuals:build`不会直接覆盖正式资源；所有126路径必须实际看图并核对正文后，才可通过`visuals:approve`与`visuals:promote`。构建、几何检查或数量齐全不能替代逐图质量审查。

发布工作流还核验已审图的正式哈希。修改图、规格或对应正文后需重新生成、复审并更新发布记录，不能沿用旧审查记录部署。
