import type { Solution } from "./types.ts";

export default {
  title: "用已知缺陷检验 AI 生成的测试代码",
  summary: "数字商品激活后应转人工复核，开发却把条件写反了。新生成的两条测试只检查 HTTP 200，错误版本照样通过。解决办法是在独立环境中主动改坏一条规则，看候选测试能否指出具体错项，再恢复代码排除环境干扰。",
  sections: [
    {
      title: "先固定业务答案，再让模型提议测试",
      blocks: [
        "本方案只评审新增或改写的测试。试点仓库有一条数字商品退款分支，产品负责人批准 `PRD-v4#R12`，测试开发据此维护只读预期文件。以下样例都是本人发起、已支付、其他条件符合自动退款要求的 100 分订单。人工多久完成审核尚无约定，模型写出的时限不能进入断言。",
        { headers: ["样本与依据", "输入变化", "必须核对的外部结果"], rows: [
          ["C1 · R12", "已激活", "MANUAL_REVIEW，自动退款零笔，生成一条审计事件"],
          ["C2 · R12", "未激活", "AUTO_REFUND，退款一笔 100 分，生成一条审计事件"],
          ["C3 · R13", "对 C2 用原键重复申请", "返回原操作。两次请求合计一笔退款、一条业务审计事件"],
        ] },
        "模型只接收批准外发的脱敏条款、公开接口和变更摘要，返回风险编号、依据位置、输入、拟检查字段和测试补丁。代码评审人先按 R12、R13 核对三条样本是否齐全，再检查断言是否引用已批准预期。若测试从当前响应复制期望值，或重新调用同一段资格判断来计算答案，直接退回。",
        "生成器只获得测试目录的提案权限。流水线先检查补丁范围，业务实现、预期文件、故障清单和运行配置由独立分支提供并核对摘要。测试在无生产凭据、禁止外部写入的临时环境执行，变异构建不能进入制品发布路径。",
      ],
    },
    {
      title: "同一批测试跑三遍，只允许业务代码改变",
      blocks: [
        "第一遍在评审通过的基线上执行，确认 C1 至 C3 被实际收集且断言成立。第二遍每次只引入一个错误，例如将激活条件取反，或取消重复申请时的业务去重。第三遍从原始提交重建干净环境，核对构建输入摘要并复跑。每遍清空模拟流水，用同一批输入和固定时钟，分别记录运行号。",
        "覆盖率能告诉评审人退款分支被执行过。要区分“调用过”与“检查过”，还得查失败位置。对于激活条件取反，指定失败字段是 C1 或 C2 的处理决定。连接失败、缺依赖和测试进程退出都不能代替这一条断言。",
        "下面用 Python 3 在内存里对调两条处理路径。前两组仅替换候选测试的检查字段，第三组让变异运行缺失。保存为 `check_refund_tests.py`，执行 `python3 check_refund_tests.py`。第一部分演示 R12 的条件反转，第二部分用单笔订单模拟 R13 的串行重投。流水线仍须独立读取支付流水和审计事件。",
        { language: "python", filename: "check_refund_tests.py", code: `# 产品与测试共同确认的预期，和被测函数分开维护
cases = {"C1": (True, "MANUAL_REVIEW"), "C2": (False, "AUTO_REFUND")}

def refund(active, invert=False):
    if invert:
        active = not active
    return 200, "MANUAL_REVIEW" if active else "AUTO_REFUND"

def run(check_decision, invert):
    failures = []
    for name, (active, expected) in cases.items():
        status, actual = refund(active, invert)
        if status != 200:
            failures.append(name + ".status")
        if check_decision and actual != expected:
            failures.append(name + ".decision")
    return failures

def evaluate(base, changed, restored):
    if any(x is None for x in (base, changed, restored)):
        return "UNKNOWN", "缺少运行记录"
    if base or restored:
        return "UNKNOWN", "基线或恢复版本身失败，先排查"
    target = {"C1.decision", "C2.decision"}
    if not changed:
        return "BLOCK", "激活条件写反后仍然通过"
    if set(changed) - target:
        return "UNKNOWN", "失败位置不符，待复核"
    return "PASS", f"检出 1 个变异，失败断言 {changed}"

for strong, missing, want in [
    (False, False, "BLOCK"), (True, False, "PASS"), (True, True, "UNKNOWN")
]:
    base = run(strong, False)
    changed = None if missing else run(strong, True)
    restored = run(strong, False)
    result, detail = evaluate(base, changed, restored)
    assert result == want
    print(result, detail)

# R13 的独立对照。在同一个订单下重放相同申请，同时保留两个不同请求号。
def replay(deduplicate):
    ledger, audit, seen = [], [], set()
    for key, request in (("refund-C2", "req-1"), ("refund-C2", "req-2")):
        if deduplicate and key in seen:
            continue
        seen.add(key)
        ledger.append((key, request, 100))
        audit.append("C2.refunded")
    return ledger, audit

def check_repeat(deduplicate):
    ledger, audit = replay(deduplicate)
    return len(ledger) == 1 and sum(x[2] for x in ledger) == 100 and audit == ["C2.refunded"]

assert [check_repeat(flag) for flag in (True, False, True)] == [True, False, True]
print("C3 重投检查在移除防重后失败，恢复后通过")` },
        "第一组两条模拟响应的状态码都是 200，错误没有被发现。第二组 C1、C2 各失败一次，定位到同一个条件反转，所以只记一个检出。第三组没有变异执行结果，不能说测试抓住了缺陷，也不能据此指责测试漏检。",
        "重投样例把同一订单的两次请求分开记。去掉防重后，账本从一笔 100 分变成两笔共 200 分，业务审计也多了一条。这个内存示例只能检验断言，真实的并发防重还要在隔离库上同时提交两次，核对唯一约束和渠道实收。",
      ],
    },
    {
      title: "一条变异算一票，资金和权限另设否决条件",
      blocks: [
        "测试开发在生成前登记变异编号、适用提交、业务规则、触发样本和应失败的断言。若两段代码在允许的输入范围内行为完全相同，须经第二人复核并保存理由才能剔除。没有被测试执行到的变异仍计入分母，未决超时既不计检出，也不允许本轮签核。",
        "示例批次有 10 个有效变异，7 个触发指定断言，2 个未覆盖，1 个存活，检出率为 70%。一般业务的示例下限是 70%，退款主链取更严的 75%，本批至少需检出 8 个。即便达到 8 个，只要重复退款或越权退款仍未被发现，评审人就应拒绝合入。零个有效变异时改由人工补充故障样本。",
        "要判断 AI 带来了多少新增价值，在同一提交、同一份变异清单上先跑原测试，再加入候选补丁重跑。假设原测试检出 6 个，合并后检出 8 个，但两组交集只有 5 个，实际新增 3 个、丢失 1 个。必须检查丢掉的是哪条规则，避免新脚本篡改共享数据或遮蔽旧断言。",
      ],
    },
    {
      title: "在代码评审里给出可复查的合入意见",
      blocks: [
        "先在试点仓库旁路运行。按独立高危清单逐项核实需求和代码差异，示例要求覆盖至少 95%，最严重项全部覆盖。固定随机种子并保留可复现的最小输入，例如同一键连续提交两次就出现两笔退款。确认流水线能稳定区分存活、检出和环境故障后，再把检查设为合入条件。",
        "每次评审附提交摘要、预期版本、实际收集的用例、逐个变异的三次结果及原始报告位置。一个构建若同时出现 12 条超时，可先按错误码与调用链分组。只有 11 条能回查时，缺失的那条单独挂起。没有复验依据，不得把整组自动关闭为同一个根因。",
        "上线后按周复查首轮不稳定率、执行时间和漏检回放。若新测试污染共享状态，维护人暂停生成任务并撤回对应补丁，保留故障记录。重新执行旧套件与已知反例，直到旧用例的检出能力恢复。关键规则若只由被撤回的测试覆盖，先补人工断言，相关发布继续暂停。",
      ],
    },
  ],
  sources: [
    { label: "Meta Engineering · LLM 驱动的缺陷检测", url: "https://engineering.fb.com/2025/02/05/security/revolutionizing-software-testing-llm-powered-bug-catchers-meta-ach/", use: "参考用领域变异检验生成测试的办法。这里由独立评审人掌握退款规则和必测变异，不引用其项目效果作为本仓库收益。" },
    { label: "Stryker · 变异状态与分数定义", url: "https://stryker-mutator.io/docs/mutation-testing-elements/mutant-states-and-metrics/", use: "工具的 detected 包含超时。评审报告保留原分数，另算由指定业务断言检出的比例。" },
    { label: "stryker-mutator/stryker-js", url: "https://github.com/stryker-mutator/stryker-js", use: "适合在 JavaScript 或 TypeScript 仓库生成常规变异。涉及跨请求去重的场景另备受控补丁，文中 Python 示例不依赖该工具。" },
  ],
} satisfies Solution;
