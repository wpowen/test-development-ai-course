"""Render one self-contained, printable field guide from its method and actual experiment output."""
import json
from html import escape as e
from pathlib import Path

HERE = Path(__file__).resolve().parent
CSS = (HERE / "drill-reader.css").read_text(encoding="utf8")
JS = (HERE / "drill-reader.js").read_text(encoding="utf8")
BASE = "https://wpowen.github.io/test-development-ai-course/"
FIELDS = ["场景", "前置条件", "操作", "观察位置", "判定条件", "清理与复测"]
START = "python3 -B lab.py verify\npython3 -B lab.py run trial-01\npython3 -B lab.py verify trial-01"
INIT = "python3 -B lab.py init work-01"
PROJECT = "python3 -B lab.py prepare work-01 project-01"
REPORT = "python3 -B lab.py report project-01"
FOCUS = "python3 -B focus.py --format"
COMPARE = "python3 -B focus.py --check expected.json observed.jsonl"
RUN_NOTE = ("下载并解压本篇执行包，进入含 lab.py 的目录。使用 Python 3.9 或更高版本的标准库。"
            "第一条命令复核随包数据，第二条在本地运行实验，第三条重新读取新记录并核对报告。"
            "不连接外部服务。再次运行请换新目录，保留原先的错误记录。")
RESULT_NOTE = ("单次判断中，0 表示没有发现偏差，1 表示命中违规，2 表示缺证或数据格式有误。"
               "整组实验要求故障被检出、删证无法放行、重新运行恢复正常。整组退出 0 表示这些对照成立。"
               "复原轮从干净状态开始，已经发生的写入和仍在途的任务需要另做现场核对。")
PLAN_NOTE = ("在 work-01/scope.csv 中保留全部场景，逐行填是或否、取舍理由、复核人和复核日期（YYYY-MM-DD）。"
             "在 work-01/plan.csv 中只保留选中的用例，保留原编号。填入版本、需求、风险、配置、环境、禁止结果、时限与负责人。"
             "结合业务约定细化预期，同一用例跨配置分行。下条命令会核对范围并冻结两张表，请另存摘要。"
             "多专题合并或另加新用例时，使用总包的项目模板和 run_plan.py，单独评审合并后的范围。")
REPORT_NOTE = ("按冻结清单执行，在 project-01/results.csv 填实际环境、实测版本和配置、运行号、结果、执行人、证据位置及结论。"
               "结论可填通过、失败、阻塞、未执行或待核。失败要关联缺陷。下方命令只查记录，"
               "不替代负责人核对原始证据。修复后换新轮次复测，保留失败轮。")
FORMAT_NOTE = ("第一行给出 expected.json 的结构，按已批准范围填写 version 与应查的 ids。第二行展示 observed.jsonl 的一行，"
               "每行记录一项的 id、实测 version、原件位置 evidence 和采集数据 data。分别从计划与执行端取数，替换全部示意值后运行。"
               "格式样本与实验产生的 JSON 用途不同。")


INLINE_NOTE = ("在 macOS 或 Linux 终端复制整段运行，只用 Python 标准库。"
               "第一组应打印空列表，第二组应指出偏差。先看哪些字段改变了，再对照自己的观测来源。")


def p(text):
    return "".join(f"<p>{e(part).replace(chr(10), '<br>')}</p>" for part in text.split("\n\n") if part)


def command(code, label="在解压目录执行"):
    return (f'<div class="box"><div class="bar"><span>{e(label)}</span>'
            '<button type="button" data-copy aria-live="polite">复制命令</button></div>'
            f'<pre tabindex="0"><code>{e(code)}</code></pre></div>')


def as_text(value):
    text = json.dumps(value, ensure_ascii=False, sort_keys=True)
    return text if len(text) < 160 else text[:149] + "…（见原始记录）"


def changes(a, b, path=""):
    if type(a) is type(b) and a == b:
        return
    if isinstance(a, dict) and isinstance(b, dict):
        for key in sorted(set(a) | set(b)):
            name = key if not path else path + "." + key
            if key not in b or key not in a:
                yield name, as_text(a[key]) if key in a else "∅", as_text(b[key]) if key in b else "∅"
            else:
                yield from changes(a[key], b[key], name)
    elif isinstance(a, list) and isinstance(b, list):
        for i in range(max(len(a), len(b))):
            name = f"{path}[{i}]"
            if i >= len(a) or i >= len(b):
                yield name, as_text(a[i]) if i < len(a) else "∅", as_text(b[i]) if i < len(b) else "∅"
            else:
                yield from changes(a[i], b[i], name)
    else:
        yield path, as_text(a), as_text(b)


def observations(f, files, result):
    reference = json.loads(files["normal.json"])["data"]
    blocks = ['<p class="caption">以下对照由包内程序生成，只说明这组输入下的行为。按字段路径比较，数组下标从 0 开始，∅ 表示该位置没有值。列表顺序变化也会产生差异，判断业务影响时按原始标识核对。</p>']
    for key, (condition, explanation) in f["FAULTS"].items():
        issue = result[key]["issues"]
        diff = list(changes(reference, json.loads(files[key + ".json"])["data"]))
        assert diff and issue, key
        rows = "".join(f"<code>{e(field)}</code><span>{e(left)}</span><span>{e(right)}</span>" for field, left, right in diff[:6])
        blocks.append(f'<section class="record" id="test-{key}"><div class="head"><h3>{e(condition)}</h3>'
                      f'<span class="tag">{key}.json</span></div><div class="content">'
                      f'{p(explanation)}<div class="diagnosis"><b>复算结果</b>{p(chr(10).join(issue))}</div>'
                      '<div class="diff"><b>记录位置</b><b>对照</b><b>改变条件后</b>' + rows + '</div>' +
                      (f'<p class="caption">已列出前 6 处，共 {len(diff)} 处。展开原始记录可看全量。</p>' if len(diff) > 6 else "") +
                      '<details class="raw"><summary>展开这轮原始记录</summary><pre tabindex="0">' +
                      e(files[key + ".json"].decode()) + "</pre></details></div></section>")
    for role, title in [("normal", "正常对照"), ("missing", "删去一项观测"), ("recovery", "复原重跑")]:
        blocks.append(f'<details class="raw"><summary>{title} · {role}.json · 退出码 {result[role]["code"]}</summary>'
                      f'<pre tabindex="0">{e(files[role+".json"].decode())}</pre></details>')
    return "".join(blocks)


def study_html(data):
    columns, rows = data["columns"], data["rows"]
    maxima = {}
    for i, values in enumerate(zip(*rows)):
        if i and all(type(v) in (int, float) for v in values) and 0 <= min(values) < max(values):
            maxima[i] = max(values)
    head = "".join(f'<th scope="col">{e(label)}</th>' for label in columns)
    body = []
    for row in rows:
        cells = [f'<th scope="row" data-label="{e(columns[0])}">{e(str(row[0]))}</th>']
        for i, value in enumerate(row[1:], 1):
            mark = f' style="--w:{100 * value / maxima[i]:.2f}%"' if i in maxima else ""
            cells.append(f'<td data-label="{e(columns[i])}"{mark}>{e(str(value))}</td>')
        body.append("<tr>" + "".join(cells) + "</tr>")
    note = ("色条只在同一列内比较，以该列最大值为满格。" if maxima else "") + "合成输入的计算结果保存在 evidence/study.json。"
    return (p(data["method"]) + f'<table class="study" aria-label="{e(data["title"])}"><thead><tr>{head}</tr>'
            f'</thead><tbody>{"".join(body)}</tbody></table><p class="caption">{note}</p>' +
            '<div class="emphasis">' + p(data["interpretation"]) + '</div>')


def cases_html(cases):
    body = ['<div class="tools"><input id="find" type="search" aria-label="搜索现场用例" placeholder="按条件、动作或判据查找用例">'
            '<button id="expand">展开匹配项</button><button id="shrink">收起</button>'
            '<span id="case-info" role="status" class="caption"></span></div>']
    for i, case in enumerate(cases, 1):
        body.append(f'<details class="case" id="case-{i}"{" open" if i == 1 else ""}><summary><span>C{i:02}</span>{e(case[0])}</summary><dl>')
        for label, value in zip(FIELDS[1:], case[1:]):
            style = ' class="accept"' if label == "判定条件" else ""
            body.append(f'<dt>{label}</dt><dd{style}>{e(value)}</dd>')
        body.append("</dl></details>")
    return "".join(body)


def sources(m, f):
    seen = set()
    for label, url, use in list(f["SOURCES"]) + list(m["focus"]["sources"]):
        if (label, url, use) not in seen:
            seen.add((label, url, use))
            yield label, url, use


def render(topic, m, f, wide, evidence, results, online=True):
    title, experiment, focus = e(m["title"]), e(f["TITLE"]), m["focus"]
    sections, toc = [], []
    href = BASE + "#" + topic
    def part(anchor, name, body, guide=False):
        toc.append(f'<a href="#{anchor}"><span>{len(toc)+1:02}</span>{e(name)}</a>')
        sections.append(f'<section id="{anchor}" class="{"guide" if guide else "part"}" tabindex="-1">'
                        f'<h2>{e(name)}</h2><div>{body}</div></section>')

    route = "".join(f'<li><div><b>{e(where)}</b>{e(what)}</div></li>' for where, what in f["ROUTE"])
    chart = f'<figure class="figure">{wide}{m["compact"]}<figcaption>{e(m["caption"])}</figcaption><button id="zoom">放大流程图</button></figure>'
    part("design", f["TITLE"], '<div class="split">' + chart + '<div><h3>取证路径</h3><ol class="route">' +
         route + '</ol></div></div>')
    steps = "".join(f'<li>{e(step)}</li>' for step in m["steps"])
    part("prepare", "环境与执行顺序", '<div class="split"><div><h3>准备</h3>' + p(m["setup"]) +
         '<div class="emphasis"><h3>怎样判定</h3>' + p(m["criteria"]) +
         '</div></div><ol class="method">' + steps + '</ol></div>')
    for n, section in enumerate(f["GUIDE"], 1):
        part(f"guide-{n}", section[0], p(section[1]) +
             (command(section[2], "按本节条件调整后执行") if len(section) == 3 else ""), True)
    study = json.loads(evidence["study.json"])
    part("study", study["title"], study_html(study))
    if "workbench" in f:
        part("workbench", "动手核对页面行为",
             p("以下操作只影响本页。若需单独调试，可在解压后打开 assets/workbench.html。") +
             '<iframe sandbox="allow-scripts" title="本地操作页" srcdoc="' + e(f["workbench"]) + '"></iframe>')
    first = next(iter(f["FAULTS"]))
    part("replay", "在本机复现实验", p(RUN_NOTE) + command(START) + p(RESULT_NOTE) +
         p("只看一条故障记录可以运行下面这条命令。预期退出 1，对照下一节的诊断。") +
         command(f"python3 -B lab.py check trial-01/{first}.json") +
         '<p class="caption">原始记录存放在 evidence/，新一轮写到 trial-01/。只在副本中改动输入或实现。manifest.json 可用于检查文件变化，不能证明提交人身份。</p>')
    part("signals", "从原始记录定位偏差", observations(f, evidence, results))
    part("cases", "现场用例", p("下列用例供项目选用。先确认隔离范围、终止条件和撤销权限。现场状态、责任人和证据留给实际执行人填写。") +
         cases_html(f["CASES"]))
    part("focus", focus["title"], p(focus["capture"]) + p(focus["interpret"]) +
         '<details class="snippet"><summary>直接运行这条检查，无需下载</summary>' +
         p(INLINE_NOTE) + command(focus["inline"], "只在内存中复算") + '</details>' +
         '<h3>用项目数据核对这条规则</h3>' + command(FOCUS) + p(FORMAT_NOTE) + command(COMPARE, "替换为自己的清单和观测后执行") +
         p("0 表示本项未查出偏差，1 表示有违规，2 表示只有缺证或格式问题。违规与缺证并存时两者都列出，返回 1。"))
    part("project", "项目执行与复测", command(INIT, "创建工作副本，保留原包") + p(PLAN_NOTE) + command(PROJECT, "补全用例并复核范围后执行") + p(REPORT_NOTE) +
         command(REPORT, "完成现场记录后执行") + "<h3>交接时保留什么</h3>" + p(m["delivery"]))
    part("references", "技术依据与适用范围", '<ul class="readings">' +
         "".join(f'<li><a target="_blank" rel="noreferrer" href="{e(url)}">{e(label)}</a>{e(use)}</li>' for label,url,use in sources(m,f)) +
         '</ul>')
    action = (f'<a class="action primary" href="{topic}.zip" download="{topic}.zip"><span class="long">下载执行与证据包</span>'
              '<span class="short">下载执行包</span></a>' if online else
              '<a class="action primary" href="field/cases.csv" download="cases.csv">用例表</a>')
    return f"""<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title} · {topic}</title><style>{CSS}</style></head><body id="top">
<header><button id="menu" type="button" aria-expanded="false" aria-controls="contents">目录</button>
<a class="brand" href="{href}">测试开发 × AI<span>{topic}　/　测试实施方案</span></a>
<button id="print" type="button">打印或存为 PDF</button>{action}</header>
<div class="layout"><nav id="contents" aria-label="本篇目录"><strong>本篇目录</strong>{''.join(toc)}</nav>
<main><div class="kicker">{topic}　/　{len(f['CASES'])} 条现场用例　·　{len(f['FAULTS'])} 组故障对照</div>
<h1>{title}</h1><p class="lead">{e(m['scope'])}</p>
<div class="jump"><a href="#replay">运行实验 ↓</a><a href="#signals">查看原始记录 ↓</a><a href="#cases">选取现场用例 ↓</a></div>
{''.join(sections)}
<footer><a href="{href}">返回方法页</a><a href="#top">回到开头 ↑</a></footer></main></div>
<dialog id="diagram" aria-label="查看流程图"><form method="dialog"><strong>测试流程</strong><button>关闭</button></form><div tabindex="0" class="zoom-scroll"></div></dialog><script>{JS}</script></body></html>""".encode()


def md_code(text):
    return "\n~~~sh\n" + text + "\n~~~\n"


def markdown(topic, m, f, results, study):
    focus = m["focus"]
    parts = ["# " + m["title"], topic + " · [在浏览器阅读](plan.html) · [实验报告](evidence/report.md) · [现场用例](field/cases.csv)",
             m["scope"], "## " + f["TITLE"], "![测试流程](assets/method.svg)", m["caption"],
             "\n".join(f"{i}. **{a}**　{b}" for i, (a,b) in enumerate(f["ROUTE"],1)),
             "## 环境与执行顺序", m["setup"], "\n".join(f"{i}. {step}" for i,step in enumerate(m["steps"],1)),
             "### 判定与复测", m["criteria"]]
    for section in f["GUIDE"]:
        parts.extend(["## " + section[0], section[1]])
        if len(section) == 3:
            parts.append(md_code(section[2]))
    def table_row(values):
        return "| " + " | ".join(str(item).replace("|", "\\|").replace("\n", " ") for item in values) + " |"
    table = [table_row(study["columns"]), table_row(["---"] * len(study["columns"]))]
    table.extend(table_row(row) for row in study["rows"])
    parts.extend(["## " + study["title"], study["method"], "\n".join(table), study["interpretation"],
                  "[本地对照数据](evidence/study.json)"])
    if "workbench" in f:
        parts.append("[打开本地操作页](assets/workbench.html)")
    parts.extend(["## 本地实验",RUN_NOTE,md_code(START),RESULT_NOTE])
    for key,(title,note) in f["FAULTS"].items():
        parts.extend(["### " + title, note, f"[原始记录](evidence/{key}.json)",
                      md_code(f"python3 -B lab.py check trial-01/{key}.json"),
                      "应返回 1。"+ "　".join(results[key]["issues"])])
    parts.extend(["## 现场用例", "在 [用例清单](field/cases.csv) 中选定适用范围。"])
    for i, case in enumerate(f["CASES"],1):
        parts.extend([f"### C{i:02}　" + case[0],
                      "\n".join(f"- **{field}**　{value}" for field,value in zip(FIELDS[1:],case[1:]))])
    parts.extend(["## " + focus["title"],focus["capture"],focus["interpret"],INLINE_NOTE,md_code(focus["inline"]),
                  "### 用项目数据核对这条规则",md_code(FOCUS),FORMAT_NOTE,md_code(COMPARE),
                  "## 组织现场复测",md_code(INIT),PLAN_NOTE,md_code(PROJECT),REPORT_NOTE,md_code(REPORT),m["delivery"],
                  "## 资料与使用条件", "\n".join(f"- [{label}]({url})　{use}" for label,url,use in sources(m,f))])
    return ("\n\n".join(parts)+"\n").encode()
