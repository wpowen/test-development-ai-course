# 站点维护说明

## 目录与编辑边界

| 位置 | 用途 |
| --- | --- |
| `app/` | 动态阅读器、课程总览、术语解释与实验台 |
| `content/site.ts` | 动态版与静态版共用的课程介绍及仓库链接 |
| `content/curated/` | 阅读器采用的明细课文及实验说明，保留底层资料与版本合同 |
| `content/solutions/`、`app/solution-view.ts` | 13 份专项方案及网页正文、可下载的 Python 判定示例 |
| `content/rfc-blueprints/` | 模块方案、逐课判据、调研来源与下载文件生成逻辑 |
| `public/examples/refund-review/` | 独立预期与观测结果的跨模块演练 |
| `content/course.ts` | 公开课程目录、页面合同与发布范围 |
| `content/modules/` | 课程正文投影；源 JSON 位于独立的完整工程 |
| `public/materials/` | 可公开下载的实验、模板和压缩包 |
| `scripts/export-static.ts` | 独立静态站生成器，输出 `dist-github-pages/` |
| `docs/images/` | README 使用的真实静态站截图 |
| `.github/workflows/pages.yml` | 验证并发布 GitHub Pages |

站点介绍、界面与 README 可在此维护。修改课程正文时，需在完整工程的 `methodology/dimensions/_sources/*.json` 修改并重新生成，再同步到此仓库；直接修改 `content/modules/` 会被下次生成覆盖。保留稳定页面 ID，避免已有学习链接失效。

## 技术方案修订

技术方案从 `docs/TECHNICAL-PLAN.md` 的项目决定出发。正文只写当前方案需要解决的问题，指出谁改哪个系统、如何识别成功与失败、证据不足怎么办、哪些数据需要复查。将选型清单、旧实验和预算示例留在附录。同步核对首页入口、Markdown、脚本文件和整包下载。`tests/solutions.test.mjs` 会逐份提取脚本复跑。`scripts/package-solutions.py` 把方案和对应材料打包成 `dist-github-pages/technical-plans.zip`。


[实施手册](TECHNICAL-PLAN.md)说明评审范围、跨课案例与验收方法。修订时同时查看 `getCuratedPage` 的实际输出和对应实验清单。模块分工与课页判据在四个 `group*.ts` 中维护。外部方法的来源、核查日期、适用课号和限制在 `methods.ts` 登记。静态站与动态版共用 `plan.ts` 生成下载内容。

每课保留可解析的正文参考，标明离线故障轮可以观察到的具体字段。变更脚本时同步文件夹、ZIP、清单摘要和示例证据。职业演进原包属于已审图稿的一部分，六课新实验使用 `career-evolution-lab`，不覆盖旧包和历史收据。

导出后可运行 `python3 scripts/verify-lesson-labs.py clean-room.json`。脚本在独立临时目录运行下载包，不使用已有样例报告充当本轮证据。输出包含每一步的命令、退出码、失败项和文件摘要。浏览器中还要抽查实际运行、查看新报告和下载方案。

市场对照保存在 `content/rfc-blueprints/comparisons/`，每课指向一个具体任务和接入动作。逐项区分替代工具、上下游协作和度量口径对照。复算逻辑在 `calculations/`，静态版和动态版共用 `app/lesson-calculator.ts`。修改后运行 `npm run test:site` 核对课号、引用、导出、两组示例、输入边界和离线实验。

单文件版需先完成静态导出和本次复跑，再执行 `python3 scripts/export-offline.py clean-room.json output/reader.html`。导出器核对 ZIP 摘要及命令，内嵌图解、提示词、实验材料和本次记录。抽查模块下载、动手复算与故障报告。离线版在本机重新执行 Python，网页按钮展示打包时留档。

## 公开仓库验证

```bash
npm ci
npm run test:site
```

`test:site` 检查类型、课程结构与可执行性、静态导出、公开物料与静态文件及 ZIP 的一致性、离线实验，以及静态页面和浏览器实验合同。它使用物料校验器已有的 `--skip-source` 参数，因为独立仓库不包含上游课程源目录；不代表完成了上游源文件到公开物料的一致性检查。

公开目录、静态文件和 ZIP 核对一致后，`scripts/portable_materials.py` 仅在待发布副本中把两份旧图稿的本机来源改为文件名，将旧报告引用改为包内相对路径。脚本再次比对目录与 ZIP 内的元数据，随后用实际发布副本复跑所有实验。原始图稿和历史收据保持不变。

静态测试中的 canonical source projection 检查仍保留，只有这项依赖外部源工程的测试在 `test:site` 中明确跳过。引用校验的 `--public-only` 同时检查基础页和最终阅读页，但不读取外部源目录。完整工程的 `validate:projection` 还会比对源目录与公开页 ID。

动态站还可运行：

```bash
npm run build
node --test tests/rendered-html.test.mjs
```

`npm test` 和 `validate:release:workspace` 保留完整工程验证用途；其中的源投影、完整物料闭包、语义与晋级收据检查，需要仓库外的 `courses/`、`methodology/`、研究记录及上游脚本，不能作为独立克隆的快速入门命令。

## 发布与链接

在线地址为 <https://wpowen.github.io/test-development-ai-course/>。方案总览用 `#path`，术语表用 `#glossary`，模块和课页直接使用稳定 ID，如 `#TD-M03`、`#TD-F01`。

GitHub Pages 使用 GitHub Actions 发布。`main` 分支推送或手动运行 Pages workflow 时，先执行 `npm run test:site`，再将 `dist-github-pages/` 上传并发布。PR 只运行检查。部署有自己的 `github-pages` 环境；以 workflow 成功及线上读取为发布依据。

动态版和静态版应同步修改公开文案、源码链接与交互。静态版采用相对资源路径，以支持仓库子路径。

## README 截图

`docs/images/solutions-mobile.jpg` 是方案目录、异步退款和 RAG 三个 390 像素页面的并排预览，`docs/images/solutions-desktop.jpg` 是桌面版 RAG 方案。用浏览器打开静态导出后截图，保留原有图片的历史记录。手机宽度预览与真机验收分别记录。

## SVG 图片维护

图片生成和发布分为候选、审查、替换三个阶段，命令与正文绑定契约见[SVG维护入口](../scripts/visuals/README.md)。`visuals:build`不会直接覆盖正式资源；所有126路径必须实际看图并核对正文后，才可通过`visuals:approve`与`visuals:promote`。构建、几何检查或数量齐全不能替代逐图质量审查。

发布工作流还核验已审图的正式哈希。修改图、规格或对应正文后需重新生成、复审并更新发布记录，不能沿用旧审查记录部署。
