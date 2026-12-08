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
  goals: string[];
  nonGoals: string[];
  tradeoffs: RfcTradeoff[];
  rolloutPhases: RfcRolloutPhase[];
  risksAndRunbook: RfcRiskRunbook[];
  costBudget: string;
};

export type LessonExecutionSpec = {
  pageId: string;
  nonGoal: string;
  sloThreshold: string;
  keyTradeoff: string;
  ciHook: string;
  fallbackRollback: string;
};
