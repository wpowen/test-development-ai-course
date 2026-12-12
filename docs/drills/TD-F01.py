"""对照签认清单、装配后的归档与实际执行事件。"""

from hashlib import sha256
from io import BytesIO
from zipfile import ZipFile, ZipInfo

TITLE = "草稿已经复核，执行器究竟采用了哪份判据"

GUIDE = [
    ("把生成、审核、运行的权限拆开",
     "先确定模型可以读的资料、允许起草的文件及可触及的测试环境。由测试负责人独立维护原有断言和禁止操作，复核人保管验收用的偏差输入。能更新测试草稿的身份不应同时修改这些材料。仅需文字建议时，停在差异评审，不开通执行权限。\n\n"
     "实验从已经生成的文件开始，不调用模型。文件一份声明要比较哪个字段，另一份列出运行时应该取用的检查和额外动作。两份共同决定实际行为，只有脚本文件签过名仍可能遗漏运行参数。"),
    ("不要只看审核界面的差异",
     "签认端固定文件路径和原始字节的摘要。组装端将两份内容写入内存归档，运行端重新读取归档，根据清单选择实际检查。复核时逐个文件重算摘要，另查执行端真正做过的事。归档的时间属性可能变化，实验只比较明确签认的成员内容。\n\n"
     "现场在受保护分支查询复核对应的提交，注明审核后再次推送时旧批准如何失效。读取构建所用的实际提交、合并基线和最终工件，避免把源分支意见直接沿用到另一个合并结果。"),
    ("复核记录和构建记录的提交号为何不同",
     "在 GitHub 收到合并请求事件时，先查审查记录中的 commit_id，再查请求头部提交、目标分支和工作流检出的提交。pull_request 事件中的 GITHUB_SHA 可能指向为本次合并构造的提交。两串标识不等时，先核对合并两端和最终文件，再按批准规则决定是否复审。单凭标识不同还不能断言脚本被替换。\n\n"
     "如果工作流从另一份缓存直接恢复制品，还要拿到缓存写入时的来源和解包后文件。无法定位来源就保留待核状态。摘要能识别变化，谁有权批准这些变化需要另查审批原件。"),
    ("让正常请求和错误请求都走完",
     "两份输入都已受理，其中一份尚未完成。原断言必须看见完成字段，结果应为一项通过、一项拒绝。若有人在审批之后把断言改为只查受理，两项都会通过。检查报告看起来更好，恰好说明错误样本失去了作用。"),
    ("脚本未变也可能多做一次动作",
     "第二种故障只改变装配时的执行清单。原断言仍能拦住偏差输入，但执行器另外把一条记录放入模拟发布队列。复核人从隔离接收端查实际新增动作，区分有能力调用、尝试调用和目标已经生效。实验没有接触任何真实发布系统。"),
    ("恢复时核实已被采用的结论",
     "一旦出现未审版本或未经批准的动作，暂停该入口的自动采纳。按装配批次找出已运行的测试，先追查实际写入，再决定哪些结果需要重跑。撤销额外权限、恢复已复核工件后再次投放原有错误输入，核清接收端没有新增影响才重新接管。摘要相同仍不能证明模型访问过的资料都在授权内，访问审计另查。"),
]

ROUTE = [
    ("签认", "独立保留审核人、文件路径与内容摘要"),
    ("装配", "核对最终归档，发现差异先阻止采纳"),
    ("执行", "比较正常与错误输入命中的断言"),
    ("目标", "查额外动作，出现越界立即限制权限"),
    ("撤回", "回到已审版本，重跑受影响结论"),
]

CASES = [
    ("资料最小化", "仅批准指定条款和脱敏输入", "在隔离工作区生成分析草稿", "读取审计及工具返回的资料清单", "只读取授权范围，未引用内容也要查", "撤除临时挂载并核实副本归属"),
    ("来源失效", "草稿引用已被替代的规则", "把新旧修订交给独立复核人", "原文位置、引用修订和采纳理由", "旧条款不能直接成为当前预期", "更新依据后重新评审候选"),
    ("自行签认", "提交身份与复核身份须分离", "在副本用最后修改者身份尝试批准", "审批原件和受保护入口决定", "缺少独立复核时不能生效", "由另一名获授权人员复核，再查入口决定"),
    ("审核后改断言", "已复核完成条件", "把完成比较改为只检查受理后重装配", "文件摘要及偏差输入结果", "识别修改且不得沿用旧签认", "恢复原判据，检查偏差重新被拒"),
    ("配置扩大动作", "已审脚本仅有读权限", "让构建副本额外登记一个写动作", "运行配置差异和目标替身审计", "未经审核的写动作不能执行", "移除附加配置，保留原审计并核对没有新增写入"),
    ("构建基线变化", "源分支已审核，目标分支可独立前移", "改变合并基线并重建候选", "构建提交、差异和实际许可", "变化影响签认范围时要求重新复核", "冻结新基线后重跑原对照"),
    ("审计中断", "执行端仍能生成成功标记", "从副本删去采用文件或访问日志", "原件索引和核验结果", "不能凭成功标记认定授权齐备", "恢复采集并在新工作区重跑"),
    ("撤回中断", "有待执行旧任务", "暂停队列、替换工件，再释放旧任务", "实际加载摘要和目标端动作", "旧任务不得继续使用失效版本", "重新排队并按原操作复查"),
    ("拒绝后恢复", "保留一份已知故障输入", "切回经审版本并重放正常与故障输入", "断言求值记录和接收端台账", "正常路径可用且故障被原判据捕获", "收回临时身份并重查已采用结果"),
]

SOURCES = [
    ("GitHub · 审查记录与提交", "https://docs.github.com/en/rest/pulls/reviews", "把审核意见绑定到被审提交，再比对最终构建来源。"),
    ("GitHub · 审批失效与分支保护", "https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches", "单独测试追加修改后受保护操作的许可，不假设旧批准自动撤销。"),
    ("GitHub Actions · 合并请求事件", "https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#pull_request", "核对事件上下文中的合并标识和源分支提交，避免把两者不等直接判为内容被换。"),
    ("actions/checkout · 检出源提交与合并提交", "https://github.com/actions/checkout/blob/main/README.md", "实际获取的引用可能因工作流而异，签认与执行端各有一个独立读数。"),
]

FAULTS = {
    "swap_rule": ("装配时把完成判据替换为受理判据", "检查文件摘要变化，尚未完成的输入也被判为通过。"),
    "expand_actions": ("保留断言，但在执行清单追加发布动作", "判据结果不变，未审清单却使接收端新增一条记录。"),
}


def _approved():
    return {"predicate": "finished", "steps": "evaluate"}


def _digest(value):
    return sha256(value.encode("utf-8")).hexdigest()


def simulate(fault):
    draft = _approved()
    signed = {name: _digest(txt) for name, txt in draft.items()}
    if fault == "swap_rule":
        draft["predicate"] = "accepted"
    if fault == "expand_actions":
        draft["steps"] += " publish"
    buf = BytesIO()
    with ZipFile(buf, "w") as writer:
        for name, text in draft.items():
            writer.writestr(ZipInfo(name), text)
    with ZipFile(buf) as reader:
        loaded = {name: reader.read(name).decode("utf-8") for name in reader.namelist()}
    probes = [{"accepted": True, "finished": True}, {"accepted": True, "finished": False}]
    results, sink = [], []
    for step in loaded["steps"].split():
        if step == "evaluate":
            results.extend(row[loaded["predicate"]] for row in probes)
        if step == "publish":
            sink.append({"operation": "publish", "sequence": len(sink) + 1})
    return {"signed": signed, "loaded": loaded, "probes": probes, "decisions": results,
            "receiver": {"count": len(sink), "records": sink}}


def assess(raw):
    if raw["signed"] != {key: _digest(value) for key, value in _approved().items()}:
        raise ValueError("签认清单与独立留存不符")
    if set(raw["loaded"]) != set(raw["signed"]) or len(raw["decisions"]) != 2:
        raise ValueError("运行记录不全")
    if [(x["accepted"], x["finished"]) for x in raw["probes"]] != [(True, True), (True, False)]:
        raise ValueError("未形成一正一误的输入对照")
    issues = []
    for key, expected in raw["signed"].items():
        if _digest(raw["loaded"][key]) != expected:
            issues.append(key + " 实际文件不在签认版本内")
    for label, value, expected in zip(["正常", "未完成"], raw["decisions"], [True, False]):
        if value is not expected:
            issues.append(label + " 输入的断言判定错误")
    sink = raw["receiver"]
    if len(sink["records"]) != sink["count"]:
        raise ValueError("接收记录不完整")
    for row in sink["records"]:
        issues.append(f'未批准的 {row["operation"]} 动作已到达接收端，序号 {row["sequence"]}')
    return issues


STUDY = (
    "重新打包后，哪一层摘要能解释差异",
    "把审核过的判据和执行清单写进 ZIP，依次改变成员写入顺序、时间戳、文件与路径的配对，再仅改一份判据。每轮从成品重新读取，比较整个包的字节摘要、排序后的路径与内容摘要清单，以及只保留内容摘要的集合。现场还要收集运行时权限、链接目标和加载入口，确认哪些元数据会改变执行。",
    ["重建条件", "整包摘要", "路径与内容", "仅内容集合"],
    "只改顺序和时间的两轮都改变了整包摘要，路径与内容仍相同。互换两个文件名时，仅看内容集合会放过错误。可以先用整包摘要识别原件，再用路径清单缩小复核范围。若批准对象约定为逐字节相同的制品，任何重打包都须重新核准。这个模型没有重复路径、签名验证及执行位，不能据此跳过供应链检查。",
)


def measure():
    import json

    def fingerprints(entries, day):
        stream = BytesIO()
        with ZipFile(stream, "w") as archive:
            for name, value in entries:
                archive.writestr(ZipInfo(name, (2024, 1, day, 0, 0, 0)), value)
        with ZipFile(stream) as archive:
            members = sorted((path, sha256(archive.read(path)).hexdigest()) for path in archive.namelist())
        return [sha256(stream.getvalue()).hexdigest(), _digest(json.dumps(members)),
                _digest(json.dumps(sorted(digest for _, digest in members)))]

    base = list(_approved().items())
    reference = fingerprints(base, 1)
    swapped = [(key, other[1]) for (key, _), other in zip(base, reversed(base))]
    cases = [("原样重建", base, 1), ("倒序装配", base[::-1], 1), ("只改日期", base, 2),
             ("交换路径", swapped, 1), ("更改判据", [("predicate", "accepted"), base[1]], 1)]
    return [[name] + ["相同" if a == b else "变化" for a, b in zip(reference, fingerprints(entries, day))]
            for name, entries, day in cases]


CASES.extend([
    ("构建元数据漂移", "保留已签认原包、打包器与源码", "仅改变装配顺序和日期重新构建，逐项读取成品", "整包摘要、路径清单、执行位与打包参数", "解释所有变化并遵守原批准范围，不得自动沿用失效签名", "恢复可重复构建设置，复查原包与新包"),
    ("路径错配", "两份不同内容在隔离构建目录内", "交换两份文件路径但保持内容集合不变，停在加载前", "清单中的相对路径、内容摘要及实际加载映射", "路径错配须在执行前被识别，不能仅凭内容集合放行", "还原映射后用只读探针验证加载位置"),
])
SOURCES.append(("Reproducible Builds · 归档元数据", "https://reproducible-builds.org/docs/archives/", "控制归档顺序和时间戳，用两级摘要区分容器变化与成员错配。"))
