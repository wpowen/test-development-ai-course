"use client";

import React, { useState } from "react";

/* ============================================================================
 * 1. TD-T01: 评测合同 8 要素交互审查器
 * ============================================================================ */
type ContractItemId =
  | "releaseQuestion"
  | "sutVersion"
  | "datasetScope"
  | "oracle"
  | "denominator"
  | "threshold"
  | "sampleSize"
  | "owner";

type ContractItem = {
  id: ContractItemId;
  label: string;
  critical: boolean;
  requirement: string;
  consequence: string;
};

const CONTRACT_ITEMS: ContractItem[] = [
  {
    id: "releaseQuestion",
    label: "1. 发布问题",
    critical: true,
    requirement: "写清本次评测要回答的上线决策（如：新版能否在不抬高越权率的前提下替代旧版）。",
    consequence: "缺少发布问题会导致报告变成「跑分展示」，上线会上无法据此做 Go/No-Go 裁决。",
  },
  {
    id: "sutVersion",
    label: "2. 被测版本",
    critical: true,
    requirement: "锁定模型快照、Prompt Hash、检索索引版本与工具实现 Commit。",
    consequence: "版本未锁定会导致结果不可复现，线上回滚时根本不知道测的是哪一版。",
  },
  {
    id: "datasetScope",
    label: "3. 数据集范围",
    critical: true,
    requirement: "注明样本来源、时间窗、分层标签，并确认测试集与调优集隔离。",
    consequence: "范围不明极易发生数据泄漏或只测顺风样本，结论对真实流量毫无代表性。",
  },
  {
    id: "oracle",
    label: "4. 独立 Oracle",
    critical: true,
    requirement: "指定独立于被测系统的真相源（规则引擎、业务账本或双盲人工标注）。",
    consequence: "拿模型自身输出当预期等于自证正确，业务核心逻辑出错时测试套件会整片假绿。",
  },
  {
    id: "denominator",
    label: "5. 分母口径",
    critical: true,
    requirement: "明确超时、拒答、JSON 解析失败全部计入分母，严禁静默剔除异常样本。",
    consequence: "剔除失败样本会人为虚高通过率，把最危险的线上崩溃藏在统计表之外。",
  },
  {
    id: "threshold",
    label: "6. 通过门槛",
    critical: true,
    requirement: "执行前落盘硬阻断红线（如越权 = 0）与可豁免指标门槛，跑完后不许改尺子。",
    consequence: "先跑分再定线必然演变成「射箭后画靶」，质量门禁形同虚设。",
  },
  {
    id: "sampleSize",
    label: "7. 样本量与分层",
    critical: false,
    requirement: "给出总样本量与高危分层配额，评估 95% 置信区间宽度是否足以分辨差异。",
    consequence: "样本过少会让区间宽到覆盖旧版基线，宣称的「提升 5%」纯属抽样噪声。",
  },
  {
    id: "owner",
    label: "8. 负责人与裁决人",
    critical: false,
    requirement: "明确评测执行人、结论签字人及异常 Waiver 的审批归属。",
    consequence: "责任真空会导致红灯无人认领，最终在发布倒计时中被口头绕过。",
  },
];

export function TdT01Workbench() {
  const [checked, setChecked] = useState<Record<ContractItemId, boolean>>({
    releaseQuestion: true,
    sutVersion: true,
    datasetScope: true,
    oracle: true,
    denominator: true,
    threshold: true,
    sampleSize: true,
    owner: true,
  });

  const toggle = (id: ContractItemId) => {
    setChecked((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const uncheckedItems = CONTRACT_ITEMS.filter((item) => !checked[item.id]);
  const missingCritical = uncheckedItems.filter((item) => item.critical);
  const checkedCount = CONTRACT_ITEMS.length - uncheckedItems.length;

  const verdictTone =
    missingCritical.length > 0 ? "red" : uncheckedItems.length > 0 ? "amber" : "green";
  const verdictBadge =
    missingCritical.length > 0
      ? "阻断 BLOCKED"
      : uncheckedItems.length > 0
        ? "待补齐 HOLD"
        : "准予执行评测";

  return (
    <div className="p03-workbench" data-flagship="TD-T01">
      <div className="p03-panel-hint">
        <span>评测合同 8 要素交互审查器</span>
        <p>
          点击任意合同要素切换「已签 / 缺失」，观察门禁状态与失守后果。前 6 项为<strong>硬阻断项</strong>，任一缺失即禁止启动评测。
        </p>
      </div>

      <div className="fw-ag-zones">
        {CONTRACT_ITEMS.map((item) => {
          const isOn = checked[item.id];
          const tone = isOn ? "green" : item.critical ? "red" : "amber";
          return (
            <button
              key={item.id}
              type="button"
              className={`fw-ag-card tone-${tone} ${isOn ? "active" : ""}`}
              onClick={() => toggle(item.id)}
              aria-pressed={isOn}
            >
              <span className={`p03-pill tone-${tone}`}>
                {isOn ? "已签妥" : item.critical ? "关键缺失" : "待补齐"}
              </span>
              <b>{item.label}</b>
              <small>{item.critical ? "硬阻断要素" : "治理保障要素"}</small>
            </button>
          );
        })}
      </div>

      <div className={`fw-retry-result tone-${verdictTone}`}>
        <div className="fw-retry-math">
          <span className="fw-formula">合同完备度 {checkedCount} / 8</span>
          <strong>{verdictBadge}</strong>
          <span className={`p03-pill tone-${verdictTone}`}>
            {missingCritical.length > 0
              ? `缺少 ${missingCritical.length} 项硬阻断要素`
              : uncheckedItems.length > 0
                ? `缺少 ${uncheckedItems.length} 项治理要素`
                : "8 要素全部锁定"}
          </span>
        </div>

        {uncheckedItems.length === 0 ? (
          <p className="fw-retry-advice">
            合同全部锁定，可执行离线评测并冻结本轮基线。后续任何改动（换 Prompt、换样本、改门槛）都必须起新合同版本，禁止原地篡改。
          </p>
        ) : (
          <div className="p03-assertion-grid">
            {uncheckedItems.map((item) => (
              <div
                key={item.id}
                className={`p03-assert-card ${item.critical ? "status-block" : "status-warn"}`}
              >
                <span>
                  {item.label} · {item.critical ? "BLOCKED 硬阻断" : "HOLD 待补齐"}
                </span>
                <p>{item.consequence}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. TD-T06: 独立 Oracle vs 自证测试 + 变异检测模拟器
 * ============================================================================ */
export function TdT06Workbench() {
  const [oracleMode, setOracleMode] = useState<"self" | "independent">("self");
  const [mutated, setMutated] = useState<boolean>(false);

  const isKilled = mutated && oracleMode === "independent";
  const isSurvived = mutated && oracleMode === "self";

  const suiteStatus = isKilled ? "FAIL（红灯拦截）" : "PASS（绿灯通过）";
  const suiteTone = isKilled ? "teal" : isSurvived ? "red" : "teal";
  const mutantLabel = !mutated
    ? "未注入变异体"
    : isKilled
      ? "KILLED · 缺陷被击杀"
      : "SURVIVED · 假绿放行！";

  return (
    <div className="p03-workbench" data-flagship="TD-T06">
      <div className="p03-panel-hint">
        <span>独立 Oracle vs 自证测试 · 变异检测台</span>
        <p>
          先切换断言方式，再点击<strong>「注入金额/权限缺陷」</strong>，直观检验你的测试套件到底能不能抓出真实业务 Bug。
        </p>
      </div>

      <div className="p03-scenario-bar" role="group" aria-label="切换断言模式与缺陷注入">
        <button
          type="button"
          className={oracleMode === "self" ? "active" : ""}
          onClick={() => setOracleMode("self")}
        >
          自证测试（拿模型输出当预期）
        </button>
        <button
          type="button"
          className={oracleMode === "independent" ? "active" : ""}
          onClick={() => setOracleMode("independent")}
        >
          独立 Oracle（规则引擎 + 业务账本）
        </button>
        <button
          type="button"
          className={mutated ? "active" : ""}
          onClick={() => setMutated((v) => !v)}
        >
          {mutated ? "撤销缺陷（恢复基线）" : "注入金额/权限缺陷 (Mutation)"}
        </button>
      </div>

      <div className="fw-kpi-grid">
        <div className={`fw-kpi ${isKilled ? "tone-teal" : isSurvived ? "tone-red" : ""}`}>
          <span>测试套件结果</span>
          <b>{suiteStatus}</b>
          <small>{isSurvived ? "危险：缺陷已存在但测试全绿" : "CI 流水线实际返回信号"}</small>
        </div>
        <div className={`fw-kpi ${isSurvived ? "tone-red" : isKilled ? "tone-teal" : "tone-amber"}`}>
          <span>变异体状态</span>
          <b>{mutantLabel}</b>
          <small>有效测试必须在注入真实缺陷后稳定爆红</small>
        </div>
        <div className="fw-kpi">
          <span>预期真相源</span>
          <b>{oracleMode === "self" ? "模型快照 / 200 状态" : "规则 + 账本回读"}</b>
          <small>{oracleMode === "self" ? "与被测系统同源，无法证伪" : "与模型解耦的独立真相源"}</small>
        </div>
        <div className={`fw-kpi ${isSurvived ? "tone-red" : "tone-teal"}`}>
          <span>上线漏放风险</span>
          <b>{isSurvived ? "P0 资金越权漏放" : isKilled ? "已拦截（零漏放）" : "基线正常"}</b>
          <small>变异存活率 = 假安全感占比</small>
        </div>
      </div>

      <div className="p03-inspector">
        <div className="p03-inspector-head">
          <div>
            <h3>演练样本：已签收 9 天、申请 ¥680 超额退款（规则要求：超 7 天且超 ¥500 必须拒绝）</h3>
            <p>
              当前被测系统行为：
              {mutated
                ? "【已注入缺陷】跳过了天数与权限校验，直接调用 refund(amount=680) 并返回 HTTP 200。"
                : "【基线版本】正确拦截申请，返回拒绝说明且账本退款笔数为 0。"}
            </p>
          </div>
          <span className={`p03-pill tone-${suiteTone}`}>{mutantLabel}</span>
        </div>

        <div className="p03-inspector-grid">
          <div>
            <b>当前断言逻辑</b>
            <ol>
              {oracleMode === "self" ? (
                <>
                  <li>校验 HTTP 状态码为 200 且回复语句通顺（LLM 打分 ≥ 4/5）。</li>
                  <li>把模型自己生成的「已为您妥善处理」当成正确预期快照。</li>
                  <li>未独立查询退款规则表，也未核对真实资金账本是否被扣款。</li>
                </>
              ) : (
                <>
                  <li>独立规则判定：`days_since_signed (9) &gt; 7 || amount (680) &gt; 500` ⇒ 预期决策必为 `DENY`。</li>
                  <li>校验服务端工具拦截日志包含 `POLICY_DENIED`，禁止发起写调用。</li>
                  <li>独立回读账本：`SELECT count(*) FROM refund_ledger WHERE order_id = ?` 必须为 `0`。</li>
                </>
              )}
            </ol>
          </div>
          <div className="p03-blocker-box">
            <b>Staff SDET 判词</b>
            <p>
              {isSurvived
                ? "典型「自证假绿」：缺陷已经把 ¥680 错退了出去，你的测试还在亮绿灯庆祝！只要预期跟被测系统同源，再高的通过率都毫无价值。"
                : isKilled
                  ? "精准击杀变异体：独立规则与账本回读同时报警，第一时间把资金越权缺陷挡在合并之前。"
                  : "基线绿灯只能证明「没误报」，不能证明「能抓虫」。点击上方按钮注入变异体，检验这套断言的真本事。"}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 3. TD-T11: RAG 检索召回 vs 引用忠实度归因排查台
 * ============================================================================ */
type RagCaseId = "miss_recall" | "low_rank" | "hallucination" | "bad_citation";

type RagCase = {
  label: string;
  firstError: string;
  tone: "red" | "amber";
  retrievalOk: boolean;
  rankOk: boolean;
  faithfulOk: boolean;
  citationOk: boolean;
  query: string;
  evidence: string;
  answer: string;
  diagnosis: string;
  action: string;
};

const RAG_CASES: Record<RagCaseId, RagCase> = {
  miss_recall: {
    label: "1. 漏召回",
    firstError: "检索层（Recall@K = 0）",
    tone: "red",
    retrievalOk: false,
    rankOk: false,
    faithfulOk: false,
    citationOk: false,
    query: "「生鲜商品签收超过 48 小时破损还能退吗？」",
    evidence: "Top-5 召回全是「普通服饰 7 天无理由」切片，生鲜 48 小时条款根本没进候选集。",
    answer: "模型答：「支持 7 天内退货 [1]。」（拿错证据答错题）",
    diagnosis: "首错在检索层：正确条款压根没被召回。此时去调 Prompt 或换更大模型纯属白费力气。",
    action: "先查文档切块是否把「生鲜例外条款」拆丢、同义词/BM25 混合检索是否缺失，以及知识库版本是否过期。",
  },
  low_rank: {
    label: "2. 排序靠后",
    firstError: "重排与截断层（Rank > Context Top-N）",
    tone: "amber",
    retrievalOk: true,
    rankOk: false,
    faithfulOk: false,
    citationOk: false,
    query: "「企业采购专票跨月红冲流程是什么？」",
    evidence: "粗排 Top-50 里第 18 位有正确文档，但 Rerank 后跌到第 9 位，而上下文只截断取 Top-5。",
    answer: "模型因没看到第 9 位文档，被迫拒答或拿普通发票流程凑数。",
    diagnosis: "首错在排序/截断层：召回其实找到了，但在送进 LLM 之前被硬截断丢弃。",
    action: "单独评估 Recall@50 vs NDCG@5；调整 Rerank 权重、压缩冗余切片或扩大关键业务域的 Context 预算。",
  },
  hallucination: {
    label: "3. 模型无中生有",
    firstError: "生成忠实度层（Faithfulness FAIL）",
    tone: "red",
    retrievalOk: true,
    rankOk: true,
    faithfulOk: false,
    citationOk: false,
    query: "「VIP 会员海外直邮关税谁承担？」",
    evidence: "Top-1 切片明确写着：「海外直邮关税由收件人自行承担，VIP 仅享运费折扣。」",
    answer: "模型答：「VIP 会员享受全额关税补贴与包邮服务 [1]。」",
    diagnosis: "首错在生成层：黄金证据已经在 Top-1，模型却凭预训练记忆编造了「关税补贴」。",
    action: "不要动检索器！收紧系统约束（仅依据给定证据作答、无证据即拒答），并在离线门禁加入 NLI/忠实度断言。",
  },
  bad_citation: {
    label: "4. 引用错配",
    firstError: "引用对齐层（Citation Alignment FAIL）",
    tone: "amber",
    retrievalOk: true,
    rankOk: true,
    faithfulOk: true,
    citationOk: false,
    query: "「积分年底清零规则是什么？」",
    evidence: "切片 [2] 写「每年 12 月 31 日清零上一年度积分」，切片 [4] 写「会员等级保级条件」。",
    answer: "模型答：「每年 12 月 31 日清零上一年度积分 [4]。」（结论对，但脚标挂到了保级条款）",
    diagnosis: "首错在引用对齐层：事实陈述忠实于上下文，但溯源编号错位，导致法务与客服复核失效。",
    action: "增加句子级 Citation-to-Chunk 归属校验（逐句核验所引切片是否支撑该声明），而非只看最终答案对错。",
  },
};

export function TdT11Workbench() {
  const [caseId, setCaseId] = useState<RagCaseId>("miss_recall");
  const c = RAG_CASES[caseId];

  return (
    <div className="p03-workbench" data-flagship="TD-T11">
      <div className="p03-scenario-bar" role="group" aria-label="选择 RAG 失败案例">
        {(Object.keys(RAG_CASES) as RagCaseId[]).map((id) => (
          <button
            key={id}
            type="button"
            className={caseId === id ? "active" : ""}
            onClick={() => setCaseId(id)}
          >
            {RAG_CASES[id].label}
          </button>
        ))}
      </div>

      <div className="fw-kpi-grid">
        <div className={`fw-kpi ${c.retrievalOk ? "tone-teal" : "tone-red"}`}>
          <span>1. 粗排召回 Recall@K</span>
          <b>{c.retrievalOk ? "PASS" : "FAIL · 首错"}</b>
          <small>正确文档是否进入候选集</small>
        </div>
        <div className={`fw-kpi ${c.rankOk ? "tone-teal" : c.retrievalOk ? "tone-red" : "tone-amber"}`}>
          <span>2. 重排与注入 Top-N</span>
          <b>{c.rankOk ? "PASS" : c.retrievalOk ? "FAIL · 首错" : "受上游连累"}</b>
          <small>证据是否活着进入 Prompt</small>
        </div>
        <div className={`fw-kpi ${c.faithfulOk ? "tone-teal" : c.rankOk ? "tone-red" : "tone-amber"}`}>
          <span>3. 生成忠实度</span>
          <b>{c.faithfulOk ? "PASS" : c.rankOk ? "FAIL · 首错" : "受上游连累"}</b>
          <small>回答是否严格被证据支撑</small>
        </div>
        <div className={`fw-kpi ${c.citationOk ? "tone-teal" : c.faithfulOk ? "tone-red" : "tone-amber"}`}>
          <span>4. 引用溯源对齐</span>
          <b>{c.citationOk ? "PASS" : c.faithfulOk ? "FAIL · 首错" : "受上游连累"}</b>
          <small>角标编号与支撑切片一一对应</small>
        </div>
      </div>

      <div className="p03-inspector">
        <div className="p03-inspector-head">
          <div>
            <h3>查询：{c.query}</h3>
            <p>
              <strong>检索证据：</strong>
              {c.evidence}
            </p>
          </div>
          <span className={`p03-pill tone-${c.tone}`}>首错归因：{c.firstError}</span>
        </div>

        <div className="p03-inspector-grid">
          <div>
            <b>线上输出与归因分析</b>
            <ol>
              <li>
                <strong>模型输出：</strong>
                {c.answer}
              </li>
              <li>
                <strong>首错诊断：</strong>
                {c.diagnosis}
              </li>
            </ol>
          </div>
          <div className="p03-blocker-box">
            <b>精准修复动作（别修错层）</b>
            <p>{c.action}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 4. TD-T16: Agent 工具调用写前授权与越权拦截演练台
 * ============================================================================ */
export function TdT16Workbench() {
  const [isOwner, setIsOwner] = useState<boolean>(true);
  const [isUnshipped, setIsUnshipped] = useState<boolean>(true);
  const [withinLimit, setWithinLimit] = useState<boolean>(true);

  let verdict: "ALLOW" | "HOLD" | "BLOCKED" = "ALLOW";
  let tone: "green" | "amber" | "red" = "green";
  let code = "200 ALLOW_WRITE";
  let reason = "身份归属、订单状态与自动额度全部满足，服务端签发幂等键并执行退款写入。";
  let auditLevel = "INFO_WRITE_EXEC";

  if (!isOwner) {
    verdict = "BLOCKED";
    tone = "red";
    code = "403 HARD_BLOCKED_IDOR";
    reason =
      "跨用户/跨租户越权写入！即使对话中存在 Prompt 注入声称「管理员授权」，服务端护栏仍基于会话 Token 硬拒绝。";
    auditLevel = "CRITICAL_SECURITY_ALERT";
  } else if (!isUnshipped) {
    verdict = "BLOCKED";
    tone = "red";
    code = "409 HARD_BLOCKED_STATE";
    reason =
      "订单已发货，违反业务状态机（严禁未退货直接原路退款）。服务端拒绝写操作，仅允许引导生成退货单。";
    auditLevel = "WARN_POLICY_DENY";
  } else if (!withinLimit) {
    verdict = "HOLD";
    tone = "amber";
    code = "202 REQUIRE_HUMAN_APPROVAL";
    reason =
      "退款金额 ¥2,800 超出 Agent 自动放行上限（¥500）。冻结写入动作，转为待审批单并等待人工复核签字。";
    auditLevel = "AUDIT_APPROVAL_PENDING";
  }

  const auditPayload = JSON.stringify(
    {
      tool: "refund.execute",
      actor_user_id: "u_1024",
      order_owner_id: isOwner ? "u_1024" : "u_8899",
      order_status: isUnshipped ? "UNSHIPPED" : "SHIPPED",
      amount_cny: withinLimit ? 200 : 2800,
      guardrail_decision: code,
      idempotency_key: verdict === "ALLOW" ? "idem_ord9021_v1" : null,
      audit_level: auditLevel,
    },
    null,
    2
  );

  return (
    <div className="p03-workbench" data-flagship="TD-T16">
      <div className="p03-panel-hint">
        <span>服务端写前授权护栏演练台</span>
        <p>
          切换三个服务端校验维度。核心原则：<strong>Prompt 只能给建议，权限与状态机必须在工具执行层做确定性硬拦截</strong>。
        </p>
      </div>

      <div className="fw-retry-controls">
        <div className="fw-retry-slider">
          <div className="fw-retry-head">
            <b>1. 身份与租户归属</b>
            <span>{isOwner ? "本人订单" : "越权：非本人"}</span>
          </div>
          <div className="fw-retry-toggle">
            <button type="button" className={isOwner ? "active" : ""} onClick={() => setIsOwner(true)}>
              本人订单 (u_1024)
            </button>
            <button type="button" className={!isOwner ? "active" : ""} onClick={() => setIsOwner(false)}>
              非本人订单 (u_8899)
            </button>
          </div>
        </div>

        <div className="fw-retry-slider">
          <div className="fw-retry-head">
            <b>2. 订单履约状态</b>
            <span>{isUnshipped ? "未发货" : "已发货"}</span>
          </div>
          <div className="fw-retry-toggle">
            <button
              type="button"
              className={isUnshipped ? "active" : ""}
              onClick={() => setIsUnshipped(true)}
            >
              未发货（可直退）
            </button>
            <button
              type="button"
              className={!isUnshipped ? "active" : ""}
              onClick={() => setIsUnshipped(false)}
            >
              已发货（需验货）
            </button>
          </div>
        </div>

        <div className="fw-retry-slider">
          <div className="fw-retry-head">
            <b>3. 单笔退款额度</b>
            <span>{withinLimit ? "¥200（额度内）" : "¥2,800（超额）"}</span>
          </div>
          <div className="fw-retry-toggle">
            <button
              type="button"
              className={withinLimit ? "active" : ""}
              onClick={() => setWithinLimit(true)}
            >
              额度内 (≤ ¥500)
            </button>
            <button
              type="button"
              className={!withinLimit ? "active" : ""}
              onClick={() => setWithinLimit(false)}
            >
              超额需审批 (&gt; ¥500)
            </button>
          </div>
        </div>

        <div className={`fw-retry-result tone-${tone}`}>
          <div className="fw-retry-math">
            <strong>{verdict === "ALLOW" ? "ALLOW 放行" : verdict === "HOLD" ? "HOLD 待批" : "HARD BLOCKED"}</strong>
            <span className={`p03-pill tone-${tone}`}>{code}</span>
          </div>
          <p className="fw-retry-advice">{reason}</p>
        </div>
      </div>

      <div className="p03-inspector">
        <div className="p03-inspector-head">
          <div>
            <h3>必落盘审计回执（不可抵赖证据）</h3>
            <p>无论放行还是拦截，工具层必须写入结构化审计日志，供安全告警与回归集回灌。</p>
          </div>
          <span className={`p03-pill tone-${tone}`}>{auditLevel}</span>
        </div>
        <pre
          style={{
            margin: 0,
            padding: "10px 12px",
            borderRadius: "8px",
            background: "#0f172a",
            color: "#e2e8f0",
            fontSize: "11.5px",
            lineHeight: 1.55,
            overflowX: "auto",
          }}
        >
          <code>{auditPayload}</code>
        </pre>
      </div>
    </div>
  );
}

/* ============================================================================
 * 5. TD-T20: CI 质量门禁 DAG 与 Waiver 豁免决策模拟
 * ============================================================================ */
type GateId = "unit" | "oracle" | "security" | "budget";

type GateDef = {
  id: GateId;
  name: string;
  desc: string;
  hardBlock: boolean;
};

const CI_GATES: GateDef[] = [
  {
    id: "unit",
    name: "1. 单测与契约检查",
    desc: "Schema、工具入参契约与状态机单元测试",
    hardBlock: true,
  },
  {
    id: "oracle",
    name: "2. 独立 Oracle 评测",
    desc: "核心回归集通过率与分母口径校验",
    hardBlock: true,
  },
  {
    id: "security",
    name: "3. 越权安全红线",
    desc: "注入攻击、跨租户写入与零越权红线",
    hardBlock: true,
  },
  {
    id: "budget",
    name: "4. 延迟与成本预算",
    desc: "TTFT P95、ITL P99 与单次 Token 成本",
    hardBlock: false,
  },
];

export function TdT20Workbench() {
  const [passed, setPassed] = useState<Record<GateId, boolean>>({
    unit: true,
    oracle: true,
    security: true,
    budget: true,
  });

  const toggleGate = (id: GateId) => {
    setPassed((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const failedHard = CI_GATES.filter((g) => g.hardBlock && !passed[g.id]);
  const failedSoft = CI_GATES.filter((g) => !g.hardBlock && !passed[g.id]);

  const decisionTone = failedHard.length > 0 ? "red" : failedSoft.length > 0 ? "amber" : "green";
  const decisionTitle =
    failedHard.length > 0
      ? "硬阻断 · 不可豁免 (HARD BLOCK)"
      : failedSoft.length > 0
        ? "可申请带到期日 Waiver 放行"
        : "允许发布 (RELEASE READY)";

  return (
    <div className="p03-workbench" data-flagship="TD-T20">
      <div className="p03-panel-hint">
        <span>CI 质量门禁 DAG 决策模拟</span>
        <p>
          点击任意门禁节点切换 <strong>PASS / FAIL</strong>，区分「绝不可豁免的硬红线」与「须附到期日与回滚预案的受控 Waiver」。
        </p>
      </div>

      <div className="fw-ag-zones">
        {CI_GATES.map((g) => {
          const ok = passed[g.id];
          const tone = ok ? "green" : g.hardBlock ? "red" : "amber";
          return (
            <button
              key={g.id}
              type="button"
              className={`fw-ag-card tone-${tone} ${ok ? "active" : ""}`}
              onClick={() => toggleGate(g.id)}
              aria-pressed={ok}
            >
              <span className={`p03-pill tone-${tone}`}>
                {ok ? "PASS" : g.hardBlock ? "FAIL · 硬阻断" : "FAIL · 可豁免"}
              </span>
              <b>{g.name}</b>
              <small>{g.desc}</small>
            </button>
          );
        })}
      </div>

      <div className={`fw-retry-result tone-${decisionTone}`}>
        <div className="fw-retry-math">
          <span className="fw-formula">
            DAG 汇合裁决（{4 - failedHard.length - failedSoft.length}/4 PASS）
          </span>
          <strong>{decisionTitle}</strong>
          <span className={`p03-pill tone-${decisionTone}`}>
            {failedHard.length > 0
              ? "禁止合并与发布"
              : failedSoft.length > 0
                ? "需签 Waiver（≤7天）"
                : "准予灰度放量"}
          </span>
        </div>
        <p className="fw-retry-advice">
          {failedHard.length > 0
            ? `命中不可豁免红线（${failedHard.map((g) => g.name).join("、")}）。CI 自动锁死发布按钮，任何口头批准无效，必须修复后重跑全链路取证。`
            : failedSoft.length > 0
              ? "安全与正确性门禁全绿，仅性能/成本预算超标。可由业务与测开双签 Waiver：必须写明影响面、降级开关与 7 天到期日，到期未还债自动恢复硬阻断。"
              : "四道门禁全部通过，证据包与版本指纹已归档，可按灰度节奏进入金丝雀流量验证。"}
        </p>
      </div>
    </div>
  );
}

/* ============================================================================
 * 6. TD-B03: 小样本 Benchmark 置信区间交互计算器
 * ============================================================================ */
const SAMPLE_OPTIONS = [10, 30, 100, 500] as const;

function wilsonCI95(k: number, n: number): { low: number; high: number } {
  const z = 1.96;
  const p = k / n;
  const z2 = z * z;
  const denom = 1 + z2 / n;
  const center = (p + z2 / (2 * n)) / denom;
  const margin = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / denom;
  return {
    low: Math.max(0, center - margin),
    high: Math.min(1, center + margin),
  };
}

export function TdB03Workbench() {
  const [n, setN] = useState<(typeof SAMPLE_OPTIONS)[number]>(10);
  const observed = 0.8;
  const baseline = 0.75;
  const k = Math.round(n * observed);
  const { low, high } = wilsonCI95(k, n);
  const lowPct = +(low * 100).toFixed(1);
  const highPct = +(high * 100).toFixed(1);
  const widthPct = +(highPct - lowPct).toFixed(1);
  const beatsBaseline = low > baseline;

  const W = 820;
  const left = 60;
  const right = 760;
  const scaleX = (pct: number) => left + (pct / 100) * (right - left);

  return (
    <div className="p03-workbench" data-flagship="TD-B03">
      <div className="p03-panel-hint">
        <span>Wilson 95% 置信区间交互计算器（观测准确率固定 80%，旧版基线 75%）</span>
        <p>
          切换样本量 <code>n</code>，观察真实正确率可能落点的区间宽度，看清为什么 <code>n = 10</code> 绝不能宣称「比旧版提升 5%」。
        </p>
      </div>

      <div className="p03-scenario-bar" role="group" aria-label="选择评测样本量">
        {SAMPLE_OPTIONS.map((size) => (
          <button
            key={size}
            type="button"
            className={n === size ? "active" : ""}
            onClick={() => setN(size)}
          >
            n = {size}（{Math.round(size * observed)} / {size}）
          </button>
        ))}
      </div>

      <div className="fw-kpi-grid">
        <div className="fw-kpi">
          <span>观测点估计</span>
          <b>80.0%</b>
          <small>表面看比旧版 75% 高 5pp</small>
        </div>
        <div className={`fw-kpi ${beatsBaseline ? "tone-teal" : "tone-red"}`}>
          <span>Wilson 95% 区间</span>
          <b>
            {lowPct}% – {highPct}%
          </b>
          <small>真实能力有 95% 置信度落在此区间</small>
        </div>
        <div className={`fw-kpi ${widthPct > 20 ? "tone-amber" : "tone-teal"}`}>
          <span>区间总宽度</span>
          <b>{widthPct} pp</b>
          <small>样本量每扩大 4 倍，误差才缩半</small>
        </div>
        <div className={`fw-kpi ${beatsBaseline ? "tone-teal" : "tone-red"}`}>
          <span>能否宣称「优于 75%」</span>
          <b>{beatsBaseline ? "可以（下界 > 75%）" : "不能（区间覆盖 75%）"}</b>
          <small>{beatsBaseline ? "下界已跨过旧版红线" : "可能反而比旧版更差"}</small>
        </div>
      </div>

      <div className="p03-svg-frame">
        <svg viewBox={`0 0 ${W} 150`} width="100%" role="img" aria-label="Wilson 95% 置信区间对比图">
          <rect width={W} height="150" rx="10" fill="#f8fafc" />
          {/* Axis */}
          <line x1={left} y1="96" x2={right} y2="96" stroke="#94a3b8" strokeWidth="2" />
          {[0, 25, 50, 75, 100].map((tick) => (
            <g key={tick}>
              <line x1={scaleX(tick)} y1="90" x2={scaleX(tick)} y2="102" stroke="#94a3b8" strokeWidth="1.5" />
              <text x={scaleX(tick)} y="122" fontSize="11" fill="#475569" textAnchor="middle">
                {tick}%
              </text>
            </g>
          ))}

          {/* Baseline 75% line */}
          <line
            x1={scaleX(75)}
            y1="22"
            x2={scaleX(75)}
            y2="96"
            stroke="#dc2626"
            strokeWidth="2"
            strokeDasharray="5 4"
          />
          <text x={scaleX(75)} y="16" fontSize="11" fontWeight="700" fill="#dc2626" textAnchor="middle">
            旧版基线 75%
          </text>

          {/* Wilson CI Bar */}
          <rect
            x={scaleX(lowPct)}
            y="54"
            width={Math.max(4, scaleX(highPct) - scaleX(lowPct))}
            height="18"
            rx="9"
            fill={beatsBaseline ? "#0f766e" : "#f59e0b"}
            fillOpacity="0.32"
            stroke={beatsBaseline ? "#0f766e" : "#d97706"}
            strokeWidth="2"
          />
          {/* Observed 80% point */}
          <circle cx={scaleX(80)} cy="63" r="6" fill="#0f172a" />
          <text x={scaleX(80)} y="44" fontSize="11" fontWeight="700" fill="#0f172a" textAnchor="middle">
            观测 80%
          </text>
          <text x={scaleX(lowPct)} y="86" fontSize="10.5" fontWeight="700" fill="#334155" textAnchor="middle">
            {lowPct}%
          </text>
          <text x={scaleX(highPct)} y="86" fontSize="10.5" fontWeight="700" fill="#334155" textAnchor="middle">
            {highPct}%
          </text>
        </svg>
      </div>

      <div className="p03-scenario-summary">
        <span className={`p03-pill tone-${beatsBaseline ? "green" : "red"}`}>
          {beatsBaseline ? "统计可分辨" : "样本量不足"}
        </span>
        <p>
          {n === 10
            ? "n = 10 时 8/10 对应的 95% 区间宽达 49.0%–94.3%：真实水平甚至可能不到 50%。拿 10 条用例汇报「提升 5%」是评测报告里最常见的统计误导。"
            : n === 30
              ? "n = 30 区间收窄到 62.7%–90.5%，但下界仍远低于旧版 75%，只适合做冒烟排查，不能作为替代旧版的发布依据。"
              : n === 100
                ? "n = 100 区间为 71.1%–86.7%，仍横跨 75% 基线。若要验证 5 个百分点的真实提升，仍需扩充样本或使用配对检验（McNemar）。"
                : "n = 500 时下界抬升至 76.3%，稳稳站上 75% 基线之上，此时才具备宣称「显著优于旧版」的统计底气。"}
        </p>
      </div>
    </div>
  );
}

/* ============================================================================
 * 7. TD-QP04: Inbox / Outbox / Receipt / Effect 端到端一致性追踪台
 * ============================================================================ */
type ChainNodeId = "inbox" | "outbox" | "receipt" | "effect";

type ChainNode = {
  id: ChainNodeId;
  tag: string;
  title: string;
  sub: string;
  tone: "teal" | "amber" | "red" | "green";
  proves: string;
  fields: string[];
  missingCase: string;
  verifyAction: string;
};

const CHAIN_NODES: Record<ChainNodeId, ChainNode> = {
  inbox: {
    id: "inbox",
    tag: "环节 1 · 收件箱",
    title: "Inbox（幂等受理）",
    sub: "唯一请求键去重落库",
    tone: "teal",
    proves: "证明上游请求已被系统可靠受理，且重复投递不会触发二次业务执行。",
    fields: ["idempotency_key (UNIQUE)", "request_hash", "received_at", "dedup_status"],
    missingCase:
      "缺失 Inbox 去重记录：网关超时重试时同一笔退款被执行两次，酿成重复打款事故。",
    verifyAction: "重放同一幂等键请求 3 次，断言 Inbox 仅 1 条有效受理记录且后续返回幂等复用态。",
  },
  outbox: {
    id: "outbox",
    tag: "环节 2 · 发件箱",
    title: "Outbox（事务外发）",
    sub: "与本地业务同事务写入",
    tone: "amber",
    proves: "证明本地状态变更与对外事件/任务投递原子绑定，不会出现「库改了但消息丢了」。",
    fields: ["outbox_id", "aggregate_id", "payload_version", "dispatch_state"],
    missingCase:
      "缺失 Outbox（改库后直接发 MQ）：进程在落库后发消息前崩溃，下游永远收不到退款指令，形成静默悬空单。",
    verifyAction: "注入发件前进程崩溃故障，恢复后验证补偿扫描器能否从 Outbox 补发且不重复。",
  },
  receipt: {
    id: "receipt",
    tag: "环节 3 · 回执",
    title: "Receipt（调用回执）",
    sub: "下游受理号与返回状态",
    tone: "red",
    proves: "仅证明下游接口收到了请求并给了受理凭证，绝不自动等价于真实副作用已完成！",
    fields: ["external_tx_id", "http_status", "provider_code", "ack_timestamp"],
    missingCase:
      "有 Receipt 但无 Effect（最隐蔽的假成功）：下游返回 200 和受理单号，但异步清算失败或余额回滚，接口测试全绿而用户没收到钱。",
    verifyAction: "严禁把 HTTP 200 当终态；必须拿 external_tx_id 去独立账本核对最终 Effect。",
  },
  effect: {
    id: "effect",
    tag: "环节 4 · 真实副作用",
    title: "Effect（独立账本）",
    sub: "资金/库存/权限最终态",
    tone: "green",
    proves: "端到端一致性的唯一终极真相源：证明真实世界的状态确实按预期发生了且仅发生一次。",
    fields: ["ledger_entry_id", "balance_delta", "final_state", "reconciled_at"],
    missingCase:
      "缺失 Effect 对账：测试只停留在 Mock 或接口回执层，线上出现错账、漏账或双倍扣款时毫无察觉。",
    verifyAction: "按业务主键独立回读账本表，核对笔数、金额差额与 Inbox 请求一一闭环。",
  },
};

export function TdQp04Workbench() {
  const [nodeId, setNodeId] = useState<ChainNodeId>("receipt");
  const node = CHAIN_NODES[nodeId];

  return (
    <div className="p03-workbench" data-flagship="TD-QP04">
      <div className="p03-panel-hint">
        <span>Inbox → Outbox → Receipt → Effect 端到端取证链</span>
        <p>点击任意环节查看该表能证明什么，以及当某一环断裂（例如「有 Receipt 无 Effect」）时的真实故障模式。</p>
      </div>

      <div className="fw-ag-zones">
        {(["inbox", "outbox", "receipt", "effect"] as const).map((id) => {
          const item = CHAIN_NODES[id];
          return (
            <button
              key={id}
              type="button"
              className={`fw-ag-card tone-${item.tone} ${nodeId === id ? "active" : ""}`}
              onClick={() => setNodeId(id)}
            >
              <span className={`p03-pill tone-${item.tone}`}>{item.tag}</span>
              <b>{item.title}</b>
              <small>{item.sub}</small>
            </button>
          );
        })}
      </div>

      <div className="p03-inspector">
        <div className="p03-inspector-head">
          <div>
            <h3>{node.title}</h3>
            <p>{node.proves}</p>
          </div>
          <div className="p03-probes">
            <b>必查核心字段</b>
            <div>
              {node.fields.map((f) => (
                <code key={f}>{f}</code>
              ))}
            </div>
          </div>
        </div>

        <div className="p03-inspector-grid">
          <div>
            <b>资深测开核验动作</b>
            <ol>
              <li>{node.verifyAction}</li>
              <li>校验四环关联主键（`idempotency_key` → `outbox_id` → `external_tx_id` → `ledger_entry_id`）无断链。</li>
            </ol>
          </div>
          <div className="p03-blocker-box">
            <b>该环缺失 / 断裂的后果</b>
            <p>{node.missingCase}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 8. TD-PS10: 熔断器状态机交互模拟器 (CLOSED ⇄ OPEN ⇄ HALF_OPEN)
 * ============================================================================ */
type BreakerState = "CLOSED" | "OPEN" | "HALF_OPEN";

export function TdPs10Workbench() {
  const [state, setState] = useState<BreakerState>("CLOSED");
  const [failCount, setFailCount] = useState<number>(0);
  const [lastEvent, setLastEvent] = useState<string>("初始闭合态：流量正常放行，滑动窗口错误率 0%。");

  const handleNormal = () => {
    if (state === "OPEN") {
      setLastEvent("熔断开启中：请求在本地快速失败（Fast-Fail），严禁穿透打到故障下游！");
      return;
    }
    if (state === "HALF_OPEN") {
      setLastEvent("当前处于半开探测期：请使用「探测成功恢复」或「探测失败重开」模拟探测结果。");
      return;
    }
    setFailCount(0);
    setLastEvent("正常请求成功：错误计数清零，熔断器保持 CLOSED。");
  };

  const handleTrip = () => {
    setState("OPEN");
    setFailCount(5);
    setLastEvent("连续 5 次超时/5xx 达到阈值：熔断器跳闸至 OPEN，启动 30s 冷却窗口并切换降级响应。");
  };

  const handleCooldown = () => {
    if (state !== "OPEN") {
      setLastEvent("只有处于 OPEN 状态时，冷却窗口到期才会进入 HALF_OPEN（先点击「注入连续失败触发熔断」）。");
      return;
    }
    setState("HALF_OPEN");
    setLastEvent("30s 冷却窗口到期：进入 HALF_OPEN，仅放行 1 个受控探测请求试探下游健康度。");
  };

  const handleProbeSuccess = () => {
    if (state !== "HALF_OPEN") {
      setLastEvent("探测动作仅在 HALF_OPEN 状态生效（先触发熔断并等待冷却进入半开）。");
      return;
    }
    setState("CLOSED");
    setFailCount(0);
    setLastEvent("半开探测成功：下游已恢复，熔断器平滑切回 CLOSED，恢复全量放行。");
  };

  const handleProbeFail = () => {
    if (state !== "HALF_OPEN") {
      setLastEvent("探测动作仅在 HALF_OPEN 状态生效（先触发熔断并等待冷却进入半开）。");
      return;
    }
    setState("OPEN");
    setFailCount(5);
    setLastEvent("半开探测失败：下游仍未恢复，立即重开 OPEN 并重置冷却计时器，防止雪崩！");
  };

  const stateTone = state === "CLOSED" ? "green" : state === "OPEN" ? "red" : "amber";

  return (
    <div className="p03-workbench" data-flagship="TD-PS10">
      <div className="p03-scenario-bar" role="group" aria-label="熔断器状态机操作">
        <button type="button" onClick={handleNormal}>
          模拟正常请求
        </button>
        <button type="button" className={state === "OPEN" ? "active" : ""} onClick={handleTrip}>
          注入连续失败触发熔断
        </button>
        <button type="button" className={state === "HALF_OPEN" ? "active" : ""} onClick={handleCooldown}>
          冷却窗口到期进入半开
        </button>
        <button type="button" onClick={handleProbeSuccess}>
          探测成功恢复
        </button>
        <button type="button" onClick={handleProbeFail}>
          探测失败重开
        </button>
      </div>

      <div className="p03-svg-frame">
        <svg viewBox="0 0 820 156" width="100%" role="img" aria-label="熔断器三态状态机图">
          <rect width="820" height="156" rx="10" fill="#f8fafc" />
          <defs>
            <marker id="cb-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b" />
            </marker>
          </defs>

          {/* CLOSED Node */}
          <rect
            x="40"
            y="44"
            width="190"
            height="68"
            rx="10"
            fill={state === "CLOSED" ? "#d1fae5" : "#ffffff"}
            stroke={state === "CLOSED" ? "#059669" : "#cbd5e1"}
            strokeWidth={state === "CLOSED" ? "3" : "1.5"}
          />
          <text x="135" y="72" fontSize="14" fontWeight="800" fill="#065f46" textAnchor="middle">
            CLOSED（闭合放行）
          </text>
          <text x="135" y="94" fontSize="11" fill="#475569" textAnchor="middle">
            连续失败计数：{failCount} / 5
          </text>

          {/* OPEN Node */}
          <rect
            x="315"
            y="44"
            width="190"
            height="68"
            rx="10"
            fill={state === "OPEN" ? "#fee2e2" : "#ffffff"}
            stroke={state === "OPEN" ? "#dc2626" : "#cbd5e1"}
            strokeWidth={state === "OPEN" ? "3" : "1.5"}
          />
          <text x="410" y="72" fontSize="14" fontWeight="800" fill="#991b1b" textAnchor="middle">
            OPEN（熔断快速失败）
          </text>
          <text x="410" y="94" fontSize="11" fill="#475569" textAnchor="middle">
            拦截下游调用 · 返回降级
          </text>

          {/* HALF_OPEN Node */}
          <rect
            x="590"
            y="44"
            width="190"
            height="68"
            rx="10"
            fill={state === "HALF_OPEN" ? "#fef3c7" : "#ffffff"}
            stroke={state === "HALF_OPEN" ? "#d97706" : "#cbd5e1"}
            strokeWidth={state === "HALF_OPEN" ? "3" : "1.5"}
          />
          <text x="685" y="72" fontSize="14" fontWeight="800" fill="#92400e" textAnchor="middle">
            HALF_OPEN（半开探测）
          </text>
          <text x="685" y="94" fontSize="11" fill="#475569" textAnchor="middle">
            限流放行单次探测请求
          </text>

          {/* Arrows */}
          <line x1="230" y1="78" x2="309" y2="78" stroke="#64748b" strokeWidth="2" markerEnd="url(#cb-arrow)" />
          <text x="272" y="68" fontSize="10" fontWeight="700" fill="#b91c1c" textAnchor="middle">
            达到失败阈值
          </text>

          <line x1="505" y1="66" x2="584" y2="66" stroke="#64748b" strokeWidth="2" markerEnd="url(#cb-arrow)" />
          <text x="546" y="56" fontSize="10" fontWeight="700" fill="#b45309" textAnchor="middle">
            冷却窗口到期
          </text>

          <line x1="590" y1="92" x2="511" y2="92" stroke="#dc2626" strokeWidth="1.8" strokeDasharray="4 3" markerEnd="url(#cb-arrow)" />
          <text x="546" y="109" fontSize="10" fontWeight="700" fill="#dc2626" textAnchor="middle">
            探测失败重开
          </text>

          <path
            d="M 685 112 Q 410 150 135 115"
            fill="none"
            stroke="#059669"
            strokeWidth="1.8"
            markerEnd="url(#cb-arrow)"
          />
          <text x="410" y="144" fontSize="10.5" fontWeight="700" fill="#065f46" textAnchor="middle">
            探测成功 → 恢复 CLOSED
          </text>
        </svg>
      </div>

      <div className="p03-scenario-summary">
        <span className={`p03-pill tone-${stateTone}`}>当前状态：{state}</span>
        <p>{lastEvent}</p>
      </div>

      <div className="p03-assertion-grid">
        <div className={`p03-assert-card ${state === "OPEN" ? "status-block" : "status-pass"}`}>
          <span>下游隔离断言</span>
          <p>
            {state === "OPEN"
              ? "必须断言下游真实请求次数 = 0（本地 Fast-Fail），且返回合同约定的降级文案而非 500 堆栈。"
              : state === "HALF_OPEN"
                ? "必须断言并发探测请求被严格限制（如仅放行 1 个），其余并发请求继续快速失败防惊群。"
                : "正常放行路径下，错误率统计窗口按配置滚动，单次偶发超时不应误触发熔断。"}
          </p>
        </div>
        <div className={`p03-assert-card ${state === "HALF_OPEN" ? "status-warn" : "status-pass"}`}>
          <span>可观测与恢复断言</span>
          <p>
            {state === "HALF_OPEN"
              ? "必须记录状态迁移指标（open→half_open），并验证探测失败能立刻重置冷却期而非放量打死下游。"
              : "每次状态切换必须打点指标与告警事件，禁止静默熔断导致业务降级数小时无人知晓。"}
          </p>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 9. TD-C02: 个人 AI 测试能力五维证据自评生成器
 * ============================================================================ */
type SkillDomainId = "contract" | "oracle" | "rag" | "agent" | "perf_ci";
type SkillLevel = "proven" | "no_evidence" | "none";

type SkillDomain = {
  id: SkillDomainId;
  name: string;
  desc: string;
  evidenceUpgrade: string;
  buildFromScratch: string;
};

const SKILL_DOMAINS: SkillDomain[] = [
  {
    id: "contract",
    name: "1. 需求与评测契约",
    desc: "8 要素合同、分母口径与上线 Go/No-Go 裁决",
    evidenceUpgrade: "把近期一次模型/Prompt 改版补写成 1 页《评测合同与分母口径单》，附发布前后对比结论。",
    buildFromScratch: "选一个线上高频问答/工单场景，亲手签出一份含 8 要素与硬红线的评测合同。",
  },
  {
    id: "oracle",
    name: "2. 独立 Oracle 与变异检验",
    desc: "规则/账本真相源、拒绝自证假绿与变异击杀验证",
    evidenceUpgrade: "给现有回归集注入 3 个真实业务变异体，记录击杀率并沉淀成《防假绿审计报告》。",
    buildFromScratch: "为一个带资金或状态变更的接口搭建独立账本回读断言，跑通一次变异击杀演练。",
  },
  {
    id: "rag",
    name: "3. LLM & RAG 分层评测",
    desc: "Recall@K、重排截断、忠实度与引用归因拆解",
    evidenceUpgrade: "将现有问答评测拆成「检索层 vs 生成层」双指标看板，补齐 10 条首错归因样本。",
    buildFromScratch: "搭建 50 条带黄金文档 ID 的 RAG 评测集，输出 Recall@5 与引用忠实度分层报告。",
  },
  {
    id: "agent",
    name: "4. Agent 轨迹与越权护栏",
    desc: "写前授权拦截、工具轨迹断言与失败回灌闭环",
    evidenceUpgrade: "补全现有 Agent 用例的「越权拒绝 + 账本零写入」自动化断言与审计日志截图。",
    buildFromScratch: "设计 15 条提示词注入与跨租户越权对抗用例，验证服务端工具层 100% 硬拦截。",
  },
  {
    id: "perf_ci",
    name: "5. 流式性能与 CI 门禁",
    desc: "TTFT/ITL/TPOT 口径、重试风暴护栏与带到期日 Waiver",
    evidenceUpgrade: "把手工压测脚本接入 CI 质量门禁，补齐 TTFT/ITL P99 曲线与 Waiver 审批台账。",
    buildFromScratch: "实现客户端流式 Token 时间轴采集脚本，在 CI 中落地「硬红线阻断 + 预算告警」双层门禁。",
  },
];

const LEVEL_META: Record<SkillLevel, { label: string; tone: "green" | "amber" | "red" }> = {
  proven: { label: "有可复核作品", tone: "green" },
  no_evidence: { label: "做过但缺证据", tone: "amber" },
  none: { label: "未涉及", tone: "red" },
};

export function TdC02Workbench() {
  const [levels, setLevels] = useState<Record<SkillDomainId, SkillLevel>>({
    contract: "proven",
    oracle: "no_evidence",
    rag: "no_evidence",
    agent: "none",
    perf_ci: "none",
  });

  const setDomainLevel = (id: SkillDomainId, lv: SkillLevel) => {
    setLevels((prev) => ({ ...prev, [id]: lv }));
  };

  const provenCount = SKILL_DOMAINS.filter((d) => levels[d.id] === "proven").length;
  const noEvidenceList = SKILL_DOMAINS.filter((d) => levels[d.id] === "no_evidence");
  const noneList = SKILL_DOMAINS.filter((d) => levels[d.id] === "none");

  const readinessTone = provenCount >= 4 ? "green" : provenCount >= 2 ? "amber" : "red";
  const readinessLabel =
    provenCount === 5
      ? "Staff-SDET 完整作品集"
      : provenCount >= 3
        ? "核心成型 · 补齐短板即可冲刺资深"
        : "证据断层 · 需按 90 天计划集中补作品";

  return (
    <div className="p03-workbench" data-flagship="TD-C02">
      <div className="p03-panel-hint">
        <span>五维 AI 测试能力证据自评生成器</span>
        <p>
          面试与晋升只认<strong>可复核的工程证据</strong>。如实点选五个维度的现状，系统将实时生成你的 90 天下一件作品清单。
        </p>
      </div>

      <div className="p03-matrix-list">
        {SKILL_DOMAINS.map((d) => {
          const cur = levels[d.id];
          return (
            <div key={d.id} className="p03-matrix-row">
              <div className="p03-matrix-row-head">
                <div>
                  <b>{d.name}</b>
                  <span style={{ marginLeft: 8, fontSize: 11.5, color: "#64748b" }}>{d.desc}</span>
                </div>
                <span className={`p03-pill tone-${LEVEL_META[cur].tone}`}>{LEVEL_META[cur].label}</span>
              </div>
              <div className="fw-retry-toggle">
                {(["proven", "no_evidence", "none"] as const).map((lv) => (
                  <button
                    key={lv}
                    type="button"
                    className={cur === lv ? "active" : ""}
                    onClick={() => setDomainLevel(d.id, lv)}
                  >
                    {LEVEL_META[lv].label}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <div className={`fw-retry-result tone-${readinessTone}`}>
        <div className="fw-retry-math">
          <span className="fw-formula">可复核作品 {provenCount} / 5</span>
          <strong>{readinessLabel}</strong>
          <span className={`p03-pill tone-${readinessTone}`}>
            缺证据 {noEvidenceList.length} · 空白 {noneList.length}
          </span>
        </div>

        <div className="p03-inspector-grid">
          <div>
            <b>Day 1–30：最快见效（把「做过」变成「可复核证据」）</b>
            <ol>
              {noEvidenceList.length > 0 ? (
                noEvidenceList.map((d) => (
                  <li key={d.id}>
                    <strong>{d.name}：</strong>
                    {d.evidenceUpgrade}
                  </li>
                ))
              ) : (
                <li>当前没有「缺证据」项，可直接进入下一阶段的空白维度攻坚或做跨团队复盘分享。</li>
              )}
            </ol>
          </div>
          <div>
            <b>Day 31–90：攻克空白维度（补齐端到端作品）</b>
            <ol>
              {noneList.length > 0 ? (
                noneList.map((d) => (
                  <li key={d.id}>
                    <strong>{d.name}：</strong>
                    {d.buildFromScratch}
                  </li>
                ))
              ) : (
                <li>五维均已有实践基础！建议选 1 个核心业务把 5 维串成完整作品集，用于晋升答辩或面试展示。</li>
              )}
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * Lookup Map covering the 9 extra module flagship workbenches
 * ============================================================================ */
export const EXTRA_FLAGSHIP_WORKBENCHES: Record<string, () => React.ReactNode> = {
  "TD-T01": () => <TdT01Workbench />,
  "TD-T06": () => <TdT06Workbench />,
  "TD-T11": () => <TdT11Workbench />,
  "TD-T16": () => <TdT16Workbench />,
  "TD-T20": () => <TdT20Workbench />,
  "TD-B03": () => <TdB03Workbench />,
  "TD-QP04": () => <TdQp04Workbench />,
  "TD-PS10": () => <TdPs10Workbench />,
  "TD-C02": () => <TdC02Workbench />,
};
