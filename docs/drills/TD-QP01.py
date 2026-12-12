"""从分页修订历史重建曾经失效的许可。"""
from hashlib import sha256
import json

TITLE = "范围先扩大再恢复，旧签认能否被悄悄复用"

GUIDE = [
    ("先确定什么会使签认失效", "让需求负责人明确哪些字段改变后必须重新批准。保留签认时的正文、附件原件、适用端与批准代次。若组织允许等价变更继承结论，沿用依据必须独立签署。演练采用更明确的一条合成规则，适用端变化或显式撤销都会结束当前许可，恢复原文不能复活签认。"),
    ("核对通知丢失与中间修订", "历史服务把四条记录分两页返回。修订 1 只适用于网页，修订 2 增加移动端，修订 3 又回到网页，修订 4 获得新批次签认。订阅先收到 3，再收到重复的 1，未收到 2。读取通知只为触发回查，历史缺页时不能自动批准。\n\n把正文、适用端和附件内容规范化后算摘要。第 1 与第 3 版摘要一致，签认代次却已改变。复核人按完整历史独立判断第 3 版是否仍在原批准范围内。"),
    ("在使用许可的时刻再验一次", "本地队列分别在修订 1、3、4 的边界提出申请，打印每次实际使用的签认号。一个故障只比较内容摘要，另一个故障允许迟到通知改写当前修订。前者会在第 3 版放行，后者即使退出结果碰巧正确，也能从采用的修订号查出倒退。\n\n现场让只读账号导出分页游标、事件号和来源记录，再到任务调度器和受保护入口读取实际决定。只导出当前版本时，保留无法还原中间状态的时段。"),
    ("恢复订阅与过期任务", "发现许可沿用后先冻结相关任务，列出已消费旧依据的报告和仍在队列的任务，按受影响条款撤销可执行许可。补齐历史后由原规则负责人签认新范围，重做对应配置。保留旧报告并从使用端验证过期许可不能再次生效。本地数字是有序修订号，不可直接套用到无序标识。"),
]
ROUTE = [("签认处", "固化范围与首次批准号"), ("订阅入口", "重复通知只触发一次回查"), ("来源历史", "逐页恢复变更，缺一页暂停"), ("许可消费端", "旧批准不能随原文恢复"), ("重新签认", "按最新范围重验并读回")]
CASES = [
    ("原始签认", "正文与附件已冻结", "向隔离目标提交签认请求", "原件摘要及批准人当时的权限", "批准仅覆盖签认范围", "撤销演练许可再重建"),
    ("独立附件更新", "正文修订不动", "替换同名附件后消费旧许可", "附件字节和目标裁决", "旧结论失效，不能按文件名复用", "复核新附件并重新签认"),
    ("范围往返", "有一项旧许可", "增加适用端再删除该端", "每版适用集合与许可历史", "按继承条款裁决，不能默认为原许可", "补审变化期间的任务"),
    ("重复投递", "同一来源事件有两份通知", "在不同时间重复接收", "事件号和创建任务数", "同一变化不重复建项", "重放一条不同事件做对照"),
    ("晚到旧通知", "新修订已可见", "再投递旧版通知", "回查版本和本地采用值", "版本不倒退", "重新读取来源当前对象"),
    ("中间页缺失", "历史跨多页", "隐藏其中一页后触发同步", "游标链与缺口清单", "不据最新摘要判完整", "补页后重算影响范围"),
    ("排队中撤回", "用例已排队但未启动", "撤销批准并启动调度", "撤回时刻和任务实际启动记录", "受控任务不得带旧批准启动", "用新批准重排受影响项"),
    ("同版冲突", "来源修订号相同", "提供不一致的范围原件", "两个原件及来源读取时间", "保留冲突并暂停签认", "由规则负责人裁定后重取"),
    ("恢复再同步", "订阅曾暂停且已有补查结果", "恢复订阅并重送积压", "来源条款到必测配置的差集", "未重复启用过期项目", "取消替代订阅并复核许可"),
    ("回查间隔", "可取得完整来源修订及时间", "改变回查频率，分别取最新对象和历史页", "每轮可见修订、缺失版本及通知延迟", "需要追溯中间变化时不能只查末版", "恢复原间隔并补查遗漏"),
]
SOURCES = [
    ("Jira Cloud · Webhook 重试", "https://developer.atlassian.com/cloud/jira/platform/webhooks/", "投递标识可用于识别同一租户内的重复通知，不能充当修订顺序。"),
    ("Jira Cloud · 变更历史", "https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issues/#api-rest-api-3-issue-issueidorkey-changelog-get", "分页回查来源修订，并区分最新对象和历史全量。"),
    ("pycontribs/jira · 资源对象", "https://github.com/pycontribs/jira/blob/main/jira/resources.py", "附件作为单独资源读取，记录内容和版本，不仅比较正文。"),
    ("Jira Cloud · 附件内容接口", "https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-attachments/", "附件元数据和内容分别读取。对照签认时的字节摘要，不能从同名文件推断未变。"),
]
FAULTS = {
    "same_hash": ("恢复原内容后仅按摘要沿用签认", "修订 3 无新签认却继承了 A，漏掉适用范围改变。"),
    "late_notice": ("用最后收到的通知决定当前版本", "修订 3 的请求被旧通知带回修订 1，消费了过期签认。"),
}
_HISTORY = [[1, ["web"], "A"], [2, ["web", "mobile"], "-"], [3, ["web"], "-"], [4, ["web"], "B"]]
_NOTICES = [[1], [3, 1, 1], [4]]


def simulate(fault):
    history = json.loads(json.dumps(_HISTORY))
    pages = [history[:2], history[2:]]
    registry, records = {}, []
    for head, arrivals in zip([1, 3, 4], _NOTICES):
        seen = [row for page in pages for row in page if row[0] <= head]
        signatures = {}
        for rev, scope, approval in seen:
            digest = sha256(json.dumps(["rule", sorted(scope), "file-A"]).encode()).hexdigest()
            if approval != "-":
                registry[digest] = approval
            signatures[rev] = registry.get(digest, "-") if fault == "same_hash" else approval
        active = arrivals[-1] if fault == "late_notice" else seen[-1][0]
        proof = signatures[active]
        records.append([head, active, proof, proof != "-"])
    return {"source": "history-1", "pages": pages, "arrivals": _NOTICES, "uses": records}


def assess(raw):
    if raw["source"] != "history-1" or raw["pages"] != [_HISTORY[:2], _HISTORY[2:]] or raw["arrivals"] != _NOTICES:
        raise ValueError("来源历史、页边界或通知记录不全")
    if [x[0] for x in raw["uses"]] != [1, 3, 4]:
        raise ValueError("缺少签认前后的一次使用记录")
    errors = []
    for head, used, grant, allowed in raw["uses"]:
        expected = _HISTORY[head-1][2]
        if head != used or grant != expected or allowed is not (expected != "-"):
            errors.append(f"修订 {head} 的有效批准应为 {expected}，实际采用修订 {used}、批准 {grant}，放行 {allowed}")
    return errors


STUDY = (
    "只取最新状态，多久会漏掉中间修订",
    "来源在第 1、2、5、9、10 分钟各产生一次修订。比较 12 分钟内不同回查间隔，恰好同一分钟时先提交再回查。每次只取最新对象会遗漏同一周期里的早期变化。另按历史接口能完整补查的假设计算最长发现延迟。现场用来源提交时间、补查游标和接口调用限制替换输入。",
    ["回查间隔（分）", "回查轮数", "只查最新漏掉的版本数", "历史补查最长延迟（分）"],
    "每 3 分钟回查一次只需 4 轮，但只取最新对象会漏 1 版。每 6 分钟查一次会漏 3 版。若签认撤销必须逐次追溯，优先保留变更历史，并按允许的发现延迟确定回查频率。历史分页还会额外占用调用额度。"
)


def measure():
    times = [1, 2, 5, 9, 10]
    table = []
    for step in [1, 3, 6, 12]:
        rounds = list(range(step, 13, step))
        poll = [next(t for t in rounds if t >= change) for change in times]
        table.append([step, len(rounds), len(times) - len(set(poll)), max(p - t for p, t in zip(poll, times))])
    return table
