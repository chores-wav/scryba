const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { ZipReader, Uint8ArrayReader, Uint8ArrayWriter, TextWriter } = require('@zip.js/zip.js');
const { prepareProject, safeInternalPath } = require('../src/projectExporter');

async function fixture() {
  const root = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'scryba-export-test-'));
  const projectRoot = path.join(root, 'project');
  await fs.promises.mkdir(path.join(projectRoot, 'assets', 'audio', 'music'), { recursive: true });
  await fs.promises.mkdir(path.join(projectRoot, 'assets', 'opaque', 'extensions'), { recursive: true });
  await fs.promises.mkdir(path.join(projectRoot, '.scryba-history'), { recursive: true });
  await fs.promises.writeFile(path.join(projectRoot, 'portrait.png'), Buffer.from('portrait-bytes'));
  await fs.promises.writeFile(path.join(projectRoot, 'assets', 'audio', 'music', 'track.wav'), Buffer.alloc(2048, 4));
  await fs.promises.writeFile(path.join(projectRoot, 'assets', 'opaque', 'extensions', 'module.bin'), Buffer.from([0, 4, 8, 255]));
  await fs.promises.writeFile(path.join(projectRoot, '.scryba-history', '2026-01-01T00-00-00-000Z.json'), JSON.stringify({ id: 'legacy', characters: [{ avatar: 'portrait.png' }] }));
  const project = {
    id: 'stable-id', title: 'Campaign', type: 'rpg', folderPath: projectRoot,
    customUnknown: { keep: true }, chapters: [{ id: 'c1', content: '<p><img src="portrait.png"></p>' }],
    characters: [{ avatar: 'portrait.png' }], moodboard: [{ url: 'https://example.invalid/ref.jpg' }, { url: 'data:image/png;base64,aGVsbG8=' }],
    audio: [{ relativePath: 'assets/audio/music/track.wav' }]
  };
  return { root, projectRoot, project };
}

async function readArchive(file) {
  const reader = new ZipReader(new Uint8ArrayReader(new Uint8Array(await fs.promises.readFile(file))));
  const entries = await reader.getEntries();
  const result = new Map();
  for (const entry of entries) result.set(entry.filename, await entry.getData(new Uint8ArrayWriter()));
  await reader.close();
  return result;
}

test('preserva ID e campos desconhecidos sem alterar o objeto original; inclui referências, áudio e histórico', async () => {
  const { root, project } = await fixture();
  const original = structuredClone(project);
  const output = path.join(root, 'bundle.scryba');
  const result = await prepareProject({ projectData: project, outputPath: output });
  const entries = await readArchive(output);
  const packedProject = JSON.parse(Buffer.from(entries.get('project/project.json')).toString());
  assert.equal(result.success, true);
  assert.equal(packedProject.id, 'stable-id');
  assert.deepEqual(packedProject.customUnknown, { keep: true });
  assert.equal('folderPath' in packedProject, false);
  assert.deepEqual(project, original);
  assert.ok(entries.has('history/2026-01-01T00-00-00-000Z.json'));
  assert.ok([...entries.keys()].some(name => name.startsWith('assets/audio/music/')));
  assert.ok(entries.has('assets/opaque/extensions/module.bin'));
  assert.ok([...entries.keys()].some(name => name.startsWith('assets/media/')));
  assert.equal(packedProject.chapters[0].content.includes('assets/media/'), true);
  assert.ok(result.manifest.externalResources.some(item => item.url.startsWith('https://')));
  await fs.promises.rm(root, { recursive: true, force: true });
});

test('registra hash e tamanho descomprimido para todos os arquivos, exceto manifesto', async () => {
  const { root, project } = await fixture();
  const output = path.join(root, 'hash.scryba');
  const { manifest } = await prepareProject({ projectData: project, outputPath: output });
  const entries = await readArchive(output);
  assert.ok(!manifest.files.some(item => item.path === 'manifest.json'));
  for (const item of manifest.files) {
    const bytes = Buffer.from(entries.get(item.path));
    assert.equal(item.size, bytes.length);
    assert.equal(item.sha256, crypto.createHash('sha256').update(bytes).digest('hex'));
  }
  assert.equal(manifest.project.completeness, 'complete');
  await fs.promises.rm(root, { recursive: true, force: true });
});

test('marca pacote incompleto quando uma imagem referenciada está ausente e suporta projeto antigo', async () => {
  const { root } = await fixture();
  const output = path.join(root, 'old.scryba');
  const result = await prepareProject({ projectData: { id: 'old', title: 'Old', folderPath: root, characters: [{ avatar: 'missing.png' }] }, outputPath: output });
  assert.equal(result.manifest.project.completeness, 'incomplete');
  assert.ok(result.warnings.some(item => item.type === 'missing-resource'));
  const entries = await readArchive(output);
  assert.ok(entries.has('project/project.json'));
  await fs.promises.rm(root, { recursive: true, force: true });
});

test('processa arquivo grande em stream e impede caminhos internos inseguros', async () => {
  const { root, projectRoot, project } = await fixture();
  await fs.promises.writeFile(path.join(projectRoot, 'large.jpg'), Buffer.alloc(6 * 1024 * 1024, 5));
  project.characters[0].avatar = 'large.jpg';
  const output = path.join(root, 'large.scryba');
  await prepareProject({ projectData: project, outputPath: output });
  assert.ok((await fs.promises.stat(output)).size > 0);
  assert.throws(() => safeInternalPath('../escape'), /inseguro/);
  await fs.promises.rm(root, { recursive: true, force: true });
});

test('registra falhas de leitura como recurso inacessível sem interromper o pacote', async () => {
  const { root, project } = await fixture();
  const originalCreateReadStream = fs.createReadStream;
  fs.createReadStream = filePath => String(filePath).endsWith('portrait.png')
    ? require('node:stream').Readable.from((async function* () { throw new Error('leitura negada'); })())
    : originalCreateReadStream(filePath);
  try {
    const result = await prepareProject({ projectData: project, outputPath: path.join(root, 'read-error.scryba') });
    assert.ok(result.warnings.some(item => item.type === 'unreadable-resource'));
    assert.equal(result.manifest.project.completeness, 'incomplete');
  } finally {
    fs.createReadStream = originalCreateReadStream;
    await fs.promises.rm(root, { recursive: true, force: true });
  }
});

test('preserva destino existente e limpa staging quando a gravação falha', async () => {
  const { root, project } = await fixture();
  const existing = path.join(root, 'existing.scryba');
  await fs.promises.writeFile(existing, 'keep');
  await assert.rejects(prepareProject({ projectData: project, outputPath: existing }));
  assert.equal(await fs.promises.readFile(existing, 'utf8'), 'keep');
  const badDestination = path.join(root, 'missing-parent', 'fail.scryba');
  await assert.rejects(prepareProject({ projectData: project, outputPath: badDestination }));
  assert.deepEqual((await fs.promises.readdir(root)).filter(name => name.startsWith('.scryba-export-')), []);
  await fs.promises.rm(root, { recursive: true, force: true });
});
