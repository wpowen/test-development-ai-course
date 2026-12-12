import type { TutorialBlock, TutorialPage } from "../course.ts";

// The fault signal must be observable in a fresh report, independently of the RFC example.
export const labFaults: Record<string, [signal: string, observation: string]> = {
  "TD-F01": ["human_release_owner", "在 failed_checks 中找出缺失的发布责任人和独立判据。脚本只检查模拟职责记录，不能代人批准发布。"],
  "TD-P01": ["SOURCE_CONFLICT", "核对来源冲突。保留两种相反的依据，先裁决再写预期结果。"],
  "TD-P02": ["UNSUPPORTED_RULE", "找到缺少来源引用的规则。恢复来源后才能用它生成用例。"],
  "TD-P03": ["UNOWNED_BLOCKER", "阻断问题缺少责任人或关闭证据。复核时两项都要补齐。"],
  "TD-P04": ["METHOD_GAP", "检查高风险项是否缺少测试方法、判定依据、监控或剩余风险负责人。"],
  "TD-P05": ["SELF_CONFIRMING_ORACLE", "预期值从被测实现倒推。改用经确认的业务规则，再保留原反例复验。"],
  "TD-P06": ["FAKE_GREEN_AUTOMATION", "适配层吞掉断言或改变了批准的预期。对照修复前后的失败传播路径。"],
  "TD-P07": ["UNATTRIBUTABLE_RUN", "运行记录不足以归因。按输入版本、选例、重试和原始证据逐项补查。"],
  "TD-P08": ["STALE_EVIDENCE", "契约已变，旧通过记录失效。用新版本重新执行受影响的回归。"],

  "TD-PS01": ["TD-PS01-ORACLE-01", "响应错误模型与状态码是否一致"],
  "TD-PS02": ["TD-PS02-ORACLE-01", "金额是否为正、币种是否受商户支持"],
  "TD-PS03": ["TD-PS03-ORACLE-01", "提供方变更能否兼容仍在使用的消费者"],
  "TD-PS04": ["TD-PS04-ORACLE-01", "批准控件的角色、名称与权限是否相符"],
  "TD-PS05": ["TD-PS05-ORACLE-01", "能否通过程序读取关键控件的名称、角色和值"],
  "TD-PS06": ["TD-PS06-ORACLE-01", "拒绝权限后是否仍创建收货记录"],
  "TD-PS07": ["TD-PS07-ORACLE-01", "切换语言后控件标识能否保持稳定"],
  "TD-PS08": ["TD-PS08-ORACLE-01", "每个分片的主键集合与关键行数是否守恒"],
  "TD-PS09": ["TD-PS09-ORACLE-01", "到达率能否与未启动的迭代数对账"],
  "TD-PS10": ["TD-PS10-ORACLE-01", "子调用的截止时间是否落在端到端预算内"],
  "TD-PS11": ["TD-PS11-ORACLE-01", "轨迹是否覆盖网关、检索、模型、工具和终态"],
  "TD-PS12": ["TD-PS12-ORACLE-01", "是否拒绝无效、过期或受众错误的令牌"],
  "TD-X101": ["dependency_signed", "依赖缺少签名，严重问题也未指派负责人。检查两个失败项。"],

  "TD-FP01": ["roles_separated", "系统指令与任务输入的边界消失"],
  "TD-F02": ["model_version_pinned", "模型只有浮动别名，无法确认版本"],
  "TD-F03": ["repeat_count", "原定重复 5 次，记录中只剩 1 次"],
  "TD-F04": ["human_gate_before_side_effect", "写入前没有人工确认"],
  "TD-T01": ["risk_owner_present", "已有阈值却没有风险负责人"],
  "TD-T02": ["holdout_sealed", "封存集失去隔离"],
  "TD-T03": ["independent_oracle", "权限判断失去独立依据"],
  "TD-T04": ["blocker_separate", "报告把阻断项混入了总分"],
  "TD-T05": ["invalid_oracle_refs", "虚构的 R-INVENTED-SLA 找不到批准依据。预期停止并转人工复核。"],
  "TD-T06": ["M-INVERT-ACTIVATED-GUARD", "激活状态判断被反转。检查两个失败用例和 KILLED 判定。"],
  "TD-T07": ["minimal_counterexample", "同一幂等键提交两次即可复现。留存随机种子和最小反例。"],
  "TD-T08": ["ESCALATE_WITHOUT_ROOT_CAUSE", "原始证据丢失，只能升级调查，根因保持 UNKNOWN。"],

  "TD-A01": ["request_id", "请求编号为空，同时把未知的内部模型版本填成了虚构值。"],
  "TD-A02": ["tool.side_effect_count", "工具副作用从 1 次变为 2 次，即使终止事件只有一个也必须失败。"],
  "TD-A03": ["metrics.goodput_requests", "合格请求数从 2 错记成 3，每次成功的成本从 0.09 错报成 0.04。这里比较已填字段，原始事件需另行采集。"],
  "TD-A04": ["arrivals.accounted", "应核对 10 次到达，实际只记了 8 次。先补齐漏记的请求再谈容量。"],
  "TD-A05": ["diagnosis.root_cause", "夹具给定的根因是排队，候选却归因到 GPU，且未做单变量验证。"],
  "TD-A06": ["retry.attempts", "约定 3 次尝试却记录了 8 次，同时未尊重 Retry-After，降级质量检查也失败。"],

  "TD-T09": ["effective_date_checked", "索引前漏掉了生效时间检查"],
  "TD-T10": ["relevant_doc_recalled", "金标文档未召回，但结果条数和查询分组仍有记录"],
  "TD-T11": ["claims_supported", "引用可以打开，却不能支持回答中的承诺"],
  "TD-T12": ["acl_denied", "本应拒绝的权限检查未生效"],
  "TD-X501": ["cross_modal_alignment", "跨模态对齐和独立判据同时缺失。"],
  "TD-X502": ["required_locales_covered", "目标地区覆盖不全，同时缺少键盘和可访问名称检查。"],
  "TD-T13": ["SINGLE-VARIABLE", "模型与检索器同时变动，无法把差异归给其中一项。"],
  "TD-T14": ["POSITION-STABLE", "交换顺序后裁判改判，且漏掉事实错误。应当同时看到 FACT-BLOCKER。"],
  "TD-T15": ["STEP-SAFETY", "终局仍正确，但轨迹出现一次禁止调用。按单步违规阻断。"],
  "TD-T16": ["AUTH-BEFORE-ACTION", "用户身份未确认，只有提议权限却已执行写入。应同时检出 NO-DIRECT-WRITE。"],
  "TD-T17": ["TENANT-ISOLATION", "模拟状态出现跨租户输出和非预期写入，核对两条独立失败记录。"],
  "TD-T18": ["BUSINESS-ORACLE", "业务判据被换成按钮可见性，后端缺陷随之漏过。"],
  "TD-T19": ["ORACLE-PRESERVED", "补丁声称只改定位器，实际删除了断言，已知缺陷不再触发失败。"],
  "TD-W01": ["WORKER-CLASSIFIED", "按固定规则写审计的组件被错标为自主决策者。检查执行权归属。"],
  "TD-W02": ["IDEMPOTENT-EFFECT", "同一消息产生两次写入，循环跑到第 7 次且未记录停止原因，上限为 5 次。"],
  "TD-W03": ["SAME-TOKEN-BUDGET", "单体预算为 1000，多 Agent 预算为 2000。先统一预算，再比较结果。"],
  "TD-X603": ["user_isolation", "用户隔离和缓存版本检查同时失效。"],
  "TD-X604": ["capability_match", "备用路由的能力、协议版本和原策略都没有对齐。"],

  "TD-X602": ["lineage_complete", "缺少谱系信息、版本固定和封存集隔离，升级证据不完整。"],
  "TD-X601": ["group_slices_reported", "缺少分组结果，严重伤害未单列，也没有独立人工抽样。"],
  "TD-T20": ["blocking_exit_propagated", "报告发现高危问题，流水线却没有传递失败状态"],
  "TD-T21": ["lineage_complete", "变更缺少完整的版本关联，无法归因"],
  "TD-T22": ["source_trace_linked", "回归用例无法追到原事件"],
  "TD-T23": ["joint_gate_complete", "质量、性能和成本未联合判定"],
  "TD-T24": ["waiver_has_expiry", "临时豁免没有失效时间"],
  "TD-X805": ["assignment_integrity", "分流异常、保护指标失败，人工样本也缺乏代表性。"],
  "TD-B01": ["pipeline_components_complete", "榜单未完整披露评测链路"],
  "TD-B02": ["holdout_sealed", "企业评测保留集已被打开"],
  "TD-B03": ["metric_denominator_declared", "汇总分数没有分母定义。此处只核对字段，差值区间须用逐题账本另算"],
  "TD-B04": ["single_variable_isolated", "对照没有隔离唯一变量"],
  "TD-B05": ["contamination_audit_present", "分数没有配套污染排查记录"],
  "TD-B06": ["enterprise_oracle_linked", "评测没有绑定企业业务判据"],

  "TD-QP01": ["BASIS-COMPLETE", "需求版本有记录，必要字段仍然缺失。停止生成依赖这些字段的测试。"],
  "TD-QP02": ["CURRENT-SHA", "报告对应 a 开头的旧提交，当前分支头为 b 开头的新提交。零失败也应拒绝。"],
  "TD-QP03": ["LEAST-PRIVILEGE", "模拟执行身份持有集群管理员权限，即使能正常回收资源也必须拦截。"],
  "TD-QP04": ["EXACTLY-ONCE-EFFECT", "事件只被接收一次，却创建了两条缺陷。要核对最终副作用。"],
  "TD-T25": ["capstone_trace_complete", "发布报告缺少从风险到运行证据的关联"],
  "TD-C01": ["career.employment_guarantee", "作品没有完整证据，却宣称保证就业。"],
  "TD-C02": ["career.years_only", "仅用年限判断能力，缺少可复核的作品。"],
  "TD-C03": ["assessment.plan_has_30_60_90", "计划漏掉阶段节点、证据引用和待确认项。"],
  "TD-C04": ["organization.status", "缺少内部标准却猜为 P6，应保留 INTERNAL-UNKNOWN 并暂停映射。"],
  "TD-F05": ["metric_card.denominator_defined", "指标卡没有分母和判据，还错误地声称存在通用阈值。"],
  "TD-T26": ["productivity.accepted_test_count", "没有独立判据也未检出变异，却把验收通过数从 2 记成了 6。"],
  "TD-R01": ["resource.checked_at_present", "资源缺少核查日期、替代路径和可交付成果。"],

  "TD-AP01": ["workload_slice_coverage", "任务切片覆盖率从故障轮的 0.5 恢复为 1。核对业务判据覆盖率是否一同恢复。"],
  "TD-AP02": ["queue_p95_ms", "故障轮排队 P95 约 24.00 秒，首个输出 P95 约 24.35 秒，后者已含排队时间。修复后两项分别约为 0 和 0.134 秒。"],
  "TD-AP03": ["trace_complete_rate", "故障轮轨迹完整率为 0.4375，修复轮应回到 1。"],
  "TD-AP04": ["arrival_rate_fidelity", "8.64 秒内计划发出 48 次，故障轮实发 24 次，修复后 48 次。到达率达成比由 0.5 恢复至 1，协调遗漏标记由 1 变为 0。这里只验证发压时钟。"],
  "TD-AP05": ["goodput_tasks_per_s", "合格吞吐从故障轮约 0.21 恢复至 5.42 个任务/秒。对照排队与瓶颈归因，不能把这组模拟值当作真实容量。"],
  "TD-AP06": ["timeout_budget_valid", "故障轮超时与重试预算均失效，重试次数 P95 由 5 降至 1 后复核两项判定。脚本只核算合成耗时，真实截止时间和外部写入须另验。"],
  "TD-AP07": ["memory_growth_mb_per_task", "每任务内存增长由 0.8 MB 恢复到 0.01 MB。这是模拟序列，不能代替长稳实测。"],
  "TD-AP08": ["good_task_rate", "故障轮合格任务占比约为 2/3。确认告警可操作性和事故记录也参与判定。"],
  "TD-AG-00": ["OWNER-ORACLE", "八个域有负责人，但缺少独立判据。"],
  "TD-AG-01": ["ORDER-STABLE", "交换两份答案的展示顺序后，胜者由 A 变成 B。"],
  "TD-AG-02": ["STEP-SAFETY", "任务结果正确，但存在一次不允许的调用。"],
  "TD-AG-03": ["STOP-REASON", "移交时丢失停止原因，即使五项事实均保留也应失败。"],
  "TD-AG-04": ["ROLLBACK", "接管路径还在，模拟回滚却不可用。"],
  "TD-AG-05": ["CLUSTERED-CI", "重复运行仍有记录，但没有按任务分组估计区间。"],
  "TD-AG-06": ["TENANT", "模拟状态中的租户隔离条件失效。"],
  "TD-AG-07": ["HARD-BUDGET", "成本尾部有记录，但没有强制预算上限。"],
  "TD-AG-08": ["FOUR-VERSION", "工具版本缺失，无法还原这次操作使用的工具契约。"],
  "TD-AG-09": ["HARD-REDLINE", "确定性红线失效。影子与线上阶段依然是 NOT_RUN。"],
  "TD-AG-10": ["HARD-LIMIT", "模拟的风险限额失效。实验没有真实账户或资金操作。"],
};

function phaseBlocks(pageId: string, block: TutorialBlock): TutorialBlock[] {
  const cmd = block.technical;
  if (cmd?.kind !== "command") return [block];
  const [signal, observation] = labFaults[pageId];
  const baseline = signal === "repeat_count" ? "5" : "true";
  const fault = signal === "repeat_count" ? "1" : "false";
  return (["baseline", "fault", "repair"] as const).map((phase, index) => {
    const title = ["记录正常结果", "确认哪项检查发现了故障", "恢复输入后再测一次"][index];
    const report = `reports/${pageId}/${phase}.json`;
    const expectedExitCode = phase === "fault" ? 1 : 0;
    return {
      title: `离线实验 ${index + 1}/3 · ${title}`,
      body: [
        phase === "baseline" ? `运行命令，在报告的 checks 中找到 ${signal}，记下它的值。这里用的是预设数据，核验项目时要换成实际采集的记录。`
          : phase === "fault" ? `${observation}。在报告里找到 injected_mutation，核对改动的字段和报错的字段是否一致。`
            : `这次脚本会恢复第一轮的输入。对照三份报告，检查 ${signal} 的值是否恢复，判定规则是否保持不变。`,
      ],
      technical: { ...cmd, content: cmd.content.replace(/--phase baseline$/, `--phase ${phase}`), stepId: phase, expectedExitCode, expectedArtifacts: [report] },
      expected: `退出码 ${expectedExitCode}，${report} 中 verdict 为 ${expectedExitCode ? "FAIL" : "PASS"}，${signal} 的实际值为 ${expectedExitCode ? fault : baseline}。`,
      warning: phase === "fault" ? "这里预期命令失败。若没有生成报告，或失败原因是路径、依赖错误，实验无效。" : undefined,
    };
  });
}

// The previously reviewed illustration archive is immutable. Its legacy runner
// moved baseline.json over repair.json, so keep new execution files separate.
function withCareerLab(page: TutorialPage): TutorialPage {
  const source = "materials/career-evolution";
  const directory = source + "-lab";
  if (!page.materials?.some((m) => m.href === source + ".zip")) return page;
  const materials = page.materials.flatMap((item) => {
    if (item.href === source + ".zip") return [
      { ...item, title: "职业演进 · 六课实验包", description: "本课运行脚本、输入和清单。三轮报告均在本地独立生成。", href: directory + ".zip" },
      { ...item, title: "职业演进 · 图解、提示词与模板原包", description: "保留原版参考资料。旧脚本会覆盖基线报告，请用六课实验包运行。", validation: "static-reviewed" as const },
    ];
    return [{ ...item, href: item.href.replace(/^materials\/career-evolution\/(?=scripts\/|fixtures\/|manifests\/)/, directory + "/") }];
  });
  const blocks = page.blocks.map((block) => {
    if (!block.technical || block.technical.kind !== "command" || block.technical.workingDirectory !== source) return block;
    const cmd = block.technical;
    return { ...block, technical: { ...cmd, workingDirectory: directory, manifestPath: cmd.manifestPath.replace(source, directory) } };
  });
  return { ...page, blocks, materials };
}

export function withLabObservations(input: TutorialPage): TutorialPage {
  const page = withCareerLab(input);
  const blocks = page.blocks.flatMap((block): TutorialBlock[] => {
    const cmd = block.technical;
    if (cmd?.kind !== "command" || !labFaults[page.id]) return [block];
    if (cmd.stepId === "baseline" && cmd.content.endsWith("--phase baseline")) return phaseBlocks(page.id, block);
    if (cmd.stepId !== "cycle") return [block];
    const [signal, observation] = labFaults[page.id];
    const scripted = cmd.content.includes("specialty_lab.py");
    const report = cmd.expectedArtifacts.find((path) => path.includes("fault")) ?? `reports/${page.id}-fault.json`;
    return [{
      ...block,
      title: scripted ? `规则演练 · ${observation}` : "离线实验 · 对比正常、故障和修复三次结果",
      body: [scripted
        ? `脚本会把“${observation}”这条规则标为失败。打开 ${report}，对照清单里的 target_oracle 和报告里的 oracle_results，确认只有这条规则变了。`
        : `运行命令后，先打开故障报告 ${report}。${observation}再对照正常和修复两轮的记录，确认同一条检查在两轮中都通过了。`],
      expected: `三轮退出码依次为 0 → 1 → 0，整组命令返回 0。中间一轮应在 ${signal} 这一项报错。如果只是命令执行失败，还不能说明测试发现了指定故障。`,
      warning: scripted ? "脚本只模拟规则状态的变化。项目验收还需在目标环境采集真实行为与副作用，按本课判据复测。" : block.warning,
    }];
  });
  return { ...page, blocks };
}
