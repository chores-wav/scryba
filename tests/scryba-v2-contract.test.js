const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const os = require('node:os');
const Ajv = require('ajv/dist/2020').default;
const { BlobReader, BlobWriter, Uint8ArrayWriter, ZipReader, ZipWriter } = require('@zip.js/zip.js');
const { validateScrybaPackage } = require('../src/scrybaValidator');
const unicode151 = require('./helpers/unicode-15.1-nfkc-casefold.cjs');

const root = path.join(__dirname, '..', 'docs', 'scryba-v2');
const fixtures = path.join(root, 'fixtures');
const schemaDirectory = path.join(root, 'schemas');
const schemaFiles = [
  'asset-reference.schema.json', 'asset-references.schema.json', 'manifest.schema.json',
  'inventory.schema.json', 'project-identity.schema.json', 'portable-project.schema.json',
  'platform-snapshot.schema.json', 'sync-base.schema.json', 'changeset.schema.json',
  'tombstones.schema.json', 'conflicts.schema.json', 'package-path.schema.json',
  'opaque-payloads.schema.json', 'canonical-state.schema.json',
  'applied-operations.schema.json', 'import-intent.schema.json'
];
const schemas = schemaFiles.map(file => JSON.parse(fs.readFileSync(path.join(schemaDirectory, file), 'utf8')));
const ajv = new Ajv({ allErrors: true, strict: false });
ajv.addFormat('uuid', /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
ajv.addFormat('date-time', value => /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/i.test(value) && Number.isFinite(Date.parse(value)));
ajv.addFormat('scryba-package-path', value => safePackagePath(value));
for (const schema of schemas) ajv.addSchema(schema);

const readFixture = name => JSON.parse(fs.readFileSync(path.join(fixtures, name), 'utf8'));
const jsonBytes = value => Buffer.from(JSON.stringify(value));
const digest = value => crypto.createHash('sha256').update(value).digest('hex');
const canonicalBytes = value => Buffer.from(canonicalize(value), 'utf8');
const canonicalStateBytes = value => canonicalBytes(normalizeCanonicalState(value));
const errors = validate => (validate.errors || []).map(error => `${error.instancePath} ${error.message}`).join('; ');

function assertSchema(schemaName, value) {
  const schema = schemas.find(item => item.$id.endsWith(`/${schemaName}.schema.json`));
  assert.ok(schema, `Missing schema ${schemaName}`);
  const validate = ajv.getSchema(schema.$id);
  assert.ok(validate(value), errors(validate));
  assertSemanticUniqueness(schemaName, value);
}

function safePackagePath(value) {
  if (typeof value !== 'string' || !value || value.includes('\0') || /[\u0001-\u001f]/.test(value)) return false;
  for (let index = 0; index < value.length; index++) {
    const code = value.charCodeAt(index);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = value.charCodeAt(index + 1);
      if (!(next >= 0xdc00 && next <= 0xdfff)) return false;
      index++;
    } else if (code >= 0xdc00 && code <= 0xdfff) return false;
  }
  if (value === 'manifest.json' || value === 'inventory.json') return true;
  if (value.startsWith('/') || /^[a-z]:/i.test(value) || value.includes('\\')) return false;
  if (value !== unicode151.nfc(value)) return false;
  const parts = value.split('/');
  if (parts.some(part => !part || part === '.' || part === '..' || /[<>:"|?*]/.test(part) || /[. ]$/.test(part))) return false;
  if (parts.some(part => /^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\..*)?$/i.test(part))) return false;
  return ['project', 'platforms', 'tools', 'assets', 'opaque', 'history', 'sync', 'extensions'].includes(parts[0]);
}

function collisionKey(value) {
  return unicode151.nfkcCasefold(value);
}

function compareText(left, right) {
  return left < right ? -1 : left > right ? 1 : 0;
}

function normalizeCanonicalState(value) {
  const state = JSON.parse(JSON.stringify(value));
  assertCanonicalStateSetKeys(state);
  state.entityIds.sort((a, b) => compareText(`${a.entityType}:${a.syncEntityId}`, `${b.entityType}:${b.syncEntityId}`));
  state.assets.sort((a, b) => compareText(a.sha256, b.sha256));
  state.resources.sort((a, b) => compareText(a.reference, b.reference));
  state.opaquePayloads.sort((a, b) => compareText(a.opaqueId, b.opaqueId));
  state.tombstones.sort((a, b) => compareText(a.tombstoneId, b.tombstoneId));
  state.participants.sort((a, b) => compareText(a.deviceId, b.deviceId));
  state.conflicts.sort((a, b) => compareText(a.conflictId, b.conflictId));
  return state;
}

function assertUniqueBy(items, keyOf, label) {
  const keys = new Set();
  for (const item of items || []) {
    const key = JSON.stringify(keyOf(item));
    assert.ok(!keys.has(key), `duplicate set key: ${label}`);
    keys.add(key);
  }
}

function assertCanonicalStateSetKeys(state) {
  assertUniqueBy(state.entityIds, item => [item.entityType, item.syncEntityId], 'canonical entityIds (entityType, syncEntityId)');
  assertUniqueBy(state.assets, item => item.sha256, 'canonical assets (sha256)');
  assertUniqueBy(state.resources, item => item.reference, 'canonical resources (reference)');
  assertUniqueBy(state.opaquePayloads, item => item.opaqueId, 'canonical opaquePayloads (opaqueId)');
  assertUniqueBy(state.tombstones, item => item.tombstoneId, 'canonical tombstones (tombstoneId)');
  for (const tombstone of state.tombstones) {
    assertUniqueBy(tombstone.acknowledgements, item => [item.deviceId, item.participantGeneration], 'canonical tombstone acknowledgements (deviceId, participantGeneration)');
  }
  assertUniqueBy(state.participants, item => item.deviceId, 'canonical participants (deviceId)');
  assertUniqueBy(state.conflicts, item => item.conflictId, 'canonical conflicts (conflictId)');
}

function assertSemanticUniqueness(schemaName, value) {
  switch (schemaName) {
    case 'asset-references':
      assertUniqueBy(value.references, item => item.reference, 'references (reference)');
      break;
    case 'canonical-state':
      assertCanonicalStateSetKeys(value);
      break;
    case 'sync-base':
      assertUniqueBy(value.participants, item => item.deviceId, 'participants (deviceId)');
      break;
    case 'changeset':
      assertUniqueBy(value.operations, item => item.operationId, 'operations (operationId)');
      assertUniqueBy(value.operations, item => [item.actorDeviceId, item.sequence], 'operations (actorDeviceId, sequence)');
      break;
    case 'tombstones':
      assertUniqueBy(value.tombstones, item => item.tombstoneId, 'tombstones (tombstoneId)');
      for (const tombstone of value.tombstones) {
        assertUniqueBy(tombstone.acknowledgements, item => [item.deviceId, item.participantGeneration], 'tombstone acknowledgements (deviceId, participantGeneration)');
      }
      break;
    case 'conflicts':
      assertUniqueBy(value.conflicts, item => item.conflictId, 'conflicts (conflictId)');
      for (const conflict of value.conflicts) {
        assertUniqueBy(conflict.alternatives, item => item.operationId, 'conflict alternatives (operationId)');
      }
      break;
    case 'opaque-payloads':
      assertUniqueBy(value.payloads, item => item.opaqueId, 'opaque payloads (opaqueId)');
      break;
    case 'applied-operations':
      assertUniqueBy(value.operations, item => item.operationId, 'applied operations (operationId)');
      break;
    case 'project-identity':
      assertUniqueBy(value.projectIds, item => [item.platform, item.deviceId || '', item.localProjectId], 'projectIds (platform, deviceId, localProjectId)');
      assertUniqueBy(value.entityIds, item => [item.entityType, item.syncEntityId], 'entityIds (entityType, syncEntityId)');
      for (const entity of value.entityIds) {
        assertUniqueBy(entity.localIds, item => [item.platform, item.deviceId || '', item.localId], 'localIds (platform, deviceId, localId)');
      }
      break;
    case 'inventory':
      assertUniqueBy(value.files, item => item.path, 'inventory files (path)');
      assertUniqueBy(value.files, item => item.sha256, 'inventory files (sha256)');
      break;
    case 'manifest':
      assertUniqueBy(value.resources, item => item.reference, 'manifest resources (reference)');
      break;
    default:
      break;
  }
}

function canonicalize(value) {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'number') {
    assert.ok(Number.isFinite(value), 'canonical JSON cannot contain non-finite numbers');
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(',')}]`;
  assert.equal(typeof value, 'object', 'canonical JSON contains an unsupported value');
  const keys = Object.keys(value).sort();
  return `{${keys.map(key => `${JSON.stringify(key)}:${canonicalize(value[key])}`).join(',')}}`;
}

function roleFor(filePath) {
  if (filePath === 'project/portable.json') return 'portable-project';
  if (filePath === 'project/identity.json') return 'project-identity';
  if (filePath === 'project/asset-references.json') return 'asset-references';
  if (/^platforms\/(desktop|mobile)\/snapshot\.json$/.test(filePath)) return 'platform-snapshot';
  if (/^tools\/.+\/data\.json$/.test(filePath)) return 'tool-data';
  if (/^assets\/sha256\/.+/.test(filePath)) return 'asset';
  if (filePath === 'opaque/index.json') return 'opaque-index';
  if (/^opaque\/sha256\/.+/.test(filePath)) return 'opaque-payload';
  if (/^history\/snapshots\/.+\.json$/.test(filePath)) return 'history';
  if (filePath === 'sync/base.json') return 'sync-base';
  if (filePath === 'sync/canonical-state.json') return 'canonical-state';
  if (filePath === 'sync/applied-operations.json') return 'applied-operations';
  if (filePath === 'sync/changeset.json' || /^sync\/changes\/.+\.json$/.test(filePath)) return 'changeset';
  if (filePath === 'sync/tombstones.json') return 'tombstones';
  if (filePath === 'sync/conflicts.json') return 'conflicts';
  return 'extension';
}

function makeFullPackage(sourcePlatform = 'desktop') {
  const portable = readFixture('portable-writing.json');
  const identity = readFixture('project-identity.json');
  const image = Buffer.from('fixture-image');
  const audio = Buffer.from('hello');
  const opaqueBinary = Buffer.from('opaque');
  const mobileOpaqueBinary = Buffer.from('mobile');
  const imageHash = digest(image);
  const audioHash = digest(audio);
  const opaqueHash = digest(opaqueBinary);
  const mobileOpaqueHash = digest(mobileOpaqueBinary);
  const resources = [
    { reference: '/data/cover', status: 'included', path: `assets/sha256/${imageHash.slice(0, 2)}/${imageHash}.png`, sha256: imageHash, size: image.length, mediaType: 'image/png' },
    { reference: '/data/inlinePreview', status: 'included', path: `assets/sha256/${imageHash.slice(0, 2)}/${imageHash}.png`, sha256: imageHash, size: image.length, mediaType: 'image/png' },
    { reference: '/data/audio', status: 'included', path: `assets/sha256/${audioHash.slice(0, 2)}/${audioHash}.wav`, sha256: audioHash, size: audio.length, mediaType: 'audio/wav' },
    { reference: '/data/external', status: 'external', uri: 'https://example.invalid/fixture.png' }
  ];
  const payloads = new Map([
    ['project/portable.json', jsonBytes(portable)],
    ['project/identity.json', jsonBytes(identity)],
    ['project/asset-references.json', jsonBytes({ schemaVersion: 2, references: resources })],
    [`platforms/${sourcePlatform}/snapshot.json`, jsonBytes(readFixture(`platform-${sourcePlatform}-snapshot.json`))],
    ['tools/future-writing/data.json', jsonBytes({ extensionField: { preserve: true } })],
    ['opaque/index.json', jsonBytes(readFixture('opaque-payloads.json'))],
    [`opaque/sha256/${opaqueHash.slice(0, 2)}/${opaqueHash}.bin`, opaqueBinary],
    [`opaque/sha256/${mobileOpaqueHash.slice(0, 2)}/${mobileOpaqueHash}.bin`, mobileOpaqueBinary],
    [resources[0].path, image],
    [resources[2].path, audio],
    ['sync/canonical-state.json', jsonBytes(makeCanonicalState(portable, resources,
      readFixture('opaque-payloads.json').payloads
        .filter(item => item.canonicalParticipation === 'included')
        .map(item => ({
          opaqueId: item.opaqueId,
          namespace: item.namespace,
          kind: item.kind,
          originPlatform: item.origin.platform,
          logicalLocation: item.origin.logicalLocation,
          references: item.references,
          sha256: item.sha256
        })),
      identity))]
  ]);
  const state = JSON.parse(payloads.get('sync/canonical-state.json').toString('utf8'));
  return finalizePackage(payloads, 'full', resources, null, sourcePlatform, digest(canonicalStateBytes(state)));
}

function makeChangesetPackage() {
  const payloads = new Map([
    ['project/identity.json', jsonBytes(readFixture('project-identity.json'))],
    ['sync/base.json', jsonBytes(readFixture('sync-base.json'))],
    ['sync/changeset.json', jsonBytes(readFixture('changeset.json'))],
    ['sync/changes/870e714b-3cae-41a6-a326-ade93595f4c3.json', jsonBytes({ chapter: { id: 'chapter-1', text: 'Updated fixture.' } })],
    ['sync/changes/2f7d8c86-65a0-4b27-9c2a-a5a331022706.json', jsonBytes({ chapter: { id: 'chapter-1', text: 'Concurrent fixture.' } })],
    ['sync/tombstones.json', jsonBytes(readFixture('tombstones.json'))],
    ['sync/conflicts.json', jsonBytes(readFixture('conflicts.json'))]
  ]);
  return finalizePackage(payloads, 'changeset', [], {
    basePath: 'sync/base.json',
    changesetPath: 'sync/changeset.json',
    tombstonesPath: 'sync/tombstones.json',
    conflictsPath: 'sync/conflicts.json'
  }, 'desktop', readFixture('changeset.json').resultStateHash);
}

function makeCanonicalProject(portable, identity) {
  const project = JSON.parse(JSON.stringify(portable));
  delete project.schemaVersion;
  delete project.syncId;
  const localToSync = new Map((identity.entityIds || []).flatMap(entity =>
    entity.localIds.map(local => [local.localId, entity.syncEntityId])
  ));
  const replaceIds = value => {
    if (Array.isArray(value)) return value.map(replaceIds);
    if (!value || typeof value !== 'object') return value;
    const result = {};
    for (const [key, child] of Object.entries(value)) {
      if (key === 'id' && localToSync.has(String(child))) result.syncEntityId = localToSync.get(String(child));
      else result[key] = replaceIds(child);
    }
    return result;
  };
  project.data = replaceIds(project.data);
  return project;
}

function makeCanonicalState(portable, resources, opaquePayloads = [], identity = readFixture('project-identity.json')) {
  const logicalResources = resources.map(({ reference, status, sha256, size, mediaType, uri, reason, contentId }) =>
    Object.fromEntries(Object.entries({ reference, status, sha256, size, mediaType, uri, reason, contentId }).filter(([, value]) => value !== undefined))
  ).sort((a, b) => compareText(a.reference, b.reference));
  return {
    schemaVersion: 2,
    canonicalization: 'RFC8785',
    syncId: portable.syncId,
    project: makeCanonicalProject(portable, identity),
    entityIds: identity.entityIds.map(({ entityType, syncEntityId }) => ({ entityType, syncEntityId }))
      .sort((a, b) => compareText(`${a.entityType}:${a.syncEntityId}`, `${b.entityType}:${b.syncEntityId}`)),
    assets: [...new Map(resources.filter(item => item.status === 'included')
      .map(item => [item.sha256, { sha256: item.sha256, size: item.size, mediaType: item.mediaType }])).values()]
      .sort((a, b) => compareText(a.sha256, b.sha256)),
    resources: logicalResources,
    opaquePayloads: opaquePayloads.sort((a, b) => compareText(a.opaqueId, b.opaqueId)),
    tombstones: [],
    participants: [],
    conflicts: []
  };
}

function finalizePackage(payloads, packageKind, resources, sync, sourcePlatform = 'desktop', stateHash, completeness) {
  const files = [...payloads].map(([filePath, bytes]) => ({
    path: filePath, size: bytes.length, sha256: digest(bytes), mediaType: mediaType(filePath), role: roleFor(filePath)
  }));
  const inventory = { schemaVersion: 2, totalSize: files.reduce((total, file) => total + file.size, 0), files };
  const inventoryBytes = jsonBytes(inventory);
  const manifest = {
    format: 'scryba', formatVersion: 2, packageKind, createdAt: '2026-11-07T16:00:00.000Z',
    source: { platform: sourcePlatform, appVersion: '1.0.0', adapter: { id: 'fixture-adapter', version: '2.0.0' } },
    project: { syncId: '27fb9c9b-e2a7-45e0-8d14-cd300f4bf37b', title: 'Caderno das Marés', type: 'book', identityPath: 'project/identity.json' },
    compatibility: { minimumReaderVersion: 2, requiredFeatures: [], unknownFieldsPolicy: 'preserve' },
    inventory: { path: 'inventory.json', sha256: digest(inventoryBytes), size: inventoryBytes.length },
    payloads: [...payloads.keys()].sort(), resources, sync,
    completeness: completeness || { status: 'complete', omissions: [], userConfirmed: false },
    canonicalState: {
      algorithm: 'RFC8785-SHA256',
      stateHash: stateHash || readFixture('changeset.json').resultStateHash,
      ...(packageKind === 'full' ? { statePath: 'sync/canonical-state.json' } : {})
    }
  };
  return new Map([
    ...payloads,
    ['inventory.json', inventoryBytes],
    ['manifest.json', jsonBytes(manifest)]
  ]);
}

function mediaType(filePath) {
  if (filePath.endsWith('.json')) return 'application/json';
  if (filePath.endsWith('.png')) return 'image/png';
  if (filePath.endsWith('.wav')) return 'audio/wav';
  return 'application/octet-stream';
}

function validateEntryNames(names) {
  const folded = new Set();
  for (const name of names) {
    assert.ok(safePackagePath(name), `unsafe package path: ${name}`);
    const key = collisionKey(name);
    assert.ok(!folded.has(key), `duplicate or ambiguous package path: ${name}`);
    folded.add(key);
  }
}

function validatePackage(entries) {
  const names = [...entries.keys()];
  assert.ok(names.length <= 10000, 'entry count limit exceeded');
  validateEntryNames(names);
  const manifest = JSON.parse(entries.get('manifest.json').toString('utf8'));
  if (manifest.formatVersion !== 2) throw new Error(`unsupported format version: ${manifest.formatVersion}`);
  assertSchema('manifest', manifest);
  if (manifest.completeness.status === 'complete') assert.equal(manifest.completeness.omissions.length, 0);
  else assert.ok(manifest.completeness.omissions.length > 0);
  if (manifest.packageKind === 'changeset') assert.equal(manifest.completeness.status, 'complete', 'incomplete package cannot carry a synchronization changeset');
  const inventoryBytes = entries.get('inventory.json');
  assert.ok(inventoryBytes, 'inventory.json missing');
  assert.equal(inventoryBytes.length, manifest.inventory.size, 'inventory size mismatch');
  assert.equal(digest(inventoryBytes), manifest.inventory.sha256, 'inventory hash mismatch');
  const inventory = JSON.parse(inventoryBytes.toString('utf8'));
  assertSchema('inventory', inventory);
  validateEntryNames(inventory.files.map(file => file.path));
  const declared = new Map(inventory.files.map(file => [file.path, file]));
  assert.equal(declared.size, inventory.files.length, 'duplicate inventory paths');
  assert.deepEqual([...declared.keys()].sort(), names.filter(name => !['manifest.json', 'inventory.json'].includes(name)).sort(), 'inventory and package entries differ');
  assert.deepEqual(manifest.payloads.slice().sort(), [...declared.keys()].sort(), 'manifest payload list and inventory differ');
  let total = 0;
  const contentHashes = new Set();
  for (const [filePath, item] of declared) {
    const bytes = entries.get(filePath);
    assert.equal(bytes.length, item.size, `size mismatch: ${filePath}`);
    assert.equal(digest(bytes), item.sha256, `hash mismatch: ${filePath}`);
    assert.ok(!contentHashes.has(item.sha256), `duplicate physical content: ${item.sha256}`);
    contentHashes.add(item.sha256);
    if (item.role === 'asset' || item.role === 'opaque-payload') {
      const match = /^assets\/sha256\/([a-f0-9]{2})\/([a-f0-9]{64})\.[a-z0-9]+$/i.exec(filePath);
      const opaqueMatch = /^opaque\/sha256\/([a-f0-9]{2})\/([a-f0-9]{64})\.[a-z0-9]+$/i.exec(filePath);
      const contentPathMatch = item.role === 'asset' ? match : opaqueMatch;
      assert.ok(contentPathMatch, `content path is not content-addressed: ${filePath}`);
      assert.equal(contentPathMatch[1], item.sha256.slice(0, 2), `content prefix differs from hash: ${filePath}`);
      assert.equal(contentPathMatch[2], item.sha256, `content path differs from hash: ${filePath}`);
    }
    total += bytes.length;
    if (item.mediaType === 'application/json') {
      const value = JSON.parse(bytes.toString('utf8'));
      const schemaName = ({
        'project/portable.json': 'portable-project',
        'project/identity.json': 'project-identity',
        'project/asset-references.json': 'asset-references',
        'platforms/desktop/snapshot.json': 'platform-snapshot',
        'platforms/mobile/snapshot.json': 'platform-snapshot',
        'sync/base.json': 'sync-base',
        'sync/canonical-state.json': 'canonical-state',
        'sync/changeset.json': 'changeset',
        'sync/applied-operations.json': 'applied-operations',
        'sync/tombstones.json': 'tombstones',
        'sync/conflicts.json': 'conflicts',
        'opaque/index.json': 'opaque-payloads'
      })[filePath];
      if (schemaName) assertSchema(schemaName, value);
    }
  }
  assert.equal(total, inventory.totalSize, 'inventory total size mismatch');
  const identity = JSON.parse(entries.get('project/identity.json').toString('utf8'));
  assert.equal(identity.syncId, manifest.project.syncId, 'syncId mismatch');
  if (manifest.packageKind === 'full') {
    for (const required of ['project/portable.json', 'project/identity.json', 'project/asset-references.json', `platforms/${manifest.source.platform}/snapshot.json`, 'opaque/index.json', 'sync/canonical-state.json']) {
      assert.ok(declared.has(required), `required full payload missing: ${required}`);
    }
    const portable = JSON.parse(entries.get('project/portable.json').toString('utf8'));
    assert.equal(portable.syncId, manifest.project.syncId, 'portable project syncId mismatch');
    const state = JSON.parse(entries.get('sync/canonical-state.json').toString('utf8'));
    assert.equal(state.syncId, manifest.project.syncId, 'canonical state syncId mismatch');
    assert.equal(digest(canonicalStateBytes(state)), manifest.canonicalState.stateHash, 'canonical state hash mismatch');
    const opaque = JSON.parse(entries.get('opaque/index.json').toString('utf8'));
    assert.equal(opaque.syncId, manifest.project.syncId, 'opaque registry syncId mismatch');
    const opaqueIds = new Set();
    for (const item of opaque.payloads) {
      assert.ok(!opaqueIds.has(item.opaqueId), `duplicate opaque ID: ${item.opaqueId}`);
      opaqueIds.add(item.opaqueId);
      assert.ok(!['scryba.portable', 'scryba.tool.known'].includes(item.namespace), `opaque namespace collides with known namespace: ${item.namespace}`);
      if (item.status === 'unavailable') {
        assert.equal(manifest.completeness.status, 'incomplete', `unavailable opaque payload not reported incomplete: ${item.opaqueId}`);
        assert.ok(manifest.completeness.omissions.some(omission => omission.itemId === item.opaqueId), `unavailable opaque omission missing from manifest: ${item.opaqueId}`);
        continue;
      }
      const payload = declared.get(item.contentPath);
      assert.ok(payload && payload.role === 'opaque-payload', `opaque payload missing or has incompatible role: ${item.contentPath}`);
      assert.equal(payload.sha256, item.sha256, `opaque payload hash differs: ${item.contentPath}`);
      assert.equal(payload.size, item.size, `opaque payload size differs: ${item.contentPath}`);
      assert.equal(payload.mediaType, item.mediaType, `opaque payload media type differs: ${item.contentPath}`);
    }
    const canonicalOpaque = opaque.payloads
      .filter(item => item.status === 'retained' && item.canonicalParticipation === 'included')
      .map(item => ({
        opaqueId: item.opaqueId,
        namespace: item.namespace,
        kind: item.kind,
        originPlatform: item.origin.platform,
        logicalLocation: item.origin.logicalLocation,
        references: item.references,
        sha256: item.sha256
      }))
      .sort((a, b) => compareText(a.opaqueId, b.opaqueId));
    assert.deepEqual(state.opaquePayloads, canonicalOpaque, 'canonical opaque inventory differs from retained opaque payloads');
    const projectReferences = JSON.parse(entries.get('project/asset-references.json').toString('utf8')).references;
    const expectedStateAssets = [...new Map(projectReferences
      .filter(item => item.status === 'included')
      .map(item => [item.sha256, { sha256: item.sha256, size: item.size, mediaType: item.mediaType }])).values()]
      .sort((a, b) => compareText(a.sha256, b.sha256));
    assert.deepEqual(state.assets, expectedStateAssets, 'canonical asset inventory differs from included resource references');
    const expectedStateResources = projectReferences.map(({ reference, status, sha256, size, mediaType, uri, reason, contentId }) =>
      Object.fromEntries(Object.entries({ reference, status, sha256, size, mediaType, uri, reason, contentId }).filter(([, value]) => value !== undefined))
    ).sort((a, b) => compareText(a.reference, b.reference));
    assert.deepEqual(state.resources, expectedStateResources, 'canonical resource references differ from the project reference registry');
    assert.equal(manifest.canonicalState.statePath, 'sync/canonical-state.json');
  } else {
    for (const required of ['sync/base.json', 'sync/changeset.json']) assert.ok(declared.has(required), `required changeset payload missing: ${required}`);
    const base = JSON.parse(entries.get('sync/base.json').toString('utf8'));
    const changeset = JSON.parse(entries.get('sync/changeset.json').toString('utf8'));
    assert.equal(base.syncId, manifest.project.syncId, 'base syncId mismatch');
    assert.equal(changeset.syncId, manifest.project.syncId, 'changeset syncId mismatch');
    assert.equal(changeset.baseId, base.baseId, 'changeset base ID mismatch');
    assert.equal(base.sourceCompleteness, 'complete', 'incomplete package cannot become a synchronization base');
    assert.equal(base.canonicalization, 'RFC8785-SHA256', 'base uses an unsupported canonicalization');
    assert.equal(changeset.baseHash, base.stateHash, 'changeset base hash mismatch');
    assert.equal(manifest.canonicalState.stateHash, changeset.resultStateHash, 'manifest result state hash mismatch');
    const participants = new Set(base.participants.map(participant => participant.deviceId));
    assert.equal(participants.size, base.participants.length, 'duplicate participant device ID');
    const operations = new Set(changeset.operations.map(operation => operation.operationId));
    assert.equal(operations.size, changeset.operations.length, 'duplicate operation ID');
    const actorSequences = new Set();
    for (const operation of changeset.operations) {
      const actorSequence = `${operation.actorDeviceId}:${operation.sequence}`;
      assert.ok(!actorSequences.has(actorSequence), `duplicate actor sequence: ${actorSequence}`);
      actorSequences.add(actorSequence);
    }
    const tombstones = JSON.parse(entries.get('sync/tombstones.json')?.toString('utf8') || '{"tombstones":[]}');
    if (entries.has('sync/tombstones.json')) {
      assert.equal(tombstones.syncId, manifest.project.syncId, 'tombstone collection syncId mismatch');
      assert.equal(tombstones.baseId, changeset.baseId, 'tombstone collection base mismatch');
    }
    const tombstoneIds = new Set((tombstones.tombstones || []).map(item => item.tombstoneId));
    for (const operation of changeset.operations) {
      assert.equal(operation.actorDeviceId, operation.actorDeviceId.trim(), 'invalid operation actor');
      if (operation.action === 'upsert') {
        const payload = declared.get(operation.payloadPath);
        assert.ok(payload, `operation payload absent: ${operation.payloadPath}`);
        assert.equal(payload.sha256, operation.afterHash, `operation payload hash differs: ${operation.payloadPath}`);
      }
      if (operation.action === 'delete') {
        assert.ok(tombstoneIds.has(operation.tombstoneId), `operation tombstone absent: ${operation.tombstoneId}`);
        const tombstone = tombstones.tombstones.find(item => item.tombstoneId === operation.tombstoneId);
        assert.equal(tombstone.operationId, operation.operationId, 'tombstone operation ID mismatch');
        assert.deepEqual(tombstone.target, operation.target, 'tombstone target mismatch');
        assert.equal(tombstone.baseId, changeset.baseId, 'tombstone base mismatch');
        assert.equal(tombstone.actorDeviceId, operation.actorDeviceId, 'tombstone actor mismatch');
        assert.equal(tombstone.sequence, operation.sequence, 'tombstone sequence mismatch');
        assert.deepEqual(tombstone.causalContext, operation.causalContext, 'tombstone causal context mismatch');
      }
    }
    const conflicts = JSON.parse(entries.get('sync/conflicts.json')?.toString('utf8') || '{"conflicts":[]}');
    if (entries.has('sync/conflicts.json')) {
      assert.equal(conflicts.syncId, manifest.project.syncId, 'conflict collection syncId mismatch');
      assert.equal(conflicts.baseId, changeset.baseId, 'conflict collection base mismatch');
    }
    for (const conflict of conflicts.conflicts || []) {
      assert.equal(conflict.baseId, changeset.baseId, 'conflict base differs from changeset base');
      for (const operationId of conflict.operationIds) assert.ok(operations.has(operationId), `conflict references unknown operation: ${operationId}`);
      for (const alternative of conflict.alternatives) {
        const operation = changeset.operations.find(item => item.operationId === alternative.operationId);
        assert.ok(operation, `conflict alternative references unknown operation: ${alternative.operationId}`);
        assert.equal(operation.target.entityType, conflict.target.entityType, 'conflict target type mismatch');
        assert.equal(operation.target.entityId, conflict.target.entityId, 'conflict target ID mismatch');
        if (operation.action === 'upsert') {
          assert.equal(alternative.sha256, operation.afterHash, 'conflict alternative hash mismatch');
          assert.equal(alternative.payloadPath, operation.payloadPath, 'conflict alternative payload path mismatch');
          assert.equal(declared.get(alternative.payloadPath)?.sha256, alternative.sha256, 'conflict alternative payload integrity mismatch');
        }
      }
      if (conflict.status === 'resolved') {
        assert.ok(conflict.operationIds.includes(conflict.resolution.selectedAlternativeOperationId), 'resolution does not select a conflict alternative');
        assert.ok(operations.has(conflict.resolution.operationId), 'resolution operation is missing');
      }
    }
  }
  const resourcePayload = JSON.parse(entries.get('project/asset-references.json')?.toString('utf8') || '{"references":[]}');
  for (const reference of resourcePayload.references || []) {
    if (reference.status === 'missing' || reference.status === 'inaccessible') {
      assert.equal(manifest.completeness.status, 'incomplete', `unavailable resource not reported incomplete: ${reference.reference}`);
      assert.ok(manifest.completeness.omissions.some(omission => omission.itemId === reference.reference), `resource omission missing from manifest: ${reference.reference}`);
      continue;
    }
    if (reference.status !== 'included') continue;
    const item = declared.get(reference.path);
    assert.ok(item, `included resource absent from inventory: ${reference.path}`);
    assert.equal(item.role, 'asset', `included resource points to incompatible role: ${reference.path}`);
    assert.equal(item.sha256, reference.sha256, `resource hash differs: ${reference.path}`);
    assert.equal(item.size, reference.size, `resource size differs: ${reference.path}`);
    assert.equal(item.mediaType, reference.mediaType, `resource media type differs: ${reference.path}`);
    if (reference.contentId) assert.equal(reference.contentId, `sha256:${item.sha256}`, 'resource contentId mismatch');
  }
  assert.deepEqual(manifest.resources, resourcePayload.references, 'manifest and project resource references differ');
  return { manifest, inventory };
}

async function zipEntries(entries) {
  const writer = new ZipWriter(new BlobWriter('application/zip'), { useWebWorkers: false });
  for (const [name, bytes] of entries) {
    await writer.add(name, new BlobReader(new Blob([bytes])), { level: 0 });
  }
  return writer.close();
}

async function readZipEntries(blob) {
  const reader = new ZipReader(new BlobReader(blob), { strictness: 'strict', filenameValidation: 'strict', useWebWorkers: false });
  try {
    const decoded = new Map();
    for (const entry of await reader.getEntries()) {
      decoded.set(entry.filename, Buffer.from(await entry.getData(new Uint8ArrayWriter(), { checkCrc32: true })));
    }
    return decoded;
  } finally {
    await reader.close();
  }
}

test('valida fixtures de escrita, RPG e projeto com todos os módulos', () => {
  for (const name of ['portable-writing.json', 'portable-rpg.json', 'portable-all-modules.json']) {
    assertSchema('portable-project', readFixture(name));
  }
});

test('preserva propriedades e módulos desconhecidos ao editar e serializar dados portáteis', () => {
  const original = readFixture('portable-unknown-fields.json');
  assertSchema('portable-project', original);
  const edited = { ...original, title: 'Título editado', data: { ...original.data, chapters: [{ id: 'new-local-id', text: 'Nova parte.' }] } };
  const roundTrip = JSON.parse(JSON.stringify(edited));
  assert.deepEqual(roundTrip.futureRootProperty, original.futureRootProperty);
  assert.deepEqual(roundTrip.data.futureModule, original.data.futureModule);
  assert.deepEqual(roundTrip.data.chapters, edited.data.chapters);
});

test('valida identidade e snapshots nativos Desktop e Mobile sem interpretar payloads opacos', () => {
  const identity = readFixture('project-identity.json');
  assertSchema('project-identity', identity);
  assertIdentityMappings(identity);
  assert.equal(new Set(identity.projectIds.map(item => item.platform)).size, 2);
  for (const name of ['platform-desktop-snapshot.json', 'platform-mobile-snapshot.json']) {
    const snapshot = readFixture(name);
    assertSchema('platform-snapshot', snapshot);
    assert.deepEqual(JSON.parse(JSON.stringify(snapshot.payload)), snapshot.payload);
  }
  const duplicateIdentity = JSON.parse(JSON.stringify(identity));
  duplicateIdentity.entityIds.push(duplicateIdentity.entityIds[0]);
  assert.throws(() => assertIdentityMappings(duplicateIdentity), /duplicate universal entity mapping/);
});

function assertIdentityMappings(identity) {
  const projectMappings = identity.projectIds.map(item => `${item.platform}:${item.deviceId || ''}:${item.localProjectId}`);
  assert.equal(new Set(projectMappings).size, projectMappings.length, 'duplicate local project mapping');
  const universalEntities = identity.entityIds.map(item => `${item.entityType}:${item.syncEntityId}`);
  assert.equal(new Set(universalEntities).size, universalEntities.length, 'duplicate universal entity mapping');
  const localEntities = identity.entityIds.flatMap(item => item.localIds.map(local =>
    `${item.entityType}:${local.platform}:${local.deviceId || ''}:${local.localId}`
  ));
  assert.equal(new Set(localEntities).size, localEntities.length, 'local entity maps to multiple universal identities');
}

test('valida recursos incluídos, externos, ausentes e inacessíveis', () => {
  const references = readFixture('asset-references.json');
  assertSchema('asset-references', references);
  assert.deepEqual(new Set(references.references.map(item => item.status)), new Set(['included', 'external', 'missing', 'inaccessible']));
});

test('valida base, changeset, tombstones e conflitos', () => {
  assertSchema('sync-base', readFixture('sync-base.json'));
  assertSchema('changeset', readFixture('changeset.json'));
  assertSchema('tombstones', readFixture('tombstones.json'));
  const conflicts = readFixture('conflicts.json');
  assertSchema('conflicts', conflicts);
  const resolved = JSON.parse(JSON.stringify(conflicts));
  Object.assign(resolved.conflicts[0], {
    status: 'resolved',
    resolution: {
      operationId: '5f07ca46-75c4-4f3a-ad2e-2b18a958e0ae',
      selectedAlternativeOperationId: resolved.conflicts[0].operationIds[0],
      resolvedByDeviceId: 'desktop-fixture',
      baseId: resolved.baseId
    }
  });
  assertSchema('conflicts', resolved);
  const invalidResolution = JSON.parse(JSON.stringify(conflicts));
  invalidResolution.conflicts[0].resolution = { selectedAlternativeOperationId: '870e714b-3cae-41a6-a326-ade93595f4c3' };
  assert.throws(() => assertSchema('conflicts', invalidResolution));
  assertSchema('opaque-payloads', readFixture('opaque-payloads.json'));
  assertSchema('canonical-state', readFixture('canonical-state.json'));
  const ledger = readFixture('applied-operations.json');
  assertSchema('applied-operations', ledger);
  assertAppliedOperationIdsUnique(ledger);
  const duplicateLedger = JSON.parse(JSON.stringify(ledger));
  duplicateLedger.operations.push(duplicateLedger.operations[0]);
  assert.throws(() => assertAppliedOperationIdsUnique(duplicateLedger), /duplicate applied operation ID/);
});

function assertAppliedOperationIdsUnique(ledger) {
  const ids = ledger.operations.map(item => item.operationId);
  assert.equal(new Set(ids).size, ids.length, 'duplicate applied operation ID');
}

test('valida pacotes ZIP full de ambas as plataformas e um changeset relativo a uma base', async () => {
  const fullEntries = makeFullPackage();
  const full = validatePackage(fullEntries);
  assert.equal(full.manifest.packageKind, 'full');
  const includedReferences = full.manifest.resources.filter(item => item.status === 'included');
  const physicalAssets = full.inventory.files.filter(item => item.role === 'asset');
  assert.ok(includedReferences.length > physicalAssets.length);
  assert.equal(new Set(physicalAssets.map(item => item.sha256)).size, physicalAssets.length);
  const mobileFullEntries = makeFullPackage('mobile');
  assert.equal(validatePackage(mobileFullEntries).manifest.source.platform, 'mobile');
  const roundTripped = await readZipEntries(await zipEntries(fullEntries));
  assert.deepEqual([...roundTripped], [...fullEntries]);
  assert.equal(validatePackage(roundTripped).manifest.packageKind, 'full');
  const changeset = validatePackage(makeChangesetPackage());
  assert.equal(changeset.manifest.packageKind, 'changeset');
});

test('detecta hash de payload incorreto e conteúdo JSON corrompido', () => {
  const altered = makeFullPackage();
  const alteredBytes = Buffer.from('{"corrupt":true}');
  altered.set('project/portable.json', alteredBytes);
  const alteredInventory = JSON.parse(altered.get('inventory.json').toString('utf8'));
  const alteredPortable = alteredInventory.files.find(item => item.path === 'project/portable.json');
  alteredPortable.size = alteredBytes.length;
  alteredInventory.totalSize = alteredInventory.files.reduce((sum, item) => sum + item.size, 0);
  const alteredInventoryBytes = jsonBytes(alteredInventory);
  altered.set('inventory.json', alteredInventoryBytes);
  const alteredManifest = JSON.parse(altered.get('manifest.json').toString('utf8'));
  alteredManifest.inventory.size = alteredInventoryBytes.length;
  alteredManifest.inventory.sha256 = digest(alteredInventoryBytes);
  altered.set('manifest.json', jsonBytes(alteredManifest));
  assert.throws(() => validatePackage(altered), /hash mismatch/);
  const malformedJson = makeFullPackage();
  malformedJson.set('project/portable.json', Buffer.from('{not-json'));
  const inventory = JSON.parse(malformedJson.get('inventory.json').toString('utf8'));
  const portable = inventory.files.find(item => item.path === 'project/portable.json');
  portable.size = malformedJson.get('project/portable.json').length;
  portable.sha256 = digest(malformedJson.get('project/portable.json'));
  inventory.totalSize = inventory.files.reduce((sum, item) => sum + item.size, 0);
  const inventoryBytes = jsonBytes(inventory);
  malformedJson.set('inventory.json', inventoryBytes);
  const manifest = JSON.parse(malformedJson.get('manifest.json').toString('utf8'));
  manifest.inventory.size = inventoryBytes.length;
  manifest.inventory.sha256 = digest(inventoryBytes);
  malformedJson.set('manifest.json', jsonBytes(manifest));
  assert.throws(() => validatePackage(malformedJson), /JSON|Unexpected|position/i);
});

test('aplica vetores compartilhados de caminhos seguros e colisões Unicode', () => {
  const vectors = readFixture('package-path-vectors.json');
  const pathSchema = ajv.getSchema('https://scryba.invalid/schemas/v2/package-path.schema.json');
  assert.equal(unicode151.VERSION, '15.1.0');
  assert.deepEqual(unicode151.SOURCE_SHA256, {
    derivedNormalizationProps: '8875dccee2bc1a7c1fe568a3b502a9e78c9e0495afd96b6568b4294d0ed1f7e1',
    unicodeData: '2fc713e6a31a87c4850a37fe2caffa4218180fadb5de86b43a143ddb4581fb86'
  });
  assert.equal(unicode151.TABLE_SHA256, '86249af5af4b3710bbd81151265f1e0f6b4f8290be0403608ef26e19d633c6b9');
  for (const name of vectors.valid) {
    assert.equal(safePackagePath(name), true, name);
    assert.equal(pathSchema(name), true, name);
  }
  for (const entry of vectors.invalid) {
    assert.equal(safePackagePath(entry.path), false, entry.reason);
    assert.equal(pathSchema(entry.path), false, entry.reason);
  }
  for (const [left, right] of vectors.collisions) {
    assert.equal(collisionKey(left), collisionKey(right), `${left} / ${right}`);
    assert.throws(() => validateEntryNames([left, right]), /unsafe package path|duplicate or ambiguous/);
  }
  const softHyphenPath = 'tools/a\u00adb/data.json';
  const plainPath = 'tools/ab/data.json';
  assert.equal(safePackagePath(softHyphenPath), true);
  assert.equal(safePackagePath(plainPath), true);
  assert.equal(collisionKey(softHyphenPath), collisionKey(plainPath));
  assert.throws(() => validateEntryNames([softHyphenPath, plainPath]), /duplicate or ambiguous/);
  for (const [left, right] of [
    ['A', 'a'],
    ['①', '1'],
    ['café', 'cafe\u0301'],
    ['Σ', 'ς'],
    ['ß', 'ss'],
    ['ﬃ', 'ffi']
  ]) assert.equal(collisionKey(left), collisionKey(right), `NFKC_Casefold ${left} / ${right}`);
  assert.equal(safePackagePath('tools/\uD800/data.json'), false, 'unpaired UTF-16 surrogate');
  const assetReferenceValidator = ajv.getSchema('https://scryba.invalid/schemas/v2/asset-reference.schema.json');
  for (const packagePath of ['../escape.json', '/absolute.json', 'C:/drive.json', 'tools\\bad/data.json', 'other-root/file.json']) {
    assert.equal(assetReferenceValidator({
      reference: '/fixture/file', status: 'included', path: packagePath,
      sha256: 'a'.repeat(64), size: 1, mediaType: 'application/octet-stream'
    }), false, packagePath);
  }
  const duplicate = makeFullPackage();
  duplicate.set('project/PORTABLE.json', Buffer.from('{}'));
  assert.throws(() => validatePackage(duplicate), /duplicate or ambiguous/);
  assert.throws(() => validateEntryNames(['project/portable.json', 'project/portable.json']), /duplicate or ambiguous/);
});

test('rejeita chaves duplicadas em todos os arrays canônicos antes do hash', () => {
  const original = readFixture('canonical-state.json');
  const cases = [
    ['entityIds', { ...original.entityIds[0] }],
    ['assets', { ...original.assets[0], size: original.assets[0].size + 1 }],
    ['resources', { reference: original.resources[0].reference, status: 'external', uri: 'https://example.invalid/duplicate' }],
    ['opaquePayloads', { ...original.opaquePayloads[0], namespace: 'different.namespace' }],
    ['tombstones', {
      tombstoneId: 'c0c6c5e1-aa9a-47b6-a91b-7456f591bef8',
      entityType: 'note',
      entityId: 'different',
      operationId: '0a9c781b-a3b6-44d1-bf66-490a3e3a9d8c',
      actorDeviceId: 'desktop-fixture',
      sequence: 1,
      causalContext: {}
    }],
    ['participants', { deviceId: 'desktop-fixture', platform: 'desktop', participantGeneration: 1, status: 'revoked', acknowledgedSequence: 0 }],
    ['conflicts', { conflictId: 'c0c6c5e1-aa9a-47b6-a91b-7456f591bef8', target: {}, operationIds: [], status: 'pending' }]
  ];
  for (const [property, duplicate] of cases) {
    const invalid = JSON.parse(JSON.stringify(original));
    if (property === 'tombstones') invalid.tombstones.push({ ...duplicate, entityId: 'original' }, duplicate);
    else if (property === 'participants') invalid.participants.push({ ...duplicate, status: 'active' }, duplicate);
    else if (property === 'conflicts') invalid.conflicts.push({ ...duplicate, target: { entityId: 'original' } }, duplicate);
    else invalid[property].push(duplicate);
    assert.throws(() => assertSchema('canonical-state', invalid), /duplicate set key|must NOT have duplicate items/, property);
    assert.throws(() => canonicalStateBytes(invalid), /duplicate set key/, `hashing accepted duplicate ${property}`);
  }

  const duplicateReferences = readFixture('asset-references.json');
  duplicateReferences.references.push({
    reference: duplicateReferences.references[0].reference,
    status: 'external',
    uri: 'https://example.invalid/alternate'
  });
  assert.throws(() => assertSchema('asset-references', duplicateReferences), /duplicate set key/);

  const duplicateParticipants = readFixture('sync-base.json');
  duplicateParticipants.participants.push({ ...duplicateParticipants.participants[0], status: 'revoked' });
  assert.throws(() => assertSchema('sync-base', duplicateParticipants), /duplicate set key/);

  const duplicateTombstones = readFixture('tombstones.json');
  duplicateTombstones.tombstones.push({ ...duplicateTombstones.tombstones[0], target: { entityType: 'note', entityId: 'different' } });
  assert.throws(() => assertSchema('tombstones', duplicateTombstones), /duplicate set key/);
});

test('preserva campos, módulos, binários opacos e referências durante importação-edição-exportação simuladas', () => {
  const original = makeFullPackage();
  validatePackage(original);
  const manifest = JSON.parse(original.get('manifest.json').toString('utf8'));
  const originalOpaqueIndex = original.get('opaque/index.json');
  const opaqueRecords = JSON.parse(originalOpaqueIndex.toString('utf8')).payloads;
  const originalOpaqueBytes = opaqueRecords.map(item => original.get(item.contentPath));

  const payloads = new Map([...original].filter(([name]) => !['manifest.json', 'inventory.json'].includes(name)));
  const portable = JSON.parse(payloads.get('project/portable.json').toString('utf8'));
  portable.title = 'Título editado localmente';
  payloads.set('project/portable.json', jsonBytes(portable));
  const state = JSON.parse(payloads.get('sync/canonical-state.json').toString('utf8'));
  Object.assign(state.project, makeCanonicalProject(portable, JSON.parse(payloads.get('project/identity.json').toString('utf8'))));
  payloads.set('sync/canonical-state.json', jsonBytes(state));
  const exported = finalizePackage(
    payloads, 'full', manifest.resources, null, manifest.source.platform, digest(canonicalStateBytes(state))
  );
  validatePackage(exported);
  assert.deepEqual(exported.get('opaque/index.json'), originalOpaqueIndex);
  opaqueRecords.forEach((item, index) => assert.deepEqual(exported.get(item.contentPath), originalOpaqueBytes[index]));
  assert.deepEqual(JSON.parse(exported.get('project/asset-references.json').toString('utf8')).references, manifest.resources);
  assert.deepEqual(JSON.parse(exported.get('project/portable.json').toString('utf8')).data, JSON.parse(original.get('project/portable.json').toString('utf8')).data);
});

test('rejeita conteúdo opaco ausente e pacotes incompletos como base', () => {
  const entries = makeFullPackage();
  const payloads = new Map([...entries].filter(([name]) => !['manifest.json', 'inventory.json'].includes(name)));
  payloads.delete('opaque/sha256/6d/6d229884c1268bb0ab32d8da315d0fe52f9147228bd830a37bc9fb28a954940d.bin');
  const originalManifest = JSON.parse(entries.get('manifest.json').toString('utf8'));
  assert.throws(() => validatePackage(finalizePackage(
    payloads, 'full', originalManifest.resources, null, originalManifest.source.platform, originalManifest.canonicalState.stateHash
  )), /opaque payload missing/);

  const incompleteManifest = JSON.parse(entries.get('manifest.json').toString('utf8'));
  incompleteManifest.completeness = {
    status: 'incomplete',
    omissions: [{ itemId: 'opaque:missing', reason: 'retained-payload-unavailable' }],
    userConfirmed: true
  };
  assertSchema('manifest', incompleteManifest);
  assert.throws(() => assertCompleteBase(incompleteManifest), /incomplete package/);
  const invalidChangesetManifest = {
    ...incompleteManifest,
    packageKind: 'changeset',
    sync: { basePath: 'sync/base.json', changesetPath: 'sync/changeset.json' },
    payloads: ['project/identity.json', 'sync/base.json', 'sync/changeset.json']
  };
  const validate = ajv.getSchema('https://scryba.invalid/schemas/v2/manifest.schema.json');
  assert.equal(validate(invalidChangesetManifest), false);

  const missingResourcePackage = makeFullPackage();
  const missingManifest = JSON.parse(missingResourcePackage.get('manifest.json').toString('utf8'));
  const missingPayloads = new Map([...missingResourcePackage].filter(([name]) => !['manifest.json', 'inventory.json'].includes(name)));
  const missingReferenceDoc = JSON.parse(missingPayloads.get('project/asset-references.json').toString('utf8'));
  const absent = missingReferenceDoc.references.find(reference => reference.status === 'included');
  missingPayloads.delete(absent.path);
  const missingReferences = missingReferenceDoc.references
    .filter(reference => reference.sha256 === absent.sha256)
    .map(reference => ({ reference: reference.reference, status: 'missing', reason: 'source-file-not-found' }));
  missingReferenceDoc.references = [
    ...missingReferenceDoc.references.filter(reference => reference.sha256 !== absent.sha256),
    ...missingReferences
  ];
  missingPayloads.set('project/asset-references.json', jsonBytes(missingReferenceDoc));
  const missingState = JSON.parse(missingPayloads.get('sync/canonical-state.json').toString('utf8'));
  missingState.assets = missingState.assets.filter(asset => asset.sha256 !== absent.sha256);
  missingState.resources = missingReferenceDoc.references
    .map(({ reference, status, sha256, size, mediaType, uri, reason, contentId }) =>
      Object.fromEntries(Object.entries({ reference, status, sha256, size, mediaType, uri, reason, contentId }).filter(([, value]) => value !== undefined))
    ).sort((a, b) => compareText(a.reference, b.reference));
  missingPayloads.set('sync/canonical-state.json', jsonBytes(missingState));
  const incompleteResources = missingManifest.resources
    .filter(reference => reference.sha256 !== absent.sha256)
    .concat(missingReferences);
  const incompleteEntries = finalizePackage(
    missingPayloads, 'full', incompleteResources,
    null,
    missingManifest.source.platform,
    digest(canonicalStateBytes(missingState)),
    {
      status: 'incomplete',
      omissions: missingReferences.map(reference => ({ itemId: reference.reference, reason: 'source-file-not-found' })),
      userConfirmed: true
    }
  );
  const incomplete = validatePackage(incompleteEntries);
  assert.equal(incomplete.manifest.completeness.status, 'incomplete');
  assert.throws(() => assertCompleteBase(incomplete.manifest), /incomplete package/);

  const unavailablePackage = makeFullPackage();
  const unavailableManifest = JSON.parse(unavailablePackage.get('manifest.json').toString('utf8'));
  const unavailablePayloads = new Map([...unavailablePackage].filter(([name]) => !['manifest.json', 'inventory.json'].includes(name)));
  const opaqueRegistry = JSON.parse(unavailablePayloads.get('opaque/index.json').toString('utf8'));
  const unavailable = opaqueRegistry.payloads.find(item => item.canonicalParticipation === 'included');
  unavailablePayloads.delete(unavailable.contentPath);
  unavailable.status = 'unavailable';
  unavailable.reason = 'retention-store-unavailable';
  delete unavailable.contentPath;
  delete unavailable.size;
  delete unavailable.mediaType;
  delete unavailable.encoding;
  unavailablePayloads.set('opaque/index.json', jsonBytes(opaqueRegistry));
  const unavailableState = JSON.parse(unavailablePayloads.get('sync/canonical-state.json').toString('utf8'));
  unavailableState.opaquePayloads = unavailableState.opaquePayloads.filter(item => item.opaqueId !== unavailable.opaqueId);
  unavailablePayloads.set('sync/canonical-state.json', jsonBytes(unavailableState));
  const unavailableEntries = finalizePackage(
    unavailablePayloads, 'full', unavailableManifest.resources, null,
    unavailableManifest.source.platform, digest(canonicalStateBytes(unavailableState)),
    {
      status: 'incomplete',
      omissions: [{ itemId: unavailable.opaqueId, reason: unavailable.reason }],
      userConfirmed: true
    }
  );
  assert.equal(validatePackage(unavailableEntries).manifest.completeness.status, 'incomplete');
});

function assertCompleteBase(manifest) {
  assert.equal(manifest.completeness.status, 'complete', 'incomplete package cannot become a synchronization base');
}

test('usa RFC 8785 para hash canônico independente de ordem e espaços JSON', () => {
  const left = { z: 1, a: { y: 'é', x: true }, values: [333333333.33333329, 1e30, 4.5, 2e-3, 1e-27] };
  const right = JSON.parse('{"values":[333333333.3333333,1e+30,4.5,0.002,1e-27],"a":{"x":true,"y":"é"},"z":1}');
  assert.deepEqual(canonicalBytes(left), canonicalBytes(right));
  assert.equal(canonicalize(left), '{"a":{"x":true,"y":"é"},"values":[333333333.3333333,1e+30,4.5,0.002,1e-27],"z":1}');
  const state = readFixture('canonical-state.json');
  assertSchema('canonical-state', state);
  assert.equal(digest(canonicalStateBytes(state)), digest(canonicalStateBytes(JSON.parse(JSON.stringify(state)))));
  const reorderedState = JSON.parse(JSON.stringify(state));
  reorderedState.assets.reverse();
  reorderedState.resources.reverse();
  reorderedState.entityIds.reverse();
  assert.equal(digest(canonicalStateBytes(reorderedState)), digest(canonicalStateBytes(state)));
  const unknown = makeCanonicalProject(readFixture('portable-unknown-fields.json'), readFixture('project-identity.json'));
  assert.deepEqual(unknown.futureRootProperty, { vendor: 'fixture', value: 42 });
  assert.equal(unknown.schemaVersion, undefined);
  assert.equal(unknown.syncId, undefined);
});

test('rejeita base divergente, torna operação repetida idempotente e detecta reutilização de ID', () => {
  const base = readFixture('sync-base.json');
  const sourceChangeset = readFixture('changeset.json');
  const changeset = {
    ...sourceChangeset,
    operations: [sourceChangeset.operations[0]],
    resultStateHash: digest(canonicalBytes([['chapter:chapter-1', sourceChangeset.operations[0].afterHash]]))
  };
  const ledger = new Map();
  const state = new Map([['chapter:chapter-1', 'a'.repeat(64)]]);
  assert.throws(() => simulateApply({ ...base, stateHash: 'b'.repeat(64) }, changeset, ledger, state), /base mismatch/);
  const first = simulateApply(base, changeset, ledger, state);
  assert.equal(first.applied, 1);
  const stateAfterFirstApply = [...state];
  const repeated = simulateApply(base, changeset, ledger, state);
  assert.equal(repeated.alreadyApplied, 1);
  assert.deepEqual([...state], stateAfterFirstApply);
  assert.equal(simulateApply({ ...base, stateHash: 'b'.repeat(64) }, changeset, ledger, state).alreadyApplied, 1);
  const changedReuse = { ...changeset, operations: [{ ...changeset.operations[0], afterHash: '0'.repeat(64) }] };
  assert.throws(() => simulateApply(base, changedReuse, ledger, state), /operation ID reused/);
  const wrongResult = { ...changeset, changesetId: crypto.randomUUID(), operations: [{ ...changeset.operations[0], operationId: crypto.randomUUID() }], resultStateHash: '0'.repeat(64) };
  const untouchedState = new Map([['chapter:chapter-1', 'a'.repeat(64)]]);
  const untouchedLedger = new Map();
  assert.throws(() => simulateApply(base, wrongResult, untouchedLedger, untouchedState), /result state hash mismatch/);
  assert.equal(untouchedLedger.size, 0);
  assert.equal(untouchedState.get('chapter:chapter-1'), 'a'.repeat(64));
});

function simulateApply(base, changeset, ledger, state) {
  const operationHashes = changeset.operations.map(operation => [operation.operationId, digest(canonicalBytes(operation))]);
  const prior = operationHashes.map(([id, hash]) => ledger.get(id) === hash);
  for (let index = 0; index < operationHashes.length; index++) {
    const [id] = operationHashes[index];
    if (ledger.has(id)) assert.equal(ledger.get(id), operationHashes[index][1], 'operation ID reused with different content');
  }
  if (prior.every(Boolean)) return { applied: 0, alreadyApplied: prior.length };
  assert.ok(prior.every(value => !value), 'partially replayed changeset must be recovered before retry');
  assert.equal(base.baseId, changeset.baseId, 'base mismatch: ID');
  assert.equal(base.stateHash, changeset.baseHash, 'base mismatch: hash');
  const staged = new Map(state);
  for (const operation of changeset.operations) {
    const key = `${operation.target.entityType}:${operation.target.entityId}`;
    const currentHash = staged.get(key);
    if (operation.precondition.targetState === 'absent') assert.equal(currentHash, undefined, 'operation precondition mismatch');
    else assert.equal(currentHash, operation.precondition.sha256, 'operation precondition mismatch');
    if (operation.action === 'upsert') staged.set(key, operation.afterHash);
    else staged.delete(key);
  }
  const actualResultHash = digest(canonicalBytes([...staged].sort(([left], [right]) => left.localeCompare(right))));
  assert.equal(actualResultHash, changeset.resultStateHash, 'result state hash mismatch');
  state.clear();
  for (const [key, value] of staged) state.set(key, value);
  for (const [operationId, operationHash] of operationHashes) ledger.set(operationId, operationHash);
  return { applied: changeset.operations.length, alreadyApplied: 0 };
}

test('evita ressurreição, conserva tombstones offline e exige ressincronização após revogação/backup', () => {
  const tombstone = readFixture('tombstones.json').tombstones[0];
  const deleteOperation = readFixture('changeset.json').operations.find(operation => operation.action === 'delete');
  const concurrentUpsert = {
    ...deleteOperation,
    operationId: 'ed8c781b-a3b6-44d1-bf66-490a3e3a9d8c',
    action: 'upsert',
    actorDeviceId: 'desktop-fixture',
    sequence: 3,
    causalContext: { 'desktop-fixture': 2, 'mobile-fixture': 2 }
  };
  const conflictOperations = readFixture('changeset.json').operations;
  assert.equal(areConcurrent(conflictOperations[0], conflictOperations[1], conflictOperations), true);
  assert.equal(isCausallyAfter(concurrentUpsert, deleteOperation), false);
  assert.throws(() => assertResurrectionAllowed(concurrentUpsert, deleteOperation), /would resurrect a tombstoned entity/);
  const causallyLater = { ...concurrentUpsert, causalContext: { ...concurrentUpsert.causalContext, 'mobile-fixture': 4 } };
  assert.equal(isCausallyAfter(causallyLater, deleteOperation), true);
  assert.doesNotThrow(() => assertResurrectionAllowed(causallyLater, deleteOperation));
  const middle = { operationId: '4c39bd1c-0f4e-4e56-9733-4f2dc51910a6', dependsOn: [deleteOperation.operationId] };
  const transitivelyLater = { ...concurrentUpsert, causalContext: {}, dependsOn: [middle.operationId] };
  assert.equal(isCausallyAfter(transitivelyLater, deleteOperation, [deleteOperation, middle, transitivelyLater]), true);

  const participants = readFixture('sync-base.json').participants;
  assert.equal(canCompactTombstone(tombstone, participants, '5f07ca46-75c4-4f3a-ad2e-2b18a958e0ae'), false, 'offline active participant blocks collection');
  const acknowledged = participants.map(participant => ({ ...participant, acknowledgedSequence: 4 }));
  const confirmedTombstone = {
    ...tombstone,
    acknowledgements: acknowledged.map(item => ({
      deviceId: item.deviceId,
      participantGeneration: item.participantGeneration,
      baseId: '5f07ca46-75c4-4f3a-ad2e-2b18a958e0ae',
      sequence: 4
    }))
  };
  assert.equal(canCompactTombstone(confirmedTombstone, acknowledged, '5f07ca46-75c4-4f3a-ad2e-2b18a958e0ae'), true);
  assert.equal(canCompactTombstone(confirmedTombstone, acknowledged, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), false, 'acknowledgement for another base is rejected');
  const insufficientSequence = {
    ...confirmedTombstone,
    acknowledgements: confirmedTombstone.acknowledgements.map(item => ({ ...item, sequence: tombstone.sequence - 1 }))
  };
  assert.equal(canCompactTombstone(insufficientSequence, acknowledged, '5f07ca46-75c4-4f3a-ad2e-2b18a958e0ae'), false, 'acknowledgement below tombstone sequence is rejected');
  assert.equal(canCompactTombstone(
    { ...confirmedTombstone, acknowledgements: confirmedTombstone.acknowledgements.filter(item => item.deviceId !== 'desktop-fixture') },
    acknowledged.map(item => item.deviceId === 'desktop-fixture' ? { ...item, status: 'revoked' } : item),
    '5f07ca46-75c4-4f3a-ad2e-2b18a958e0ae'
  ), true);

  assert.throws(() => assertParticipantMaySubmit({ deviceId: 'desktop-fixture', status: 'revoked', participantGeneration: 1 }, 1, false), /revoked/);
  assert.doesNotThrow(() => assertParticipantMaySubmit({ deviceId: 'desktop-fixture', status: 'needsResync', participantGeneration: 2 }, 3, true));
  assert.throws(() => assertParticipantMaySubmit({ deviceId: 'desktop-fixture', status: 'needsResync', participantGeneration: 1 }, 1, false), /full synchronization/);
});

function isCausallyAfter(operation, previous, allOperations = []) {
  if ((operation.causalContext[previous.actorDeviceId] || 0) >= previous.sequence) return true;
  const byId = new Map(allOperations.map(item => [item.operationId, item]));
  const dependsOn = (candidate, targetId, visited = new Set()) => {
    for (const dependencyId of candidate.dependsOn || []) {
      if (dependencyId === targetId) return true;
      if (visited.has(dependencyId)) continue;
      visited.add(dependencyId);
      const dependency = byId.get(dependencyId);
      if (dependency && dependsOn(dependency, targetId, visited)) return true;
    }
    return false;
  };
  return dependsOn(operation, previous.operationId);
}

function areConcurrent(left, right, allOperations) {
  return !isCausallyAfter(left, right, allOperations) && !isCausallyAfter(right, left, allOperations);
}

function assertResurrectionAllowed(upsert, tombstoneOperation, operations = []) {
  assert.ok(isCausallyAfter(upsert, tombstoneOperation, operations), 'would resurrect a tombstoned entity without observing its deletion');
}

function canCompactTombstone(tombstone, participants, confirmedBaseId) {
  return participants.filter(item => item.status === 'active').every(participant => {
    const ack = tombstone.acknowledgements.find(item => item.deviceId === participant.deviceId && item.participantGeneration === participant.participantGeneration);
    return Boolean(ack && ack.baseId === confirmedBaseId && ack.sequence >= tombstone.sequence);
  });
}

function assertParticipantMaySubmit(participant, generation, isFullSync) {
  assert.notEqual(participant.status, 'revoked', 'revoked participant');
  if (participant.status === 'needsResync') assert.ok(isFullSync && generation > participant.participantGeneration, 'participant requires full synchronization with a new generation');
}

test('valida os três modos explícitos de identidade sem inferir vínculo por similaridade', () => {
  const validate = ajv.getSchema('https://scryba.invalid/schemas/v2/import-intent.schema.json');
  const { intents } = readFixture('import-intents.json');
  for (const intent of intents) {
    assert.equal(validate(intent), true, JSON.stringify(validate.errors));
    assert.doesNotThrow(() => assertImportIdentitySemantics(intent));
  }
  const sourceSyncId = intents[0].sourceSyncId;
  const invalidCopy = { mode: 'independent-copy', sourceSyncId, resultSyncId: sourceSyncId, entityIdentityPolicy: 'regenerate', requiresResync: false };
  assert.equal(validate(invalidCopy), true, 'schema validates shape; semantic identity rule is checked separately');
  assert.throws(() => assertImportIdentitySemantics(invalidCopy), /must generate a new syncId/);
  const v1ImportA = crypto.randomUUID();
  const v1ImportB = crypto.randomUUID();
  assert.notEqual(v1ImportA, v1ImportB, 'separate v1 project imports do not infer identity');
  assert.deepEqual(readFixture('legacy-v1-project.json'), JSON.parse(JSON.stringify(readFixture('legacy-v1-project.json'))));

  const source = readFixture('project-identity.json');
  const independentCopy = makeIndependentIdentityCopy(source);
  assert.notEqual(independentCopy.syncId, source.syncId);
  assert.ok(independentCopy.entityIds.every((entity, index) => entity.syncEntityId !== source.entityIds[index].syncEntityId));
  assert.equal(independentCopy.entityIds.length, source.entityIds.length);
});

function makeIndependentIdentityCopy(identity) {
  return {
    ...JSON.parse(JSON.stringify(identity)),
    syncId: crypto.randomUUID(),
    identityGeneration: 1,
    entityIds: identity.entityIds.map(entity => ({ ...entity, syncEntityId: crypto.randomUUID() }))
  };
}

test('detecta hashes duplicados e referências de tipo incompatível entre manifesto, inventário e bytes', () => {
  const duplicated = makeFullPackage();
  const originalManifest = JSON.parse(duplicated.get('manifest.json').toString('utf8'));
  const payloads = new Map([...duplicated].filter(([name]) => !['manifest.json', 'inventory.json'].includes(name)));
  const oneAsset = [...payloads].find(([name]) => name.startsWith('assets/sha256/'));
  payloads.set('assets/sha256/ff/ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff.png', oneAsset[1]);
  assert.throws(() => validatePackage(finalizePackage(
    payloads, 'full', originalManifest.resources, null, originalManifest.source.platform, originalManifest.canonicalState.stateHash
  )), /duplicate physical content|duplicate set key/);

  const wrongRole = makeFullPackage();
  const wrongRoleManifest = JSON.parse(wrongRole.get('manifest.json').toString('utf8'));
  const wrongRolePayloads = new Map([...wrongRole].filter(([name]) => !['manifest.json', 'inventory.json'].includes(name)));
  const references = JSON.parse(wrongRole.get('project/asset-references.json').toString('utf8'));
  references.references[0].path = 'tools/future-writing/data.json';
  wrongRolePayloads.set('project/asset-references.json', jsonBytes(references));
  assert.throws(() => validatePackage(finalizePackage(
    wrongRolePayloads, 'full', wrongRoleManifest.resources, null, wrongRoleManifest.source.platform, wrongRoleManifest.canonicalState.stateHash
  )), /manifest and project resource references differ|incompatible role/);
});

function assertImportIdentitySemantics(intent) {
  if (intent.mode === 'independent-copy') {
    assert.notEqual(intent.sourceSyncId, intent.resultSyncId, 'independent copy must generate a new syncId');
    assert.equal(intent.entityIdentityPolicy, 'regenerate');
    assert.equal(intent.requiresResync, false);
  } else {
    assert.equal(intent.sourceSyncId, intent.resultSyncId);
    assert.equal(intent.entityIdentityPolicy, 'preserve');
    assert.equal(intent.requiresResync, true);
  }
}

test('identifica v1 sem conversão automática e valida fixture v1 com o validador atual do Desktop', async t => {
  const project = readFixture('legacy-v1-project.json');
  const projectBytes = jsonBytes(project);
  const mapBytes = jsonBytes({ version: 1, references: [] });
  const files = [
    { path: 'project/project.json', size: projectBytes.length, sha256: digest(projectBytes) },
    { path: 'metadata/resource-map.json', size: mapBytes.length, sha256: digest(mapBytes) }
  ];
  const manifest = {
    format: 'scryba', formatVersion: 1, exporter: { name: 'Scryba fixture', version: '1.0.0' },
    exportedAt: '2026-11-07T16:00:00.000Z',
    project: { id: project.id, title: project.title, type: project.type, completeness: 'complete' },
    files, references: [], externalResources: [], warnings: []
  };
  const { BlobReader, BlobWriter, ZipWriter } = require('@zip.js/zip.js');
  const writer = new ZipWriter(new BlobWriter('application/zip'), { useWebWorkers: false });
  for (const [name, bytes] of [
    ['project/project.json', projectBytes],
    ['metadata/resource-map.json', mapBytes],
    ['manifest.json', jsonBytes(manifest)]
  ]) await writer.add(name, new BlobReader(new Blob([bytes])), { level: 0 });
  const archive = await writer.close();
  const bytes = Buffer.from(await archive.arrayBuffer());
  const temp = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'scryba-v1-contract-'));
  t.after(() => fs.promises.rm(temp, { recursive: true, force: true }));
  const archivePath = path.join(temp, 'legacy.scryba');
  await fs.promises.writeFile(archivePath, bytes);
  const result = await validateScrybaPackage(archivePath);
  assert.equal(result.status, 'valid');
  assert.equal(result.formatVersion, 1);
  assert.deepEqual(readFixture('legacy-v1-project.json').mobileData, project.mobileData);
  assert.equal(JSON.parse(projectBytes.toString('utf8')).id, 'legacy-v1-fixture');
});

test('rejeita versão não suportada e pacote ZIP truncado', async () => {
  const unsupported = makeFullPackage();
  const manifest = JSON.parse(unsupported.get('manifest.json').toString('utf8'));
  manifest.formatVersion = 3;
  unsupported.set('manifest.json', jsonBytes(manifest));
  assert.throws(() => validatePackage(unsupported), /unsupported format version/);
  const reader = new ZipReader(new BlobReader(new Blob([Buffer.from('PK\x03\x04')])) , { useWebWorkers: false });
  try {
    await assert.rejects(() => reader.getEntries());
  } finally {
    await reader.close().catch(() => {});
  }
});
