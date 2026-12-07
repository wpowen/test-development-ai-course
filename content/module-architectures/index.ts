import type { ModuleArchitecturePack, ModuleStageArch } from "./types.ts";
import { LIFECYCLE_MASTER_SVG, LIFECYCLE_STAGE_ARCHITECTURES } from "../lifecycle-architectures.ts";
import { groupAModuleArchitectures } from "./group-a-foundations-ai.ts";
import { groupBModuleArchitectures } from "./group-b-rag-agents.ts";
import { groupCModuleArchitectures } from "./group-c-perf-quality-bench.ts";
import { groupDModuleArchitectures } from "./group-d-specializations-career.ts";

const tdM00Pack: ModuleArchitecturePack = {
  moduleId: "TD-M00",
  moduleName: "完整测试生命周期",
  badge: "TD-M00 · 端到端生命周期总架构",
  masterTitle: "完整测试生命周期：从职责边界到具名发布决策",
  masterSubtitle: "8 个阶段 · 9 节实战 · 每一站交接可核查工件",
  masterSvg: LIFECYCLE_MASTER_SVG,
  stages: LIFECYCLE_STAGE_ARCHITECTURES.map(({ stageCode, name, pageId, title, input, output, gate, aiRole, humanRole, svg }) => ({
    stageCode,
    name,
    pageId,
    title,
    input,
    output,
    gate,
    aiRole,
    humanRole,
    svg,
  })),
};

export const ALL_MODULE_ARCHITECTURES: ModuleArchitecturePack[] = [
  tdM00Pack,
  ...groupAModuleArchitectures,
  ...groupBModuleArchitectures,
  ...groupCModuleArchitectures,
  ...groupDModuleArchitectures,
];

export const MODULE_ARCH_BY_ID: Record<string, ModuleArchitecturePack> = Object.fromEntries(
  ALL_MODULE_ARCHITECTURES.map((pack) => [pack.moduleId, pack])
);

export type PageStageArchitectureEntry = {
  moduleId: string;
  moduleName: string;
  stage: ModuleStageArch;
  allStages: { stageCode: string; name: string; pageId: string }[];
};

export const STAGE_ARCH_BY_PAGE_ID: Record<string, PageStageArchitectureEntry> = Object.fromEntries(
  ALL_MODULE_ARCHITECTURES.flatMap((pack) => {
    const brief = pack.stages.map(({ stageCode, name, pageId }) => ({ stageCode, name, pageId }));
    return pack.stages.map((stage) => [
      stage.pageId,
      {
        moduleId: pack.moduleId,
        moduleName: pack.moduleName,
        stage,
        allStages: brief,
      },
    ]);
  })
);

export type { ModuleArchitecturePack, ModuleStageArch };
