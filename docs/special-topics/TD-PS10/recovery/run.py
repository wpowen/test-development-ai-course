"""R03/R04. Replay ordinary traffic in stages while critical and control reads continue."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from hashlib import sha256
from http.client import HTTPConnection, HTTPException
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from math import ceil
from pathlib import Path
import sys
import threading
import time

WINDOW = 500                  # ms
LEVEL = {'probe': 1, 'middle': 4, 'full': 8}
MAX_LAG, READ_LIMIT = 45, 100  # ms, local checks only
HOST = '127.0.0.1'


def plan(index, level):
    for lane, count in [('critical', 4), ('control', 4), ('ordinary', LEVEL[level])]:
        for seq in range(count):
            due = index * WINDOW + 10 + seq * WINDOW / count
            yield due, lane, f'{index+1}-{lane}-{seq+1}'


@contextmanager
def listener(handler, name):
    with ThreadingHTTPServer((HOST, 0), handler) as server:
        server.name = name
        worker = threading.Thread(target=server.serve_forever, kwargs={'poll_interval': .025})
        worker.start()
        try:
            yield server
        finally:
            server.shutdown()
            worker.join()


def collect():
    def now():
        return round((time.monotonic_ns() - origin) / 1e6, 3)

    def wait_until(due):
        time.sleep(max(0, due - now()) / 1000)

    windows, server_log = [], []
    lock = threading.Lock()
    fault, active = False, 0

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def do_GET(self):
            nonlocal active
            ident = self.path[1:]
            with lock:
                active += 1
                hit = fault and self.server.name == 'target' and '-ordinary-' in ident
                row = dict(id=ident, listener=self.server.name, received=now(), hit=hit)
            try:
                time.sleep(.008)
                body = ident.encode()
                self.send_response(503 if hit else 200)
                self.send_header('Content-Length', str(len(body)))
                self.end_headers()
                self.wfile.write(body)
            finally:
                with lock:
                    active -= 1
                    row['released'] = now()
                    server_log.append(row)

    def send(due, lane, ident):
        port = control.server_port if lane == 'control' else target.server_port
        conn = HTTPConnection(HOST, port, timeout=.25)
        start = now()
        if start - due > MAX_LAG:
            return dict(id=ident, lane=lane, start=None, status=None)
        try:
            conn.request('GET', '/' + ident)
            response = conn.getresponse()
            status, echo = response.status, response.read().decode()
        except (OSError, HTTPException) as exc:
            status, echo = 0, type(exc).__name__
        finally:
            conn.close()
        return dict(id=ident, lane=lane, start=start, finish=now(), status=status, echo=echo)

    # The injector changes only the ordinary route. The return controller sees responses.
    with listener(Handler, 'target') as target, listener(Handler, 'control') as control, \
            ThreadPoolExecutor(max_workers=12) as pool:
        level, clean, faults = 'full', 0, 0
        origin = time.monotonic_ns()
        for index in range(16):
            with lock:
                fault = index == 1 or (faults == 1 and level == 'middle' and clean == 1)
                row = dict(level=level, fault=fault, applied=now())
            faults += int(fault)
            futures = []
            for due, lane, ident in sorted(plan(index, level)):
                wait_until(due)
                futures.append(pool.submit(send, due, lane, ident))
            samples = [f.result() for f in futures]
            wait_until((index + 1) * WINDOW)
            with lock:
                fault = False
                row.update(end=now(), active=active, rule_after=fault, samples=samples)
                windows.append(row)
            bad = [s for s in samples if s['status'] != 200 or s['echo'] != s['id']
                   or s['finish'] - s['start'] > READ_LIMIT]
            if row['active'] or (index == 0 and bad) or any(
                    s['lane'] != 'ordinary' or s['start'] is None for s in bad):
                break
            if bad:
                level, clean = 'probe', 0
            elif level == 'probe':
                level, clean = 'middle', 0
            elif level == 'middle':
                clean += 1
                if clean == 2:
                    level, clean = 'full', 0
            elif index > 0:
                clean += 1
                if clean == 3:
                    break
    return dict(windows=windows, server=server_log, final_active=active, final_rule=fault,
                closed=all(s.fileno() == -1 for s in (target, control)),
                source=sha256(Path(__file__).read_bytes()).hexdigest())


def check(condition, reason):
    if not condition:
        raise ValueError(reason)


def analyze(data):
    check(data['source'] == sha256(Path(__file__).read_bytes()).hexdigest(), '源码与本轮不符')
    server = {r['id']: r for r in data['server']}
    check(len(server) == len(data['server']), '服务端重复接收')
    details, cuts = [], []
    required = 'full'
    consecutive = 0
    first_error = None
    for i, w in enumerate(data['windows']):
        phase = w['level']
        check(phase == required, f'第 {i+1} 窗应为 {required}，实际为 {phase}')
        check(i*WINDOW <= w['applied'] <= i*WINDOW + MAX_LAG and
              (i+1)*WINDOW <= w['end'] <= (i+1)*WINDOW + MAX_LAG, '观测窗偏移超限')
        check(not w['active'] and not w['rule_after'], '窗末仍有在途或注入规则未撤除')
        expected = {rid: (due, lane) for due, lane, rid in plan(i, phase)}
        lanes = {}
        hits = 0
        for lane in ('critical', 'control', 'ordinary'):
            latency = []
            rows = [s for s in w['samples'] if s['lane'] == lane]
            planned = sum(value[1] == lane for value in expected.values())
            for s in rows:
                rid = s['id']
                due, expected_lane = expected.pop(rid)
                check(s['start'] is not None, f'{rid} 漏发')
                check(lane == expected_lane and 0 <= s['start'] - due <= MAX_LAG, f'{rid} 到达偏差')
                e = server.pop(rid)
                check(e['listener'] == ('control' if lane == 'control' else 'target'), '监听端错配')
                check(w['applied'] <= s['start'] <= e['received'] <= s['finish'] <= w['end']
                      and e['received'] <= e['released'] <= w['end'], f'{rid} 时序异常')
                should_hit = w['fault'] and lane == 'ordinary'
                check(e['hit'] == should_hit and s['status'] == (503 if should_hit else 200)
                      and s['echo'] == rid, f'{rid} 故障未命中、误伤或结果不符')
                if should_hit:
                    hits += 1
                    if first_error is None:
                        first_error = s['finish']
                else:
                    latency.append(round(s['finish'] - s['start'], 3))
            p95 = sorted(latency)[ceil(.95*len(latency))-1] if latency else None
            check(not latency or max(latency) <= READ_LIMIT, '成功读超过本地时限')
            lanes[lane] = dict(planned=planned, sent=len(rows), dropped=planned-len(rows),
                               failed=len(rows)-len(latency), p95_ok_ms=p95)
        check(not expected and len(w['samples']) == sum(r['planned'] for r in lanes.values()),
              '客户端请求缺失或多余')
        if hits:
            check((not cuts and i == 1) or (len(cuts) == 1 and phase == 'middle' and consecutive == 1),
                  '故障时机不符')
            cuts.append(w['end'])
            required, consecutive = 'probe', 0
        elif i == 0:
            pass  # baseline
        elif phase == 'probe':
            required = 'middle'
        elif phase == 'middle':
            consecutive += 1
            if consecutive == 2:
                required, consecutive = 'full', 0
        else:
            check(len(cuts) == 2, '未完成二次注入便恢复满载')
            consecutive += 1
            if consecutive == 3:
                required = 'stop'
        details.append(dict(window=i+1, level=phase, hits=hits, active_end=w['active'], **lanes))
    check(not server and data['closed'] and not data['final_active'] and not data['final_rule'],
          '未匹配的服务端记录或未清场')
    check(required == 'stop', '未观察到再故障后的连续三个满载窗口')
    end = data['windows'][-1]['end']
    total, last = round(end-first_error, 3), round(end-cuts[-1], 3)
    check(total <= 6000 and last <= 3600, '超出本地恢复时限')
    return dict(result='PASS', first_503_ms=first_error, cleared_ms=cuts, stable_ms=end,
                first_error_to_stable_ms=total, last_clear_to_stable_ms=last,
                requests=len(data['server']), hits=sum(d['hits'] for d in details), windows=details)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=Path)
    parser.add_argument('--verify', action='store_true')
    args = parser.parse_args()
    raw, summary = args.folder/'raw.json', args.folder/'summary.json'
    if args.verify:
        data = json.loads(raw.read_text(encoding='utf8'))
    else:
        args.folder.mkdir(parents=True)
        data = collect()
        raw.write_text(json.dumps(data)+'\n', encoding='utf8')
    result = analyze(data)
    if args.verify:
        check(result == json.loads(summary.read_text(encoding='utf8')), '复算与报告不符')
    else:
        summary.write_text(json.dumps(result, indent=2)+'\n', encoding='utf8')
    print(json.dumps(result))


if __name__ == '__main__':
    try:
        main()
    except (ValueError, OSError, TypeError, KeyError) as exc:
        sys.exit(f'恢复试验未通过，检查轮次目录与原始记录。{exc}')
