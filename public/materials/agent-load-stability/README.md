# Agent 性能与稳定性：完整离线实验包

本包覆盖 TD-AP01～TD-AP08：工作负载模型、指标树、Trace 语义、开放/封闭负载、容量与瓶颈、超时/重试/降级、长稳/泄漏、SLO/告警/事故证据。

## 运行

从站点公开材料根目录进入：

```bash
cd materials/agent-load-stability
python3 scripts/agent_performance_lab.py --manifest manifests/TD-AP01-lab.json --mode cycle
```

把 `TD-AP01` 换成 `TD-AP02`～`TD-AP08` 可运行其余专题。每个 cycle 实际执行 baseline、fault、repair，预期阶段退出码为 `0/1/0`，cycle 自身在模式匹配时退出 `0`。

兼容旧版单场景材料仍保留 `agent_load_lab.py`、`configs/baseline.json`、`configs/retry-storm.json`、`configs/repaired.json`；其独立阶段同样预期 `0 / 1 / 0`。新版八页教学以 `scripts/agent_performance_lab.py` 与逐页 manifest 为准。

## 目录

- `profiles/`：版本化 workload、gate 与 mutation。
- `manifests/`：精确命令、cwd、required files、退出码和工件。
- `prompts/`：每页 Prompt/Input/Schema/Eval/Mutation v1.0.0；provider=none、model=NOT_RUN。
- `guides/`：逐页阅读顺序、排错和停止条件。
- `reports/`：已保存的三阶段 Trace、摘要、cycle 与总 execution evidence。

## 从原始事件复算

每个阶段的 `traces.jsonl` 每行是一项合成任务。时间单位为毫秒，先核对三条等式，再对照同目录的 `summary.json`。

- 发压端等待 = `sent_at_ms - scheduled_at_ms`。本实验发送即入队，服务排队 = `started_at_ms - sent_at_ms`。
- 首个输出等待 = `first_token_at_ms - sent_at_ms`，已包含排队。后续生成用时 = `(output_tokens - 1) × tpot_ms`。单个 Token 没有相邻间隔，TPOT 记为 null。
- 端到端用时 = `completed_at_ms - sent_at_ms`，等于首个输出等待、后续生成、工具调用、重试附加用时和编排收尾之和。有效吞吐按达标数除以首个发送到最后完成的秒数计算，含排空时间。

TD-AP04 的计划发送窗为左闭右开区间，长度为任务数乘计划间隔。窗内实发数除以计划数得到 `arrival_rate_fidelity`。在该模拟器中，只有等待上一任务结束才会延发，因此有延发时 `coordinated_omission_detected` 为 1，门禁要求为 0。真实发压端还需排查自身资源和时钟误差。

TD-AP06 的 `timeout_budget_valid` 检查所有任务的端到端用时，`retry_budget_valid` 检查每条任务的额外重试次数。这里用固定附加用时模拟一次重试及等待，未连接真实工具或业务账本。是否允许重试、写入是否重复须在隔离环境另行验证。

## 证据边界

这是 deterministic synthetic fixture，只证明本包的采集、故障检测和修复门禁可运行。它没有调用真实模型或生产工具，没有 practitioner review，也不代表生产容量、SLA 或供应商性能。
