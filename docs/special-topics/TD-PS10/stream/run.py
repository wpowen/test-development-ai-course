"""Loopback HTTP/SSE exercise. Python 3.9+, no model or external endpoint."""
import argparse
import hashlib
import json
import socket
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


LIMIT = dict(headers=200, first=350, gap=250, total=850)
LATE_MS = 100
PING = ": ping"
TEXT = "event: text\ndata: 字"
DONE = "event: done\ndata: ok"
FAIL = "event: failed\ndata: interrupted"
# Case, expected client decision, delay before headers, (delay since last frame, payload).
CASES = {
    "normal": ("complete", 0, [(20, PING), (25, TEXT), (40, TEXT), (20, DONE)]),
    "late_headers": ("headers_timeout", 450, [(0, TEXT), (10, DONE)]),
    "late_text": ("first_timeout", 0, [(50, PING)] * 10 + [(0, TEXT), (10, DONE)]),
    "stalled": ("gap_timeout", 0, [(25, TEXT)] + [(50, PING)] * 8 + [(0, DONE)]),
    "continuous": ("total_timeout", 0, [(90, TEXT)] * 12 + [(0, DONE)]),
    "truncated": ("incomplete", 0, [(25, TEXT)]),
    "explicit_failure": ("failed", 0, [(25, TEXT), (20, FAIL)]),
}


class Source(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        case = self.path[1:]
        if case not in CASES:
            self.send_error(404)
            return
        _, delay, frames = CASES[case]
        time.sleep(delay / 1000)
        try:
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.end_headers()
            for wait, frame in frames:
                time.sleep(wait / 1000)
                self.wfile.write((frame + "\n\n").encode())
        except (BrokenPipeError, ConnectionResetError):
            pass  # The client has already stopped reading.


def request(address, case):
    start = time.monotonic_ns()

    def elapsed():
        return (time.monotonic_ns() - start) / 1_000_000

    wire = []
    buf = b""
    phase, deadline = "headers", LIMIT["headers"]
    with socket.create_connection(address, timeout=deadline / 1000) as sock:
        sock.sendall(f"GET /{case} HTTP/1.0\r\nHost: 127.0.0.1\r\n\r\n".encode())
        while True:
            end = min(deadline, LIMIT["total"])
            separator = b"\r\n\r\n" if phase == "headers" else b"\n\n"
            while separator not in buf and elapsed() < end:
                sock.settimeout(max(0.000001, (end - elapsed()) / 1000))
                try:
                    chunk = sock.recv(4096)
                except socket.timeout:
                    continue
                if not chunk:
                    break
                buf += chunk
            now = elapsed()
            if now >= end:
                reason = ("total" if end == LIMIT["total"] else phase) + "_timeout"
                break
            frame, sep, buf = buf.partition(separator)
            if not sep and frame:
                raise ValueError("收到半个事件")
            raw = frame.decode()
            wire.append([round(now, 3), raw])
            if not sep:
                reason = "incomplete"
                break
            if phase == "headers":
                phase, deadline = "first", LIMIT["first"]
            elif raw == TEXT:
                phase, deadline = "gap", now + LIMIT["gap"]
            elif raw in (DONE, FAIL):
                reason = "complete" if raw == DONE else "failed"
                break
    return dict(case=case, wire=wire, stop_ms=round(now, 3), reason=reason)


def check(cond, why):
    if not cond:
        raise ValueError(why)


def replay(sample):
    name, wire, stop = sample["case"], sample["wire"], sample["stop_ms"]
    expected, _, script = CASES[name]
    text, beats, outcome = [], 0, None
    previous, due = 0, LIMIT["headers"]
    for i, (at, raw) in enumerate(wire):
        check(not outcome and previous <= at <= stop and at < min(due, LIMIT["total"]),
              name + " 存在乱序、超期或终态后的事件")
        previous = at
        if i == 0:
            check(raw.startswith("HTTP/1.0 200 OK\r\n") and
                  "\r\nContent-Type: text/event-stream" in raw, name + " 响应头有误")
            due = LIMIT["first"]
            continue
        check(i <= len(script) + 1 and raw == (script[i-1][1] if i <= len(script) else ""),
              name + " 实收事件与注入脚本不符")
        if raw == TEXT:
            text.append(at)
            due = at + LIMIT["gap"]
        elif raw == PING:
            beats += 1
        else:
            outcome = {DONE: "complete", FAIL: "failed", "": "incomplete"}[raw]
    if outcome:
        check(stop == previous, name + " 终态时间不一致")
    else:
        check(0 <= round(stop - min(due, LIMIT["total"]), 3) <= LATE_MS, name + " 停止时间越界")
        outcome = ("total_timeout" if LIMIT["total"] <= due else "gap_timeout" if text
                   else "first_timeout" if wire else "headers_timeout")
    if name in ("late_text", "stalled"):
        check(beats >= 2 and stop - previous <= 120, name + " 缺少持续心跳证据")
    check(outcome == expected == sample["reason"], name + " 判定与预期或客户端记录不一致")
    return dict(case=name, result=outcome, headers_ms=wire[0][0] if wire else None,
                first_ms=text[0] if text else None, last_ms=text[-1] if text else None,
                pieces=len(text), heartbeats=beats, stop_ms=stop)


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def save(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("--verify", action="store_true", help="只复算已有记录")
    args = parser.parse_args()
    trace, report = args.directory / "events.json", args.directory / "summary.json"
    config = dict(source_sha256=digest(Path(__file__)), limits_ms=LIMIT, late_ms=LATE_MS)
    if not args.verify:
        args.directory.mkdir(parents=True, exist_ok=False)
        with ThreadingHTTPServer(("127.0.0.1", 0), Source) as server:
            threading.Thread(target=server.serve_forever, args=(0.02,), daemon=True).start()
            try:
                samples = [request(server.server_address, case) for case in CASES]
            finally:
                server.shutdown()
        save(trace, dict(config=config, samples=samples))
    data = json.loads(trace.read_text(encoding="utf8"))
    check(data["config"] == config, "脚本或时间参数已变化")
    check([s["case"] for s in data["samples"]] == list(CASES), "请求清单不全或顺序不符")
    result = dict(result="PASS", events_sha256=digest(trace), cases=[replay(s) for s in data["samples"]])
    if args.verify:
        check(result == json.loads(report.read_text(encoding="utf8")), "复算与交付记录不符")
    else:
        save(report, result)
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, KeyError, IndexError, TypeError) as exc:
        sys.exit(f"流式演练未通过，检查目录和原始事件。{exc}")
