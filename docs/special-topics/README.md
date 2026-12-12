# 专项方案与交付原件

本目录保留单项方案的文字、图、程序和空白表格。正式站点的正文仍按[站点维护说明](../MAINTAINING.md)管理。后续审稿使用[专项测试方案编写与复核流程](../专项测试方案编写与复核流程.md)。

## TD-PS10 第二版

[阅读正文](TD-PS10/方案.md) · [现场用例](TD-PS10/field/cases.csv) · [实测范围](TD-PS10/field/coverage.csv)

发布原件保存在 [TD-PS10-v2.zip](TD-PS10-v2.zip)。站点构建从中读取原版网页，并把完整包提供给方法页和离线执行包。本机的 `output/ps10-review-v2/` 和第一版 `output/ps10-review/` 只作历史留存。独立复核从交付的 ZIP 开始，须保留原始请求与数据库。源代码目录没有随附真实轮次，不能只从源码推导出报告中的实测值。

- 完整包 `TD-PS10-执行与证据包-v2.zip` 包含 98 份交付原件和一份 SHA256SUMS。
- 网页内的 `TD-PS10-脚本与原始数据.zip` 省去 PDF 与 HTML，与完整包共同收录的原件逐一相同。
- 全部演练从解压后的 TD-PS10 目录运行。网页上的“复制”提供命令原文。适应屏幕的视觉换行不会加入命令。
- 编辑前复制未修改的执行包，保留原件。只用已脱敏、可交付的实验数据，切勿把现场配置或个人日志放进实验记录目录。

### 修订与再版

在仓库根目录，使用 Python 3.9 及以上、markdown-it-py 和 beautifulsoup4。先在新的工作目录解压已核验的完整包。例如用下列命令准备下一次修订，目录已存在时换名。

```sh
mkdir output/ps10-edit && unzip -q docs/special-topics/TD-PS10-v2.zip -d output/ps10-edit
(cd output/ps10-edit/TD-PS10 && python3 -B verify.py)
python3 -B docs/special-topics/TD-PS10/render.py output/ps10-edit/TD-PS10
```

渲染程序把此处的源码和仓库的 `scripts/run_plan.py` 复制到工作副本。用浏览器将副本中的 `方案.html` 按 A4、原始比例、无页眉页脚打印为同目录的 `方案.pdf`。检查页码、图注、窄屏图和程序段落后重新打包。

```sh
python3 -B docs/special-topics/TD-PS10/render.py output/ps10-edit/TD-PS10 --package
(cd output/ps10-edit/TD-PS10 && python3 -B verify.py && python3 -B field/self_test.py)
```

程序或实验条件改变后，要另开轮次生成匹配的证据，并同步正文、图示、移动版摘要与覆盖表。切勿只刷新摘要以消除版本差异。新稿交付前，从实际成品重新执行正文命令。
