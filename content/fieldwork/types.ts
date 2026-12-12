/** One focused, independently checkable risk per method. Displayed verbatim in the plan and offline kit. */
export type FieldCheck = {
  title: string; // describe the specific mistake, not a generic heading
  capture: string; // field provenance, grouping, units, trustworthy reference
  good: Record<string, unknown>; // small synthetic input
  bad: Record<string, unknown>; // replace one or more top-level fields in good, exposing a defect
  code: string; // Python body starting in column 0, parameter r (dict), return a list of diagnostic strings; [] means no violation
  interpret: string; // explain this counterexample and how to distinguish/retest; name the limit of this check
  sources: [string, string, string][]; // descriptive label, HTTPS URL, what decision it informs
};
