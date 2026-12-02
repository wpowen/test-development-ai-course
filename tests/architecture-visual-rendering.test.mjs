import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { pages } from "../content/course.ts";
import { getReaderDiagram } from "../app/reader-diagram.ts";

const visualSource = await readFile(new URL("../app/course-visual.tsx", import.meta.url), "utf8");

test("architecture visuals are local SVGs with an explicitly bounded native-image exception", () => {
  const visuals = pages
    .map((page) => ({ id: page.id, visual: page.architecture?.visual }))
    .filter(({ visual }) => visual);

  assert.ok(visuals.length > 0, "the course should contain architecture visuals");
  for (const { id, visual } of visuals) {
    assert.match(
      visual.src,
      /^(?:\/?(?:visuals|materials)\/).+\.svg(?:\?v=[a-f0-9]{12})?$/,
      `${id} must use a local SVG visual with at most one content-hash cache key`,
    );
    const diagram = getReaderDiagram(visual.src);
    assert.match(diagram?.src ?? "", /\.svg\?v=[a-f0-9]{12}$/, id);
    assert.ok(diagram?.alt.trim().length > 0, `${id} must provide meaningful alternative text`);
  }

  assert.match(
    visualSource,
    /eslint-disable-next-line @next\/next\/no-img-element -- local SVG architecture diagrams are already static assets; preserve direct SVG loading and browser-native zoom/,
    "the lint exception must explain why this one native image is intentional",
  );
  assert.match(
    visualSource,
    /<img src=\{src\} alt=\{alt\} loading="lazy" decoding="async" \/>/,
    "architecture images must defer loading and decoding",
  );
});
