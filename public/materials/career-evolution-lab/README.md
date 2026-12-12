# 职业演进 · 六课离线实验

在解压后的本目录执行下列命令。可把 TD-C02 换成 TD-C03、TD-C04、TD-F05、TD-T26 或 TD-R01。只需 Python 3 标准库。

~~~sh
python3 scripts/career_evolution_lab.py --manifest manifests/TD-C02.json --mode cycle
~~~

整组命令应返回 0。打开 evidence/TD-C02/cycle.json，按 reports 中的相对路径查看三份新报告。基线、故障、修复的退出码依次为 0、1、0，各自报告中的 phase 须与文件名一致。TD-C02 故障轮应能识别缺少证据引用与仅凭年限判断能力两项偏差。只复跑其中一轮时，最后一个参数可换成 baseline、fault 或 repair。需要留存历史时，复跑前先把 evidence 目录复制到另一个位置。

本包沿用图解资料包的六份合成输入，单独维护修正后的执行脚本与清单。原图解包内的老脚本会把基线报告移动到修复路径，请用本包复验。教学实验不调用模型或企业系统，无法据此确认个人职级、晋升或薪资。
