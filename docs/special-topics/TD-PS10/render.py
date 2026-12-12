"""Render 方案.md and include only the reviewed lab records from a separate staging kit."""
import argparse
import base64
import json
from hashlib import sha256
from io import BytesIO
from pathlib import Path
import re
import shutil
import zipfile

from bs4 import BeautifulSoup
from markdown_it import MarkdownIt

HERE = Path(__file__).resolve().parent
GROUP = {1:"测试准备", 5:"超时与重试", 10:"限流与降级", 15:"压测与恢复", 21:"发布评审与执行包"}
SMALL = {
    "topology": ["调用方分别发出关键和普通请求。","网关控制超时、配额和权限。","故障代理只改变指定的主路，备用单独记录。","用原始操作号查最终流水，和客户端收到的结果逐笔核对。"],
    "late": ["调用方提交写入。","5.5 ms 后写服务已经提交。","约 125 ms 时调用方收到 504，按原键查到 1 笔。","约 271 ms 时写服务才尝试回包。"],
    "stream": ["迟首字。6 次心跳后仍无正文，351.3 ms 超时。","出字后停顿。27.4 ms 收到正文，随后 4 次心跳，278.7 ms 停止。"],
    "fallback": ["先查权限与必要条件。不满足就停止交付。","可省略辅助项时，标明缺少的内容并返回主结果。","不可省略时，先查合规快照，再考虑备用容量。","无合适替代就明确失败。已可靠接单才可返回查询号。"],
    "breaker": ["闭合时正常请求。失败达到阈值后打开保护。","冷却结束只发有限探测。失败重新打开，达标才闭合。","逐档加回实际流量。任一组超限就退回安全档。"],
    "relapse": ["第 2 窗普通读 8 次失败，退到 1 次探测。","第 5 窗再次失败，第 6 窗重做探测。","第 7、8 窗各 4 笔成功，第 9–11 窗各 8 笔成功。"],
    "queue": ["撤障时 12 项，第一窗升到 13 项。","随后为 12、11、8、5、2 项。","第 7 窗首次清空，连续 3 窗为空后再核对流水。"],
}
MOBILE_FLOW = [
    ("确认版本、范围和阈值","撤障责任未落实，暂不开始。"),
    ("跑基线和隔离预演","故障未命中或对照异常，修好后重新预演。"),
    ("逐项注入故障","达到停测线就撤障、查账，修复后重测基线。"),
    ("分档恢复流量","再次恶化就退档，重新计时。"),
    ("核对记录和未决事项","有失败或缺项时禁止放量。"),
    ("按批准比例灰度","异常时回退并重新核对恢复情况。"),
]


def stage(kit):
    for name in ("lab","network","load","field","figures","quota","recovery","stream","fallback"):
        shutil.copytree(HERE/name,kit/name,dirs_exist_ok=True,ignore=shutil.ignore_patterns("__pycache__",".*"))
    for name in ("方案.md","README.md","verify.py"):
        shutil.copyfile(HERE/name,kit/name)
    shutil.copyfile(HERE.parents[2]/"scripts/run_plan.py",kit/"run_plan.py")


def portable(kit):
    # Never add a user's working copies of approved configs, trials or reports to the download.
    paths = [Path("README.md"),Path("方案.md"),Path("verify.py"),Path("run_plan.py")]
    for section in ("lab","network","load","field","figures","quota","recovery","stream","fallback"):
        paths += [p.relative_to(HERE) for p in (HERE/section).glob("*") if p.is_file() and not p.name.startswith(".")]
    for folder in ("lab/round-01","lab/negative-01","lab/round-02","load/evidence","network/evidence",
                   "stream/evidence","fallback/evidence","recovery/evidence"):
        paths += [p.relative_to(kit) for p in (kit/folder).rglob("*") if p.is_file() and not p.name.startswith(".")]
    files = {}
    for p in sorted(paths):
        if (kit/p).is_symlink() or kit not in (kit/p).resolve().parents:
            raise ValueError(str(p))
        files[str(p)] = (kit/p).read_bytes()
    return files


def archive(files):
    manifest = "".join(sha256(data).hexdigest()+"  "+key+"\n" for key,data in files.items()).encode()
    buf = BytesIO()
    with zipfile.ZipFile(buf,"w",zipfile.ZIP_DEFLATED) as z:
        for key,value in {**files, "SHA256SUMS":manifest}.items():
            z.writestr("TD-PS10/"+key,value)
    return buf.getvalue(),manifest


def mobile_bars(name,kit):
    if name=="relapse":
        data=json.loads((kit/"recovery/evidence/summary.json").read_bytes())["windows"]
        values=[(r["window"],r["ordinary"]["sent"],r["hits"]>0) for r in data]
        title="普通读 · 每窗请求数"
        note="第 2、5 窗全部失败，下一窗退回 1 笔探测。"
    else:
        data=(kit/"lab/round-01/events.jsonl").read_text().splitlines()
        trace=[json.loads(line) for line in data]
        values=[("初",12,False)]+[(i,r["pending"],i==1) for i,r in enumerate(
            (r for r in trace if r["event"]=="window"),1)]
        title="待处理任务 · 每窗结束时"
        note="首窗仍在增长，第 7 窗开始连续三窗为空。"
    tallest=max(n for _,n,_ in values)
    graph='<div class="columns" aria-hidden="true"><b>'+title+'</b><div>'
    for x,n,bad in values:
        color="fault" if bad else "success"
        graph+=f'<span class="{color}"><strong>{n}</strong><i style="height:{90*n/tallest:.1f}px"></i>{x}</span>'
    return graph+'</div><small>'+note+'</small></div>'


def graphic(match,kit):
    cap,name=match.groups()
    svg=(HERE/"figures"/(name+".svg")).read_text()
    if name=='isolation':
        mini='<div class="minibars"><b>共享 3 个名额 · 成功 P95 为 49 ms</b><div><i style="width:36%">18 成功</i><em>32 被拒</em></div><b>保留 1 个名额 · 成功 P95 为 37 ms</b><div><i style="width:100%">50 成功</i></div></div>'
    elif name=='flow':
        mini='<div class="miniflow">'+''.join(f'<div><b>{i:02d}　{a}</b><span>{b}</span></div>' for i,(a,b) in enumerate(MOBILE_FLOW,1))+'</div>'
    else:
        mini='<ol class="steps">'+''.join('<li>'+a+'</li>' for a in SMALL[name])+'</ol>'
    if name in ("relapse","queue"):
        mini=mobile_bars(name,kit)+mini
    return f'<figure class="chart-{name}">{mini}<button class="visual" aria-label="放大{cap}">{svg}<span>放大查看 ↗</span></button><figcaption>{cap}</figcaption></figure>\n'


def table_labels(match):
    table=BeautifulSoup(match[0],"html.parser").table
    names=[c.get_text() for c in table.find_all("th")]
    table["class"]="cols"+str(len(names))
    for row in table.tbody.find_all("tr"):
        for cell,label in zip(row.find_all("td"),names):
            cell['data-label']=label
    return str(table)


def render(raw,download,kit):
    md=MarkdownIt("commonmark",{"html":True}).enable("table")
    sections=re.split(r"^## (?=\d\d　)",raw,flags=re.M)
    toc=body=group=""
    for i,chunk in enumerate(sections,1):
        num=f"{i:02d}"
        meta,content=chunk.split("\n",1)
        title=meta.removeprefix("# " if i==1 else num+"　")
        if i in GROUP:
            group=GROUP[i]
            toc+=f"<b>{group}</b>"
        label={1:"并发隔离的代价",7:"写入后的 504",8:"AI 流式响应计时",14:"模型切换与质量复核",15:"只读压测基线",18:"探测与恢复流量",19:"恢复途中再次失败",21:"停止、回退与发布",22:"现场执行清单",23:"复核和重跑实验"}.get(i,title)
        toc+=f'<a href="#s{num}"><span>{num}</span>{label}</a>'
        content=re.sub(r"^!\[(.+?)\]\(figures/(\w+)\.svg\)$",lambda m:graphic(m,kit),content,flags=re.M)
        blocks=re.sub("<table>.*?</table>",table_labels,md.render(content),flags=re.S)
        if i==1:
            title=title.replace("与故障恢复测试","<span>与故障恢复测试</span>")
        h="h1" if i==1 else "h2"
        body+=f'<article id="s{num}"><div class="cap"><span>{num}　/　{group}</span><b>TD-PS10　·　可靠性测试</b></div><{h}>{title}</{h}>'+blocks+f'<div class="folio"><span>测试开发 × AI　/　接口与系统集成</span><span>2026.12.12　　 {num} / {len(sections)}</span></div></article>'
    return '''<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>超时、限流、降级与故障恢复测试方案 · TD-PS10</title><style>'''+(HERE/"layout.css").read_text()+'''</style></head><body>
<header><button id="nav" aria-controls="toc" aria-expanded="false">目录</button><a href="#s01">可靠性测试方案</a><small>TD-PS10　/　第二版</small>
<a class="kit" download="TD-PS10-脚本与原始数据.zip" href="data:application/zip;base64,'''+download+'''">下载脚本<span>与原始数据</span></a><button type="button" id="print">打印</button></header>
<div class="veil"></div><nav id="toc" aria-label="方案目录">'''+toc+'</nav><main>'+body+'''</main>
<dialog aria-label="技术图放大"><button id="close">关闭</button><button id="scale" aria-pressed="false">放大细看</button><div class="window"></div></dialog>
<script>'''+(HERE/'reader.js').read_text()+'''</script></body></html>'''


if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("kit",type=Path)
    parser.add_argument("--package",action="store_true")
    args=parser.parse_args()
    kit=args.kit.resolve()
    if not (kit/"lab/round-01/run.json").is_file() or kit==HERE:
        parser.error("请传入一份含完整实验记录的执行包工作副本")
    stage(kit)
    files=portable(kit)
    encoded=base64.b64encode(archive(files)[0]).decode()
    page=render(files["方案.md"].decode(),encoded,kit).encode()
    (kit/"方案.html").write_bytes(page)
    dest=kit.parent
    name="TD-PS10-超时、限流、降级与故障恢复测试方案-v2"
    (dest/(name+".html")).write_bytes(page)
    if args.package:
        files["方案.html"]=page
        files["方案.pdf"]=(kit/"方案.pdf").read_bytes()
        if (kit/"方案.pdf").stat().st_mtime < max(f.stat().st_mtime for f in HERE.glob("*") if f.is_file()):
            raise ValueError("请重新打印最新文稿")
        (dest/(name+".pdf")).write_bytes(files["方案.pdf"])
        complete,manifest=archive(files)
        (kit/"SHA256SUMS").write_bytes(manifest)
        (dest/"TD-PS10-执行与证据包-v2.zip").write_bytes(complete)
        print("files",len(files),"sha256",sha256(complete).hexdigest())
