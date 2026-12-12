# TD-PS10　超时、限流、降级与故障恢复测试

在解压后的 `TD-PS10` 根目录运行。先复算随包记录，换一个新目录再发请求。所有演练都在本机临时端口完成，不需要模型密钥。现场用例没有预填通过结论。

```sh
python3 -B verify.py
python3 -B field/self_test.py
```

需要 Python 3.9 以上版本（含 3.9），使用标准库，不要开 -O。第一条检查交付文件的 SHA-256，并重算正常和故意出错的记录。原件校验返回 0 表示预期对照成立，2 表示要复核。它不能验证现场审批，也不能代替独立保管的签名。第二条把配置和结果复制到临时目录，故意少交一行、换版本、删记录，并检查已经发现的失败仍被保留。

## 跑一次恢复演练

```sh
python3 -B recovery/run.py trial-01
python3 -B recovery/run.py trial-01 --verify
python3 -B recovery/self_test.py trial-01
```

第 5 个窗口再次出现 503。查 `trial-01/summary.json` 的第 6、8、11 窗，确认先退回探测，重新满足中档连续两窗，再连续三窗满载。第三条在内存副本里故意让控制器提前放量，应该两次都能发现错误。

## 其他操作

| 要验证的事 | 脚本与记录 |
| --- | --- |
| 读写超时、重试、降级、熔断、队列 | 正文第 7、20、23 页。lab 下的 round-01、negative-01、round-02 各有原始请求、数据库、配置和判定记录 |
| AI 流式响应 | [流式超时](stream/README.md)用合成 SSE 分开计时。模型质量和计费用 field/model-pairs.csv 另测 |
| 空桶后第一笔、精确补充边界、错误下发 | [令牌桶日志复算](quota/README.md)，两份 CSV 都是合成记录 |
| 备用已满和两种恢复顺序 | [主备回切](fallback/README.md) |
| 压力期关键请求是否被挤占 | [k6 混合负载](load/README.md)，重跑要装 k6 v1.4.2。第 15 页的只读检查使用 field/echo.py 和 field/read.js |
| 回程延迟 | [网络代理](network/README.md)，重跑需要 Toxiproxy v2.12.0 与 lsof |
| 中档再次失败 | [恢复记录](recovery/README.md) |
| 适用性与现场执行 | [24 项用例](field/cases.csv)、[实测边界](field/coverage.csv)、[现场配置](field/profile.json)，见第 22 页 |

完整压缩包有方案.pdf、方案.html、方案.md 和图。网页内嵌的精简包保留 Markdown、图和同一套代码及证据，省去 PDF 和 HTML。两个包的 SHA256SUMS 各自只校验所含文件。已解压的原件请另存，现场改动都在副本中进行。重跑用新的目录名。中途停止请保留原记录并确认故障已清除。
