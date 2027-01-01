const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { prepareProject } = require('../src/projectExporter');
const { prepareImport, extractAndImport, recoverPendingImport } = require('../src/projectImporter');

async function fixture(t) {
  const root = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'scryba-import-test-'));
  t.after(() => fs.promises.rm(root, { recursive: true, force: true }));
  const source = path.join(root, 'source'); const storage = path.join(root, 'storage'); const temp = path.join(root, 'temp');
  await Promise.all([fs.promises.mkdir(source, { recursive: true }), fs.promises.mkdir(storage), fs.promises.mkdir(temp)]);
  await fs.promises.mkdir(path.join(source, 'assets', 'audio', 'music'), { recursive: true });
  await fs.promises.mkdir(path.join(source, 'assets', 'opaque', 'extensions'), { recursive: true });
  await fs.promises.mkdir(path.join(source, '.scryba-history'), { recursive: true });
  await fs.promises.writeFile(path.join(source, 'portrait.png'), Buffer.from('portrait-data'));
  await fs.promises.writeFile(path.join(source, 'assets', 'audio', 'music', 'theme.wav'), Buffer.alloc(1024, 9));
  await fs.promises.writeFile(path.join(source, 'assets', 'opaque', 'extensions', 'module.bin'), Buffer.from([1, 3, 5, 7]));
  await fs.promises.writeFile(path.join(source, '.scryba-history', '2026-02-01T00-00-00-000Z.json'), JSON.stringify({ id: 'orig-1', title: 'Antes', chapters: [], characters: [{ avatar: 'portrait.png' }] }));
  const makeProject = ({ id = 'orig-1', title = 'Aventura', text = 'Capítulo', avatar = 'portrait.png' } = {}) => ({
    id, title, type: 'rpg', description: 'Descrição de importação', folderPath: source,
    customUnknown: { preserved: ['x', 3] }, chapters: [{ id: 'chapter-1', title: 'Capítulo 1', content: `<p>${text}</p><img src="portrait.png">` }],
    characters: [{ id: 'hero', name: 'Heroína', avatar }], locations: [{ id: 'place-1', name: 'Ruína' }],
    moodboard: [{ id: 'mood-1', url: 'https://example.test/remote.png' }],
    audioTracks: [{ relativePath: 'assets/audio/music/theme.wav' }], diagram: { nodes: [{ id: 'n1' }], connections: [] }
  });
  const makePackage = async (project, name = 'bundle.scryba') => {
    const file = path.join(root, name);
    await prepareProject({ projectData: project, outputPath: file });
    return file;
  };
  const prepare = async file => {
    const session = await prepareImport({ sourcePath: file, storageRoot: storage, tempDirectory: temp });
    assert.equal(session.success, true, session.error);
    session.storageRoot = storage;
    return session;
  };
  return { root, source, storage, temp, makeProject, makePackage, prepare };
}

test('importa pacote válido restaurando projeto, referências, mídia, áudio, histórico e pasta real', async t => {
  const f = await fixture(t);
  const archive = await f.makePackage(f.makeProject());
  const session = await f.prepare(archive);
  assert.equal(session.preview.integrity, 'valid-with-warnings');
  assert.equal(session.preview.characters, 1);
  const result = await extractAndImport(session, { storageRoot: f.storage, strategy: 'import' });
  assert.equal(result.success, true);
  assert.equal(result.project.id, 'orig-1');
  assert.equal(result.project.folderPath, path.join(f.storage, 'Aventura'));
  assert.deepEqual(result.project.customUnknown, { preserved: ['x', 3] });
  assert.equal(result.project.chapters[0].content.includes('assets/media/'), true);
  assert.ok(result.project.characters[0].avatar.startsWith('assets/media/'));
  assert.equal(result.project.moodboard[0].url, 'https://example.test/remote.png');
  assert.ok(fs.existsSync(path.join(result.project.folderPath, 'assets', 'audio', 'music', 'theme.wav')));
  assert.deepEqual(await fs.promises.readFile(path.join(result.project.folderPath, 'assets', 'opaque', 'extensions', 'module.bin')), Buffer.from([1, 3, 5, 7]));
  assert.ok(fs.existsSync(path.join(result.project.folderPath, '.scryba-history', '2026-02-01T00-00-00-000Z.json')));
  const importedHistory = JSON.parse(fs.readFileSync(path.join(result.project.folderPath, '.scryba-history', '2026-02-01T00-00-00-000Z.json'), 'utf8'));
  assert.ok(importedHistory.characters[0].avatar.startsWith('assets/media/'));
  assert.equal(JSON.parse(fs.readFileSync(path.join(f.storage, 'projects-index.json'), 'utf8')).length, 1);
  await fs.promises.rm(session.root, { recursive: true, force: true });
});

test('importa pacote incompleto sem ocultar o estado de integridade nem os recursos ausentes', async t => {
  const f = await fixture(t);
  const archive = await f.makePackage(f.makeProject({ avatar: 'missing.png' }));
  const session = await f.prepare(archive);
  assert.equal(session.preview.integrity, 'incomplete');
  assert.ok(session.preview.warnings.length);
  const imported = await extractAndImport(session, { storageRoot: f.storage });
  assert.equal(imported.success, true);
  assert.equal(imported.integrity, 'incomplete');
  assert.ok(imported.warnings.length > 0);
  const reopened = JSON.parse(await fs.promises.readFile(path.join(imported.project.folderPath, 'project.json'), 'utf8'));
  assert.equal(reopened.characters[0].avatar, 'missing.png');
});

test('mesmo ID e mesmo conteúdo é detectado e não duplica o projeto', async t => {
  const f = await fixture(t); const project = f.makeProject();
  const first = await f.prepare(await f.makePackage(project));
  await extractAndImport(first, { storageRoot: f.storage });
  const duplicate = await f.prepare(await f.makePackage(project, 'duplicate.scryba'));
  assert.equal(duplicate.conflict.kind, 'same');
  await assert.rejects(extractAndImport(duplicate, { storageRoot: f.storage }), /mesmo conteúdo/);
  assert.equal(JSON.parse(fs.readFileSync(path.join(f.storage, 'projects-index.json'), 'utf8')).length, 1);
});

test('diferença apenas em arquivo opaco não é confundida com pacote duplicado', async t => {
  const f = await fixture(t);
  const project = f.makeProject();
  const original = await f.prepare(await f.makePackage(project));
  await extractAndImport(original, { storageRoot: f.storage });
  await fs.promises.writeFile(path.join(f.source, 'assets', 'opaque', 'extensions', 'module.bin'), Buffer.from([8, 6, 4, 2]));
  const changed = await f.prepare(await f.makePackage(project, 'opaque-changed.scryba'));
  assert.equal(changed.conflict.kind, 'different');
});

test('mesmo ID com conteúdo diferente pode importar como cópia ou substituir com backup', async t => {
  const f = await fixture(t);
  const original = await f.prepare(await f.makePackage(f.makeProject()));
  await extractAndImport(original, { storageRoot: f.storage });

  const changed = await f.prepare(await f.makePackage(f.makeProject({ text: 'Mudou' }), 'changed.scryba'));
  assert.equal(changed.conflict.kind, 'different');
  const copy = await extractAndImport(changed, { storageRoot: f.storage, strategy: 'copy' });
  assert.notEqual(copy.project.id, 'orig-1');
  const copiedHistory = JSON.parse(fs.readFileSync(path.join(copy.project.folderPath, '.scryba-history', '2026-02-01T00-00-00-000Z.json'), 'utf8'));
  assert.equal(copiedHistory.id, copy.project.id);
  assert.equal(JSON.parse(fs.readFileSync(path.join(f.storage, 'projects-index.json'), 'utf8')).length, 2);

  const replacement = await f.prepare(await f.makePackage(f.makeProject({ text: 'Nova versão' }), 'replacement.scryba'));
  const replaced = await extractAndImport(replacement, { storageRoot: f.storage, strategy: 'replace' });
  assert.equal(replaced.project.id, 'orig-1');
  assert.ok(replaced.backupPath && fs.existsSync(replaced.backupPath));
  assert.equal(fs.existsSync(path.join(f.storage, 'Aventura')), false);
  assert.equal(JSON.parse(fs.readFileSync(path.join(replaced.backupPath, 'project.json'), 'utf8')).chapters[0].content.includes('Capítulo'), true);
  assert.equal(JSON.parse(fs.readFileSync(path.join(f.storage, 'projects-index.json'), 'utf8')).filter(item => item.id === 'orig-1').length, 1);
});

test('mesmo nome com ID diferente importa independente e escolhe pasta sem colisão', async t => {
  const f = await fixture(t);
  const first = await f.prepare(await f.makePackage(f.makeProject({ id: 'one' })));
  await extractAndImport(first, { storageRoot: f.storage });
  const second = await f.prepare(await f.makePackage(f.makeProject({ id: 'two' }), 'second.scryba'));
  assert.equal(second.conflict.kind, 'none'); assert.equal(second.conflict.titleCollision, true);
  const imported = await extractAndImport(second, { storageRoot: f.storage });
  assert.equal(path.basename(imported.project.folderPath), 'Aventura (2)');
});

test('importações simultâneas do mesmo pacote não publicam projetos duplicados', async t => {
  const f = await fixture(t);
  const archive = await f.makePackage(f.makeProject(), 'same-concurrent.scryba');
  const [left, right] = await Promise.all([f.prepare(archive), f.prepare(archive)]);
  const outcomes = await Promise.allSettled([
    extractAndImport(left, { storageRoot: f.storage }),
    extractAndImport(right, { storageRoot: f.storage })
  ]);
  const completed = outcomes.filter(outcome => outcome.status === 'fulfilled');
  const rejected = outcomes.filter(outcome => outcome.status === 'rejected');

  assert.equal(completed.length, 1);
  assert.equal(rejected.length, 1);
  assert.match(rejected[0].reason.message, /mesmo conteúdo/);
  const index = JSON.parse(await fs.promises.readFile(path.join(f.storage, 'projects-index.json'), 'utf8'));
  assert.equal(index.length, 1);
  assert.equal(index[0].id, 'orig-1');
  const imported = JSON.parse(await fs.promises.readFile(path.join(f.storage, index[0].folderPath, 'project.json'), 'utf8'));
  assert.deepEqual(imported.customUnknown, { preserved: ['x', 3] });
  assert.equal(imported.chapters[0].content.includes('Capítulo'), true);
  assert.equal(fs.existsSync(path.join(f.storage, '.scryba-import-journal.json')), false);
});

test('importações simultâneas com destinos distintos preservam ambos no índice', async t => {
  const f = await fixture(t);
  const [archiveA, archiveB] = await Promise.all([
    f.makePackage(f.makeProject({ id: 'concurrent-a', text: 'Conteúdo A' }), 'concurrent-a.scryba'),
    f.makePackage(f.makeProject({ id: 'concurrent-b', text: 'Conteúdo B' }), 'concurrent-b.scryba')
  ]);
  const [sessionA, sessionB] = await Promise.all([f.prepare(archiveA), f.prepare(archiveB)]);
  const results = await Promise.all([
    extractAndImport(sessionA, { storageRoot: f.storage }),
    extractAndImport(sessionB, { storageRoot: f.storage })
  ]);

  assert.deepEqual(new Set(results.map(result => result.project.id)), new Set(['concurrent-a', 'concurrent-b']));
  const index = JSON.parse(await fs.promises.readFile(path.join(f.storage, 'projects-index.json'), 'utf8'));
  assert.deepEqual(new Set(index.map(item => item.id)), new Set(['concurrent-a', 'concurrent-b']));
  assert.equal(index.length, 2);
  for (const result of results) {
    const stored = JSON.parse(await fs.promises.readFile(path.join(result.project.folderPath, 'project.json'), 'utf8'));
    assert.equal(stored.id, result.project.id);
    assert.ok(stored.chapters[0].content.includes(result.project.id === 'concurrent-a' ? 'Conteúdo A' : 'Conteúdo B'));
  }
});

test('substituições concorrentes atualizam o índice sem perder backups ou sobrescrever silenciosamente', async t => {
  const f = await fixture(t);
  const original = await f.prepare(await f.makePackage(f.makeProject({ text: 'Versão original' }), 'replace-original.scryba'));
  await extractAndImport(original, { storageRoot: f.storage });
  const [archiveA, archiveB] = await Promise.all([
    f.makePackage(f.makeProject({ text: 'Versão A' }), 'replace-a.scryba'),
    f.makePackage(f.makeProject({ text: 'Versão B' }), 'replace-b.scryba')
  ]);
  const [sessionA, sessionB] = await Promise.all([f.prepare(archiveA), f.prepare(archiveB)]);
  let confirmations = 0;
  const confirmReplace = async () => { confirmations++; return true; };
  const results = await Promise.all([
    extractAndImport(sessionA, { storageRoot: f.storage, strategy: 'replace', confirmReplace }),
    extractAndImport(sessionB, { storageRoot: f.storage, strategy: 'replace', confirmReplace })
  ]);

  const index = JSON.parse(await fs.promises.readFile(path.join(f.storage, 'projects-index.json'), 'utf8'));
  assert.equal(index.filter(item => item.id === 'orig-1').length, 1);
  assert.equal(index.length, 1);
  assert.ok(confirmations >= 2, 'cada substituição deve ser explicitamente confirmada');
  assert.ok(results.every(result => result.backupPath && fs.existsSync(result.backupPath)));
  const finalProject = JSON.parse(await fs.promises.readFile(path.join(f.storage, index[0].folderPath, 'project.json'), 'utf8'));
  assert.ok(['Versão A', 'Versão B'].some(text => finalProject.chapters[0].content.includes(text)));
  const backups = await fs.promises.readdir(path.join(f.storage, '.scryba-backups'));
  assert.equal(backups.length, 2);
});

test('falha de reconstrução não altera índice nem deixa staging ou projeto parcial', async t => {
  const f = await fixture(t);
  const session = await f.prepare(await f.makePackage(f.makeProject()));
  session.resourceMap.references.push({ reference: '/characters/0/avatar', status: 'included', path: '../escape.png' });
  await assert.rejects(extractAndImport(session, { storageRoot: f.storage }), /Mapa de recursos/);
  assert.equal(fs.existsSync(path.join(f.storage, 'projects-index.json')), false);
  assert.deepEqual((await fs.promises.readdir(f.storage)).filter(name => name.startsWith('.scryba-import-')), []);
});

test('recupera importação interrompida entre commit da pasta e atualização do índice', async t => {
  const f = await fixture(t);
  const oldFolder = path.join(f.storage, 'Old');
  const newFolder = path.join(f.storage, 'New');
  const backup = path.join(f.storage, '.scryba-backups', 'project-backup');
  const staging = path.join(f.storage, '.scryba-import-staging');
  await fs.promises.mkdir(oldFolder);
  await fs.promises.mkdir(newFolder);
  await fs.promises.mkdir(backup, { recursive: true });
  await fs.promises.mkdir(staging);
  await fs.promises.writeFile(path.join(oldFolder, 'project.json'), JSON.stringify({ id: 'recover-me', title: 'Antigo' }));
  await fs.promises.writeFile(path.join(newFolder, 'project.json'), JSON.stringify({ id: 'recover-me', title: 'Novo' }));
  await fs.promises.writeFile(path.join(f.storage, 'projects-index.json'), JSON.stringify([
    { id: 'recover-me', title: 'Antigo', folderPath: 'Old' }
  ]));
  await fs.promises.writeFile(path.join(f.storage, '.scryba-import-journal.json'), JSON.stringify({
    version: 1,
    projectId: 'recover-me',
    strategy: 'replace',
    destination: 'New',
    previousFolder: 'Old',
    backup: path.relative(f.storage, backup),
    stagingRoot: path.relative(f.storage, staging)
  }));
  assert.equal(await recoverPendingImport(f.storage), true);
  assert.equal(JSON.parse(await fs.promises.readFile(path.join(f.storage, 'projects-index.json'), 'utf8'))[0].folderPath, 'New');
  assert.equal(fs.existsSync(oldFolder), false);
  assert.equal(fs.existsSync(backup), true);
  assert.equal(fs.existsSync(staging), false);
  assert.equal(fs.existsSync(path.join(f.storage, '.scryba-import-journal.json')), false);
});

test('interrupção durante a extração limpa staging e mantém projeto e índice existentes', async t => {
  const f = await fixture(t);
  const original = await f.prepare(await f.makePackage(f.makeProject()));
  const imported = await extractAndImport(original, { storageRoot: f.storage });
  const originalProjectFile = path.join(imported.project.folderPath, 'project.json');
  const before = await fs.promises.readFile(originalProjectFile, 'utf8');
  const indexBefore = await fs.promises.readFile(path.join(f.storage, 'projects-index.json'), 'utf8');
  const changed = await f.prepare(await f.makePackage(f.makeProject({ text: 'Interrompido' }), 'interrupted.scryba'));
  await assert.rejects(extractAndImport(changed, {
    storageRoot: f.storage, strategy: 'replace', confirmReplace: async () => true,
    onProgress(progress) { if (progress.phase === 'extracting' && progress.completed === 1) throw new Error('interrupção simulada'); }
  }), /interrupção simulada/);
  assert.equal(await fs.promises.readFile(originalProjectFile, 'utf8'), before);
  assert.equal(await fs.promises.readFile(path.join(f.storage, 'projects-index.json'), 'utf8'), indexBefore);
  assert.deepEqual((await fs.promises.readdir(f.storage)).filter(name => name.startsWith('.scryba-import-')), []);
});

test('não importa pacote inválido e remove a cópia temporária após rejeição', async t => {
  const f = await fixture(t); const bad = path.join(f.root, 'bad.scryba');
  await fs.promises.writeFile(bad, 'not zip');
  const result = await prepareImport({ sourcePath: bad, storageRoot: f.storage, tempDirectory: f.temp });
  assert.equal(result.success, false);
  assert.deepEqual(await fs.promises.readdir(f.temp), []);
});
