"""Local-only Toxiproxy downstream delay test. Python 3.9+, macOS or Linux with lsof."""
import argparse
from contextlib import closing
from hashlib import sha256
from http.client import HTTPConnection
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import re
import shutil
import socket
import subprocess
import sys
import threading
import time
from uuid import uuid4

HOST = '127.0.0.1'
RULE = dict(name='return_delay', type='latency', stream='downstream', toxicity=1.0,
            attributes=dict(latency=350, jitter=0))
COUNTS = dict(baseline=2, delay=3, recovery=5)


def save(path, value):
    path.write_text(json.dumps(value,ensure_ascii=False,indent=2)+'\n',encoding='utf8')


def own_api_port(proc):
    # Ask the OS which socket OUR new process holds. No probing of existing proxies.
    end = time.monotonic()+4
    while proc.poll() is None and time.monotonic()<end:
        out = subprocess.run(['lsof','-nP','-a','-p',str(proc.pid),'-iTCP','-sTCP:LISTEN','-Fn'],
                             capture_output=True,text=True,timeout=2).stdout
        found = re.findall(r'^n127\.0\.0\.1:(\d+)$',out,re.M)
        if len(found)==1:
            return int(found[0])
        time.sleep(.03)
    raise RuntimeError('无法确认独立控制端口，停止演练')


def free(port):
    with closing(socket.socket()) as s:
        s.setsockopt(socket.SOL_SOCKET,socket.SO_REUSEADDR,1)
        try:
            s.bind((HOST,port))
            return True
        except OSError:
            return False


def run(out,exe):
    version=subprocess.check_output([str(exe),'-version'],text=True,stderr=subprocess.STDOUT).strip()
    if not version.endswith(' 2.12.0'):
        sys.exit('需要 toxiproxy-server 2.12.0')
    out.mkdir(exist_ok=False,parents=True)
    start=time.monotonic_ns()
    def ms():
        return round((time.monotonic_ns()-start)/1e6,3)
    rec=dict(version=version,exe_sha256=sha256(exe.read_bytes()).hexdigest(),
             source_sha256=sha256(Path(__file__).read_bytes()).hexdigest(),
             clock='monotonic_ms',connect_limit_ms=500,read_limit_ms=120,
             client=[],origin=[],control=[])
    class Origin(BaseHTTPRequestHandler):
        def log_message(self,*args):
            pass
        def do_GET(self):
            rid=self.path[1:]
            data=rid.encode()
            sample=dict(id=rid,commit=ms())
            rec['origin'].append(sample)
            self.send_response(200)
            self.send_header('Content-Length',str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            self.wfile.flush()
            sample['sent']=ms()

    def api(method,path,data=None):
        if child.poll() is not None:
            raise RuntimeError('独立代理已退出')
        with closing(HTTPConnection(HOST,port,timeout=2)) as c:
            c.request(method,path,json.dumps(data) if data else None,{'Content-Type':'application/json'})
            r=c.getresponse()
            body=r.read()
            value=json.loads(body) if body else None
            rec['control'].append(dict(at=ms(),method=method,path=path,status=r.status,response=value))
            if not 200<=r.status<300:
                raise RuntimeError(body)
            return value

    def requests(phase):
        for i in range(COUNTS[phase]):
            rid=f'{phase}-{i+1}'
            row=dict(id=rid,start=ms())
            rec['client'].append(row)
            stage='connect'
            with closing(HTTPConnection(HOST,proxy,timeout=.5)) as c:
                try:
                    c.connect()
                    row['connected']=ms()
                    stage='write'
                    c.request('GET','/'+rid)
                    c.sock.settimeout(.12)
                    row['read_start']=ms()
                    stage='headers'
                    r=c.getresponse()
                    stage='body'
                    row.update(status=r.status,echo=r.read().decode(),result='reply')
                except socket.timeout:
                    row['result']=stage+'_timeout'
                row['end']=ms()
                if 'read_start' in row:
                    row['read_ms']=round(row['end']-row['read_start'],3)

    name='ps10_'+uuid4().hex[:12]
    path='/proxies/'+name
    rec['name']=name
    with ThreadingHTTPServer((HOST,0),Origin) as server, (out/'server.log').open('w') as log:
        worker=threading.Thread(target=server.serve_forever,kwargs={'poll_interval':.03},daemon=True)
        worker.start()
        child=subprocess.Popen([str(exe),'-host',HOST,'-port','0'],stdout=log,stderr=log)
        try:
            port=own_api_port(child)
            origin=server.server_port
            reply=api('POST','/proxies',dict(name=name,listen=HOST+':0',upstream=f'{HOST}:{origin}',enabled=True))
            proxy=int(reply['listen'].split(':')[1])
            rec['ports']=dict(control=port,proxy=proxy,origin=origin)
            try:
                api('GET',path+'/toxics')
                requests('baseline')
                api('POST',path+'/toxics',RULE)
                try:
                    api('GET',path+'/toxics')
                    requests('delay')
                finally:
                    api('DELETE',path+'/toxics/'+RULE['name'])
                api('GET',path+'/toxics')
                requests('recovery')
            finally:
                api('DELETE',path)
                api('GET','/proxies')
        finally:
            child.terminate()
            try:
                child.wait(timeout=3)
            except subprocess.TimeoutExpired:
                child.kill()
                child.wait()
            rec['child_exited']=child.poll() is not None
            server.shutdown()
            worker.join()
            save(out/'events.json',rec)
    rec['ports_released']={k:free(v) for k,v in rec['ports'].items()}
    save(out/'events.json',rec)


def check(out):
    d=json.loads((out/'events.json').read_text())
    org=d['origin']
    rows=d['client']
    ids=[f'{p}-{i+1}' for p,n in COUNTS.items() for i in range(n)]
    if (d['source_sha256']!=sha256(Path(__file__).read_bytes()).hexdigest() or
        [r['id'] for r in rows]!=ids or sorted(r['id'] for r in org)!=sorted(ids) or
        any('sent' not in r for r in org)):
        raise ValueError('源文件不符、请求不齐、服务端记录缺失或重复')
    path='/proxies/'+d['name']
    tox=path+'/toxics'
    commands=[('POST','/proxies'),('GET',tox),('POST',tox),('GET',tox),
              ('DELETE',tox+'/return_delay'),('GET',tox),('DELETE',path),('GET','/proxies')]
    ctl=d['control']
    if [(e['method'],e['path']) for e in ctl]!=commands or any(not 200<=e['status']<300 for e in ctl):
        raise ValueError('控制面记录不完整')
    route=ctl[0]['response']
    if (route['name']!=d['name'] or not route['enabled'] or
        route['listen']!=f"{HOST}:{d['ports']['proxy']}" or
        route['upstream']!=f"{HOST}:{d['ports']['origin']}" or
        not d['version'].endswith(' 2.12.0')):
        raise ValueError('代理路径或版本与记录不一致')
    fail=[]
    if [ctl[i]['response'] for i in (1,3,5,7)]!=[[],[RULE],[],{}]:
        fail.append('代理或规则状态有误')
    if not d['child_exited'] or not all(d['ports_released'].get(k) for k in ('control','proxy','origin')):
        fail.append('清理未确认')
    if (d['connect_limit_ms'],d['read_limit_ms'])!=(500,120):
        fail.append('超时预算改变')
    written={r['id']:r for r in org}
    for r in rows:
        item=written[r['id']]
        rid=r['id']
        lo,hi={'baseline':(1,2),'delay':(3,4),'recovery':(5,6)}[rid.split('-')[0]]
        ok=(ctl[lo]['at']<=r['start']<=r.get('connected',-1)<=r.get('read_start',-1)<=r['end']<=ctl[hi]['at']
            and r['start']<=item['commit']<=item['sent'])
        if 'read_start' in r and abs(r['end']-r['read_start']-r['read_ms'])>.002:
            raise ValueError('读取耗时与原始时间不符')
        if rid.startswith('delay'):
            ok=ok and r['result']=='headers_timeout' and item['sent']<r['end'] and 115<=r['read_ms']<350
        else:
            ok=ok and r['result']=='reply' and r['status']==200 and r['echo']==rid and r['read_ms']<120
        if not ok:
            fail.append(rid)
    return dict(result='FAIL' if fail else 'PASS',failed=fail,origin_writes=len(org),
                connected=sum('connected' in r for r in rows),
                read_timeout_ms=[r['read_ms'] for r in rows if r['result']=='headers_timeout'],
                baseline_ok=sum(r['result']=='reply' and r['id'].startswith('baseline') for r in rows),
                recovery_ok=sum(r['result']=='reply' and r['id'].startswith('recovery') for r in rows),
                all_ports_released=all(d['ports_released'].values()))


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('out',type=Path)
    ap.add_argument('--server',default='toxiproxy-server')
    ap.add_argument('--verify',action='store_true')
    args=ap.parse_args()
    if not args.verify:
        exe=shutil.which(args.server)
        if not exe or not shutil.which('lsof'):
            ap.error('请提供 toxiproxy-server 2.12.0 与 lsof')
        run(args.out,Path(exe).resolve())
    summary=check(args.out)
    output=args.out/'summary.json'
    if args.verify:
        if summary!=json.loads(output.read_text()):
            raise ValueError('原始证据与结果摘要不符')
    else:
        save(output,summary)
    print(json.dumps(summary,ensure_ascii=False))
    if summary['result']!='PASS':
        sys.exit(1)


if __name__=='__main__':
    try:
        main()
    except (ValueError, OSError, KeyError, RuntimeError) as error:
        print('待核',error,file=sys.stderr)
        sys.exit(2)
