/** A branch states whether the verification is sufficient, never grants release approval. */
export type TestRoute = {
  title: string; // 本专项流程图图名，含具体对象，<=18 字
  entry: string; // 触发条件和开始前拿到的材料，一句具体的话
  stages: [Stage, Stage, Stage]; // 依次准备、执行、核验，三级标题作为图节点
  independent?: boolean; // 第一步选项后，按需要分别执行两项检查
  gate: string; // 仅在肯定时能交付正向结论，末尾不加问号，<=8 字，缺证走“否”分支
  hold: string; // 未满足时采取的明确动作，<=9 字
  deliver: string; // 通过时交付什么，<=9 字，不得自动放行
  caption: string; // 本专项失败时由谁做什么才能再测，缺证与违规分开，给出重测点。约40-75字。
};
type Stage = {
  label: string; // 图上可执行的动宾短语，<=8字
  check: string; // 操作、实际核对物/输出，25–65字
  ids: string[]; // 当前阶段直接用到的公开方法 ID。三个阶段合并须无重复且覆盖本专项所有方法。
};

// A decision continues down on Yes. Its No branch ends in a named action.
// A dashed return is only taken after the corrective work has been verified.
export type Step = {
  owner: string;
  action: string;
  note: [string, string];
  back?: number;
};
