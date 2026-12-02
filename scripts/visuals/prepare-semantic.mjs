/** Reproduce the reviewed SVGs in an isolated candidate for normal local promotion. */
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {dirname, resolve} from 'node:path';
import {projectRoot} from './paths.mjs';
import {checkRelease, readRegular, sha256} from './release-gate.mjs';
import {semanticReleaseDir} from './semantic-evidence.mjs';
import {render} from './semantic-renderer.mjs';
import {presentationSource} from './semantic-presentation.mjs';
import {professionalVisualContracts} from '../../content/professional-visual-contracts.ts';

const releaseRoot = resolve(projectRoot, semanticReleaseDir);
const candidate = resolve(projectRoot, 'output/svg-release-20261202/candidate');
const baselinePath = resolve(candidate, '../formal-baseline.json');
const options = {projectRoot, candidateRoot: candidate, reviewRoot: resolve(releaseRoot, 'release-review')};
const jsonBytes = value => JSON.stringify(value, null, 2) + '\n';
const asJson = async (root, path) => JSON.parse(await readRegular(root, path));

const manifest = await asJson(releaseRoot, 'redraw-manifest.json');
const {file_hashes: baseline} = await asJson(projectRoot, 'docs/svg-redesign-2026-10-26/published-release.json');
for (const [path, digest] of Object.entries(baseline)) {
  assert.equal(sha256(await readRegular(projectRoot, path)), digest, 'Original release has changed: ' + path);
}
await mkdir(dirname(candidate), {recursive: true});
await mkdir(candidate);
const save = async (path, value) => {
  const target = resolve(candidate, path);
  await mkdir(dirname(target), {recursive: true});
  await writeFile(target, value, {flag: 'wx'});
};

const hashByPath = new Map();
const designs = new Map();
const materialRows = [];
for (const row of manifest.visuals) {
  const {id, path} = row;
  const specBytes = await readRegular(releaseRoot, 'designs/' + id + '.json');
  assert.equal(sha256(specBytes), row.spec_sha256, id);
  const spec = JSON.parse(specBytes);
  const svg = render(spec);
  assert.equal(sha256(svg), row.sha256, 'Design differs from reviewed SVG: ' + id);
  assert.equal(row.old_sha256, baseline['public/' + path], 'Image baseline differs: ' + id);
  designs.set(id, spec);
  hashByPath.set(path, row.sha256);
  materialRows.push({...row, candidate_sha256: row.sha256, title: spec.title, question: spec.question,
    inference: spec.inference, note: spec.note, citations: spec.citations});
  assert.ok(Object.hasOwn(baseline, 'public/' + path), 'Asset missing from baseline: ' + path);
  await save('public/' + path, svg);
}
const presentation = presentationSource(manifest.visuals, designs);
await save('diagram-presentation.ts', presentation);
const source = (await readRegular(projectRoot, 'content/professional-visual-contracts.ts')).toString('utf8');
const pageBindings = [];
const contract = Object.entries(professionalVisualContracts).map(([id, prior]) => {
  const path = prior.src.split('?')[0];
  const digest = hashByPath.get(path);
  assert.ok(digest, 'Missing reviewed image for ' + id);
  const src = path.startsWith('visuals/course/') ? path + '?v=' + digest.slice(0, 12) : path;
  pageBindings.push({id, src, alt: prior.alt});
  return '  ' + JSON.stringify(id) + ': ' + JSON.stringify({...prior, src}) + ',';
});
const typeSignature = source.match(/export type ProfessionalVisualContract = [^\n]+/)[0];
await save('content/professional-visual-contracts.ts', [
  '// Course source bindings. Display text and layout come from diagram-presentation.ts.',
  '', typeSignature, '', 'export const professionalVisualContracts: Record<string, ProfessionalVisualContract> = {',
  ...contract, '};', '',
].join('\n'));

const {syncSemanticMaterials, verifySemanticMaterials} = await import('./semantic-materials.mjs');
const materials = {root: projectRoot, candidate, visuals: materialRows};
await syncSemanticMaterials(materials);
await verifySemanticMaterials(materials);
const fileHashes = {};
for (const path of Object.keys(baseline).sort()) fileHashes[path] = sha256(await readRegular(candidate, path));

await save('manifest.json', await readRegular(releaseRoot, 'redraw-manifest.json'));
for (const name of ['batch-verification.json', 'integrity-verification.json']) {
  await save(name, await readRegular(releaseRoot, name));
}
await save('page-visual-bindings.json', jsonBytes(pageBindings));
await save('file-hashes.json', jsonBytes(fileHashes));
await writeFile(baselinePath, jsonBytes(baseline), {flag: 'wx'});
const snapshot = await checkRelease({...options, baselinePath});
console.log('Verified semantic candidate: ' + snapshot.visual_count + ' SVGs, ' + snapshot.file_count + ' formal files.');
