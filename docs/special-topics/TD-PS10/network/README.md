# 回程延迟测试 · 服务端已应答，客户端能否识别读超时

客户端通过独立的 [Shopify Toxiproxy v2.12.0](https://github.com/Shopify/toxiproxy/releases/tag/v2.12.0) 进程访问本机 HTTP 服务。服务端始终按同一路径逻辑回显请求编号。唯一改变是代理对[服务端至客户端方向](https://github.com/Shopify/toxiproxy/tree/v2.12.0#toxics)加 350 ms 延迟，命中率 100%，抖动为 0。每次请求使用一条新连接，不自动重试。

## 先核实故障发生在哪一段

连接预算 500 ms。发完请求再设置套接字读取超时 120 ms，区分等待响应头、读取响应体和建连失败。选择 350 ms 让延迟明显大于读取预算。两笔基线都应在 120 ms 内收到正确编号和 200。注入的三笔请求都必须已完成连接、服务端已写出响应、客户端等响应头超时。实测等待范围要求至少 115 ms 且小于 350 ms，给计时误差留出 5 ms 下限余量。提前失败、读到正文才中断、连接失败都不满足这条用例。

[本次记录](evidence/events.json)使用同一个单调时钟。服务端耗时按 `origin.sent − client.start` 计算，客户端等待按 `client.end − client.read_start` 计算，两个起点不同。

| 请求编号 | 服务端完成写出 | 客户端等待响应头 | 结果 |
| --- | ---: | ---: | --- |
| delay-1 | 0.226 ms | 122.070 ms | 读超时 |
| delay-2 | 0.497 ms | 120.628 ms | 读超时 |
| delay-3 | 1.167 ms | 122.170 ms | 读超时 |

[结果摘要](evidence/summary.json)记录了 10 次连接全部成功。基线 2/2 收到 200。只删除 `return_delay` 一条规则，回读规则列表为空后，原代理地址连续 5 次返回 200 且回显一致。最后删除本轮代理，确认列表为空、独立子进程已退出，控制端、代理端和源站端口均可重新绑定。[代理原始日志](evidence/server.log)可核对创建、注入和删除顺序。

这三笔超时说明响应可能在回程被延迟。服务端的 `sent` 只证明本地响应已写入套接字，不能推断客户端已接收或业务已持久化。真实写操作还需使用原操作编号核对独立账本。这个用例不覆盖 DNS、TCP 建连超时、TLS、跨机时钟和持续负载下的恢复。

## 复核和复跑

在本目录执行第一条命令，仅用 Python 3.9+ 标准库读取本次证据。复跑需要 macOS 或 Linux 上的 `lsof`，以及上面发布页的 `toxiproxy-server` 对应平台文件。按同页 [checksums.txt](https://github.com/Shopify/toxiproxy/releases/download/v2.12.0/checksums.txt) 核实 SHA-256 后赋予本地执行权限。此次 macOS arm64 文件摘要为 `aa299966b52f16a8594f1cd0d1e9049dc2e8fe2c04a90c19860e2719b2b95d15`，工具本体不在执行包里。

```sh
python3 -B probe.py evidence --verify
python3 -B probe.py round-02 --server /path/to/toxiproxy-server
```

复跑使用新目录，不覆盖原记录。脚本只访问 127.0.0.1，三处监听均由系统分配临时端口，按新建进程 PID 确认控制端口。按 Ctrl+C 中止时会尝试撤销本条规则，删除本轮代理并停止子进程。若机器断电、进程被强制终止或缺少清理记录，本轮待核。只按本轮独有的代理名、进程和端口核对残留，不可重置其他代理。

正常复核返回 0，条件不符返回 1，证据缺失返回 2。本次另用副本分别移除一条源站应答和一条控制面记录，均返回 2。下列命令可复验第一种缺证，不改变原文件。

```sh
python3 -B - <<'PY'
import json, pathlib, subprocess, sys, tempfile
data = json.loads(pathlib.Path("evidence/events.json").read_text())
del data["origin"][3]
with tempfile.TemporaryDirectory() as directory:
    path = pathlib.Path(directory)
    (path / "events.json").write_text(json.dumps(data))
    (path / "summary.json").write_bytes(pathlib.Path("evidence/summary.json").read_bytes())
    code = subprocess.run([sys.executable, "-B", "probe.py", directory, "--verify"]).returncode
    assert code == 2
PY
```
