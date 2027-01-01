const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { validateScrybaPackage, VALIDATOR_LIMITS } = require('../src/scrybaValidator');
const { prepareProject } = require('../src/projectExporter');

function crc32(buffer) {
  let value = 0xffffffff;
  for (const byte of buffer) {
    value ^= byte;
    for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  }
  return (value ^ 0xffffffff) >>> 0;
}

function zipStored(items) {
  const locals = []; const centrals = []; let offset = 0;
  for (const item of items) {
    const name = Buffer.from(item.name, 'utf8'); const data = Buffer.from(item.data);
    const checksum = crc32(data);
    const local = Buffer.alloc(30 + name.length);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(0, 8); local.writeUInt32LE(checksum, 14); local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22); local.writeUInt16LE(name.length, 26); name.copy(local, 30);
    locals.push(local, data);
    const central = Buffer.alloc(46 + name.length);
    central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(0x0314, 4); central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8); central.writeUInt16LE(0, 10); central.writeUInt32LE(checksum, 16);
    central.writeUInt32LE(data.length, 20); central.writeUInt32LE(data.length, 24); central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(item.externalAttributes ?? ((0o100644 * 0x10000) >>> 0), 38); central.writeUInt32LE(offset, 42); name.copy(central, 46);
    centrals.push(central); offset += local.length + data.length;
  }
  const centralDirectory = Buffer.concat(centrals); const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(items.length, 8); end.writeUInt16LE(items.length, 10);
  end.writeUInt32LE(centralDirectory.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, centralDirectory, end]);
}

function makePackage({ version = 1, completeness = 'complete', warnings = [], externalResources = [],
  omit = [], extra = [], badManifest = false, hashMutation = false, sizeMutation = false, unsafeEntry = null,
  collisions = false, duplicates = false, symlink = false } = {}) {
  const project = Buffer.from(JSON.stringify({ id: 'project-123', title: 'Teste', chapters: [] }));
  const map = Buffer.from(JSON.stringify({ version: 1, references: [] }));
  const content = [
    { name: 'project/project.json', data: project },
    { name: 'metadata/resource-map.json', data: map },
    { name: 'assets/media/cover.png', data: Buffer.from('image-data') }
  ];
  const inventory = content.map(item => ({ path: item.name, size: item.data.length, sha256: crypto.createHash('sha256').update(item.data).digest('hex') }));
  if (hashMutation) inventory[0].sha256 = '0'.repeat(64);
  if (sizeMutation) inventory[0].size++;
  const manifest = {
    format: 'scryba', formatVersion: version,
    exporter: { name: 'Scryba', version: '1.0.3' }, exportedAt: '2026-01-01T00:00:00.000Z',
    project: { id: 'project-123', title: 'Teste', type: 'book', completeness },
    files: inventory, references: [], externalResources, warnings
  };
  const records = content.filter(item => !omit.includes(item.name)).concat(extra);
  if (unsafeEntry) records.push({ name: unsafeEntry, data: Buffer.from('x') });
  if (collisions) records.push({ name: 'assets/media/COVER.png', data: Buffer.from('case-collision') });
  if (duplicates) records.push({ name: 'project/project.json', data: project });
  if (symlink) records.push({ name: 'assets/media/link.png', data: Buffer.from('../target'), externalAttributes: (0o120777 * 0x10000) >>> 0 });
  records.push({ name: 'manifest.json', data: Buffer.from(badManifest ? '{bad-json' : JSON.stringify(manifest)) });
  return zipStored(records);
}

async function setup(t) {
  const root = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'scryba-validator-'));
  t.after(() => fs.promises.rm(root, { recursive: true, force: true }));
  const file = path.join(root, 'package.scryba');
  const write = async bytes => fs.promises.writeFile(file, bytes);
  return { root, file, write };
}

test('classifica um pacote íntegro como válido após verificar os hashes', async t => {
  const { file, write } = await setup(t); await write(makePackage());
  const result = await validateScrybaPackage(file);
  assert.equal(result.status, 'valid'); assert.equal(result.checkedFiles, 3); assert.equal(result.intactFiles, 3);
  assert.equal(result.project.id, 'project-123');
});

test('valida pacote gerado pelo exportador real da Fase 1A', async t => {
  const { file } = await setup(t);
  const projectFolder = path.dirname(file);
  const result = await prepareProject({
    projectData: { id: 'phase-1a-real', title: 'Pacote real', type: 'book', folderPath: projectFolder, chapters: [{ id: 'ch-1', content: '<p>Texto</p>' }] },
    outputPath: file
  });
  assert.equal(result.success, true);
  const validation = await validateScrybaPackage(file);
  assert.equal(validation.status, 'valid');
  assert.equal(validation.project.id, 'phase-1a-real');
  assert.equal(validation.intactFiles, 2);
});

test('classifica pacote íntegro com recursos externos como válido com avisos', async t => {
  const { file, write } = await setup(t);
  await write(makePackage({ externalResources: [{ reference: '/moodboard/0/url', url: 'https://example.test/ref.png' }] }));
  const result = await validateScrybaPackage(file);
  assert.equal(result.status, 'valid-with-warnings'); assert.equal(result.externalResources.length, 1);
});

test('classifica pacote íntegro marcado pelo exportador como incompleto', async t => {
  const { file, write } = await setup(t); await write(makePackage({ completeness: 'incomplete', warnings: [{ type: 'missing-resource' }] }));
  assert.equal((await validateScrybaPackage(file)).status, 'incomplete');
});

test('rejeita manifesto ausente e JSON malformado', async t => {
  const { file, write } = await setup(t);
  // A separate valid ZIP without a manifest exercises structure checks.
  await write(zipStored([{ name: 'project/project.json', data: Buffer.from('{}') }]));
  assert.equal((await validateScrybaPackage(file)).status, 'invalid');
  await write(makePackage({ badManifest: true }));
  assert.equal((await validateScrybaPackage(file)).status, 'invalid');
});

test('reconhece versões futuras sem processá-las como versão suportada', async t => {
  const { file, write } = await setup(t); await write(makePackage({ version: 2 }));
  const result = await validateScrybaPackage(file);
  assert.equal(result.status, 'incompatible'); assert.equal(result.formatVersion, 2);
});

test('detecta arquivo inventariado ausente, hash errado e tamanho errado', async t => {
  const { file, write } = await setup(t);
  await write(makePackage({ omit: ['assets/media/cover.png'] }));
  assert.match((await validateScrybaPackage(file)).failures[0].message, /ausente/);
  await write(makePackage({ hashMutation: true }));
  assert.match((await validateScrybaPackage(file)).failures[0].message, /Hash SHA-256/);
  await write(makePackage({ sizeMutation: true }));
  assert.match((await validateScrybaPackage(file)).failures[0].message, /Tamanho divergente/);
});

test('rejeita entradas ZIP duplicadas, inseguras e com colisão Windows', async t => {
  const { file, write } = await setup(t);
  for (const options of [
    { duplicates: true }, { unsafeEntry: '../escape.txt' }, { unsafeEntry: 'C:/escape.txt' },
    { unsafeEntry: 'root\\escape.txt' }, { collisions: true }, { symlink: true }
  ]) {
    await write(makePackage(options));
    assert.equal((await validateScrybaPackage(file)).status, 'invalid', JSON.stringify(options));
  }
});

test('detecta entradas extras não inventariadas e arquivos acima dos limites configurados', async t => {
  const { file, write } = await setup(t);
  await write(makePackage({ extra: [{ name: 'unlisted.bin', data: Buffer.from('x') }] }));
  assert.match((await validateScrybaPackage(file)).failures[0].message, /não inventariada/);
  await write(makePackage());
  const result = await validateScrybaPackage(file, { limits: { ...VALIDATOR_LIMITS, maxEntryBytes: 8 } });
  assert.equal(result.status, 'invalid'); assert.match(result.failures[0].message, /limite/);
});

test('rejeita ZIP corrompido e trata falha de leitura como inválida', async t => {
  const { file, write } = await setup(t); await write(Buffer.from('not a zip archive'));
  assert.equal((await validateScrybaPackage(file)).status, 'invalid');
  await write(makePackage());
  const originalOpen = fs.promises.open;
  fs.promises.open = async (...args) => {
    if (args[0] === file) throw new Error('leitura interrompida');
    return originalOpen(...args);
  };
  try {
    const result = await validateScrybaPackage(file);
    assert.equal(result.status, 'invalid'); assert.match(result.failures[0].message, /leitura interrompida/);
  } finally { fs.promises.open = originalOpen; }
});
