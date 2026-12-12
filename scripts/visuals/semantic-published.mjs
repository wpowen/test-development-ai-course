/** Verify the promoted semantic redraw without depending on a browser installation. */
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import {checkGeometry, checkRegistries, checkReviews, readRegular, sha256} from './release-gate.mjs';
import {checkSemanticEvidence, semanticReleaseDir} from './semantic-evidence.mjs';

// The 2026-12-02 approval covers the original archive. Keep that receipt intact
// and pin the later calibration fix separately, including the exact member delta.
const agentArchive = 'public/materials/agent-architecture-system.zip';
async function checkJudgeRevision(root, approvedHash) {
  const original = 'docs/material-revisions/agent-architecture-system.2026-12-02.zip';
  const member = 'agent-architecture-system/scripts/agent_reliability_lab.py';
  assert.equal(sha256(await readRegular(root, original)), approvedHash, 'Reviewed archive changed');
  assert.equal(sha256(await readRegular(root, agentArchive)),
    '1fd8b25024c8d115ac1ede6599c3acb860935e8db65c78a4c5789c443acc0eee', 'Judge revision changed');
  const script = await readRegular(root, 'public/materials/' + member);
  const diff = spawnSync('python3', ['-c', `
import sys, zipfile
with zipfile.ZipFile(sys.argv[1]) as before, zipfile.ZipFile(sys.argv[2]) as after:
    names = before.namelist()
    if names != after.namelist() or len(set(names)) != len(names):
        sys.exit("ZIP members changed or duplicated")
    if [n for n in names if before.read(n) != after.read(n)] != [sys.argv[3]]:
        sys.exit("Expected only the judge script to change")
    if after.read(sys.argv[3]) != sys.stdin.buffer.read():
        sys.exit("Published judge script differs from archive")
`, original, agentArchive, member], {cwd: root, input: script, encoding: 'utf8', timeout: 30_000});
  assert.equal(diff.status, 0, diff.error?.message ?? diff.stderr);
}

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
    if (path === agentArchive) await checkJudgeRevision(root, digest);
    else assert.equal(sha256(await readRegular(root, path)), digest, 'Published file has changed: ' + path);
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
  console.log('Published visual gate PASS: 126 independently reviewed SVGs, 133 promoted files + judge-only ZIP revision, '
    + manifest.citation_count + ' current source citations and 116 reader descriptions.');
}
