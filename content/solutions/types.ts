/** Plain text except for inline code delimited by backticks. */
export type SolutionBlock = string
  | { headers: string[]; rows: string[][] }
  | { language: "python"; filename: string; code: string }
  | { language: "text" | "sql" | "json" | "shell"; code: string };

export type Solution = {
  title: string;
  summary: string;
  sections: { title: string; blocks: SolutionBlock[] }[];
  sources: { label: string; url: string; use: string }[];
};
