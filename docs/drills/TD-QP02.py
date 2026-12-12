"""构造同名用例和重试分片，复核交付报告的实际来源。"""
from hashlib import sha256
from xml.etree import ElementTree as ET

TITLE = "一份显示全绿的合并报告，能否追回两个分片的真实结果"

GUIDE = [
    ("先问合并目标要求验证哪次提交", "从隔离仓库获取源提交、目标基线和实际合并结果。用执行器检出记录串联镜像摘要、目标进程实际加载值、作业号、尝试号和原始工件编号。源分支成功与合并结果成功是不同的承诺。合并队列重建候选时，旧报告即使内容相同也须重新核实适用性。"),
    ("把同名用例放进不同配置", "两个分片都运行名为 read 的用例。桌面端报告通过，窄屏端记录断言失败，作业进程却正常结束。独立复核先从 XML 中读取用例级子元素，再按配置、套件和名称拼接键。失败、执行错误、跳过和缺失各有去向。\n\n实验正常轮保留这次断言失败，并正确阻止放行。正常轮的空偏差只说明汇总器没有漏掉失败。改变汇总键后，后到的桌面端成功可能覆盖窄屏失败。"),
    ("检查重跑选择的工件", "同一运行保留窄屏第一次和第二次的两个文件。两者名称相同，第一次通过，第二次失败。按文件名取最早记录会产生一份字节完整、来源错误的报告。取证时先保存清单与原件摘要，再检查报告实际引用的工件编号和尝试号。\n\n本实验按整轮重跑处理。若现场批准单独复用分片，应在新清单中显式列出旧尝试及仍成立的输入、配置和环境条件，不能把旧尝试改号。"),
    ("从许可端反查汇总", "把测试失败但进程成功的原件交给候选汇总器。在受保护的隔离目标检查该作业能否放行，另留一份无失败的正向对照。若报告错归属，先保留上次原件和已签许可，冻结本批操作，按实际候选重跑，再以最新许可复验。\n\n本地仅解析自建的短 XML，未调用代码托管平台。第三方报告先由现场受控解析器按受支持的格式和体积限制导出。"),
]
ROUTE = [("合并候选", "锁定源、目标及实际检出修订"), ("执行器", "读回加载制品和重跑序号"), ("原始工件", "按分片取回摘要和断言"), ("汇总器", "核对配置键，重复覆盖就停"), ("许可目标", "已有断言失败必须阻止操作")]
CASES = [
    ("基线改变", "源提交不变，目标有更新", "重新生成合并结果", "两次合并修订与工作区记录", "新合并结果不得继承旧报告", "重跑并核对目标许可"),
    ("任务回退类型", "候选暂时无法生成合并提交", "触发平台支持的替代检查", "流水线类型和实际检出对象", "只证明源分支的结果被单列", "恢复可合并状态再验"),
    ("同名不同配置", "同名用例在两分片中运行", "仅使一组出现断言失败", "两份原始 XML 和汇总列表", "失败与成功各保留一条", "交换到达顺序再做"),
    ("旧工件晚到", "本轮分片已结束", "把先前成功结果延迟送到", "尝试号、工件号和取件时间", "旧结果不得替换当前文件", "隔离旧件后重建汇总"),
    ("退出状态与断言冲突", "使用合成失败报告", "让测试包装器正常退出", "进程状态、断言明细和目标裁决", "失败仍会阻断受保护操作", "修正包装器并保留反例"),
    ("缺少分片", "独立清单要求两种配置", "暂时移走一份原件", "报告分母与缺片清单", "缺证不可缩小必测范围", "补跑所缺配置再汇总"),
    ("工件内容变动", "固定工件摘要", "换成同名的另一份合成报告", "工件服务摘要和本地摘要", "中止采纳并定位被替换文件", "原件恢复后重算"),
    ("旧进程未重载", "新版本构建成功", "让测试目标继续运行上一构建", "进程实际摘要与部署记录", "不认可候选已受测", "重载并复核请求目标"),
    ("正常许可", "所有要求分片当前且通过", "签发后再替换候选", "变更前后的目标许可记录", "原对象可用，新对象须另审", "撤销临时许可并重验"),
    ("分片复用取舍", "部分分片的输入或依赖已变化", "按全量、变更影响和只重跑失败三种范围生成清单", "分片指纹、耗时与旧结果来源", "未证明条件相同的分片不得复用", "补跑不确定项并回查最终版本"),
]
SOURCES = [
    ("GitHub Actions · 运行变量", "https://docs.github.com/en/actions/reference/workflows-and-actions/variables", "同时采集运行编号和每次重跑递增的尝试号。"),
    ("actions/download-artifact · 按标识下载", "https://github.com/actions/download-artifact/blob/main/README.md", "按原始工件编号绑定来源，避免同名结果互相覆盖。"),
    ("GitLab · JUnit 测试报告", "https://docs.gitlab.com/ci/testing/unit_test_reports/", "报告本身不改变作业状态，另检验退出状态和实际放行。"),
    ("GitLab · 合并结果流水线", "https://docs.gitlab.com/ci/pipelines/merged_results_pipelines/", "从临时合并提交验证实际候选，不能只认源分支。"),
    ("GitHub Actions · 工件服务字段", "https://docs.github.com/en/rest/actions/artifacts", "核对工件编号、所属运行、过期状态及可取得的摘要，另从合并目标读回实际许可。"),
]
FAULTS = {
    "old_file": ("按名称优先选择先到的窄屏报告", "取回首次尝试的成功件 m1，漏掉第二次的失败。"),
    "short_key": ("忽略套件和配置，只用名称聚合", "两个 read 被合并成一项，后到的桌面结果覆盖失败。"),
}
_MANIFEST = [["m1", "mobile", 1], ["m2", "mobile", 2], ["d2", "desktop", 2]]


def simulate(fault):
    artifacts = []
    for label, config, attempt in _MANIFEST:
        suite = ET.Element("testsuite", name=config)
        case = ET.SubElement(suite, "testcase", name="read")
        if config == "mobile" and attempt == 2:
            ET.SubElement(case, "failure", message="content missing")
        xml = ET.tostring(suite, encoding="unicode")
        artifacts.append([label, config, attempt, xml, sha256(xml.encode()).hexdigest()])
    picked, summary = [], {}
    for config in ["mobile", "desktop"]:
        matches = [a for a in artifacts if a[1] == config]
        artifact = matches[0] if fault == "old_file" else max(matches, key=lambda a: a[2])
        picked.append(artifact[0])
        for case in ET.fromstring(artifact[3]):
            key = case.get("name") if fault == "short_key" else config + "/" + case.get("name")
            summary[key] = case.find("failure") is None
    return {"target": ["merged-7", "run-8", 2], "artifacts": artifacts,
            "picked": picked, "report": summary, "allowed": all(summary.values())}


def assess(raw):
    if raw["target"] != ["merged-7", "run-8", 2] or [a[:3] for a in raw["artifacts"]] != _MANIFEST:
        raise ValueError("候选或工件清单不完整")
    expected, ids = {}, []
    for label, config, attempt, xml, digest in raw["artifacts"]:
        if len(xml) > 2048 or "<!" in xml or sha256(xml.encode()).hexdigest() != digest:
            raise ValueError("无法核验工件 " + label)
        try:
            suite = ET.fromstring(xml)
        except ET.ParseError as exc:
            raise ValueError("工件格式不符") from exc
        if suite.get("name") != config or len(suite) != 1 or suite[0].get("name") != "read":
            raise ValueError("缺少约定用例")
        if attempt == raw["target"][2]:
            ids.append(label)
            expected[config + "/read"] = not any(x.tag in {"failure", "error", "skipped"} for x in suite[0])
    errors = []
    if raw["picked"] != ids:
        errors.append(f"本次应取 {ids}，实际引用 {raw['picked']}")
    if raw["report"] != expected:
        errors.append(f"逐配置复核应为 {expected}，汇总成 {raw['report']}")
    if raw["allowed"] is not all(expected.values()):
        errors.append("目标许可与本轮原件冲突")
    return errors


STUDY = (
    "局部重跑省下的时间是否来自未经证明的复用",
    "五个合成分片依次用时 4、6、9、11、5 分钟。第一片上轮失败，第三片输入已变，第四片丢失环境指纹，其他片已通过且来源完整。按全量、仅失败、失败加已知变化、再纳入未知四种策略估算。现场用每个分片的实际占用时长和受审输入摘要替换，先取得允许复用的范围。",
    ["重跑范围", "重跑片数", "执行器分钟", "不应直接复用的片数"],
    "只重跑失败片用 4 分钟却误用了两片。把指纹缺失也纳入后需 24 分钟，比全量少 11 分钟。这里相加的是执行器占用，分片并行时不能据此预测合并等待。"
)


def measure():
    shards = [(4, "failed"), (6, "valid"), (9, "changed"), (11, "unknown"), (5, "valid")]
    table = []
    for label, reasons in [("全部", ["failed", "valid", "changed", "unknown"]), ("仅失败", ["failed"]),
                           ("加变化项", ["failed", "changed"]), ("加未核项", ["failed", "changed", "unknown"])]:
        chosen = [minutes for minutes, status in shards if status in reasons]
        invalid = sum(status != "valid" and status not in reasons for _, status in shards)
        table.append([label, len(chosen), sum(chosen), invalid])
    return table
