"""用四组版本和两个执行顺序区分进程内干扰与过早取样。"""

TITLE = "重开进程就通过，故障跟着脚本走还是跟着前一项任务走"

GUIDE = [
    ("先留住被重试改变的条件",
     "首轮失败时保存工作进程标识、任务前后顺序、输入和依赖修订。重试如果更换进程，失去的可能是进程内缓存、上一个用例留下的数据或后台任务。把首轮失败与重试成功并排记录，先不要改等待时长。\n\n"
     "实验中被测端按范围读取一个值。范围甲应得到 7，范围乙应得到 9。两版脚本都在本次操作开始后第 8 毫秒读取，正常提交发生在第 6 毫秒。数字来自本地时序模型，用于区分已经完成却读错对象与任务尚未完成。"),
    ("把产品和脚本分开换",
     "旧脚本与新脚本分别检查旧产品和新产品。在每格先让目标单独运行，再让甲先于乙运行，每次起点使用独立进程状态。共得到八组首次观测，每次再用干净状态重查乙。此处两版脚本对应同一项有效规则。若旧脚本已不能解释新接口，应先另建可比检查。"),
    ("两种失败的证据分布不同",
     "第一处故障让新产品把缓存键从带范围的标识缩成一个公共键。只有甲先运行时，乙才会读到 7。两版脚本各暴露一次，重建进程后都读回 9。它提示要查共享状态，但在现场还需沿写入记录区分产品缓存和测试数据污染。\n\n"
     "第二处故障将新脚本的读取提前到第 4 毫秒。无论产品版本和前序任务如何，新脚本四组都会拿到处理中。最终值并未出错。此时更换产品或反复重跑没有解决采样时点问题。"),
    ("让重试和进程重建分开出现",
     "Playwright Test 发生失败后会替换工作进程和浏览器。先在失败前保留进程号、前置钩子的调用次数、浏览器状态及共享服务记录。用同一工作进程中的两个连续步骤重演甲后接乙，再在独立进程里只跑乙。直接比较框架给出的首次和重试结果，同时改变了多个条件。\n\n"
     "若新进程仍能看到相同旧值，先在服务端查共享缓存和数据命名空间。若更换进程后异常消失，再分开重置浏览器上下文与进程内对象，缩小污染的存活范围。"),
    ("实际并发不等于只换执行顺序",
     "先重放确定顺序，再通过项目已有的同步点控制两项操作交错。保留并发数和资源限制，一次只调整数据范围、进程复用或读取时点。记录第一次偏差出现在哪次查询，以及该次查询能看到的提交位置。串行复现只能说明顺序相关，不能代替真正的争用验证。"),
    ("隔离后怎样恢复强制检查",
     "若临时隔离一条检查，先确认替代路径能发现原故障，并约定最迟复查时间。修复后按初始顺序、反向顺序和原并发重新验收，保留每次首次结果。重新开启常规任务后还要核对运行清单，避免脚本一直留在跳过列表。"),
]

ROUTE = [
    ("首轮", "保留进程、前序任务和查询时点"),
    ("版本矩阵", "分别只换产品或脚本"),
    ("执行顺序", "比较独跑与前序任务预热"),
    ("干净重试", "区分读错范围与尚未提交"),
    ("恢复", "按原并发复验，确认重新纳入执行"),
]

CASES = [
    ("首轮保全", "启用自动重试的隔离任务", "让首轮进入可定位的失败分支", "原始尝试编号、进程和输入", "重试不得覆盖首轮偏差", "关闭注入并核对两次记录都保留"),
    ("产品替换", "旧脚本仍符合当前规则", "固定脚本和输入，仅更换产品版本", "两次实际制品与首次结果", "差异能定位到产品相关路径", "恢复产品基线重复原条件"),
    ("脚本替换", "冻结同一被测制品", "只改变测试脚本修订", "发起动作与首次取样时间", "不得因取样过早误判未完成", "回退脚本后核实真实完成点"),
    ("顺序依赖", "两个用例复用进程", "交换执行次序，保持后端数据不变", "缓存键、写入来源和读取对象", "前序任务不能改变后续应读对象", "隔离缓存后复测原顺序"),
    ("数据争用", "同一并发配置可切换数据副本", "先共享、再分隔后端数据", "两次写入历史和读取版本", "判断干扰来自共享对象还是进程状态", "恢复原并发并重测独占数据"),
    ("进程更换", "首次失败可重放", "分别在原进程和新进程恢复测试", "进程标识与初始化调用", "新进程通过不消除原进程失败", "保留原进程状态后定位首个偏差"),
    ("证据缺口", "首轮与重试分开存储", "删去首轮日志副本", "原始尝试索引与复核报告", "只有重试成功时不能关闭", "用原顺序补跑并保留首次现场"),
    ("隔离超期", "关键测试已批准临时隔离", "在演练环境推进至复查日期", "替代覆盖与责任人处理记录", "失去替代覆盖时暂停相应放行", "恢复原测试并确认实际启动"),
    ("复入后反复", "首次修复已通过单跑", "重新启用原调度顺序和并发压力", "首轮异常分布及资源事件", "仍能复现时重新打开问题", "移除临时放宽并重放交错路径"),
]

SOURCES = [
    ("Playwright · 失败重试", "https://playwright.dev/docs/test-retries", "重试可能重建工作进程，因此固定原顺序并单独比较进程状态。"),
    ("pytest · 间歇性失败", "https://docs.pytest.org/en/stable/explanation/flaky.html", "用数据隔离和顺序对照区分共享状态干扰与被测行为。"),
    ("pytest-rerunfailures · 重试参数优先级", "https://github.com/pytest-dev/pytest-rerunfailures/blob/master/README.rst", "确认标记、配置和命令行最终生效的重试次数，保留每次尝试。"),
]

FAULTS = {
    "global_cache": ("新产品缓存键不再区分范围", "只有甲先运行的新产品路径返回甲的值，干净重试恢复。"),
    "early_probe": ("新版脚本在提交前两毫秒读取", "两个产品版本下新版脚本都看见处理中，重试仍然过早。"),
}


def simulate(fault):
    records = []
    data = {"甲": 7, "乙": 9}
    for product in ("旧", "新"):
        for script in ("旧", "新"):
            for warm in (False, True):
                attempts = []
                for attempt in (1, 2):
                    cache = {}
                    sequence = ["甲", "乙"] if warm and attempt == 1 else ["乙"]
                    for scope in sequence:
                        key = "共享" if fault == "global_cache" and product == "新" else scope
                        cached = cache.setdefault(key, data[scope])
                    at = 4 if fault == "early_probe" and script == "新" else 8
                    observed = cached if at >= 6 else "处理中"
                    attempts.append({"order": sequence, "read_ms": at, "committed": cached, "value": observed})
                records.append({"product": product, "script": script, "warm": warm, "attempts": attempts})
    return {"source": data, "commit_ms": 6, "runs": records}


def assess(raw):
    from itertools import product
    if raw["source"] != {"甲": 7, "乙": 9} or raw["commit_ms"] != 6:
        raise ValueError("输入和完成时点改变")
    expected = set(product(["旧", "新"], ["旧", "新"], [True, False]))
    issues = []
    for run in raw["runs"]:
        key = (run["product"], run["script"], run["warm"])
        if key not in expected or len(run["attempts"]) != 2:
            raise ValueError("对照重复或缺少首次记录")
        expected.remove(key)
        for i, record in enumerate(run["attempts"], 1):
            order = ["甲", "乙"] if key[2] and i == 1 else ["乙"]
            if record["order"] != order:
                raise ValueError("前序或重试状态不符")
            label = f"{key[0]}产品、{key[1]}脚本、{'预热' if key[2] else '独跑'}第{i}次"
            if record["read_ms"] < raw["commit_ms"]:
                issues.append(label + " 在提交前取样")
            elif record["read_ms"] != 8:
                raise ValueError(label + " 未在统一的第 8 毫秒取样，无法归因于进程状态")
            if record["committed"] != raw["source"]["乙"]:
                issues.append(f'{label} 实际提交了 {record["committed"]}，应为乙的值')
            if record["value"] != raw["source"]["乙"] and record["read_ms"] >= raw["commit_ms"]:
                issues.append(label + " 提交后读回不符")
    if expected:
        raise ValueError("未完成全部版本和顺序对照")
    return issues


STUDY = (
    "缩小进程复用范围，会不会把可复现的顺序问题藏起来",
    "将写入旧状态的甲、读取状态的乙、主动清理的丙和无关的丁各执行一次，枚举全部 24 种排列。每批使用一个新进程状态，依次把批容量设为 1 至 4，末批允许不足。保存乙是否读到前序残留以及全部排列累计需要启动的进程数。现场用实际分片顺序、清理钩子和进程标识替换四个动作，另留固定复现序列。",
    ["每进程最多任务（项）", "排列总数（种）", "读到残留（种）", "进程累计启动（次）"],
    "每项独立执行时要启动 96 次，所有排列都看不到残留。每批四项时只启动 24 次，却有 8 种次序暴露污染。每批两项和三项虽然同样启动 48 次，暴露问题的次序分别有 4 种和 5 种。隔离能暂缓互相干扰，恢复共享前仍须保留原始次序做回归。枚举的是串行调度，无法据此推断现场并发概率。",
)


def measure():
    from itertools import permutations

    rows = []
    for width in (1, 2, 3, 4):
        total = exposed = workers = 0
        for order in permutations("甲乙丙丁"):
            total += 1
            for start in range(0, len(order), width):
                workers += 1
                cache = {}
                for task in order[start:start + width]:
                    if task == "甲":
                        cache["scope"] = 7
                    elif task == "乙":
                        exposed += int(cache.get("scope", 9) != 9)
                    elif task == "丙":
                        cache.clear()
        rows.append([width, total, exposed, workers])
    return rows


CASES.append(("分片掩盖污染", "已找出写入、读取、清理和无关任务，具备同进程复用条件", "固定排列，仅移动分片边界，再让清理任务分别落在读写之间和之后", "任务序列、进程标识、清理记录与首次读取值", "跨进程正常不能消除同进程复现的偏差，清理后应能恢复隔离", "恢复原分片策略，保留最短同进程次序再跑"))
