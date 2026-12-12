import type { Step, TestRoute } from "../execution/types.ts";
// Use the original scope and decision criteria. Titles / captions are outside the plot.
// In a Node the heading may take up to 7 Chinese characters, the detail up to 8.
// The second line should clarify a constraint, signal or action, never duplicate the first.
type Node = [label: string, detail: string];
type Four = [Node, Node, Node, Node];

export type Diagram = {
  title: string; // specific question or relationship, up to 20 characters
  caption: string; // one useful inference, not an instruction to look at the graphic
} & (
  | { kind: "decision" }
  | { kind: "process"; steps: Step[] }
  | { kind: "route"; route: TestRoute }
  | { kind: "trace" | "loop"; nodes: Four } // ordered, loop returns from last to first
  | { kind: "split" | "join"; nodes: Four } // first -> other three OR first three -> last
  | { kind: "compare"; nodes: Four } // common input -> parallel alternatives -> comparison
  | { kind: "stack"; nodes: Four } // top to bottom layers and their checks, no time order
  | { kind: "cases"; rows: [Node, Node, Node] } // 3 independent conditions -> corresponding actions; no inferred priority
  | { kind: "matrix"; columns: [string, string]; rows: [string, string]; cells: [string, string, string, string] } // 2x2, row-major. All strings <=6 Chinese characters
  | { kind: "sequence"; actors: [string, string, string]; messages: [0 | 1 | 2, 0 | 1 | 2, string][] } // 3 actors (<=5 chars each), 3–5 directed messages (<=8 chars, no self calls)
);
