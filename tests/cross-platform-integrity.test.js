const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { pathToFileURL } = require('node:url');
const { createRequire } = require('node:module');
const { ZipReader, Uint8ArrayReader, Uint8ArrayWriter } = require('@zip.js/zip.js');
const { prepareProject } = require('../src/projectExporter');
const { prepareImport, extractAndImport } = require('../src/projectImporter');

const desktopRoot = path.resolve(__dirname, '..');
const mobileRoot = path.resolve(desktopRoot, '..', 'SCRYBA MOBILE 2');
const mobileRequire = createRequire(path.join(mobileRoot, 'package.json'));
mobileRequire('fake-indexeddb/auto');
globalThis.zip = mobileRequire('@zip.js/zip.js');
if (!globalThis.crypto) globalThis.crypto = crypto.webcrypto;
if (!globalThis.File) {
  globalThis.File = class File extends Blob {
    constructor(parts, name, options) {
      super(parts, options);
      this.name = name;
    }
  };
}

const { DOMParser } = mobileRequire('@xmldom/xmldom');
const originalDocument = globalThis.document;
const originalCreateImageBitmap = globalThis.createImageBitmap;
const originalFileReader = globalThis.FileReader;
const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
const sharedImageBytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/r1cAAAAASUVORK5CYII=', 'base64');
const thumbnailBytes = Buffer.concat([Buffer.from([255, 216, 255]), Buffer.from('test-thumbnail')]);
globalThis.FileReader = class FileReader {
  readAsDataURL(blob) {
    blob.arrayBuffer().then(bytes => {
      this.result = `data:${blob.type || 'application/octet-stream'};base64,${Buffer.from(bytes).toString('base64')}`;
      this.onload?.();
    }, error => {
      this.error = error;
      this.onerror?.();
    });
  }
};
globalThis.createImageBitmap = async () => ({ width: 10, height: 10, close() {} });
globalThis.document = {
  createElement(tag) {
    if (tag === 'canvas') {
      return {
        width: 0,
        height: 0,
        getContext: () => ({ drawImage() {} }),
        toBlob: callback => callback(new Blob([thumbnailBytes], { type: 'image/jpeg' }))
      };
    }
    let markup = '';
    const root = {
      style: {},
      set innerHTML(value) { markup = String(value); },
      get innerHTML() { return markup; },
      get childNodes() { return parseMarkup(markup).childNodes; },
      get children() { return [...parseMarkup(markup).childNodes].filter(node => node.nodeType === 1); }
    };
    return root;
  }
};

function parseMarkup(markup) {
  const parsed = new DOMParser({ onError() {}, onWarning() {}, onFatalError() {} })
    .parseFromString(`<scryba-root>${markup}</scryba-root>`, 'text/xml').documentElement;
  const wrap = node => {
    if (node.nodeType !== 1) return { nodeType: node.nodeType, nodeValue: node.nodeValue };
    const childNodes = [...node.childNodes].map(wrap);
    return {
      nodeType: node.nodeType,
      tagName: node.tagName.toUpperCase(),
      childNodes,
      children: childNodes.filter(child => child.nodeType === 1),
      getAttribute: name => node.getAttribute(name),
      style: {}
    };
  };
  const childNodes = [...parsed.childNodes].map(wrap);
  return { childNodes, children: childNodes.filter(node => node.nodeType === 1) };
}

let sharedFile;
Object.defineProperty(globalThis, 'navigator', {
  configurable: true,
  value: {
    canShare: () => true,
    share: async ({ files }) => { sharedFile = files[0]; }
  }
});

const mobileApisPromise = Promise.all([
  import(pathToFileURL(path.join(mobileRoot, 'www', 'js', 'project-storage.js'))),
  import(pathToFileURL(path.join(mobileRoot, 'www', 'js', 'project-transfer.js'))),
  import(pathToFileURL(path.join(mobileRoot, 'www', 'js', 'tools', 'writing-service.js')))
]).then(([storage, transfer, writing]) => ({ storage: storage.projectStorage, ...transfer, ...writing }));

test.after(() => {
  if (originalDocument === undefined) delete globalThis.document;
  else globalThis.document = originalDocument;
  if (originalCreateImageBitmap === undefined) delete globalThis.createImageBitmap;
  else globalThis.createImageBitmap = originalCreateImageBitmap;
  if (originalFileReader === undefined) delete globalThis.FileReader;
  else globalThis.FileReader = originalFileReader;
  if (originalNavigator) Object.defineProperty(globalThis, 'navigator', originalNavigator);
  else delete globalThis.navigator;
});

function digest(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function collectDifference(mismatches, label, actual, expected) {
  try {
    assert.deepStrictEqual(actual, expected);
  } catch {
    mismatches.push({ label, actual: actual === undefined ? '<undefined>' : actual });
  }
}

async function readArchive(archive) {
  const bytes = archive instanceof Blob
    ? new Uint8Array(await archive.arrayBuffer())
    : new Uint8Array(await fs.promises.readFile(archive));
  const reader = new ZipReader(new Uint8ArrayReader(bytes), { useWebWorkers: false });
  try {
    const files = new Map();
    for (const entry of await reader.getEntries()) {
      files.set(entry.filename, Buffer.from(await entry.getData(new Uint8ArrayWriter())));
    }
    return files;
  } finally {
    await reader.close();
  }
}

async function createDesktopFixture(root, id = 'desktop-fictional-project') {
  const folderPath = path.join(root, 'desktop-source');
  const audioPath = path.join(folderPath, 'assets', 'audio', 'music', 'theme.wav');
  const opaquePath = path.join(folderPath, 'assets', 'opaque', 'extensions', 'future.bin');
  const historyPath = path.join(folderPath, '.scryba-history', '2026-01-02T03-04-05-000Z.json');
  const imagePath = path.join(folderPath, 'portrait.png');
  await Promise.all([
    fs.promises.mkdir(path.dirname(audioPath), { recursive: true }),
    fs.promises.mkdir(path.dirname(opaquePath), { recursive: true }),
    fs.promises.mkdir(path.dirname(historyPath), { recursive: true })
  ]);
  const image = sharedImageBytes;
  const audio = Buffer.from('RIFF0000WAVEfmt ');
  const opaque = Buffer.from([0, 7, 11, 255, 42]);
  await Promise.all([
    fs.promises.writeFile(imagePath, image),
    fs.promises.writeFile(audioPath, audio),
    fs.promises.writeFile(opaquePath, opaque),
    fs.promises.writeFile(historyPath, JSON.stringify({ id, revisionOnlyField: { keep: true } }))
  ]);
  const exportedAt = '2026-01-03T00:00:00.000Z';
  const project = {
    id,
    title: 'Ficcao de teste',
    type: 'rpg',
    description: 'Projeto ficticio para testes de integridade.',
    createdAt: exportedAt,
    updatedAt: exportedAt,
    folderPath,
    futureTopLevel: { nested: ['preserve-me', 9] },
    planner: {
      wordGoal: 50000,
      goals: [{ id: 'goal-1', title: 'Descobrir a reliquia', futureGoalField: 'keep' }],
      tasks: [{ id: 'task-1', goalId: 'goal-1', done: false }],
      themes: ['memoria', 'lealdade'],
      genres: ['fantasia'],
      acts: [{ id: 'act-1', name: 'Ato I', desc: 'Inicio' }],
      plannedChapters: [{ id: 'plan-1', title: 'A travessia', plan: 'Rumo ao norte' }]
    },
    chapters: [{
      id: 'chapter-1',
      title: 'Capitulo um',
      status: 'review',
      customChapterField: { keep: true },
      content: `<h1>Inicio</h1><p><strong>Negrito</strong> <em>italico</em> <u>sublinhado</u> <a href="https://example.invalid">link</a></p><ol><li>Primeiro</li></ol><ul><li>Segundo</li></ul><p><img src="portrait.png" alt="Retrato"/></p><custom-block data-future="preserve">Conteudo desconhecido</custom-block>`
    }],
    notes: [{ id: 'note-1', title: 'Pista', content: 'Uma anotacao', futureNoteField: true }],
    characters: [{
      id: 'character-1',
      name: 'Mira',
      type: 'npc',
      avatar: 'portrait.png',
      sheetSystem: 'dnd5e',
      sheets: { dnd5e: { strength: 12, inventory: ['reliquia'], spells: ['luz'], customAttribute: { keep: true } }, customRpg: { rank: 'S' } },
      relationships: [{ targetId: 'character-2', kind: 'rival' }],
      futureCharacterField: { retain: 1 }
    }],
    world: {
      topicEntries: {
        geografia: [{ id: 'place-1', title: 'Ruina', description: 'Sob a montanha', tags: ['antiga'], futureWorldField: 'keep' }]
      }
    },
    spells: [{ id: 'spell-1', name: 'Luz', effect: 'Ilumina', lore: 'Antiga', customSpellField: 17 }],
    moodboard: [{ id: 'reference-1', title: 'Referencia externa', url: 'https://example.invalid/ref.png', notes: 'Somente ficticia' }],
    diagram: {
      nodes: [{ id: 'node-1', label: 'Mira', type: 'personagem', x: 21, y: 34, color: '#123456' }],
      connections: [],
      viewport: { x: 2, y: 4, zoom: 1.2 }
    },
    familyTrees: [{ id: 'tree-1', name: 'Casa', members: [{ id: 'member-1', name: 'Mira', parents: [], customKinship: 'keep' }] }],
    timeline: [{ id: 'event-1', title: 'Chegada', date: '2026', futureTimelineField: true }],
    audioPad: { music: [{ id: 'track-1', name: 'Tema', relativePath: 'assets/audio/music/theme.wav' }], effects: [] },
    mobileData: {
      schemaVersion: 1,
      exportedAt,
      desktopUpdatedAt: exportedAt,
      assetRefs: [],
      tools: {
        writing: {
          schemaVersion: 2,
          chapters: [{
            id: 'chapter-1',
            title: 'Capitulo um',
            position: 0,
            status: 'revision',
            sourceContent: 'Conteudo nativo de origem',
            document: {
              version: 1,
              blocks: [{ type: 'paragraph', align: 'left', content: [{ type: 'text', text: 'Texto', marks: ['bold'] }] }],
              opaque: { futureBlock: { payload: [1, 2, 3] } }
            },
            futureChapterField: { preserveAfterEdit: true }
          }],
          history: [{ id: 'snapshot-1', savedAt: exportedAt, chapters: [], futureSnapshotField: 'keep' }],
          futureWritingField: 'keep'
        },
        'mind-map': {
          maps: [
            { id: 'map-1', title: 'Mapa um', nodes: [{ id: 'n1', text: 'A', type: 'note', x: 1, y: 2, color: '#123456' }], connections: [], view: { x: 0, y: 0, scale: 1 }, customMapField: 'first' },
            { id: 'map-2', title: 'Mapa dois', nodes: [{ id: 'n2', text: 'B', type: 'place', x: 3, y: 4 }], connections: [], view: { x: 5, y: 6, scale: 0.8 }, customMapField: 'second' }
          ]
        }
      }
    }
  };
  return { folderPath, project, hashes: { image: digest(image), audio: digest(audio), opaque: digest(opaque) } };
}

async function createMobileFixture(storage, id = `mobile-${crypto.randomUUID()}`) {
  const image = new Blob([sharedImageBytes], { type: 'image/png' });
  const thumbnail = new Blob([thumbnailBytes], { type: 'image/jpeg' });
  const audioBytes = Buffer.from('RIFF0000WAVEfmt ');
  const audio = new Blob([audioBytes], { type: 'audio/wav' });
  const opaque = new Blob([Buffer.from([6, 2, 6, 4, 3, 3])], { type: 'application/octet-stream' });
  const project = {
    id,
    type: 'rpg',
    schemaVersion: 1,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-04T00:00:00.000Z',
    metadata: { title: 'Mobile ficticio', description: 'Fixture de pruebas', system: '5e', theme: 'misterio', futureMetadataField: { keep: true } },
    content: {},
    futureProjectField: { nested: 'nao-descartar' }
  };
  await storage.put(project);
  const writingDocument = {
    version: 1,
    blocks: [
      { type: 'heading1', align: 'left', content: [{ type: 'text', text: 'Capitulo', marks: ['bold'] }] },
      { type: 'paragraph', align: 'left', content: [{ type: 'text', text: 'Link', marks: ['italic', 'underline'], href: 'https://example.invalid' }] },
      { type: 'unorderedList', align: 'left', content: [], items: [[{ type: 'text', text: 'Item', marks: [] }]] }
    ],
    opaque: { unknownDocument: { block: 'custom', payload: [1, 2] } }
  };
  const records = {
    writing: { schemaVersion: 2, chapters: [{ id: 'm-ch-1', title: 'Capitulo', position: 0, status: 'draft', document: writingDocument, futureChapterField: { keep: true } }], history: [{ id: 'm-snapshot', savedAt: '2026-01-02T00:00:00.000Z', chapters: [], unknownSnapshot: true }], futureWritingField: 'keep' },
    'quick-notes': { notes: [{ id: 'm-note', title: 'Nota', content: 'Pista', futureNote: true }] },
    'planner-goals': { goals: [{ id: 'm-goal', title: 'Meta', custom: 1 }], tasks: [{ id: 'm-task', goalId: 'm-goal', done: false }], wordGoal: 12000, genres: ['ficcao'], themes: ['memoria'], acts: [{ id: 'm-act', title: 'Ato', customAct: true }], plannedChapters: [{ id: 'm-plan', title: 'Plano', customPlan: true }] },
    characters: { characters: [{ id: 'm-char', name: 'Tess', characterType: 'pj', sheetSystem: 'dnd5e', sheets: { dnd5e: { abilities: { str: 12 }, inventory: ['relic'], spellbook: ['luz'], unknownSheetField: true }, customSystem: { rank: 4 } }, relationships: [{ targetId: 'other', kind: 'friend' }], futureCharacter: true }] },
    'world-magic': { entries: [{ id: 'm-place', title: 'Vale', category: 'Geografia & Fronteiras', description: 'Norte', tags: ['frio'], futureWorld: true }, { id: 'm-spell', title: 'Luz', category: 'Magias e habilidades', kind: 'spell', spellData: { id: 'm-spell', name: 'Luz', effect: 'Claridade', unknownSpell: 2 } }] },
    'aesthetic-board': { collections: [{ id: 'collection-1', name: 'Referencias', futureCollection: true }], images: [{ id: 'image-1', title: 'Imagem', assetId: 'asset-image', thumbnailAssetId: 'asset-thumb', mimeType: 'image/png', size: image.size, collectionId: 'collection-1', customImageField: true }], viewport: { x: 3, y: 5, scale: 1.1 } },
    'mind-map': { maps: [{ id: 'map-a', title: 'Mapa A', nodes: [{ id: 'a', text: 'A', type: 'note', x: 1, y: 2, color: '#112233' }, { id: 'a2', text: 'A2', type: 'place', x: 5, y: 6 }], connections: [{ id: 'edge-a', from: 'a', to: 'a2', label: 'relation', color: 'accent' }], view: { x: 3, y: 4, scale: 1 }, futureMapField: 'A' }, { id: 'map-b', title: 'Mapa B', nodes: [{ id: 'b', text: 'B', type: 'place', x: 9, y: 10 }], connections: [], view: { x: 11, y: 12, scale: 0.7 }, futureMapField: 'B' }, { id: 'map-c', title: 'Mapa C', nodes: [{ id: 'c', text: 'C', type: 'character', x: 13, y: 14 }, { id: 'c2', text: 'C2', type: 'place', x: 17, y: 18 }], connections: [{ id: 'edge-c', from: 'c', to: 'c2', label: 'relation C' }], view: { x: 15, y: 16, scale: 0.9 }, futureMapField: 'C' }] },
    'family-tree': { trees: [{ id: 'tree-a', name: 'Familia', members: [{ id: 'member-a', name: 'Tess', parentIds: [], futureMemberField: true }] }] },
    timeline: { events: [{ id: 'event-a', title: 'Evento', date: '2026', futureEventField: true }] },
    'audio-pad': { categories: [{ id: 'music', name: 'Musicas', position: 0 }], sets: [{ id: 'set-a', name: 'Conjunto', trackIds: ['track-a'] }], tracks: [{ id: 'track-a', name: 'Tema', categoryId: 'music', assetId: 'asset-audio', mimeType: 'audio/wav', size: audio.size, futureTrackField: true }] },
    'future-tool': { unknownEntity: [{ id: 'unknown-1', nested: { keep: true } }] },
    opaque: { schemaVersion: 1, files: [{ path: 'assets/opaque/extensions/mobile.bin', assetId: 'asset-opaque', name: 'mobile.bin', mimeType: opaque.type, size: opaque.size }] }
  };
  for (const [toolId, data] of Object.entries(records)) await storage.putToolData(id, toolId, data);
  await storage.updateToolDataWithAssets(id, 'aesthetic-board', existing => existing, { put: [
    { assetId: 'asset-image', name: 'imagem com espaco.png', mimeType: image.type, size: image.size, blob: image },
    { assetId: 'asset-thumb', name: 'miniatura.jpg', mimeType: thumbnail.type, size: thumbnail.size, blob: thumbnail }
  ] });
  await storage.updateToolDataWithAssets(id, 'audio-pad', existing => existing, { put: [
    { assetId: 'asset-audio', name: 'tema especial.wav', mimeType: audio.type, size: audio.size, blob: audio }
  ] });
  await storage.updateToolDataWithAssets(id, 'opaque', existing => existing, { put: [
    { assetId: 'asset-opaque', name: 'mobile.bin', mimeType: opaque.type, size: opaque.size, blob: opaque }
  ] });
  return {
    project,
    records,
    id,
    hashes: { image: digest(sharedImageBytes), thumbnail: digest(thumbnailBytes), audio: digest(audioBytes), opaque: digest(Buffer.from([6, 2, 6, 4, 3, 3])) }
  };
}

async function exportMobile(apis, projectId, outputPath) {
  sharedFile = undefined;
  await apis.exportScrybaProject(projectId);
  assert.ok(sharedFile, 'o exportador Mobile deve fornecer o pacote pelo compartilhamento de teste');
  await fs.promises.writeFile(outputPath, Buffer.from(await sharedFile.arrayBuffer()));
  return outputPath;
}

async function importDesktopArchive(archivePath, root, name) {
  const storageRoot = path.join(root, `${name}-storage`);
  const tempDirectory = path.join(root, `${name}-temp`);
  await Promise.all([
    fs.promises.mkdir(storageRoot, { recursive: true }),
    fs.promises.mkdir(tempDirectory, { recursive: true })
  ]);
  const session = await prepareImport({ sourcePath: archivePath, storageRoot, tempDirectory });
  assert.equal(session.success, true, session.error);
  session.storageRoot = storageRoot;
  const result = await extractAndImport(session, { storageRoot });
  return { result, storageRoot, session };
}

async function importMobile(apis, archivePath, intent) {
  const blob = new Blob([await fs.promises.readFile(archivePath)], { type: 'application/zip' });
  return apis.importScrybaPackage(blob, { intent });
}

async function cleanupMobileProject(storage, id) {
  if (id) await storage.delete(id).catch(() => {});
}

test('Desktop -> Mobile 2 preserva identidade, sidecar editorial, mapas, historico e bytes', async t => {
  const apis = await mobileApisPromise;
  const root = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'scryba-cross-dm-'));
  t.after(() => fs.promises.rm(root, { recursive: true, force: true }));
  const fixture = await createDesktopFixture(root);
  const originalArchive = path.join(root, 'desktop.scryba');
  await prepareProject({ projectData: fixture.project, outputPath: originalArchive });

  const imported = await importMobile(apis, originalArchive, 'copy');
  t.after(() => cleanupMobileProject(apis.storage, imported.project.id));
  assert.notEqual(imported.project.id, fixture.project.id);
  assert.equal(imported.project.sourceDesktopId, fixture.project.id);
  assert.equal(imported.project.importIdentity, 'copy');
  assert.deepEqual(imported.project.sourceDesktopProject.futureTopLevel, fixture.project.futureTopLevel);

  const secondCopy = await importMobile(apis, originalArchive, 'copy');
  assert.equal(secondCopy.project.id, imported.project.id);
  assert.equal(secondCopy.idempotent, true);
  assert.equal(secondCopy.project.sourceDesktopId, imported.project.sourceDesktopId);

  const writing = (await apis.storage.getToolData(imported.project.id, 'writing')).data;
  assert.deepEqual(writing.chapters[0].document.opaque, { futureBlock: { payload: [1, 2, 3] } });
  assert.deepEqual(writing.chapters[0].futureChapterField, { preserveAfterEdit: true });
  assert.equal(writing.history[0].futureSnapshotField, 'keep');
  assert.equal(writing.futureWritingField, 'keep');
  const maps = (await apis.storage.getToolData(imported.project.id, 'mind-map')).data.maps;
  assert.deepEqual(maps.map(map => map.id), ['map-1', 'map-2']);

  const opaque = (await apis.storage.getToolData(imported.project.id, 'opaque')).data.files;
  const opaqueAsset = await apis.storage.getToolAsset(imported.project.id, 'opaque', opaque[0].assetId);
  assert.equal(digest(Buffer.from(await opaqueAsset.blob.arrayBuffer())), fixture.hashes.opaque);
  const audio = (await apis.storage.getToolData(imported.project.id, 'audio-pad')).data.tracks[0];
  const audioAsset = await apis.storage.getToolAsset(imported.project.id, 'audio-pad', audio.assetId);
  assert.equal(digest(Buffer.from(await audioAsset.blob.arrayBuffer())), fixture.hashes.audio);

  const edited = structuredClone(writing.chapters);
  edited[0].document.blocks[0].content[0].text = 'Texto editado no Mobile';
  await apis.saveChapters(imported.project.id, { chapters: edited });
  const afterEdit = (await apis.storage.getToolData(imported.project.id, 'writing')).data;
  assert.deepEqual(afterEdit.chapters[0].document.opaque, writing.chapters[0].document.opaque);
  assert.deepEqual(afterEdit.chapters[0].futureChapterField, writing.chapters[0].futureChapterField);

  const mobileArchive = path.join(root, 'mobile-after-edit.scryba');
  await exportMobile(apis, imported.project.id, mobileArchive);
  const files = await readArchive(mobileArchive);
  const exportedProject = JSON.parse(files.get('project/project.json').toString('utf8'));
  assert.deepEqual(exportedProject.mobileData.tools.writing.chapters[0].document.opaque, writing.chapters[0].document.opaque);
  assert.ok(files.has('history/2026-01-02T03-04-05-000Z.json'));
  assert.equal(digest(files.get('history/2026-01-02T03-04-05-000Z.json')), digest(Buffer.from(JSON.stringify({ id: fixture.project.id, revisionOnlyField: { keep: true } }))));
  assert.equal(digest(files.get('assets/opaque/extensions/future.bin')), fixture.hashes.opaque);
  assert.ok([...files.keys()].some(file => file.startsWith('assets/audio/')));
});

test('Mobile 2 -> Desktop preserva dados por ferramenta, entidades e recursos binarios', async t => {
  const apis = await mobileApisPromise;
  const root = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'scryba-cross-md-'));
  t.after(() => fs.promises.rm(root, { recursive: true, force: true }));
  const fixture = await createMobileFixture(apis.storage);
  t.after(() => cleanupMobileProject(apis.storage, fixture.id));
  const mobileArchive = await exportMobile(apis, fixture.id, path.join(root, 'mobile.scryba'));
  const desktop = await importDesktopArchive(mobileArchive, root, 'mobile-to-desktop');
  t.after(() => fs.promises.rm(desktop.session.root, { recursive: true, force: true }));
  const project = structuredClone(desktop.result.project);

  assert.equal(project.id, fixture.id);
  const mismatches = [];
  const projectExtensions = project.mobileData.mobileProjectExtensions;
  collectDifference(mismatches, 'unknown project-level field', projectExtensions.project.futureProjectField, fixture.project.futureProjectField);
  collectDifference(mismatches, 'unknown metadata field', projectExtensions.metadata.futureMetadataField, fixture.project.metadata.futureMetadataField);
  collectDifference(mismatches, 'Mobile content object', projectExtensions.content, fixture.project.content);
  assert.deepEqual(project.mobileData.tools['mind-map'].maps.map(map => map.id), ['map-a', 'map-b', 'map-c']);
  assert.deepEqual(project.mobileData.tools['future-tool'], fixture.records['future-tool']);
  assert.deepEqual(project.mobileData.tools.writing.chapters[0].document.opaque, fixture.records.writing.chapters[0].document.opaque);
  assert.deepEqual(project.mobileData.tools.characters.characters[0].sheets, fixture.records.characters.characters[0].sheets);
  assert.deepEqual(project.mobileData.tools['planner-goals'].plannedChapters, fixture.records['planner-goals'].plannedChapters);
  assert.deepEqual(project.mobileData.tools['family-tree'].trees, fixture.records['family-tree'].trees);
  assert.deepEqual(project.mobileData.tools.timeline.events, fixture.records.timeline.events);

  project.title = 'Mobile ficticio editado no Desktop';
  project.updatedAt = new Date(Date.parse(project.mobileData.exportedAt) + 60_000).toISOString();
  project.chapters = project.chapters.map(chapter => chapter.id === 'm-ch-1'
    ? { ...chapter, content: '<p>Texto editado no Desktop</p>' }
    : chapter);
  const archiveAgain = path.join(root, 'desktop-again.scryba');
  await prepareProject({ projectData: project, outputPath: archiveAgain });
  const files = await readArchive(archiveAgain);
  assert.equal(digest(files.get('assets/opaque/extensions/mobile.bin')), fixture.hashes.opaque);
  assert.ok([...files.values()].some(bytes => digest(bytes) === fixture.hashes.image));
  assert.ok([...files.values()].some(bytes => digest(bytes) === fixture.hashes.thumbnail));
  assert.ok([...files.values()].some(bytes => digest(bytes) === fixture.hashes.audio));
  assert.deepEqual(mismatches, [], `dados do projeto Mobile ausentes no Desktop: ${JSON.stringify(mismatches)}`);
});

test('Desktop -> Mobile 2 -> Desktop preserva dados de origem e identidade compartilhada', async t => {
  const apis = await mobileApisPromise;
  const root = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'scryba-cross-dmd-'));
  t.after(() => fs.promises.rm(root, { recursive: true, force: true }));
  const fixture = await createDesktopFixture(root, 'desktop-roundtrip-id');
  const firstArchive = path.join(root, 'desktop-first.scryba');
  await prepareProject({ projectData: fixture.project, outputPath: firstArchive });
  const mobileProject = await importMobile(apis, firstArchive, 'preserve');
  t.after(() => cleanupMobileProject(apis.storage, mobileProject.project.id));
  const mobileArchive = await exportMobile(apis, mobileProject.project.id, path.join(root, 'mobile-middle.scryba'));
  const desktop = await importDesktopArchive(mobileArchive, root, 'roundtrip');
  t.after(() => fs.promises.rm(desktop.session.root, { recursive: true, force: true }));

  assert.equal(desktop.result.project.id, fixture.project.id);
  assert.equal(desktop.result.project.mobileData.sourceProject.id, fixture.project.id);
  assert.deepEqual(desktop.result.project.mobileData.sourceProject.futureTopLevel, fixture.project.futureTopLevel);
  assert.equal(desktop.result.project.mobileData.tools.writing.chapters[0].document.opaque.futureBlock.payload[2], 3);
  assert.deepEqual(desktop.result.project.mobileData.tools['mind-map'].maps.map(map => map.id), ['map-1', 'map-2']);
  assert.ok(fs.existsSync(path.join(desktop.result.project.folderPath, 'assets', 'opaque', 'extensions', 'future.bin')));
  assert.equal(digest(await fs.promises.readFile(path.join(desktop.result.project.folderPath, 'assets', 'opaque', 'extensions', 'future.bin'))), fixture.hashes.opaque);
  const historyPath = path.join(desktop.result.project.folderPath, '.scryba-history', '2026-01-02T03-04-05-000Z.json');
  assert.ok(fs.existsSync(historyPath));
  assert.deepEqual(JSON.parse(await fs.promises.readFile(historyPath, 'utf8')), { id: fixture.project.id, revisionOnlyField: { keep: true } });
});

test('Mobile 2 -> Desktop -> Mobile 2 preserva sidecars, varios mapas e identidade', async t => {
  const apis = await mobileApisPromise;
  const root = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'scryba-cross-mdm-'));
  t.after(() => fs.promises.rm(root, { recursive: true, force: true }));
  const fixture = await createMobileFixture(apis.storage);
  t.after(() => cleanupMobileProject(apis.storage, fixture.id));
  const mobileArchive = await exportMobile(apis, fixture.id, path.join(root, 'mobile-first.scryba'));
  const desktop = await importDesktopArchive(mobileArchive, root, 'mobile-desktop-mobile');
  t.after(() => fs.promises.rm(desktop.session.root, { recursive: true, force: true }));
  desktop.result.project.title = 'Mobile ficticio editado no Desktop';
  desktop.result.project.updatedAt = new Date(Date.parse(desktop.result.project.updatedAt) + 60_000).toISOString();
  desktop.result.project.chapters[0].content = '<p>Texto editado no Desktop</p>';
  const desktopArchive = path.join(root, 'desktop-middle.scryba');
  await prepareProject({ projectData: desktop.result.project, outputPath: desktopArchive });

  const finalMobile = await importMobile(apis, desktopArchive, 'preserve');
  t.after(() => cleanupMobileProject(apis.storage, finalMobile.project.id));
  assert.equal(finalMobile.project.importIdentity, 'preserve');
  assert.equal(finalMobile.project.sourceDesktopId, fixture.id);
  assert.equal(finalMobile.project.metadata.title, 'Mobile ficticio editado no Desktop');
  const mismatches = [];
  const writing = (await apis.storage.getToolData(finalMobile.project.id, 'writing')).data;
  collectDifference(mismatches, 'unknown project-level field', finalMobile.project.futureProjectField, fixture.project.futureProjectField);
  collectDifference(mismatches, 'unknown metadata field', finalMobile.project.metadata.futureMetadataField, fixture.project.metadata.futureMetadataField);
  collectDifference(mismatches, 'writing.chapters[0].document.opaque', writing.chapters[0].document.opaque, fixture.records.writing.chapters[0].document.opaque);
  collectDifference(mismatches, 'writing.futureWritingField', writing.futureWritingField, fixture.records.writing.futureWritingField);
  collectDifference(mismatches, 'writing.history', writing.history, fixture.records.writing.history);
  collectDifference(mismatches, 'writing.chapters[0].futureChapterField', writing.chapters[0].futureChapterField, fixture.records.writing.chapters[0].futureChapterField);
  const archivedWriting = finalMobile.project.sourceDesktopProject?.mobileData?.tools?.writing;
  collectDifference(mismatches, 'archived source document opaque', archivedWriting?.chapters?.[0]?.document?.opaque, fixture.records.writing.chapters[0].document.opaque);
  collectDifference(mismatches, 'archived source writing extension', archivedWriting?.futureWritingField, fixture.records.writing.futureWritingField);
  collectDifference(mismatches, 'archived source writing history', archivedWriting?.history, fixture.records.writing.history);
  const archivedMaps = finalMobile.project.sourceDesktopProject?.mobileData?.tools?.['mind-map']?.maps || [];
  collectDifference(mismatches, 'archived source map IDs', archivedMaps.map(map => map.id), ['map-a', 'map-b', 'map-c']);
  collectDifference(mismatches, 'archived source map extension fields', archivedMaps.map(map => map.futureMapField), ['A', 'B', 'C']);
  const mindMaps = (await apis.storage.getToolData(finalMobile.project.id, 'mind-map')).data.maps;
  collectDifference(mismatches, 'mind-map map identifiers', mindMaps.map(map => map.id), ['map-a', 'map-b', 'map-c']);
  collectDifference(mismatches, 'mind-map unknown fields', mindMaps.map(map => map.futureMapField), ['A', 'B', 'C']);
  collectDifference(mismatches, 'mind-map first-map unknown field', mindMaps.find(map => map.id === 'map-a')?.futureMapField, 'A');
  collectDifference(mismatches, 'future-tool data', (await apis.storage.getToolData(finalMobile.project.id, 'future-tool')).data, fixture.records['future-tool']);
  collectDifference(mismatches, 'character RPG sheets', (await apis.storage.getToolData(finalMobile.project.id, 'characters')).data.characters[0].sheets, fixture.records.characters.characters[0].sheets);
  const planned = (await apis.storage.getToolData(finalMobile.project.id, 'planner-goals')).data.plannedChapters[0];
  collectDifference(mismatches, 'planner entity identity and unknown field', { id: planned.id, customPlan: planned.customPlan }, { id: 'm-plan', customPlan: true });
  const familyMember = (await apis.storage.getToolData(finalMobile.project.id, 'family-tree')).data.trees[0].members[0];
  collectDifference(mismatches, 'family relationships and unknown member field', { id: familyMember.id, parentIds: familyMember.parentIds, futureMemberField: familyMember.futureMemberField }, { id: 'member-a', parentIds: [], futureMemberField: true });
  const event = (await apis.storage.getToolData(finalMobile.project.id, 'timeline')).data.events[0];
  collectDifference(mismatches, 'timeline identity and unknown field', { id: event.id, title: event.title, date: event.date, futureEventField: event.futureEventField }, { id: 'event-a', title: 'Evento', date: '2026', futureEventField: true });
  const audio = (await apis.storage.getToolData(finalMobile.project.id, 'audio-pad')).data.tracks[0];
  const audioAsset = await apis.storage.getToolAsset(finalMobile.project.id, 'audio-pad', audio.assetId);
  collectDifference(mismatches, 'audio bytes SHA-256', digest(Buffer.from(await audioAsset.blob.arrayBuffer())), fixture.hashes.audio);
  const image = (await apis.storage.getToolData(finalMobile.project.id, 'aesthetic-board')).data.images[0];
  const imageAsset = await apis.storage.getToolAsset(finalMobile.project.id, 'aesthetic-board', image.assetId);
  const thumbnailAsset = await apis.storage.getToolAsset(finalMobile.project.id, 'aesthetic-board', image.thumbnailAssetId);
  collectDifference(mismatches, 'image bytes SHA-256', digest(Buffer.from(await imageAsset.blob.arrayBuffer())), fixture.hashes.image);
  collectDifference(mismatches, 'thumbnail bytes SHA-256', digest(Buffer.from(await thumbnailAsset.blob.arrayBuffer())), fixture.hashes.thumbnail);
  const writingConflicts = writing.transferConflicts || [];
  assert.ok(writingConflicts.some(conflict => conflict.type === 'array-value-conflict' && conflict.path.includes('document.blocks')), 'edição concorrente do documento deve ser registrada como conflito com as duas versões preservadas');
  assert.deepEqual(mismatches, [], `dados divergentes no retorno ao Mobile: ${JSON.stringify(mismatches)}`);

  const repeatArchive = path.join(root, 'mobile-repeat.scryba');
  await exportMobile(apis, finalMobile.project.id, repeatArchive);
  const repeatedDesktop = await importDesktopArchive(repeatArchive, root, 'mobile-repeat');
  t.after(() => fs.promises.rm(repeatedDesktop.session.root, { recursive: true, force: true }));
  const repeatedPackage = path.join(root, 'desktop-repeat.scryba');
  await prepareProject({ projectData: repeatedDesktop.result.project, outputPath: repeatedPackage });
  const repeatedMobile = await importMobile(apis, repeatedPackage, 'preserve');
  t.after(() => cleanupMobileProject(apis.storage, repeatedMobile.project.id));
  const repeatedMaps = (await apis.storage.getToolData(repeatedMobile.project.id, 'mind-map')).data.maps;
  assert.deepEqual(repeatedMaps.map(map => map.id), ['map-a', 'map-b', 'map-c']);
  assert.deepEqual(repeatedMaps.map(map => map.futureMapField), ['A', 'B', 'C']);
  const repeatedWriting = (await apis.storage.getToolData(repeatedMobile.project.id, 'writing')).data;
  assert.deepEqual(repeatedWriting.chapters[0].document.opaque, fixture.records.writing.chapters[0].document.opaque);
  assert.deepEqual(repeatedWriting.history, fixture.records.writing.history);
});

test('Desktop -> Mobile converte formatacao HTML e reexporta a fonte HTML desconhecida', async t => {
  const apis = await mobileApisPromise;
  const root = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'scryba-cross-html-'));
  t.after(() => fs.promises.rm(root, { recursive: true, force: true }));
  const fixture = await createDesktopFixture(root, 'desktop-rich-html');
  delete fixture.project.mobileData.tools.writing;
  const archive = path.join(root, 'rich-html.scryba');
  await prepareProject({ projectData: fixture.project, outputPath: archive });
  const imported = await importMobile(apis, archive, 'copy');
  t.after(() => cleanupMobileProject(apis.storage, imported.project.id));

  const writing = (await apis.storage.getToolData(imported.project.id, 'writing')).data;
  const chapter = writing.chapters.find(item => item.id === 'chapter-1');
  const blockTypes = chapter.document.blocks.map(block => block.type);
  assert.ok(blockTypes.includes('heading1'));
  assert.ok(blockTypes.includes('orderedList'));
  assert.ok(blockTypes.includes('unorderedList'));
  const marks = chapter.document.blocks.flatMap(block => block.content || []).flatMap(node => node.marks || []);
  assert.ok(marks.includes('bold'));
  assert.ok(marks.includes('italic'));
  assert.ok(marks.includes('underline'));
  assert.ok(chapter.document.blocks.flatMap(block => block.content || []).some(node => node.type === 'image' && node.src.startsWith('data:image/png;base64,')));
  assert.equal(chapter.customChapterField.keep, true);

  const exported = path.join(root, 'rich-html-after-mobile.scryba');
  await exportMobile(apis, imported.project.id, exported);
  const files = await readArchive(exported);
  const project = JSON.parse(files.get('project/project.json').toString('utf8'));
  const exportedChapter = project.chapters.find(item => item.id === 'chapter-1');
  assert.ok(exportedChapter.sourceContent.includes('<custom-block data-future="preserve">'));
});

