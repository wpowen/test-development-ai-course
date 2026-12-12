# 流式接口的四个超时点

客户端已经收到 200，连接也一直有数据。打开这次请求的事件记录，若里面只有心跳，等待首字的计时就应该继续。这个实验把网络收包和用户能看到的内容分开计时。

## 跑一轮

在解压后的 TD-PS10 目录执行。需要 Python 3.9 或更高版本。程序在本机临时端口启动 HTTP 服务，顺序发送 7 个请求，一轮约 2 秒。结果目录必须是新目录。

```sh
python3 -B stream/run.py stream-01
python3 -B stream/run.py stream-01 --verify
```

第二条命令只读文件。退出码 0 表示七种情形下客户端都按预期停止，其中只有 normal 应该完整交付。返回 1 时看错误中指出的场景，保留本轮记录，在新目录重跑。若连 `events.json` 都没有生成，先检查本机能否监听 127.0.0.1。

## 对照事件和时钟

每个请求在建连前记下单调时钟零点。收到完整响应头的期限为 200 ms，首段可见文本的期限为 350 ms，两者都从零点算。每段文本到达后，留 250 ms 等待下一段文本或终止事件。无论收到多少段，整次请求最多用 850 ms。先到的期限生效，恰好到期按超时处理。

| 场景 | 服务端动作 | 客户端应记录 |
| --- | --- | --- |
| normal | 先发心跳，再发两段文字和完成事件 | complete |
| late_headers | 等 450 ms 才发响应头 | headers_timeout |
| late_text | 每隔 50 ms 发一次心跳，发满 10 次才出字 | first_timeout |
| stalled | 发一段文字后只发心跳，400 ms 后才结束 | gap_timeout |
| continuous | 每隔 90 ms 发一段，计划发 12 段 | total_timeout |
| truncated | 发一段文字后关闭连接 | incomplete |
| explicit_failure | 发一段文字后明确报告失败 | failed |

查看 stalled 的原始记录。第一行是响应头，后面每一行是客户端读完整个事件的时刻和原文。用 `stop_ms` 减去最后一次收到 `event: text` 的时刻，应接近 250 ms。若从最后一次心跳开始算，容易误判为客户端过早断开。

```sh
python3 - <<'PY'
import json
with open("stream-01/events.json", encoding="utf8") as f:
    row = next(r for r in json.load(f)["samples"] if r["case"] == "stalled")
for ms, raw in row["wire"]:
    print(ms, repr(raw))
print(row["stop_ms"], row["reason"])
PY
```

`events.json` 中空字符串表示读到流末尾。复核程序按事件顺序和各段期限重算停止原因，再比对客户端记录、`summary.json` 及其摘要。只对本地系统唤醒等待的延迟留出 100 ms 余量，超过截止时间的内容一律不计入有效交付。输出段数可能随调度变化。

## 接入业务服务前

这里的 `text`、`done`、`failed` 是演练约定的 SSE 事件名。服务只发送 UTF-8 和 LF 分隔的固定事件。每个文本事件只带一个字，记录的段数不能换算成模型计费词元。本工具没有外部地址参数，不会请求生产服务。

接入时按实际协议定义首个可展示内容、工具调用阶段、最终状态和错误帧。流解析时间与界面渲染时间分别采集。若已经显示部分文字，记录最后确认的位置，确认客户端不会把半段答案展示为已完成。客户端断开后，另查网关取消记录、推理任务结束、资源归还、用量流水和工具执行结果。单凭本地断开时间无法判断下游是否停止计费。
