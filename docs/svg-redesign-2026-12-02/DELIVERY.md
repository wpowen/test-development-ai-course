# 2026 年 12 月 2 日课程图解更新

课程图解按内容选用对照表、时序图、决策树、结构树等 15 种表达方式。读者可以在课页直接展开文字版，手机端可以将图放大后左右查看，也可以打开 SVG 原图。

- 时序图标出退款结果写入和 ACK 丢失的先后关系。[查看退款重投课页](https://wpowen.github.io/test-development-ai-course/#TD-P03)
- 字段批注对应结构化输出的校验与依据。[查看退款时限课页](https://wpowen.github.io/test-development-ai-course/#TD-P02)
- 结构树梳理 Agent、Worker 与 Workflow 的控制权。[查看模块全景](https://wpowen.github.io/test-development-ai-course/#TD-M04)

正式仓库替换 126 张图。GitHub Pages 包含 125 张，开设的 103 个课页与 13 个模块都有新版图解。Agent 测试架构和职业演进两个资料包包含相同图稿。

## 设计源稿与核验

[绘图源稿](designs/)记录版式、画面信息和原文引用。[图稿清单](redraw-manifest.json)把文件路径绑定到源稿和 SVG 的哈希。[复审记录](release-review/)保留与实际渲染 PNG 对应的逐图检查。每张图都由另一位审阅者核对，未结项为 0。[渲染几何检查](batch-verification.json)覆盖 126 张图。现有课程中可以定位 419 处引用。[前一版交付记录](../svg-redesign-2026-10-26/DELIVERY.md)保留当时审阅的问题与修订。

在当前版本执行以下命令，可核对源稿、现有正文、复审记录、正式文件和下载包。

```sh
npm run visuals:published
npm run test:site
```

从上一版提交复现此次候选时，将本轮源稿、审查文件和脚本放到独立副本，保留旧版正式 SVG 和资料。运行 `node scripts/visuals/prepare-semantic.mjs` 后，使用同一候选目录和复审目录逐步检查、审批和替换。替换操作保留原始文件备份。

```sh
export SVG_CANDIDATE_ROOT=output/svg-release-20261202/candidate
export SVG_REVIEW_ROOT=docs/svg-redesign-2026-12-02/release-review
npm run visuals:review
npm run visuals:approve
npm run visuals:promote
```

[正式文件收据](published-release.json)记录本轮核对的文件哈希。GitHub Pages 工作流在静态站点检查和正式文件复核通过后发布。
