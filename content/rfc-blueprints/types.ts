export type RfcTradeoff = {
  decision: string;
  chosen: string;
  rejected: string;
  rationale: string;
};

export type RfcRolloutPhase = {
  phase: string;
  window: string;
  deliverable: string;
  exitGate: string;
};

export type RfcRiskRunbook = {
  risk: string;
  mitigation: string;
  rollback: string;
};

export type ModuleRfcBlueprint = {
  moduleId: string;
  rfcCode: string;
  problemContext: string;
  implementation: {
    owner: string;
    flow: string;
    measurement: string;
    handoff: string;
  };
  goals: string[];
  nonGoals: string[];
  tradeoffs: RfcTradeoff[];
  rolloutPhases: RfcRolloutPhase[];
  risksAndRunbook: RfcRiskRunbook[];
  costBudget: string;
};

export type LessonExecutionSpec = {
  pageId: string;
  verification: {
    input: string;
    check: string;
    example: string;
    handoff: string;
  };
  nonGoal: string;
  sloThreshold: string;
  keyTradeoff: string;
  ciHook: string;
  fallbackRollback: string;
};

export type SolutionPair = {
  topic: string;
  vendor: [name: string, url: string, evidence: string];
  repo: [name: string, url: string, evidence: string];
  choice: string;
};

export type ModuleReview = { pairs: SolutionPair[]; lessons: Record<string, [number, string]> };
