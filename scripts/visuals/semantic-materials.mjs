import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {createHash} from 'node:crypto';
import {lstat, mkdtemp, readFile, realpath, rename, rm, writeFile} from 'node:fs/promises';
import {dirname, join, sep} from 'node:path';
import {promisify} from 'node:util';
import {textRows} from './semantic-presentation.mjs';

const bundles = [
  ['agent-architecture-system', 'agent-visual-source.json'],
  ['career-evolution', 'career-visual-source.json'],
];
const designDirectory = 'docs/svg-redesign-2026-12-02/designs';
const entrypoint = 'scripts/visuals/prepare-semantic.mjs';
const generator = 'scripts/visuals/semantic-renderer.mjs';
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const jsonBytes = value => Buffer.from(JSON.stringify(value, null, 2) + '\n');
const execFileAsync = promisify(execFile);

async function readArtwork(root, svg, visual) {
  assert.match(visual.id, /^[A-Za-z0-9][A-Za-z0-9._-]*$/, 'Invalid material design id');
  assert.ok((await lstat(svg)).isFile(), 'Expected staged SVG file: ' + visual.path);
  const spec = designDirectory + '/' + visual.id + '.json';
  const [svgBytes, designBytes] = await Promise.all([readFile(svg), readFile(join(root, spec))]);
  assert.equal(sha256(svgBytes), visual.candidate_sha256, 'Approved SVG hash mismatch: ' + visual.path);
  assert.equal(sha256(designBytes), visual.spec_sha256, 'Approved design hash mismatch: ' + spec);
  const design = JSON.parse(designBytes);
  const expected = {
    id: design.id, title: design.title, question: design.question, inference: design.inference,
    note: design.note ?? null, form: design.family,
  };
  for (const [key, value] of Object.entries(expected)) {
    assert.equal(visual[key] ?? null, value, 'Approved design ' + key + ' mismatch: ' + spec);
  }
  const reading = textRows(design).filter(parts => parts.some(Boolean));
  return {
    spec,
    fields: {
      title: visual.title,
      purpose: visual.question,
      alt_text: visual.title + '。' + visual.inference,
      caption: [visual.inference, visual.note].filter(Boolean).join(' '),
      nodes: reading.map(parts => parts[0]).filter(Boolean),
      relationships: reading.filter(parts => parts.length > 1).map(parts => parts.join(' · ')),
    },
  };
}

async function planBundle(root, candidate, visuals, [bundle, sourceName]) {
  const prefix = 'materials/' + bundle + '/';
  const base = 'public/' + prefix;
  const manifestMember = 'source-visual-manifest.json';
  const sourceMember = 'visuals/' + sourceName;
  const manifestPath = base + manifestMember, sourcePath = base + sourceMember;
  const [manifest, source] = await Promise.all(
    [manifestPath, sourcePath].map(async path => JSON.parse(await readFile(join(root, path)))),
  );
  const artwork = new Map();
  for (const visual of visuals.filter(row => row.path.startsWith(prefix))) {
    const member = visual.path.slice(prefix.length);
    assert.match(member, /^visuals\/[A-Za-z0-9][A-Za-z0-9._-]*\.svg$/, 'Invalid material path');
    assert.ok(visual.public === true && !artwork.has(member), 'Invalid material manifest entry: ' + visual.path);
    artwork.set(member, visual);
  }
  assert.equal(manifest.visuals.length, artwork.size, 'Material manifest coverage: ' + bundle);
  assert.equal(source.visuals.length, artwork.size, 'Material source coverage: ' + bundle);
  const sources = new Map(source.visuals.map(row => ['visuals/' + row.file, row]));
  const svgMembers = [];
  for (const record of manifest.visuals) {
    const member = record.rendered_path;
    const visual = artwork.get(member), editable = sources.get(member);
    assert.ok(visual && editable, 'Missing or duplicate material entry: ' + bundle + '/' + member);
    assert.equal(record.editable_path, sourceMember, 'Material editable path: ' + visual.path);
    assert.equal(editable.visual_id, record.visual_id, 'Material visual id: ' + visual.path);
    const file = join(candidate, base, member);
    const {spec, fields} = await readArtwork(root, file, visual);

    Object.assign(record, fields, {sha256: visual.candidate_sha256, rendering_layout: visual.form});
    Object.assign(editable, fields, {
      alt: fields.alt_text,
      rendering: {...editable.rendering, layout: visual.form, generator, spec},
    });
    svgMembers.push({member, file, sha256: visual.candidate_sha256});
    artwork.delete(member);
    sources.delete(member);
  }
  for (const registry of [manifest, source]) {
    registry.renderer = {...registry.renderer, entrypoint, design_specs: designDirectory};
  }
  return {
    bundle, archivePath: 'public/materials/' + bundle + '.zip', svgMembers,
    registries: [
      {member: manifestMember, path: manifestPath, bytes: jsonBytes(manifest)},
      {member: sourceMember, path: sourcePath, bytes: jsonBytes(source)},
    ],
  };
}

async function materialProjection({root, candidate, visuals}) {
  [root, candidate] = await Promise.all([realpath(root), realpath(candidate)]);
  const formalPublic = join(root, 'public');
  assert.ok(candidate !== root && candidate !== formalPublic && !candidate.startsWith(formalPublic + sep),
    'Material candidate must be separate from the formal public tree');
  const directories = ['public', 'public/materials', ...bundles.flatMap(([name]) => [
    'public/materials/' + name, 'public/materials/' + name + '/visuals',
  ])];
  for (const dir of directories) {
    assert.ok((await lstat(join(candidate, dir))).isDirectory(), 'Expected candidate directory: ' + dir);
  }
  const plans = await Promise.all(bundles.map(bundle => planBundle(root, candidate, visuals, bundle)));
  const paths = plans.flatMap(plan => [...plan.registries.map(row => row.path), plan.archivePath]).sort();
  return {root, candidate, plans, paths};
}

// Use the same standard-library ZIP implementation as the legacy sync. Keep the
// archive comment, entry order and per-member metadata, and read back every entry.
const zipProjection = String.raw`
import copy, hashlib, json, sys, zipfile
from pathlib import Path

metadata_fields = (
    'date_time', 'compress_type', 'comment', 'extra', 'create_system', 'create_version',
    'extract_version', 'reserved', 'flag_bits', 'volume', 'internal_attr', 'external_attr',
)

def require(condition, message):
    if not condition:
        raise ValueError(message)

mode, jobs = sys.argv[1:]
for job in json.loads(jobs):
    bundle = job['bundle']
    prefix = bundle + '/'
    replacements = {}
    for member in job['members']:
        data = Path(member['file']).read_bytes()
        require(hashlib.sha256(data).hexdigest() == member['sha256'],
                'staged member changed: ' + bundle + '/' + member['member'])
        replacements[member['member']] = data

    with zipfile.ZipFile(job['source']) as source:
        entries = source.infolist()
        names = [entry.filename.removeprefix(prefix) for entry in entries]
        require(len(names) == len(set(names)), 'duplicate ZIP member: ' + bundle)
        require(replacements.keys() <= set(names), 'missing ZIP replacements: ' + bundle)

        def member_bytes(entry, name):
            return replacements[name] if name in replacements else source.read(entry)

        if mode == 'write':
            with zipfile.ZipFile(job['output'], 'w') as output:
                output.comment = source.comment
                for entry, name in zip(entries, names):
                    output.writestr(copy.copy(entry), member_bytes(entry, name))

        with zipfile.ZipFile(job['output']) as output:
            require(output.namelist() == source.namelist(), 'ZIP member names or order changed: ' + bundle)
            require(output.comment == source.comment, 'ZIP archive comment changed: ' + bundle)
            for original, actual, name in zip(entries, output.infolist(), names):
                label = bundle + '/' + name
                require(all(getattr(actual, field) == getattr(original, field) for field in metadata_fields),
                        'ZIP member metadata changed: ' + label)
                require(output.read(actual) == member_bytes(original, name), 'ZIP member content changed: ' + label)
`;

async function checkArchives({root, plans}, outputFile, mode) {
  const jobs = plans.map(({bundle, archivePath, svgMembers, registries}) => ({
    bundle,
    source: join(root, archivePath),
    output: outputFile(archivePath),
    members: [...svgMembers, ...registries.map(({member, path, bytes}) => ({
      member, file: outputFile(path), sha256: sha256(bytes),
    }))],
  }));
  try {
    await execFileAsync('python3', ['-c', zipProjection, mode, JSON.stringify(jobs)], {timeout: 30_000});
  } catch (error) {
    throw new Error('Material ZIP projection failed: ' + (error.stderr?.trim() || error.message), {cause: error});
  }
}

/** Project the approved design-manifest assets into the two staged material packs. */
export async function syncSemanticMaterials(options) {
  const projection = await materialProjection(options);
  const {candidate, plans, paths} = projection;
  for (const path of paths) {
    const current = await lstat(join(candidate, path)).catch(error => {
      if (error.code !== 'ENOENT') throw error;
    });
    assert.ok(!current || current.isFile(), 'Expected candidate output file: ' + path);
  }

  // Build and verify both archives before replacing any candidate output.
  const scratch = await mkdtemp(join(dirname(candidate), '.semantic-materials-'));
  try {
    const temporary = new Map(paths.map((path, index) => [path, join(scratch, String(index))]));
    for (const plan of plans) {
      for (const {path, bytes} of plan.registries) await writeFile(temporary.get(path), bytes);
    }
    await checkArchives(projection, path => temporary.get(path), 'write');
    for (const path of paths) await rename(temporary.get(path), join(candidate, path));
  } finally {
    await rm(scratch, {recursive: true, force: true});
  }
  return paths;
}

/** Verify exact SVGs and registry bytes as well as all archive members against the baseline. */
export async function verifySemanticMaterials(options) {
  const projection = await materialProjection(options);
  const outputFile = path => join(projection.candidate, path);
  for (const plan of projection.plans) {
    for (const {path, bytes} of plan.registries) {
      assert.ok((await readFile(outputFile(path))).equals(bytes), 'Material registry projection mismatch: ' + path);
    }
  }
  await checkArchives(projection, outputFile, 'verify');
  return projection.paths;
}
