/** Evidence shared by local promotion and the Pages release of the course diagrams. */
import assert from 'node:assert/strict';
import {pages, modules} from '../../content/course.ts';
import {moduleOverviews} from '../../content/module-overviews.ts';
import {sha256, readRegular} from './release-gate.mjs';
import {render} from './semantic-renderer.mjs';
import {presentationSource} from './semantic-presentation.mjs';

export const semanticReleaseDir = 'docs/svg-redesign-2026-12-02';
const previousClosure = 'docs/svg-redesign-2026-10-26/polish-closure.json';
const hash = /^[a-f0-9]{64}$/;
const assetPath = source => source.split('?')[0];
const sameSet = (a, b) => assert.deepEqual([...a].sort(), [...b].sort());

function at(context, locator) {
  assert.match(locator, /^body(?:\.[A-Za-z_][A-Za-z_0-9]*|\[\d+\])+$/);
  return locator.match(/[A-Za-z_][A-Za-z_0-9]*|\d+/g).reduce((value, part) => {
    assert.ok(value != null && Object.hasOwn(value, part), 'Unknown evidence location: ' + locator);
    return value[part];
  }, context);
}

export async function checkSemanticEvidence({root, manifest, qc, reviews, presentation, fileHashes}) {
  assert.equal(manifest.schema_version, '3.0.0');
  assert.equal(manifest.quality_requirement, 'NO_OPEN_FINDINGS');
  assert.equal(manifest.asset_count, 126);
  const visuals = manifest.visuals;
  const closureBytes = await readRegular(root, previousClosure);
  assert.equal(sha256(closureBytes), manifest.previous_polish_closure_sha256);
  const historicalClosure = JSON.parse(closureBytes);
  assert.equal(historicalClosure.status, 'ALL_CLOSED');
  assert.equal(historicalClosure.current_open_findings, 0);
  assert.equal(historicalClosure.targets.length, 18);
  assert.ok(historicalClosure.targets.every(target => target.status === 'CLOSED' && reviews.has(target.path)));

  assert.deepEqual(Object.keys(manifest.source_hashes).sort(), manifest.source_files);
  for (const [path, digest] of Object.entries(manifest.source_hashes)) {
    assert.match(digest, hash);
    const actual = fileHashes[path] ?? sha256(await readRegular(root, path));
    assert.equal(actual, digest, 'Reviewed evidence file changed: ' + path);
  }
  const lessons = new Map(pages.map(page => [page.id, page]));
  const active = new Set(modules.map(module => module.id));
  const contexts = new Map();
  for (const row of visuals) {
    const {kind, unit_id: unit, path} = row;
    assert.ok(!contexts.has(unit), 'Duplicate visual unit ' + unit);
    if (kind === 'lesson') {
      const page = lessons.get(unit);
      assert.equal(assetPath(page.architecture.visual.src), path, unit);
      assert.equal(row.public, true, unit);
      sameSet(row.primary_page_ids, [unit]);
      contexts.set(unit, {body: page});
    } else if (kind === 'module') {
      const overview = moduleOverviews[unit];
      assert.equal(assetPath(overview.panorama.src), path, unit);
      assert.equal(row.public, active.has(unit), unit);
      const linked_pages = pages.filter(page => page.moduleId === unit);
      contexts.set(unit, {body: {...overview, linked_pages}});
    } else {
      assert.ok(['supplement', 'compatibility'].includes(kind), unit);
      assert.equal(row.public, true, unit);
      const linked_pages = pages.filter(page => row.page_ids.includes(page.id));
      sameSet(linked_pages.map(page => page.id), row.page_ids);
      contexts.set(unit, {body: {linked_pages}});
    }
  }
  sameSet(visuals.filter(row => row.kind === 'lesson').map(row => row.unit_id), lessons.keys());
  sameSet(visuals.filter(row => row.kind === 'module').map(row => row.unit_id), Object.keys(moduleOverviews));
  assert.equal(visuals.filter(row => row.public).length, 125);
  sameSet(visuals.filter(row => !row.public).map(row => row.id), ['TD-M13']);
  const designs = new Map();
  let citationCount = 0;
  for (const row of visuals) {
    const {id, path} = row;
    assert.match(id, /^[A-Za-z0-9-]+$/);
    assert.ok(!designs.has(id), 'Duplicate design ' + id);
    const specBytes = await readRegular(root, `${semanticReleaseDir}/designs/${id}.json`);
    assert.equal(sha256(specBytes), row.spec_sha256, 'Reviewed design changed: ' + id);
    const spec = JSON.parse(specBytes);
    assert.equal(spec.id, id);
    assert.equal(spec.family, row.form);
    assert.equal(sha256(render(spec)), row.sha256, 'Design must reproduce the published SVG: ' + id);
    designs.set(id, spec);
    assert.ok(spec.citations.length > 0, id);
    for (const {unit, locator, quote} of spec.citations) {
      assert.ok([row.unit_id, ...row.page_ids, ...row.primary_page_ids].includes(unit), 'Unrelated body source ' + unit);
      const value = at(contexts.get(unit), locator);
      const text = typeof value === 'string' ? value : JSON.stringify(value);
      assert.ok(quote.length >= 4 && text.includes(quote), id + ' missing source at ' + unit + ' / ' + locator);
      citationCount++;
    }
    const review = reviews.get(path);
    const geometry = qc.get(path);
    assert.equal(geometry.id, id);
    assert.equal(geometry.width, 1280);
    assert.ok(geometry.height > 280 && geometry.height < 3000, id);
    assert.deepEqual(geometry.uncheckedRegions, [], id);
    assert.match(geometry.png_sha256, hash);
    assert.equal(review.id, id);
    assert.equal(review.svg_sha256, row.sha256, id);
    assert.equal(review.png_sha256, geometry.png_sha256, id);
    assert.ok(row.author_agent_id && review.reviewer_agent_id && row.author_agent_id !== review.reviewer_agent_id, id);
    assert.ok(review.visual_check?.length >= 12 && review.semantic_check?.length >= 12, id);
    assert.deepEqual(review.findings, [], 'Open review finding: ' + id);
  }
  for (const row of visuals.filter(row => row.kind === 'compatibility')) {
    const {id, alias_of, citations, why, ...presentation} = designs.get(row.id);
    const primary = designs.get(alias_of);
    assert.ok(primary && primary.id !== id, 'Missing original for ' + id);
    const {id: primaryId, citations: primaryCitations, why: primaryReason, ...original} = primary;
    assert.deepEqual(presentation, original, 'Compatibility image and original differ: ' + id);
  }
  assert.equal(citationCount, manifest.citation_count);
  assert.equal(presentation, presentationSource(visuals, designs), 'Reader descriptions changed from reviewed designs');
}
