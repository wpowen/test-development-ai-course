import foundations from "./calculations/foundations.js";
import governance from "./calculations/governance.js";
import performance from "./calculations/performance.js";
import quality from "./calculations/quality.js";
import retrieval from "./calculations/retrieval.js";
import specialties from "./calculations/specialties.js";

type Exercise = {
  context: string;
  label: string;
  initial: number;
  alternate: number;
  max: number;
  expected: string[];
  evaluate: (input: number) => { decision: string; result: string };
};

export const exercises: Record<string, Exercise> = {
  ...foundations, ...governance, ...performance, ...quality, ...retrieval, ...specialties,
};

export function recalculate(id: string, input: string) {
  const exercise = exercises[id];
  if (!/^\d+$/.test(input) || Number(input) > exercise.max) {
    return { decision: "待核", result: "请输入 0 至 " + exercise.max + " 之间的整数。" };
  }
  return exercise.evaluate(Number(input));
}
