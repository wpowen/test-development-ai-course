---
name: review-technical-solutions
description: 修订和审阅本仓库测试开发与 AI 质量工程的技术方案、专题核对脚本、选型依据和下载稿。适用于读者无法据此实施、复算或决定是否发布的反馈。
---

从仓库根目录执行。优先读 [修改与验收标准](../../../docs/REVISION-STANDARD.md) 对应风险和 [维护说明](../../../docs/MAINTAINING.md) 的编辑边界。

1. 用 ID 对上实际读者看到的页面。总方案在 `docs/TECHNICAL-PLAN.md`。专项和专题分别从 `content/solutions/TD-Mxx.ts`、`content/topic-reviews/TD-Mxx.ts` 取正文。选型、独立算例和旧演示在 `content/rfc-blueprints/` 与 `content/curated/`。不要在生成目录改稿。
2. 先写出这个人现在能作的决定。对照原始记录，找一个即使结果显示成功也不应放行的例子。核对当前版本、时间窗、独立参照、单位与责任人。把能推导该决定的细节留在正文。来源范围、工具配置和其他算例留作附录。新增产品声明要回到上游原文。
3. 实测修改是否改变结论。运行 `npm run export:static`，在新临时目录从 `dist-github-pages/technical-plans/topics/` 取对应 Python 文件。用 `--sample good` 导出 JSON，单独改变一项业务事实，再删一项证据。另测已知违规与另一项缺证同时发生。将能推翻原判断的输入加入回归。只改示例名称或旧附件的阶段标志没有检验业务规则。
4. 检查 `technical-plans/RESULTS.md` 和整包中的同名稿件。网页入口、手机首屏、下载稿、脚本与回退步骤应指向同一风险。按修改范围执行 [发布检查](../../../docs/MAINTAINING.md)。保留已审图稿和历史材料的来源关系。
5. 交付时分别说明复跑得到什么、哪些仍需现场取证。只有用户要求部署时才发布并回读。不要用预置演示、模型意见或测试通过数代替使用者验收。
