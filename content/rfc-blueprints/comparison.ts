import foundations from "./comparisons/foundations.ts";
import governance from "./comparisons/governance.ts";
import performance from "./comparisons/performance.ts";
import quality from "./comparisons/quality.ts";
import retrieval from "./comparisons/retrieval.ts";
import specialties from "./comparisons/specialties.ts";

import type { ModuleReview } from "./types.ts";
export type { SolutionPair } from "./types.ts";

export const comparisons: Record<string, ModuleReview> = {
  ...foundations, ...governance, ...performance, ...quality, ...retrieval, ...specialties,
};

export function applicationFor(moduleId: string, pageId: string) {
  const review = comparisons[moduleId];
  const [pair, application] = review.lessons[pageId];
  return { ...review.pairs[pair], application };
}
