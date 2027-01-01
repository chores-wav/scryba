# Scryba interchange format v2

Status: implementation contract for isolated schema and conformance tests.
The existing v1 importer/exporter remains authoritative until a separately
approved implementation changes it. This document does not define a network
transport or automatic conflict resolution.

## 1. Goals and invariants

An `.scryba` file is a ZIP container. Version 2 represents a project snapshot
(`full`, explicitly complete or incomplete) or a set of operations based on
a previously confirmed synchronization state (`changeset`). A package is
portable across Scryba platforms, but it does not assume that their internal
data models are the same.

The following rules are normative:

1. `syncId` is the stable UUID identity shared by platforms. It is not a local
   project ID, title, file name, or timestamp.
2. `project/identity.json` preserves local project IDs and entity-ID mappings.
   Importing a package must not replace a platform's local ID with another
   platform's ID.
3. `project/portable.json` is an interoperable projection, not the sole
   authority. Native snapshots and unrecognized payloads must be retained in
   the durable per-project opaque registry described in section 10, not only
   in the imported archive.
4. A missing property, module, or resource is not a deletion. Deletion is
   represented only by an explicit tombstone in a changeset.
5. Unknown fields, modules, binary payloads, resource roles, references, and
   platform namespaces must survive import, local editing, and re-export.
   Failure to retain one makes an export incomplete; a complete export must
   not omit it.
6. SHA-256 and size values establish byte integrity and content identity;
   they do not establish authorship, authenticity, or a digital signature.
7. Every package entry except `manifest.json` and `inventory.json` is listed
   exactly once in `inventory.json`. The manifest identifies the inventory by
   path, byte size, and SHA-256. The inventory does not include itself or the
   manifest, avoiding a hash cycle.
8. Packages are validated completely before any destination data is changed.
   A failed or unsupported import preserves the source package and existing
   project state.

## 2. Package layout

```text
manifest.json
inventory.json
project/
  portable.json
  identity.json
  asset-references.json
platforms/
  desktop/snapshot.json
  mobile/snapshot.json
tools/
  <tool-id>/data.json
extensions/
  <namespace>/<extension-id>.json
assets/
  sha256/<first-two-hex>/<sha256>.<extension>
opaque/
  index.json
  sha256/<first-two-hex>/<sha256>.<extension>
history/
  snapshots/<snapshot-id>.json
sync/
  canonical-state.json
  base.json
  changeset.json
  changes/<operation-id>.json
  applied-operations.json
  tombstones.json
  conflicts.json
```

Only files applicable to the package kind are present. ZIP directory entries
are not required and should not be emitted. `manifest.json` and
`inventory.json` are always required.

### File responsibilities

- `manifest.json`: format and package kind, source platform/app/adapter
  versions, project identity, compatibility features, inventory reference,
  payload paths, resource status and optional synchronization references.
- `inventory.json`: complete byte-level inventory of payload entries (not the
  manifest or inventory). Each entry has a normalized package path, byte size,
  SHA-256, media type and semantic role. Identical content may be referenced
  from multiple logical locations and stored once.
- `project/portable.json`: portable fields the exporter can represent without
  inventing equivalence between platform models. Unknown properties remain
  legal and must survive round trips.
- `project/identity.json`: `syncId`, local project IDs by platform/device,
  and optional mappings from portable entity IDs to local entity IDs.
- `project/asset-references.json`: logical references from project/tool data
  to included, external, missing, or inaccessible resources.
- `platforms/<platform>/snapshot.json`: native source snapshot and its local
  project ID. The `payload` is intentionally opaque to other platforms.
- `tools/<tool-id>/data.json`: tool-native data, including tools unknown to a
  reader. Tool IDs are case-sensitive identifiers; paths are still subject
  to cross-platform collision checks.
- `extensions/<namespace>/`: namespaced extension payloads for format
  extensions that do not belong to a tool or platform snapshot.
- `assets/sha256/`: deduplicated binary content. The digest is the identity;
  extension and MIME type are descriptive and must not override hash checks.
- `opaque/index.json`: registry of unknown or uninterpretable payloads,
  including stable opaque IDs, qualified namespaces, original logical
  locations, associated references, and whether the content participates in
  canonical synchronization state. Entries are `retained` or
  `unavailable`; unavailable entries require a matching manifest omission.
- `opaque/sha256/`: exact bytes for opaque binary or serialized payloads.
  Payloads with the same SHA-256 share one physical entry, regardless of the
  number of registry records that refer to them.
- `history/snapshots/`: snapshots intentionally included by the exporter.
  Their presence or absence does not imply deletion of other history.
- `sync/base.json`: last mutually confirmed base and participants.
- `sync/canonical-state.json`: normalized logical state whose RFC 8785 bytes
  are hashed to identify a synchronization base.
- `sync/changeset.json`: base-relative operation list and operation payload
  references. Large payloads may be separate files under `sync/changes/`.
- `sync/applied-operations.json`: operation IDs and operation hashes already
  accepted for this `syncId`, used to make retries idempotent and detect ID
  reuse with different content.
- `sync/tombstones.json`: explicit deletion records with target, actor and
  base. Absence from a full snapshot is not a tombstone.
- `sync/conflicts.json`: unresolved or resolved conflict records and
  references to the alternative payloads.

For `full`, `project/portable.json`, `project/identity.json`,
`project/asset-references.json`, `opaque/index.json`, and
`sync/canonical-state.json` are required. The source platform snapshot is
required; the other platform snapshot is optional. Other `sync/` files are
optional. Every manifest carries completeness status and the canonical state
hash; for a changeset, that hash is the declared result state hash.
For `changeset`, `project/identity.json`, `sync/base.json`, and
`sync/changeset.json` are required, and completeness must be `complete`. A
changeset may include project/tool payloads, resources, tombstones, conflicts,
and an applied-operation ledger as needed; it need not duplicate the full
project.

## 3. Identity and synchronization semantics

`syncId` is generated once as a UUID and persists when a project is linked to
another participant or restored from backup. An intentional independent copy
gets a new `syncId` and new stable entity IDs. It is unrelated to
creation/update times. Identity mappings are append-only unless a user
explicitly repairs an incorrect mapping. A local ID collision does not merge
projects.

Every changeset identifies:

- `syncId`, expected `baseId`, and expected `baseHash` (the confirmed common
  base), plus `resultBaseId` and `resultStateHash`;
- a unique `changesetId`;
- operations with unique and stable `operationId`, actor device, strictly
  increasing per-device sequence, target type/ID, action, causal context,
  dependencies, and mandatory preconditions;
- a payload path for an upsert, or a tombstone ID for a deletion.

Before applying any operation, a receiver MUST confirm that the locally
persisted last confirmed `(syncId, baseId, stateHash)` exactly equals the
changeset's `(syncId, baseId, baseHash)`. Otherwise it rejects the changeset
without mutation and requires comparison or a full resynchronization. After
staging all operations, it MUST compute the resulting canonical state and
match `resultStateHash` before confirming the new base.

An operation ID identifies one immutable operation. A receiver records each
applied operation ID and a hash of the complete operation. Repeating the same
ID and operation hash is an idempotent no-op; reusing an ID with different
content is invalid and must be rejected. This ledger is a future durable
adapter responsibility and is not implemented by this contract-only stage.
Timestamps are informational only; ordering and concurrency use per-device
sequences, causal context, and explicit dependencies.

Conflict records retain the common base, target, competing operation IDs and
alternative payload references. The format does not choose a winner. A
receiver presents alternatives and records the explicit user resolution.

## 4. Paths, integrity, and resource status

All package paths use `/` separators and are relative to the ZIP root. The
single normative rule is `scryba-package-path` in
`schemas/package-path.schema.json`, with the semantic checks specified here.
Reject absolute paths, drive/UNC prefixes, backslashes, NUL/control characters,
empty segments, `.` or `..` segments, non-NFC path text, duplicate paths, and
paths whose Unicode NFKC case-folded collision keys match. For Windows
portability, also reject reserved device names (including names with
extensions), trailing dots/spaces, and characters forbidden in Windows path
components. ZIP symlinks, directory entries, encrypted entries, and
unsupported special file types are not permitted. JSON Schema regex is only a
first filter; ZIP readers MUST perform these semantic checks before extraction
and MUST use the same path test vectors on both platforms.

Each inventory entry's actual uncompressed byte count and SHA-256 must match
the declared values. The actual ZIP entry set must match the inventory
exactly, except for the required un-inventoried `manifest.json` and
`inventory.json`. JSON payloads must parse as UTF-8 JSON and validate against
their applicable schema. Each distinct SHA-256 byte sequence has exactly one
physical payload entry in the inventory; multiple logical references may
share it. Duplicate paths and duplicate physical content are not permitted.

The v2 interoperable baseline is:

| Limit | Maximum |
|---|---:|
| Compressed archive | 250 MiB |
| Total uncompressed payload | 500 MiB |
| One entry | 250 MiB |
| Entry count including manifest and inventory | 10,000 |
| Manifest or inventory JSON | 8 MiB each |
| One JSON payload | 64 MiB |
| Compression ratio for entries over 1 MiB | 1,000:1 |

Readers may impose a lower local limit, but must fail before applying any
content and report the limit. They must not truncate, skip, or mark content as
successfully imported. These are v2 contract limits; they do not change v1
limits.

Resource reference statuses:

- `included`: package path, SHA-256, size and media type are required.
- `external`: original URI is retained; no local bytes are implied.
- `missing`: expected source resource was not found.
- `inaccessible`: source exists or was referenced but could not be read.

Missing/inaccessible resources make the package incomplete for that resource
and require an explicit warning. External resources remain external; they
must not be treated as available offline.

## 10. Consolidated preservation, canonical state, and causal rules

This section is normative and resolves implementation ambiguities in earlier
sections.

### 10.1 Durable opaque preservation and completeness

`opaque/index.json` validates against `schemas/opaque-payloads.schema.json`.
Every opaque record has a stable UUID `opaqueId`, a namespace qualified by
origin platform/adapter, a kind, its original logical location and optional
JSON Pointer/module ID, associated reference identifiers, the exact stored
bytes' SHA-256/size/media type, and its canonical-state participation.
`contentPath` MUST be under `opaque/sha256/` and content-addressed. Opaque
namespaces are distinct from registered `tools/<tool-id>` and known portable
fields; unknown content MUST NOT be installed into a known module namespace
merely because names match.

For JSON, preservation means retaining the complete parsed JSON value without
dropping or rewriting unknown properties; for non-JSON, it means retaining
the exact bytes. Original logical location and references remain in the
registry even if the receiving platform cannot resolve them. An item marked
`unavailable` carries a reason and omission record but no content path, and
always makes the export incomplete. Re-export MUST
re-emit every retained opaque record and content entry. An application must
maintain this registry durably and associate it with the local project across
edits; keeping it only in the source ZIP does not satisfy this contract.
Changes to recognized fields must not overwrite an opaque record. Opaque IDs
must be unique and immutable; payload bytes may be shared by SHA-256.

Every manifest declares `completeness.status` as `complete` or `incomplete`,
an omissions list, and `userConfirmed`. An incomplete manifest lists each
unavailable or unretained content item and reason. Missing/inaccessible
resources or an opaque item that cannot be retained makes the package
incomplete. A complete export has an empty omissions list and
`userConfirmed: false`. An incomplete export can be written only after
explicit user confirmation, recorded as `userConfirmed: true`; it remains
labeled incomplete and discloses omissions. Exporters MUST compare retained
opaque IDs and hashes with the current registry before declaring completeness.
An incomplete package MUST NOT establish or advance a complete
synchronization base. A changeset used for synchronization must be complete.

### 10.2 Canonical state and changeset application

The canonical state document validates against
`schemas/canonical-state.schema.json`. `project` is the complete portable
project object with only its envelope fields `schemaVersion` and `syncId`
removed; every other recognized or unknown property participates. Before
hashing, adapters replace any mapped local entity IDs in that object with
their stable `syncEntityId` values. It also contains stable universal entity
IDs, a deduplicated physical resource hash/size/media-type table, all logical
resource references and their statuses/metadata, retained sync-relevant opaque
IDs/namespaces/origins/locations/references/hashes, active tombstones and
acknowledgements, the synchronized participant roster, and pending/resolved
conflict state. Resource URIs and missing/inaccessible reasons therefore
participate in the hash even when no bytes are packaged.
The canonical state excludes local project/entity IDs, local paths, source
app/adapter versions, last-access/open timestamps, editorial history not
selected for synchronization, ZIP metadata, and wall-clock timestamps.
Device-local opaque data is retained and exported but marked
`canonicalParticipation: "device-local"` with an explanation, so it is not
compared or synchronized as shared project state. Unknown data defaults to
canonical participation; adapters may classify it device-local only when
its content is genuinely local and the reason is retained.

Canonical bytes are the UTF-8 output of RFC 8785 JSON Canonicalization Scheme
over the canonical state object. The hash is lowercase SHA-256 of those exact
bytes. Object property order, insignificant JSON whitespace, ZIP order, and
platform serialization must not affect the result. Arrays preserve semantic
order unless the schema explicitly identifies them as sets. In the canonical
state, set-valued arrays are sorted by UTF-16 code-unit order using these keys:
`entityIds` by `(entityType, syncEntityId)`, `assets` by SHA-256, `resources`
by logical `reference`, `opaquePayloads` by `opaqueId`, `tombstones` by
`tombstoneId`, `participants` by `deviceId`, and `conflicts` by `conflictId`.
The uniqueness keys are respectively `(entityType, syncEntityId)`,
`sha256`, `reference`, `opaqueId`, `tombstoneId`, `deviceId`, and
`conflictId`. Before sorting or hashing, a validator MUST reject duplicate
keys; it MUST NOT select, merge, or overwrite tied entries. JSON Schema
`uniqueItems` rejects exact duplicate values, and the required semantic
validator rejects distinct objects with the same uniqueness key.
Related unordered arrays use these keys: asset-reference collections by
`reference`; sync-base participants by `deviceId`; changeset operations and
applied-operation ledger entries by `operationId`; per-device operation
sequences by `(actorDeviceId, sequence)`; tombstone acknowledgements by
`(deviceId, participantGeneration)`; conflict alternatives and conflict
operation references by `operationId`; opaque records by `opaqueId`; project
identity mappings by their declared platform/device/local-ID tuple and entity mappings by
`(entityType, syncEntityId)`; inventory payloads by path and physical SHA-256.
Other arrays retain their schema-defined semantic order and are not sorted.
Adapters apply the prescribed ordering only after duplicate-key rejection
and before RFC 8785 canonicalization.
Adapters MUST produce the same canonical object for equivalent shared state.

Each changeset MUST carry `baseId`, `baseHash`, `resultBaseId`, and
`resultStateHash`. Each operation has a stable unique ID and mandatory precondition: either
`{"targetState":"absent"}` for a new target or `{"sha256":"..."}` for the
exact prior target bytes. An upsert additionally carries the hash of its
resulting payload; a delete references a tombstone. Each operation records
its actor device, sequence, and causal context. A receiver compares
the expected base tuple with its last confirmed base before staging any
change; mismatches are rejected without applying partial operations. After
staging, the receiver verifies the result state hash before confirming it.

The applied-operation ledger is persistent per `syncId`. If the ID and
operation hash match an entry, the operation is reported as already applied
and has no further effect. If the ID exists with another hash, reject it as
operation-ID reuse. Ledger records cannot be discarded while a participant
may retry an older changeset; compacting them requires a confirmed base beyond
all such operations.

### 10.3 Tombstones, causal concurrency, and participant lifecycle

A tombstone identifies the deleted universal entity, `tombstoneId`,
`operationId`, deleting device, per-device sequence, base, and causal context
(the highest sequence observed for each participant). It is retained
indefinitely unless every currently active participant has acknowledged a
base that includes that tombstone. Passage of time alone never permits
removal. Offline participants remain active and block garbage collection.

Participants in a base have stable `deviceId`, platform, local project ID,
state hash, participant generation, and status `active`, `revoked`, or
`needsResync`. Revocation is an explicit recorded state transition. A revoked
device cannot submit old changesets; rejoining requires a full synchronization
from the current confirmed base and a new participant generation. A device
that lost its base or restores an older backup is `needsResync`; it may retain
the restored project state, but cannot apply changesets or publish old
operations until a new full synchronization establishes a base. Backup
restoration preserves `syncId` and entity identities; it does not roll the
shared base backward.

Two operations on the same target are concurrent if neither operation is in
the other's causal context and neither transitively depends on the other.
Concurrent upserts, and an upsert concurrent with a delete, create a conflict;
the format selects no winner. Until explicit resolution, a tombstoned entity
cannot be recreated by an operation whose causal context does not include the
delete. Resolution is a new operation based on the latest confirmed state and
must reference the conflict and chosen alternative. These rules prevent
silent resurrection without imposing last-writer-wins.

### 10.4 Import identity modes and v1 identity

Import intent is a user/application decision, not inferred from package
timestamps or project similarity:

- **Link project:** preserve `syncId` and universal entity IDs; add the local
  participant mapping and require a complete base handshake.
- **Restore backup:** preserve `syncId` and entity IDs and restore the
  snapshot, but mark synchronization `needsResync` until a current full base
  is confirmed.
- **Create independent copy:** generate a new `syncId` and new universal
  entity IDs, rewrite internal references, preserve all content and opaque
  records, and retain the original IDs only as provenance. The copy has no
  synchronization link to the source.

A v1 project has no trusted universal `syncId`. On explicit first v2
enrollment, generate a random UUID once and persist it against that local
project; check the local project catalog for collision before committing.
Repeated imports into separate local projects receive distinct IDs unless a
user explicitly chooses Link and confirms the relationship. Never infer
identity from title, timestamps, or content similarity. Preserve the complete
v1 package/project/resources as an opaque legacy payload when no v2 mapping
exists. Importing v1 alone must not rewrite it or silently perform an
irreversible conversion.

### 10.5 Inventory, references, and path validation

`inventory.json` is the canonical list of physical payload entries. Its paths
are unique under the normalized collision key, and its SHA-256 values are
unique: identical bytes are stored once and referenced many times. A
resource reference with status `included` MUST resolve to exactly one
inventory entry with role `asset` and matching path, SHA-256, byte size and
media type. Its `contentId`, if present, must equal `sha256:<digest>`.
Manifest resource declarations and `project/asset-references.json` must
describe the same logical references and status/content metadata. A reference
cannot point to a tool JSON, opaque blob, or other incompatible role.

Path collision keys use the complete Unicode 15.1.0 `NFKC_Casefold`
operation: apply the per-code-point `NFKC_CF` mappings from
`DerivedNormalizationProps.txt`, then NFC using the Unicode 15.1.0 canonical
decomposition, combining-class, and composition data. Inputs must be valid
Unicode and already NFC; reject rather than silently rewrite non-NFC names.
The test-only reference implementation is
`tests/helpers/unicode-15.1-nfkc-casefold.cjs`. It embeds generated tables
whose source SHA-256 values are
`8875dccee2bc1a7c1fe568a3b502a9e78c9e0495afd96b6568b4294d0ed1f7e1`
(`DerivedNormalizationProps.txt`) and
`2fc713e6a31a87c4850a37fe2caffa4218180fadb5de86b43a143ddb4581fb86`
(`UnicodeData.txt`), from the official Unicode 15.1.0 UCD. The reference
implementation verifies its embedded-table digest and uses no OS locale or
runtime Unicode normalization behavior. Implementations on either platform
MUST produce the same keys; alternate implementations must pass the shared
vectors and conform to the specified Unicode version.
Reject Windows DOS device components (CON, PRN, AUX, NUL, COM1–COM9,
LPT1–LPT9 and superscript 1/2/3 variants, case-insensitive, with or without
extensions), `<>:"|?*`, trailing dot/space, aliases after normalization,
and any component that becomes empty, `.` or `..`. The shared fixture
`package-path-vectors.json` is mandatory input to both semantic validators.
The schema's `format` and regex are early checks only: extraction code must
validate central-directory names before writing, reject duplicate/ambiguous
names before normalization, and extract to a fresh staging location.

### 10.6 Security boundaries and test levels

SHA-256 detects byte mismatch only when the expected digest is trusted; it
does not authenticate a sender or provide confidentiality. ZIP does not
encrypt. Local transport protection and encryption/authentication of a
manually exported file are separate future decisions and are not implemented
here.

Current tests are **structural/conformance tests** over schemas, fictitious
fixtures, test-only package builders, semantic vectors, and simulated state
transitions. They do not execute v2 production adapters, persist opaque data
through a real app edit, or prove Desktop/Mobile integration. Those require
future **integration tests** against each real adapter and local persistence
implementation, including import-edit-export and failure recovery.

## 5. Compatibility and v1

Readers dispatch strictly by `manifest.format` and integer `formatVersion`.
Version 1 continues through the existing v1 reader. Version 2 uses these
schemas. Unknown major versions are unsupported and must not be interpreted
as v1 or partially imported.

A future v1 adapter may create an in-memory v2 envelope for comparison or
preview. It must retain the original v1 manifest, project JSON, resource map,
history entries and unknown ZIP entries as opaque legacy payloads. A normal
v1 import must not silently rewrite the file or re-export it as v2. Conversion
is explicit, reports unconvertible/missing resources, and leaves the original
package recoverable. V1 `project.id` becomes a local-ID mapping; it is not
reused as `syncId`.

Format version, app version and adapter version are independent. Adapter
versions identify transformation behavior and do not imply that the package
schema has changed. Unknown schema properties are allowed in extensible
payloads. Required core fields stay strict; readers preserve, rather than
reject or erase, extension data they do not understand.

## 6. Current implementation boundary

The v1 implementation currently uses:

- Desktop: `src/projectExporter.js`, `src/projectImporter.js`,
  `src/scrybaValidator.js`, with IPC orchestration in `main.js`.
- Mobile: `www/js/project-transfer.js`, with UI invocation in `www/js/app.js`.

Those paths are intentionally not changed by this contract-only stage. The
current v1 exporters/importers have platform-specific mappings and limits;
they are not v2 validators. The schema and fixture suite below validates the
v2 contract in isolation and must not be presented as production v2 package
support.

### Confirmed v1 behavior relevant to the contract

- Desktop exports a copy of the project object, removes `folderPath`, rewrites
  recognized local image references and includes readable audio and
  `.scryba-history` snapshots. It writes `project/project.json`,
  `metadata/resource-map.json`, and a v1 manifest. The implementations are
  `prepareProject` in `src/projectExporter.js` and `validateScrybaPackage`,
  `prepareImport`, and `extractAndImport` in the validator/importer modules.
- Desktop v1 limits are 1 GiB compressed, 2 GiB total uncompressed, 512 MiB
  per entry, 10,000 entries, and a 64 MiB primary project JSON. Its importer
  stages extraction, validates entry hashes, detects same-ID duplicates,
  offers copy/replace/cancel for changed duplicates, and backs up before
  replacement.
- Mobile v1 derives a legacy Desktop-shaped object from separate IndexedDB
  project/tool records and binary assets. `mobileData` is a sidecar used to
  retain Mobile-specific information. Its current limits are 250 MiB
  compressed, 500 MiB total uncompressed, and 10,000 entries; it materializes
  package content in memory.
- Mobile's current converter maps only the first mind map into the legacy
  `diagram` field; other maps rely on the sidecar. Its import path has
  timestamp-dependent sidecar merging and historical ZIP entries are not
  restored as Mobile history by the inspected code. These are v1 behaviors,
  not v2 rules, and this work does not change them.
- Desktop tests use `node --test` with CommonJS. Mobile tests use
  `node --test` in an ES module package. Ajv 8 with Draft 2020-12 support is
  added as a development dependency in both apps so the same JSON Schema
  contract is executable in both test runners.

## 7. Conformance and future implementation sequence

1. Freeze this schema set and shared limits; agree how an existing v1 project
   receives a persistent `syncId` without confusing copies.
2. Add read-only v1-to-envelope adapters that retain original bytes/data.
3. Add v2 full package generation and validation, without replacing v1 flows.
4. Test opaque preservation and full round trips for each platform.
5. Add changeset/base/tombstone/conflict generation and user preview.
6. Only in a separately approved stage, connect changesets to authenticated
   transport, chunking, resumption, backup, and atomic application.

## 8. Security properties and non-properties

Path, size, entry-count, CRC and SHA-256 checks protect against malformed,
truncated, mismatched and unsafe package contents. They do not authenticate
the exporter. Do not describe SHA-256 as a signature. Authentication or
signatures, if later needed, require a separately specified trust/key model.
No v2 package format feature itself provides Wi-Fi, WebSocket, QR pairing,
encryption, backup, atomic filesystem writes or conflict policy.

## 9. Contract files

The canonical documentation, schemas, and fictitious reference fixtures are
mirrored byte-for-byte under `docs/scryba-v2/` in both official app folders.
The conformance tests are local to each app because their test module systems
differ. They exercise the same cases and schema set; they are test-only
checks, not a production package reader or writer.
