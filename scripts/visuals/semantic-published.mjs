/** Verify the promoted semantic redraw without depending on a browser installation. */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {checkGeometry, checkRegistries, checkReviews, readRegular, sha256} from './release-gate.mjs';
import {checkSemanticEvidence, semanticReleaseDir} from './semantic-evidence.mjs';

export async function checkSemanticPublished(root) {
  const releaseRoot = resolve(root, semanticReleaseDir);
  const receipt = JSON.parse(await readRegular(releaseRoot, 'published-release.json'));
  assert.equal(receipt.schema_version, '3.0.0');
  assert.equal(receipt.status, 'REVIEWED_AND_PROMOTED');
  assert.equal(receipt.quality_requirement, 'NO_OPEN_FINDINGS');
  assert.equal(receipt.visual_count, 126);
  assert.equal(receipt.public_static_visual_count, 125);
  assert.equal(receipt.file_count, 133);
  const readEvidence = async (candidateName, path, directory = releaseRoot) => {
    const bytes = await readRegular(directory, path);
    assert.equal(sha256(bytes), receipt.evidence_hashes[candidateName], 'Promoted evidence has changed: ' + path);
    return bytes.toString('utf8');
  };
  const manifest = JSON.parse(await readEvidence('manifest.json', 'redraw-manifest.json'));
  assert.equal(receipt.baseline_commit, manifest.baseline_commit);
  assert.equal(manifest.status, 'COMPLETE_LOCAL_VERIFIED');
  const previous = JSON.parse(await readRegular(root, 'docs/svg-redesign-2026-10-26/published-release.json'));
  const {file_hashes: fileHashes} = receipt;
  assert.deepEqual(Object.keys(fileHashes).sort(), Object.keys(previous.file_hashes).sort());
  assert.equal(Object.keys(fileHashes).length, 133);
  for (const [path, digest] of Object.entries(fileHashes)) {
    assert.equal(sha256(await readRegular(root, path)), digest, 'Published file has changed: ' + path);
  }
  assert.equal(sha256(JSON.stringify(fileHashes, null, 2) + '\n'), receipt.evidence_hashes['file-hashes.json']);
  const visuals = new Map(manifest.visuals.map(row => [row.path, row]));
  const svgPaths = Object.keys(fileHashes).filter(path => path.endsWith('.svg')).sort();
  assert.equal(manifest.visuals.length, 126);
  assert.deepEqual([...visuals.keys()].map(path => 'public/' + path).sort(), svgPaths);
  for (const [path, row] of visuals) {
    assert.equal(row.sha256, fileHashes['public/' + path], row.id);
    assert.equal(row.old_sha256, previous.file_hashes['public/' + path], row.id);
    assert.notEqual(row.sha256, row.old_sha256, row.id);
  }
  const qc = checkGeometry(JSON.parse(await readEvidence('batch-verification.json', 'batch-verification.json')), visuals, true);
  const integrity = JSON.parse(await readEvidence('integrity-verification.json', 'integrity-verification.json'));
  assert.equal(integrity.status, 'PASS');
  const bindings = JSON.parse(await readEvidence('page-visual-bindings.json', 'page-visual-bindings.json'));
  await checkRegistries(root, visuals, fileHashes, bindings, integrity);
  const {reviewed, reviewHashes} = await checkReviews(resolve(releaseRoot, 'release-review'), visuals);
  assert.deepEqual(reviewHashes, receipt.review_hashes);
  const presentation = await readEvidence('diagram-presentation.ts', 'content/diagram-presentation.ts', root);
  await checkSemanticEvidence({root, manifest, qc, reviews: reviewed, presentation, fileHashes});
  console.log('Published visual gate PASS: 126 independently reviewed SVGs, 133 promoted files, '
    + manifest.citation_count + ' current source citations and 116 reader descriptions.');
}
