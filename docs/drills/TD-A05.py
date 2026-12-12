TITLE = "首段晚了四十毫秒，是代理攒批还是界面合并"
GUIDE = [
    ("在同一条流上放三根探针", "给每个可见片段分配顺序号，分别从上游实际写出、代理实际送出和客户端呈现回调取证。上游日志中仅有准备写入的时刻，不能排除应用还没有刷新缓冲。现场取同端相邻片段的间隔，再按序号对齐各端，未经校准的跨机时钟不直接相减。"),
    ("让两种故障呈现相同的首段", "合成响应源依次在第 10、30、50、70 虚拟毫秒写出四段。每层固定增加 2 毫秒。直通时首段在 14 毫秒可见。任一层改成攒满三段再一次送出，前面三段都会在 54 毫秒显示，末段依靠结束刷新在 74 毫秒显示。只看用户侧首尾时刻无法区分两种故障。\n\n从第一段开始找间隔消失的位置。若代理出口已把三段合成同一时刻，应先看这条路由的缓冲。代理出口仍等间隔、界面才合并，就查客户端刷新。虚拟时钟只证明定位逻辑，不代表网络开销。"),
    ("先查实际生效的设置", "固定输入、输出片段、模型路由与缓存，经过代理和绕过代理各跑一次。采用 NGINX 时同时查命中位置的 proxy_buffering、上游响应头 X-Accel-Buffering 和是否忽略该头。只对授权测试路由调整一个条件，保留旧配置。若仍有攒批，单独比较压缩开关和界面渲染周期。"),
    ("把原设置装回去再看一次", "发现正文少段或顺序变化，停止时延比较，先核完整性。只有片段完整、干预使间隔恢复、还原后又能复现，才把这层认作原因。修复后重放原高峰分组，检查更频繁刷新带来的处理器消耗、连接占用和下游失败。缺某个出口的采集时，只能给出已观测到的区间。"),
]
ROUTE = [
    ("源端写出", "为各段编号，确认真实刷新间隔。"),
    ("代理出口", "定位是否从这里开始攒批，检查命中的配置。"),
    ("界面呈现", "代理正常才继续查渲染周期与解压等待。"),
    ("撤回对照", "只改一层并还原，因果不稳定就保留疑点。"),
]
CASES = [
    ("稳定片段源", "可控源按固定节奏刷新", "直连同版客户端", "写出和接收回调序列", "序号完整，端内间隔可对齐", "保留首轮记录"),
    ("代理攒批", "仅测试位置允许改配置", "改变缓冲并保持正文不变", "上游与代理出口时序", "定位间隔第一次消失的位置", "还原配置后同路由重放"),
    ("响应头覆盖", "记录生效位置和忽略头设置", "只改变缓冲响应头", "代理实际转发时机", "按生效设置解释，不能仅凭文件推断", "撤销该头复查"),
    ("界面合并", "代理保持直通", "延后一次客户端刷新", "网络回调与可见时间", "只有界面层间隔改变", "恢复刷新策略再跑"),
    ("尾段不足一批", "缓冲批次大于末段数", "发送结束事件", "末段编号与呈现记录", "末段最终送达，不静默丢弃", "切回不缓冲检查完整性"),
    ("输入比例变化", "保留长短输入分层", "提高长输入比例", "各组首段和整体均值", "按原权重重算后再指认退化", "恢复原比例复测"),
    ("探针丢段", "三端均开启采集", "只移除中间层一条记录", "两端序号及中段缺口", "不得把采集缺口判为传输丢失", "补采同批片段"),
    ("交叉复验", "已找到单一可疑层", "原配置、改动、还原交替运行", "各端间隔、错误和资源", "改善可逆且无下游代价转移", "用选定配置复跑原峰值"),
]
SOURCES = [
    ("NGINX · 代理缓冲", "https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_buffering", "同时检查显式配置和响应头控制。"),
    ("NGINX · HTTP 代理模块", "https://github.com/nginx/nginx/blob/master/src/http/modules/ngx_http_proxy_module.c", "核查命中位置的缓冲配置如何传给上游模块。"),
    ("Prometheus · 直方图与摘要", "https://prometheus.io/docs/practices/histograms/", "各组分位数不能直接平均，成因分析回到同一请求。"),
]
FAULTS = {
    "proxy_batch": ("代理积累三个片段才刷新", "代理出口最先丢失原有间隔，界面也出现成批显示。"),
    "ui_batch": ("只在界面合并三次更新", "代理端仍等间隔，呈现回调才出现首段迟到。"),
}


def _forward(rows, batch):
    pending, output = [], []
    for i,(seq,stamp) in enumerate(rows):
        pending.append(seq)
        if len(pending)==batch or i==len(rows)-1:
            output.extend([[s,stamp+2] for s in pending])
            pending.clear()
    return output


def simulate(fault):
    source = [[i+1,10+20*i] for i in range(4)]
    proxy = _forward(source, 3 if fault=="proxy_batch" else 1)
    screen = _forward(proxy, 3 if fault=="ui_batch" else 1)
    return {"version":"flush-1","source":source,"gateway":proxy,"visible":screen}


def assess(raw):
    if raw["version"]!="flush-1" or raw["source"]!=[[1,10],[2,30],[3,50],[4,70]]:
        raise ValueError("源端节奏与冻结序列不一致")
    errors = []
    for before,after,label in [("source","gateway","代理出口"),("gateway","visible","界面刷新")]:
        if [s for s,t in raw[after]] != [1,2,3,4]:
            raise ValueError(label+" 片段不齐或顺序有误")
        for (seq,start),(_,end) in zip(raw[before],raw[after]):
            if end-start!=2:
                errors.append(f"{label}第 {seq} 段应转发 2 毫秒，实际 {end-start} 毫秒，核对攒批位置")
    return errors

STUDY = (
    "先消除输入构成差异，再决定是否排查推理端",
    "基准短输入等待 100 毫秒、长输入 500 毫秒，长输入占两成。候选两档各快一成。每组生成十条记录，逐次提高长输入占比，分别计算实际均值和按原占比重新加权的均值。现场按同一路由、缓存和输出条件分组，从实际记录取得组内均值。",
    ["长输入占比","实际均值毫秒","按原占比毫秒","比基准增减毫秒"],
    "长输入占四成时总体等待升至 234 毫秒，比基准高 54 毫秒。按原比例复算仍只有 162 毫秒。优先查重路径数量和容量安排，不能据总体上升认定同类推理变慢。分位数和无正文比例要另用逐项样本重算。",
)


def measure():
    rows = []
    base = (8*100+2*500)//10
    for long_count in (2,4,6,8):
        short = [90]*(10-long_count)
        long = [450]*long_count
        avg = sum(short+long)//10
        fixed = (8*sum(short)//len(short)+2*sum(long)//len(long))//10
        rows.append([f"{long_count*10}%",avg,fixed,avg-base])
    return rows
