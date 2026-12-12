"""Assemble a self-contained reader from the public export and a fresh ZIP replay."""
import base64
import hashlib
import json
from pathlib import Path
import re
import sys

from portable_materials import reader_copy

site = Path("dist-github-pages").resolve()
report, output = map(Path, sys.argv[1:])
replay = json.loads(report.read_text(encoding="utf8"))
files = {}
steps = {}


def local(path):
    path = path.split("?")[0]
    target = (site / path).resolve()
    if site not in target.parents or not target.is_file():
        raise ValueError(path)
    return target


def embed(path):
    name = path.split("?")[0]
    if name not in files:
        raw = reader_copy(name, local(name).read_bytes())
        files[name] = base64.b64encode(raw).decode() if name.endswith(".zip") else raw.decode("utf8")
    return files[name]


def literal(data):
    return json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")


for name, digest in replay["archiveHashes"].items():
    assert hashlib.sha256(local(name).read_bytes()).hexdigest() == digest, name
for row in replay["results"]:
    key = row["page"] + "/" + row["step"]
    assert key not in steps
    steps[key] = row

embed("glossary.json")
embed("technical-plans.zip")
embed("technical-plans/drill-catalog.csv")
embed("technical-plans/drill-sources.csv")
embed("technical-plans/TECHNICAL-PLAN.md")
embed("technical-plans/test-matrix.csv")
embed("technical-plans/review-sources.csv")
embed("technical-plans/case-plan.csv")
embed("technical-plans/project-template.md")
embed("module-architectures/plan.json")
for script in (site / "technical-plans").rglob("*.py"):
    embed(script.relative_to(site).as_posix())
index = json.loads(local("course-index.json").read_text(encoding="utf8"))
for method in index["pages"]:
    for suffix in (".html", ".zip"):
        embed("technical-plans/" + method["id"] + suffix)
found = set()
for module in index["modules"]:
    mid = module["id"]
    embed("plan-pages/" + mid + ".json")
    embed("technical-plans/" + mid + ".md")
    arch = json.loads(embed("module-architectures/" + mid + ".json"))
    embed(arch["overview"]["diagram"]["src"])
    for page in json.loads(embed("course-modules/" + mid + ".json"))["pages"]:
        embed("technical-plans/topics/" + page["id"] + ".md")
        embed(page["diagram"]["src"])
        for material in page["materials"]:
            embed(material["href"])
        for block in page["blocks"]:
            lab = block["browserLab"]
            if lab["kind"] == "prompt":
                for field, name in lab.items():
                    if field.endswith("Href"):
                        embed(name)
            if lab["kind"] == "python":
                key = page["id"] + "/" + lab["stepId"]
                row = steps[key]
                assert row["command"] == lab["command"].splitlines() and row["archive"] == lab["archiveHref"]
                found.add(key)
assert set(steps) == found and len(index["pages"]) == replay["pages"]

runtime = r"""
const cachedUrls=new Map();
function fromBundle(path){
  const key=path.split("?")[0];
  if(!Object.hasOwn(bundled,key))throw Error("缺少文件 "+key);
  return bundled[key];
}
function asset(path){
  const key=path.split("?")[0];
  if(!cachedUrls.has(key)){
    const raw=fromBundle(key);
    const zip=key.endsWith(".zip");
    const bytes=zip?Uint8Array.from(atob(raw),c=>c.charCodeAt(0)):
      key.endsWith(".html")?raw.replace(/href="(TD-[A-Z]+-?[0-9]+\.zip)"/g,(_,file)=>'href="'+asset("technical-plans/"+file)+'"'):raw;
    const type=zip?"application/zip":key.endsWith(".html")?"text/html;charset=utf-8":key.endsWith(".svg")?"image/svg+xml":"text/plain;charset=utf-8";
    cachedUrls.set(key,URL.createObjectURL(new Blob([bytes],{type})));
  }
  return cachedUrls.get(key);
}
function localDownloads(root) {
  for(const a of root.querySelectorAll('a[download][href^="technical-plans"],a[href^="technical-plans/"][href$=".html"]'))a.href=asset(a.getAttribute("href"))
}
const readLocal=path=>new Response(fromBundle(path));
const readerStore=(()=>{try{return window.localStorage}catch{return {getItem:()=>null,setItem:()=>{}}}})();
function showRecord(index,lab){
  const r=receipts[lab.pageId+"/"+lab.stepId],panel=labPanel(index);
  panel.innerHTML='<div class="lab-result"><b>本地复跑记录 · 已留档</b><p>此处展示打包前的实测记录。要执行命令，请下载原始演示包，解压后按上方命令重跑。</p>'+
    '<p>退出码 '+esc(r.exit.join(" → "))+'</p>'+
    (r.signal&&r.phases.includes("fault")?'<p>故障信号 '+esc(r.signal)+'</p>':'')+
    '<details><summary>结果文件与 SHA-256</summary><pre>'+esc(JSON.stringify(r.reportHashes,null,2))+'</pre></details></div>';
}
"""
html = local("index.html").read_text(encoding="utf8")
mobile_css = local("mobile.css").read_text(encoding="utf8")
html, linked = re.subn(r'<link rel="stylesheet" href="mobile\.css\?v=[a-f0-9]+">',
                      lambda _: "<style>" + mobile_css + "</style>", html)
assert linked == 1
html, removed = re.subn(r"^function runStaticPythonLab\(.*$", "", html, flags=re.M)
assert removed == 1
html = html.replace("runStaticPythonLab(", "showRecord(").replace("localStorage.", "readerStore.")
html = html.replace("fetch(new URL(href,document.baseURI))", "readLocal(href)").replace("await fetch(", "await readLocal(")
for expr in ["src", "diagram?.src||src", "x.href"]:
    html = html.replace("esc(" + expr + ")", "esc(asset(" + expr + "))")
html = html.replace(r'target=_blank rel=noreferrer href=\""+esc(asset(x.href))',r'download=\""+esc(x.href.split("/").pop())+"\" href=\""+esc(asset(x.href))')
html = html.replace("""download href="technical-plans/'+esc(id)+'.md">""",
                    """download="'+esc(id)+'.md" href="'+esc(asset("technical-plans/"+id+".md"))+'">""")
html = html.replace('document.getElementById("tutorial-content").innerHTML=body;renderPageToc()', 'document.getElementById("tutorial-content").innerHTML=body;localDownloads(document.getElementById("tutorial-content"));renderPageToc()')
html = html.replace('root.innerHTML=body;', 'root.innerHTML=body;localDownloads(root);')
html = re.sub(r'(function renderPathOverview\(\)\{.*?);renderPageToc\(\)', r'\1;localDownloads(document.getElementById("tutorial-content"));renderPageToc()', html)
html = html.replace("在页面运行", "查看复跑记录")
html = html.replace("在浏览器里做第一次实验", "离线阅读版 · 实验记录与材料")
html = html.replace("浏览器首次运行时需要联网加载 Python。", "如需重新运行，请下载原始演示包，在本地执行命令。")
html = html.replace("<title>", "<title>离线版 · ", 1)
assert "fetch(" not in html and "new Worker(" not in html and "technical-plans/'+esc" not in html
assert "showRecord(Number(" in html and 'download=\\""+esc(x.href' in html
script = local("lesson-calculator.js").read_text(encoding="utf8").replace("</script", r"<\/script")
bootstrap = "<script>" + script + "</script>\n<script>const bundled=" + literal(files) + ",receipts=" + literal(steps) + ";" + runtime + "</script>"
entry = '<script defer src="lesson-calculator.js"></script>'
assert html.count(entry) == 1
output.parent.mkdir(parents=True, exist_ok=True)
output.write_text(html.replace(entry, bootstrap), encoding="utf8")
print(output.name, len(files), "embedded files,", len(steps), "replay records,", output.stat().st_size, "bytes")
