# AI Serving 与职业迁移实验包

在解压后的目录中运行以下示例。更换 `--manifest` 的文件名即可切换到同包其他课页。

```bash
python3 scripts/serving_lab.py --manifest manifests/TD-A01.json --mode cycle
```

查看 `evidence/TD-A01/cycle.json`。整轮退出码应为 0，`actual_exit_codes` 应为 `[0, 1, 0]`。按 `reports` 中相对解压目录的路径，逐一打开 `baseline.json`、`fault.json` 和 `repair.json`，核对 `phase` 与文件名相符。故障轮应在 `checks` 中指出与预期不符的字段。修复轮撤去注入并重读原始输入，保留基线供比较。若任一报告缺失、故障轮未检出差异或修复后仍失败，先对照本课清单中的 `expected` 和 `fault_patch` 排查。

本实验只比较离线观察值和约定值。它没有调用模型或供应商服务，也没有测量实际容量、岗位表现或生产效果。
