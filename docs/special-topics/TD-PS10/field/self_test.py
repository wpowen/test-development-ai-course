from pathlib import Path
import tempfile,subprocess,sys,csv,json,shutil
r=Path.cwd()
def run(args,expected):
 p=subprocess.run([sys.executable,'-B',*args],capture_output=True,text=True)
 assert p.returncode==expected,(args,p.returncode,p.stdout[-200:],p.stderr[:200])
def rows(p):
 with p.open(encoding='utf-8-sig',newline="") as f:return list(csv.reader(f))
def save(p,records):
 with p.open("w",encoding="utf-8-sig",newline="") as f:csv.writer(f).writerows(records)
with tempfile.TemporaryDirectory() as t:
 d=Path(t)
 profile=json.loads(Path("field/profile.json").read_text())
 run(['field/freeze.py','field/profile.json',d/'bad'],2)
 assert not (d/'bad').exists()
 trial={k:('已填写的工具测试字段-'+k if v=="" else v) for k,v in profile.items()}
 trial['配置清单']=['cfg-a','cfg-b']
 trial['能力取舍']={k:'纳入' for k in trial['能力取舍']}
 p=d/"dry.json"
 p.write_text(json.dumps(trial))
 run(['field/freeze.py',p,d/'dry'],0)
 f=d/'dry/records'
 run(['run_plan.py','report',f],2)
 results=rows(f/'results.csv')
 assert len(results)==49
 for x in results[1:]:
  x[3:]=[trial['候选版本'],x[2],trial['环境'],"test","核对","测试占位","证据","通过",""]
 save(f/"results.csv",results)
 run(['run_plan.py','report',f],0)
 save(f/"results.csv",results[:-1])
 run(['run_plan.py','report',f],2)
 results[1][3]="wrong"
 save(f/"results.csv",results)
 run(['run_plan.py','report',f],2)
 results[2][-2:]=["失败","open"]
 results[2][-3]=""
 save(f/"results.csv",results[:-1])
 run(['run_plan.py','report',f],1)
 trial['能力取舍']['模型']='不适用，无模型路径'
 p.write_text(json.dumps(trial))
 run(['field/freeze.py',p,d/'excluded'],0)
 assert len(rows(d/'excluded/plan.csv'))==47
 q=d/'drop'
 shutil.copytree('lab/round-01',q)
 log=q/'events.jsonl'
 log.write_bytes(b''.join(log.read_bytes().splitlines(keepends=True)[1:]))
 run(['lab/check.py',q],2)
 print('PASS: blank blocked, 24 x 2 separate, exclusion, no-run, matched pass, missing, wrong version, failure + evidence gap, missing event')
