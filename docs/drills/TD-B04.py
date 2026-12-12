TITLE = "输入顺序一换，模型领先方向就反转"
GUIDE = [
    ("只动候选材料的排列", "实验不调用外部模型。两个确定性选择器分别优先取首项和末项，渲染器按原序或逆序提供两份材料。输出把选中值放在分隔符前，后面是未选值。独立判据只读首字段。现场按同样结构保留实际请求字节、截断位置、可见工具、生成输出和解析后的判定。"),
    ("读一遍四格表", "三题正确值分别为 A、B、C。原序材料为 XA、YB、CZ，首项选择器答对第三题，末项选择器答对前两题。原配置下候选比基线多对一题。反转输入后，候选反而少对一题。两种配置下的模型差相减为 −2/3。只看对角线，两套组合都答对一题，恰好看不见交互影响。"),
    ("先检查缓存是否分得开", "若缓存只有模型和题号，切换渲染顺序时会复用旧响应。实验记录执行请求中的材料顺序和真实原始返回，复核人从返回中的已选、未选位置还原哪份输入产生了结果。现场另存实际缓存命中标志和键所覆盖的依赖，用禁用缓存的对照排除模型自身变化。"),
    ("把解析错误留在原输出上定位", "把结构判定替换为在整段输出中搜索正确值，三题都会通过，因为未选值也在输出里。保留生成结果，恢复原解析器即可重新评分。如果评分反过来决定重试或工具分支，原轨迹没有新分支，须重新执行。"),
    ("现场接入的可比范围", "锁定同一任务和生成预算后平衡先后顺序，先保留两版各自需要的原生格式，再明确可交叉的配置。不能执行的组合必须标为不可测。观察到反转时先限制结论到实际组合，补做单一变更与重复轮次，不能将三个受控任务的方向当作普遍模型排名。"),
]
ROUTE = [
    ("原材料", "固定题号、正确标签和输入顺序"),
    ("交叉装载", "两个模型各跑两种渲染配置"),
    ("原始返回", "核对缓存来源和已选位置"),
    ("计分器", "只对合法字段判分，检查宽松匹配误判"),
    ("比较方向", "按同配置求差，反转则限制归因"),
]
CASES = [
    ("渲染差异", "逻辑消息与预算固定", "仅更换渲染器并读取实际发送内容", "保存特殊标记、顺序和截断点", "请求改变后必须重新生成", "恢复原渲染器并比对输入"),
    ("四格运行", "两模型均支持两套配置", "按交错顺序运行全部组合", "读取每格实际加载清单及逐题输出", "同列比较模型，同一行比较配置", "换顺序复测以排除预热影响"),
    ("缓存串用", "两种配置共享缓存服务", "先预热原配置，再换输入顺序", "查缓存来源与请求摘要", "旧响应不能跨不等价输入复用", "隔离缓存后重跑原反转项"),
    ("选项被引用", "输出同时包含已选和未选材料", "分别用严格与宽松解析器重算", "逐题回读实际判分字段", "引用正确值不能充当选中正确值", "修正解析并对全批重评"),
    ("选答影响生成", "评分可决定继续生成", "只改变判分条件观察后续分支", "查新旧重试和工具调用轨迹", "触发新分支时不得只重算旧响应", "恢复初态并重新生成"),
    ("缺一组合", "一个模型不支持目标模板", "验证其余组合及适配成本", "记录接口拒绝和未运行的任务", "缺格不能填零或借用其他组合", "取得兼容适配后完整重跑"),
    ("位置敏感", "材料内容相同，权限一致", "移动关键证据至上下文两端", "读取送达位置与实际选择", "先区分证据被裁掉和已送达未使用", "恢复长度和顺序再复验"),
    ("组合撤回", "某一模型与配置组合发生退化", "只撤回渲染改动，保留模型", "复查反转任务和未变化对照", "定位受影响组合，保留其他能力的独立结果", "退回稳定组合并复核原判据"),
    ("模板占用预算", "固定材料、生成预算和输入容量", "逐步增加模板前缀，分别记录完整、部分和完全丢失材料的请求", "在最终发送边界确认关键证据是否仍可见，再核实际答案", "披露全部任务与可见子集分母，关键内容全部被裁时不估可见子集正确率", "撤回多余前缀，保持相同模型复跑截断边界"),
]
SOURCES = [
    ("Hugging Face · 聊天模板", "https://huggingface.co/docs/transformers/en/chat_templating", "将模板渲染、特殊标记和实际模型输入一起核查。"),
    ("GitHub · Transformers 标记化入口", "https://github.com/huggingface/transformers/blob/main/src/transformers/tokenization_utils_base.py", "输入适配参数会改变请求，不能只存原始消息。"),
    ("GitHub · LM Evaluation Harness 过滤链", "https://github.com/EleutherAI/lm-evaluation-harness/blob/main/docs/task_guide.md", "保留未过滤输出，隔离解析与最终计分的影响。"),
]
FAULTS = {
    "shared": ("缓存键缺少输入顺序", "逆序执行复用了原序返回，模型差变化被抹去。"),
    "contains": ("在整段回答查找正确值", "错误选择因未选字段包含正确值而得分。"),
}


def inputs():
    return [["A", "XA"], ["B", "YB"], ["C", "CZ"]]


def simulate(fault):
    cache, cells = {}, []
    for config in ("original", "reverse"):
        for model in ("first", "last"):
            for key, source in inputs():
                prompt = source if config == "original" else source[::-1]
                idx = (model, key) if fault == "shared" else (model, key, prompt)
                if idx not in cache:
                    cache[idx] = "|".join(prompt if model == "first" else prompt[::-1])
                text = cache[idx]
                point = key in text if fault == "contains" else text.split("|")[0] == key
                cells.append([config, model, key, prompt, text, int(point)])
    return {"version": "cross-1", "input": inputs(), "cells": cells}


def assess(raw):
    from itertools import product
    data = raw["cells"]
    keys = set(product(("original", "reverse"), ("first", "last"), "ABC"))
    if raw["version"] != "cross-1" or raw["input"] != inputs() or len(data) != 12 or {tuple(x[:3]) for x in data} != keys:
        raise ValueError("缺少完整的三题四格记录")
    errors = []
    for config, model, key, prompt, text, point in data:
        wanted = dict(inputs())[key][::1 if config == "original" else -1]
        selected, other = text.split("|")
        if prompt != wanted or (selected+other if model == "first" else other+selected) != wanted:
            errors.append(f"{key} {config}/{model} 输出 {text} 与应加载的 {wanted} 不符")
        if point != int(selected == key):
            errors.append(f"{key} {config}/{model} 实选 {selected}，不能按未选字段计分")
    return errors


STUDY = (
    "可见子集的正确率变高，交付为何更差",
    "沿用 XA、YB、CZ 三组材料和末项选择器。在每组材料前增加同样长度的占位前缀，只保留渲染后前四个符号。按实际到达的内容记录正确值还在不在、最后一项选了什么。现场用真实分词器取得最终序列，照实际裁剪方向测试容量前后一位，并把完整分母保留下来。",
    ["前缀长度（符号）", "可见正确值（题）", "实际选对（题）", "可见子集正确率（%）", "全部正确率（%）"],
    "前缀从两个符号增至三个时，A 和 B 被截去，只剩 C 在末位。可见子集由 66.67% 升到 100%，三题实际交付却从两题降成一题。前缀占满时子集已空。应先修输入预算，再讨论模型选择能力。若系统会拒收超长内容或从左侧裁剪，需按真实路径另测。",
)


def measure():
    rows = []
    for length in (0, 2, 3, 4):
        sent = [(target, ("_"*length+content)[:4]) for target, content in inputs()]
        visible = sum(target in text for target, text in sent)
        correct = sum(text[-1] == target for target, text in sent)
        rows.append([str(length), visible, correct, round(100*correct/visible, 2) if visible else "无分母",
                     round(100*correct/len(sent), 2)])
    return rows
