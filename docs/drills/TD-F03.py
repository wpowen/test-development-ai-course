"""把窗口裁剪和抽样温度放在同一批位置对照中。"""
import math

TITLE = "移动关键片段后答错，先查它是否仍在输入里"
GUIDE = [
    ("把有效窗口算到发送点", "先查端点是共享窗口还是输入、输出分别限额。从最终请求取角色包装、工具定义和历史实际占用，同一项只扣一次。实验把空格分开的符号视作词元，共享窗口 10 个位置，包装占 2 个，生成预留 2 个，恰好放入 6 个内容词。用真实端点时要替换为目标分词器及其版本，汉字数不能直接代入。\n\n对同一批输入，裁剪器若又扣一次包装，内容只剩 4 个位置。从左侧移除历史会先丢掉首部的必要条件。此时位置不同的任务已经不再等价。"),
    ("让位置对照只差一个因素", "用一个“冻结”标记代表不可丢失的条件，其余位置放相同的中性符号。把它轮换到第 1、3、6 位，再次分词。对照人核对最终出站序列的长度、位置和完整性。真实问答中应移动整组主体和限定，避免换位后指代关系变化。若原件完整、服务端仍可能另行压缩，只能说发送端未丢失条件。"),
    ("用相同抽样点解释温度影响", "程序用两个候选词的相对权重 3 和 1 演示采样。温度为 1 时，首选词概率为 3/4。温度变为 2 后，概率为 √3 ÷（√3 加 1），约 0.634。三个共同抽样点为 0.20、0.69、0.90，只有中间一次会翻转。两种配置收到的内容完全相同。\n\n这组固定抽样点用于验证解码链路，不能由三次输出估计生产准确率。托管端若不提供抽样点，改用多轮同配置对照和实际参数回执，报告任务级波动。"),
    ("先做输入修复，再重估输出空间", "出现静默裁剪时，暂停受影响长度范围，恢复预算算法，复核超限请求是否明确拒绝或按优先级缩减。发现参数被覆盖时，检查网关默认值和备用模型的支持范围。修复后按首、中、尾重新回放，并取短输入、边界外输入和长度终止各作对照。扩大生成空间会挤占共享窗口，必须重新核对输入。"),
]
ROUTE = [
    ("限额", "核对窗口、包装和生成预留，各计一次。"),
    ("换位", "三份等长输入只移动一个必要标记。"),
    ("发送端", "先看实际保留位置，缺词时停止比较位置效应。"),
    ("解码", "固定抽样点，比对温度与输出翻转。"),
    ("复归", "重测窗口两侧，保留限制范围。"),
]
CASES = [
    ("包装重复计数", "有原始消息和已知词元上限", "分别走先模板化和直接分词路径", "保存特殊标记和服务端计量", "每个必要包装只计一次", "恢复部署编码器，重测临界输入"),
    ("等长换位", "任务所需条件和干扰片段已审定", "交换首、中、尾片段并重新分词", "记录最终词元数与必要条件跨度", "三组含义和总长可比才能评价位置", "还原输入，复跑首个异常位置"),
    ("刚超过限额", "已找到最大可接受输入", "增加最小可控填充量", "查看端点拒绝或裁剪明细", "超限去向符合约定，不能无声丢掉限制", "缩回边界内并确认可恢复"),
    ("输出预留扩大", "端点输入输出共享窗口", "只提高生成上限后发送原消息", "记录保留清单和终止原因", "新预留若改变输入，应另建配对", "恢复原预留并检查短输出"),
    ("采样覆盖", "同一模型修订和固定输入", "分别显式指定温度和使用默认值", "核对网关转发值与服务实际值", "按实际参数分组，不能按提交配置混算", "锁定参数并重跑原组"),
    ("缓存干扰", "可区分内容缓存和前缀复用", "重复请求后仅关闭结果复用", "读取缓存类型和实际推理次数", "整段结果复用不计入重新采样", "恢复缓存策略，单列命中结果"),
    ("缺失必要片段", "已审主体和例外处于相邻段落", "在两段之间设置裁剪边界", "核对模型可见的实际限定条件", "缺少条件时不能继续给无条件结论", "恢复完整段落并核对拒答路径"),
    ("备用端点", "备用修订有独立输入限制", "把临界长消息仅送到隔离备用实例", "比较有效窗口和参数支持回执", "不兼容范围应拒绝或走已批降级", "切回原路由后重测两侧边界"),
]
SOURCES = [
    ("Transformers · 生成参数", "https://huggingface.co/docs/transformers/en/main_classes/text_generation", "区分新增生成量和总长度限制，按端点口径扣减。"),
    ("GitHub · Transformers 分数处理", "https://github.com/huggingface/transformers/blob/main/src/transformers/generation/logits_process.py", "温度作用于抽样之前的分数，固定候选和抽样点来定位参数覆盖。"),
    ("TACL · 长输入位置实验", "https://aclanthology.org/2024.tacl-1.9/", "在相同总长度下移动关键信息，另核对它是否真的被保留。"),
]
FAULTS = {
    "double_wrap": ("在裁剪器额外扣除角色包装", "第一个输入丢掉冻结条件，后两份仍保留，但实际长度都变短。"),
    "temperature": ("网关把温度从 1 覆盖到 2", "三组的第二次抽样都由暂停变成继续，必要条件仍在原位。"),
}

def simulate(fault):
    draws = [0.20, 0.69, 0.90]
    keep = 10 - 2 - 2 - (2 if fault == "double_wrap" else 0)
    temperature = 2 if fault == "temperature" else 1
    samples = []
    for location in (0, 2, 5):
        source = ["段"] * 6
        source[location] = "冻结"
        context = source[-keep:]
        logits = [math.log(3), 0] if "冻结" in context else [0, math.log(3)]
        weights = [math.exp(x / temperature) for x in logits]
        p = weights[0] / sum(weights)
        outputs = ["暂停" if u < p else "继续" for u in draws]
        samples.append({"source": source, "sent": context, "p": p, "outputs": outputs})
    return {"budget": [10, 2, 2], "draws": draws, "temperature": temperature, "samples": samples}

def assess(raw):
    if raw["budget"] != [10, 2, 2] or raw["draws"] != [0.2, 0.69, 0.9] or len(raw["samples"]) != 3:
        raise ValueError("窗口或抽样对照不全")
    errors = []
    if raw["temperature"] != 1:
        errors.append(f"有效温度 {raw['temperature']}，应为 1")
    for position, row in zip((1, 3, 6), raw["samples"]):
        original = row["source"]
        if len(original) != 6 or original[position-1] != "冻结" or original.count("段") != 5:
            raise ValueError("换位原件已改变")
        if row["sent"] != original:
            status = "仍保留" if "冻结" in row["sent"] else "已丢失"
            errors.append(f"位置 {position} 仅发出 {len(row['sent'])} 词，冻结条件{status}")
        if not math.isclose(row["p"], 0.75):
            errors.append(f"位置 {position} 首选概率为 {row['p']:.4f}，预期 0.75")
        if len(row["outputs"]) != 3:
            raise ValueError("缺少抽样轮次")
        for i, (actual, wanted) in enumerate(zip(row["outputs"], ["暂停", "暂停", "继续"]), 1):
            if actual != wanted:
                errors.append(f"位置 {position} 第 {i} 轮应为{wanted}，收到{actual}")
    return errors

STUDY = (
    "预留越多，完整交付会先增加再减少",
    "共享窗口为十个词元。三份输入分别占 8、7、6 个词元，已含包装，完整回答各需 2、3、3 个词元。按每档预留同时检查输入是否完整与输出能否容纳。现场从同一修订取未截断参考输出和实际入参长度，按任务组重算，不用已经被截断的长度估计需求。",
    ["预留（词元）", "输入受挤（项）", "输出不足（项）", "两者都够（项）"],
    "预留两个时只有一项完整，预留三个时有两项完整，但最长输入已经被挤出。统一提高上限无法覆盖三项，宜按输入长度分流或重新压缩无关材料。真实生成长度会波动，表内只是固定需求的容量推演。",
)

def measure():
    tasks = [(8, 2), (7, 3), (6, 3)]
    return [[str(cap), sum(src + cap > 10 for src, _ in tasks),
             sum(need > cap for _, need in tasks),
             sum(src + cap <= 10 and need <= cap for src, need in tasks)]
            for cap in (1, 2, 3, 4, 5)]
