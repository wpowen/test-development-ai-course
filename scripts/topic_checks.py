"""Replay each published topic's inputs. The report is generated only after the checks pass."""
import copy
import json
import runpy
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory


def run_check(program, *args):
    stream = StringIO()
    with redirect_stdout(stream):
        code = program["main"](list(args))
    return code, stream.getvalue().strip()


def exercise(path, scratch):
    program = runpy.run_path(str(path))
    verdicts = ("PASS", "BLOCK", "UNKNOWN")
    if run_check(program)[0] != 0:
        raise ValueError(f"{path}: self-test failed")
    outputs = []
    for code, name in enumerate(("good", "bad", "missing")):
        status, raw = run_check(program, "--sample", name)
        data = json.loads(raw)
        if status != 0 or not isinstance(data, dict) or not data:
            raise ValueError(f"{path}: missing input {name}")
        scratch.write_text(raw, encoding="utf8")
        verdict, reason = program["evaluate"](copy.deepcopy(data))
        if verdict != verdicts[code] or not reason or run_check(program, str(scratch)) != (code, verdict + " " + reason):
            raise ValueError(f"{path} {name}: {verdict}, {reason}")
        outputs.append(reason.replace("|", "\\|").replace("\n", " "))
    if program["evaluate"]({})[0] != "UNKNOWN":
        raise ValueError(f"{path}: no evidence")
    for invalid in ("{}", "null", "[]", "{", '{"v":1,"v":2}', '{"v":NaN}'):
        scratch.write_text(invalid, encoding="utf8")
        if run_check(program, str(scratch))[0] != 2:
            raise ValueError(f"{path} accepted {invalid}")
    good = program["SAMPLES"]["good"]
    for key in good:
        for remove in (True, False):
            row = copy.deepcopy(good)
            if remove:
                del row[key]
            else:
                row[key] = None
            if program["decide"](row)[0] == "PASS":
                raise ValueError(f"{path}: accepted missing {key}, removed={remove}")
    return outputs


def topic_report(site, index):
    lines = ["# 专题核对记录", "",
             "下表来自本次打包运行。每行读取同一脚本导出的三份模拟输入，列出实际返回的原因。",
             "单份文件退出码依次为 0、1、2。程序还要拒绝空对象、格式错误和重复字段。"
             "对照样本的每个顶层字段均单独删除和置空，任一缺项仍能通过就停止打包。",
             "这份记录只验证样例中的规则，不能证明模型效果、生产环境或授权流程。", "",
             "在 topics 目录运行 `python3 TD-QP02.py` 查看三组结果。"
             "用 `python3 TD-QP02.py --sample good > case.json` 导出输入，"
             "再执行 `python3 TD-QP02.py case.json` 复核原值和改动后的副本。", ""]
    with TemporaryDirectory() as directory:
        for module in index["modules"]:
            lines.extend(["## " + module["title"], "",
                          "| 专题和脚本 | 对照 PASS | 已知反例 BLOCK | 待核 UNKNOWN |",
                          "| --- | --- | --- | --- |"])
            for page in index["pages"]:
                if page["moduleId"] != module["id"]:
                    continue
                name = "topics/" + page["id"]
                reasons = exercise(site / "technical-plans" / (name + ".py"), Path(directory) / "case.json")
                title = f"[{page['id']} {page['title']}]({name}.md) · [脚本]({name}.py)"
                lines.append("| " + " | ".join([title, *reasons]) + " |")
            lines.append("")
    return "\n".join(lines).encode()
