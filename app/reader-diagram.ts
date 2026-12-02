import { semanticDiagrams } from "../content/diagram-presentation.ts";

export type ReaderDiagram = {
  src: string;
  title: string;
  question: string;
  alt: string;
  caption: string;
  ordered: boolean;
  rows: string[];
};

export function getReaderDiagram(src: string | undefined): ReaderDiagram | undefined {
  if (!src) return undefined;
  const path = src.split(/[?#]/, 1)[0].replace(/^\.?\//, "");
  if (!Object.hasOwn(semanticDiagrams, path)) return undefined;
  const diagram = semanticDiagrams[path];

  return {
    src: `${path}?v=${diagram.sha256.slice(0, 12)}`,
    title: diagram.title,
    question: diagram.question,
    alt: `${diagram.title}。${diagram.inference}`,
    caption: [diagram.inference, diagram.note].filter(Boolean).join(" "),
    ordered: diagram.ordered,
    rows: diagram.rows.map(([first, ...rest]) => rest.reduce(
      (line, phrase) => /[。？！；：，、]$/.test(line) ? line + phrase : line + "，" + phrase,
      first,
    )),
  };
}
