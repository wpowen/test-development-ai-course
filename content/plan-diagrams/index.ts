import { core } from "./core.ts";
import { delivery } from "./delivery.ts";
import { models } from "./models.ts";
import { retrieval } from "./retrieval.ts";
import { runtime } from "./runtime.ts";
import { sections } from "./sections.ts";
import type { Diagram } from "./types.ts";

export { sectionFigures } from "./sections.ts";

export const diagrams: Record<string, Diagram> = {
  ...sections, ...core, ...delivery, ...models, ...retrieval, ...runtime,
};

export function markdownFigure(id: string) {
  const { title, caption } = diagrams[id];
  // A single downloaded Markdown file works online. The ZIP rewrites this URL to a bundled image.
  return "![" + title + "](https://wpowen.github.io/test-development-ai-course/technical-plans/figures/" + id + ".svg)\n\n**" + title + "**　" + caption;
}
