import type { LessonExecutionSpec, ModuleRfcBlueprint } from "./types.ts";
import { group1LessonSpecs, group1ModuleRfcs } from "./group1-lifecycle-foundations.ts";
import { group2LessonSpecs, group2ModuleRfcs } from "./group2-rag-agents.ts";
import { group3LessonSpecs, group3ModuleRfcs } from "./group3-perf-quality-bench.ts";
import { group4LessonSpecs, group4ModuleRfcs } from "./group4-specializations-career.ts";

export type { LessonExecutionSpec, ModuleRfcBlueprint, RfcRiskRunbook, RfcRolloutPhase, RfcTradeoff } from "./types.ts";

export const ALL_MODULE_RFCS: ModuleRfcBlueprint[] = [
  ...group1ModuleRfcs,
  ...group2ModuleRfcs,
  ...group3ModuleRfcs,
  ...group4ModuleRfcs,
];

export const MODULE_RFC_BY_ID: Record<string, ModuleRfcBlueprint> = Object.fromEntries(
  ALL_MODULE_RFCS.map((rfc) => [rfc.moduleId, rfc])
);

export const LESSON_EXEC_SPEC_BY_PAGE_ID: Record<string, LessonExecutionSpec> = {
  ...group1LessonSpecs,
  ...group2LessonSpecs,
  ...group3LessonSpecs,
  ...group4LessonSpecs,
};
