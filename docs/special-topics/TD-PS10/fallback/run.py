"""D05. Exercise a two-slot fallback pool over loopback HTTP, or verify a saved run."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from http.client import HTTPConnection, HTTPException
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import sys
from threading import Event, Lock, Thread
from time import monotonic_ns

# Insertion order is the client schedule. Codes are the independent test contract.
EXPECT = {
    "baseline": "full", "hold-1": "degraded", "hold-2": "degraded",
    "overflow": "busy", "retry": "degraded", "both-down": "unavailable",
    "backup-first": "degraded", "switch-back": "full",
    "both-down-again": "unavailable", "primary-first": "full", "normal": "full",
}


def check(condition, message):
    if not condition:
        raise ValueError(message)


def exercise():
    trace, active, down = [], set(), set()
    lock, release = Lock(), Event()
    entered = {name: Event() for name in ("hold-1", "hold-2")}
    start = monotonic_ns()

    def log(key, step, **fields):
        trace.append(dict(us=(monotonic_ns()-start)//1000, id=key, step=step, **fields))

    def get(path):
        conn = HTTPConnection(*server.server_address, timeout=5)
        try:
            conn.request("GET", "/" + path)
            response = conn.getresponse()
            return response.status, response.read().decode()
        finally:
            conn.close()

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def do_GET(self):
            route, key = self.path[1:].split("/")
            if route == "entry":
                status, body = self.gateway(key)
            else:
                status = 503 if route in down else 200
                with lock:
                    log(key, route, status=status)
                if route == "backup" and key in entered:
                    entered[key].set()
                    if not release.wait(4):
                        status = 504
                body = route + "/" + key if status == 200 else "error"
            self.send_response(status)
            self.end_headers()
            self.wfile.write(body.encode())

        def gateway(self, key):
            status, value = get("primary/" + key)
            if status == 200:
                return 200, "full/" + value
            with lock:
                if len(active) >= 2:
                    log(key, "reject", active=len(active))
                    return 503, "busy"
                active.add(key)
                log(key, "acquire", active=len(active))
            try:
                status, value = get("backup/" + key)
                return (200, "degraded/" + value) if status == 200 else (503, "unavailable")
            finally:
                with lock:
                    active.remove(key)
                    log(key, "release", active=len(active))

    def request(key):
        with lock:
            log(key, "send", down=sorted(down))
        status, body = get("entry/" + key)
        with lock:
            log(key, "client", status=status, body=body)

    with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
        Thread(target=server.serve_forever, args=(0.02,), daemon=True).start()
        try:
            request("baseline")
            down.add("primary")
            with ThreadPoolExecutor(2) as executor:
                held = []
                try:
                    for name, ready in entered.items():
                        held.append(executor.submit(request, name))
                        check(ready.wait(2), name + " 未抵达备用服务")
                    request("overflow")
                finally:
                    release.set()
                for task in held:
                    task.result()
            request("retry")
            down.add("backup")
            request("both-down")
            down.remove("backup")
            request("backup-first")
            down.clear()
            request("switch-back")
            down.update(["primary", "backup"])
            request("both-down-again")
            down.remove("primary")
            request("primary-first")
            down.clear()
            request("normal")
        finally:
            server.shutdown()
    return trace


def replay(events):
    rows = {key: [] for key in EXPECT}
    active, peak, last = set(), 0, 0
    check([e["id"] for e in events if e["step"] == "send"] == list(EXPECT), "请求缺失、重复或乱序")
    for e in events:
        key, step = e["id"], e["step"]
        check(last <= e["us"], key + " 时间倒退")
        last = e["us"]
        if step == "send" and key == "overflow":
            check(active == {"hold-1", "hold-2"} and
                  all(rows[k][-1]["step"] == "backup" for k in active), "未等两笔到达备用服务")
        if step == "send" and key == "retry":
            check(not active, "备用槽尚未释放就开始复测")
        if step == "acquire":
            check(key not in active and len(active) < 2, "重复占用或超过备用上限")
            active.add(key)
            peak = max(peak, len(active))
        elif step == "release":
            if key.startswith("hold-"):
                check(rows["overflow"] and rows["overflow"][-1]["step"] == "client", "备用槽提前释放")
            active.remove(key)
        elif step == "reject":
            check(active == {"hold-1", "hold-2"}, "未占满就拒绝")
        if step in ("acquire", "release", "reject"):
            check(e["active"] == len(active), "占用计数不一致")
        rows[key].append(e)
    check(not active, "备用槽未归还")
    summary = []
    for key, outcome in EXPECT.items():
        row = rows[key]
        steps = [e["step"] for e in row]
        backup = outcome in ("degraded", "unavailable")
        path = ["acquire", "backup", "release"] if backup else ["reject"] if outcome == "busy" else []
        check(steps == ["send", "primary", *path, "client"], key + " 调用链不符")
        faults = (["backup"] if key == "primary-first" or outcome == "unavailable" else [])
        if outcome != "full":
            faults.append("primary")
        check(row[0]["down"] == faults, key + " 故障配置不符")
        for e in row:
            if e["step"] in ("primary", "backup"):
                check(e["status"] == (503 if e["step"] in faults else 200), key + " 故障未命中")
        payload = {"full": "full/primary/" + key, "degraded": "degraded/backup/" + key}
        status = 200 if outcome in payload else 503
        check((row[-1]["status"], row[-1]["body"]) == (status, payload.get(outcome, outcome)),
              key + " 客户端状态或内容不符")
        summary.append(dict(id=key, primary=steps.count("primary"), backup=steps.count("backup"),
                            status=status, outcome=outcome))
    return dict(result="PASS", full=sum(s["outcome"] == "full" for s in summary),
                degraded=sum(s["outcome"] == "degraded" for s in summary),
                rejected_or_failed=sum(s["status"] == 503 for s in summary),
                peak=peak, final_active=len(active), cases=summary)


def save(path, obj):
    path.write_text(json.dumps(obj, indent=2) + "\n", encoding="utf8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    trace, report = args.directory / "events.json", args.directory / "summary.json"
    source = sha256(Path(__file__).read_bytes()).hexdigest()
    if not args.verify:
        args.directory.mkdir(parents=True, exist_ok=False)
        save(trace, dict(source_sha256=source, events=exercise()))
    data = json.loads(trace.read_bytes())
    check(data["source_sha256"] == source, "脚本版本不同")
    result = replay(data["events"])
    result["events_sha256"] = sha256(trace.read_bytes()).hexdigest()
    if args.verify:
        check(json.loads(report.read_bytes()) == result, "复算与摘要不符")
    else:
        save(report, result)
    print(json.dumps(result))


if __name__ == "__main__":
    try:
        main()
    except (KeyError, ValueError, TypeError, OSError, HTTPException) as exc:
        sys.exit(f"D05 未通过，检查原始记录。{exc}")
