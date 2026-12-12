import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { Script } from "node:vm";
import { renderToStaticMarkup } from "react-dom/server";
import { SolutionBody } from "../app/solution-view.ts";
import { solutions } from "../content/solutions/index.ts";
import { solutionMarkdown } from "../content/solutions/markdown.ts";

const read = path => readFileSync(new URL("../dist-github-pages/" + path, import.meta.url), "utf8");
const index = JSON.parse(read("course-index.json"));

test("the shipped script parses and the directory leads to a distinct design for every topic", () => {
  const scripts = [...read("index.html").matchAll(/<script>([\s\S]+?)<\/script>/g)];
  assert.ok(scripts.length);
  for (const [, code] of scripts) new Script(code);
  assert.deepEqual(Object.keys(solutions).sort(), index.modules.map(m => m.id).sort());
  assert.equal(new Set(Object.values(solutions).map(s => s.title)).size, 13);
  for (const page of index.pages) assert.ok(solutions[page.moduleId], page.id);
});

for (const [id, design] of Object.entries(solutions)) {
  test(id + " serves the same design, references and runnable example online and in Markdown", () => {
    const payload = read("module-architectures/" + id + ".json");
    const html = JSON.parse(payload).designHtml;
    assert.equal(index.designVersions[id], createHash("sha256").update(payload).digest("hex").slice(0, 12));
    assert.equal(html, renderToStaticMarkup(SolutionBody({ id, scriptDir: "technical-plans/" })));
    const md = read("technical-plans/" + id + ".md");
    const primary = md.split("\n## 实施附录")[0].trim();
    assert.equal(primary, solutionMarkdown(id, design));
    assert.doesNotMatch(primary, /学习目标|本课|课后|学员|练习任务/);
    assert.match(html, /class="design-article"/);
    assert.ok(design.sources.length > 0);
    for (const source of design.sources) {
      assert.equal(new URL(source.url).protocol, "https:");
      assert.ok(source.use.trim() && source.label.trim());
    }
    for (const { blocks } of design.sections) {
      for (const block of blocks) {
        if (typeof block !== "string" && "rows" in block)
          assert.ok(block.rows.every(row => row.length === block.headers.length));
      }
    }
    const downloads = [...html.matchAll(/download="([^"]+\.py)" href="technical-plans\/([^"]+)"/g)];
    assert.equal(downloads.length, 1);
    const [, filename, href] = downloads[0];
    assert.match(filename, /^[a-z_]+\.py$/);
    assert.equal(href, filename);
    const code = read("technical-plans/" + filename);
    assert.ok(primary.includes("~~~python\n" + code + "\n~~~"));
    assert.ok(primary.includes("python3 " + filename));
    assert.match(code, /\bassert\b/);
    const result = spawnSync("python3", ["-I", "-"], { input: code, encoding: "utf8", timeout: 5000 });
    assert.equal(result.status, 0, result.stderr);
    assert.ok(result.stdout.trim(), id + " must report its decisions");
  });
}
