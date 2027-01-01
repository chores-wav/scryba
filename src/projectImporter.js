const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { pipeline } = require('node:stream/promises');
const { Readable, Transform, Writable } = require('node:stream');
const { ZipReader } = require('@zip.js/zip.js');
const { Uint8ArrayWriter } = require('@zip.js/zip.js');
const { FileHandleReader, validateScrybaPackage, safeZipPath, VALIDATOR_LIMITS } = require('./scrybaValidator');
const { collectStringRefs, decodeDataUrl } = require('./projectExporter');

const MAX_PROJECT_JSON = 64 * 1024 * 1024;
const MAX_MAP_JSON = 8 * 1024 * 1024;
const importCommitQueues = new Map();

async function withStorageCommitLock(storageRoot, operation) {
  const key = path.resolve(storageRoot);
  const previous = importCommitQueues.get(key) || Promise.resolve();
  let release;
  const current = new Promise(resolve => { release = resolve; });
  importCommitQueues.set(key, current);
  await previous;
  try {
    return await operation();
  } finally {
    release();
    if (importCommitQueues.get(key) === current) importCommitQueues.delete(key);
  }
}

function hashFile(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256'); let size = 0;
    const stream = fs.createReadStream(filePath);
    stream.on('data', chunk => { size += chunk.length; hash.update(chunk); });
    stream.on('error', reject);
    stream.on('end', () => resolve({ size, sha256: hash.digest('hex') }));
  });
}

function inside(root, target) {
  const relative = path.relative(root, target);
  return relative === '' || (relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative));
}

function safeName(value) {
  const cleaned = String(value || 'Projeto sem nome').trim().replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').replace(/[. ]+$/g, '').slice(0, 100) || 'Projeto sem nome';
  return /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(cleaned) ? `_${cleaned}` : cleaned;
}

function stable(value) {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map(key => [key, stable(value[key])]));
  return value;
}

function comparableProject(project) {
  const copy = structuredClone(project);
  delete copy.folderPath; delete copy.lastSavedAt; delete copy.updatedAt;
  for (const ref of collectStringRefs(copy)) {
    if (/^https?:\/\//i.test(ref.value) || ref.value.startsWith('//')) continue;
    if (ref.htmlPointer) {
      const html = getPointer(copy, ref.htmlPointer);
      const escaped = ref.value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      setPointer(copy, ref.htmlPointer, html.replace(new RegExp(`(\\bsrc\\s*=\\s*)(["'])${escaped}\\2`, 'i'), '$1"<local-image>"'));
    } else if (ref.value.startsWith('data:image/') || path.isAbsolute(ref.value) || /^file:/i.test(ref.value) || !/^[a-z]+:\/\//i.test(ref.value)) {
      setPointer(copy, ref.pointer, '<local-image>');
    }
  }
  return JSON.stringify(stable(copy));
}

function getPointer(object, pointer) {
  return pointer.split('/').slice(1).reduce((value, part) => value?.[part.replace(/~1/g, '/').replace(/~0/g, '~')], object);
}
function setPointer(object, pointer, value) {
  const parts = pointer.split('/').slice(1).map(part => part.replace(/~1/g, '/').replace(/~0/g, '~'));
  const key = parts.pop(); const parent = parts.reduce((item, part) => item[part], object);
  if (parent) parent[key] = value;
}

async function hashReferencedMedia(project, folderPath) {
  const result = new Set();
  for (const ref of collectStringRefs(project)) {
    const value = ref.value;
    if (/^https?:\/\//i.test(value) || value.startsWith('//')) continue;
    const data = value.startsWith('data:image/') ? decodeDataUrl(value) : null;
    if (data) { result.add(crypto.createHash('sha256').update(data.buffer).digest('hex')); continue; }
    let filePath;
    try {
      filePath = /^file:/i.test(value) ? require('node:url').fileURLToPath(value) : path.isAbsolute(value) ? value : path.resolve(folderPath, value);
    } catch (_) { continue; }
    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) continue;
    const ext = path.extname(filePath).toLowerCase();
    if (!['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.svg', '.avif', '.ico'].includes(ext)) continue;
    result.add((await hashFile(filePath)).sha256);
  }
  return [...result].sort();
}

async function hashAudioDirectory(folderPath) {
  const result = [];
  const root = path.join(folderPath, 'assets', 'audio');
  if (!fs.existsSync(root)) return result;
  async function walk(dir) {
    for (const item of await fs.promises.readdir(dir, { withFileTypes: true })) {
      const full = path.join(dir, item.name);
      if (item.isSymbolicLink()) continue;
      if (item.isDirectory()) await walk(full);
      else if (item.isFile()) result.push((await hashFile(full)).sha256);
    }
  }
  await walk(root);
  return result.sort();
}

async function hashOpaqueDirectory(folderPath) {
  const result = [];
  const root = path.join(folderPath, 'assets', 'opaque');
  if (!fs.existsSync(root)) return result;
  async function walk(dir) {
    for (const item of await fs.promises.readdir(dir, { withFileTypes: true })) {
      const full = path.join(dir, item.name);
      if (item.isSymbolicLink()) continue;
      if (item.isDirectory()) await walk(full);
      else if (item.isFile()) result.push({
        path: `assets/opaque/${path.relative(root, full).split(path.sep).join('/')}`,
        ...(await hashFile(full))
      });
    }
  }
  await walk(root);
  return result.sort((left, right) => left.path.localeCompare(right.path));
}

function readIndex(storageRoot) {
  const indexPath = path.join(storageRoot, 'projects-index.json');
  if (!fs.existsSync(indexPath)) return [];
  if (fs.lstatSync(indexPath).isSymbolicLink()) throw new Error('O índice de projetos é um link simbólico e não pode ser alterado com segurança.');
  const parsed = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
  return Array.isArray(parsed) ? parsed : [];
}

async function writeAtomicJson(filePath, value) {
  const temporaryPath = `${filePath}.${crypto.randomUUID()}.tmp`;
  try {
    await fs.promises.writeFile(temporaryPath, JSON.stringify(value, null, 2), { flag: 'wx' });
    await fs.promises.rename(temporaryPath, filePath);
  } catch (error) {
    await fs.promises.rm(temporaryPath, { force: true }).catch(() => {});
    throw error;
  }
}

async function recoverPendingImport(storageRoot) {
  const root = path.resolve(storageRoot);
  const journalPath = path.join(root, '.scryba-import-journal.json');
  if (!fs.existsSync(journalPath)) {
    for (const entry of await fs.promises.readdir(root, { withFileTypes: true })) {
      if (entry.isDirectory() && !entry.isSymbolicLink() && /^\.scryba-import-/.test(entry.name)) {
        await fs.promises.rm(path.join(root, entry.name), { recursive: true, force: true });
      }
    }
    return false;
  }
  if (fs.lstatSync(journalPath).isSymbolicLink()) throw new Error('O registro de recuperação da importação é um link simbólico.');
  const journal = JSON.parse(await fs.promises.readFile(journalPath, 'utf8'));
  if (!journal || journal.version !== 1 || typeof journal.projectId !== 'string' ||
      !['import', 'copy', 'replace'].includes(journal.strategy) ||
      typeof journal.destination !== 'string' || typeof journal.stagingRoot !== 'string') {
    throw new Error('O registro de recuperação da importação está inválido; nenhum arquivo foi removido.');
  }
  const resolveInsideRoot = relative => {
    if (typeof relative !== 'string' || path.isAbsolute(relative)) throw new Error('O registro de recuperação contém um caminho absoluto inválido.');
    const target = path.resolve(root, relative);
    if (!inside(root, target)) throw new Error('O registro de recuperação aponta para fora da pasta de armazenamento.');
    return target;
  };
  const destination = resolveInsideRoot(journal.destination);
  const stagingRoot = resolveInsideRoot(journal.stagingRoot);
  const previousFolder = journal.previousFolder ? resolveInsideRoot(journal.previousFolder) : null;
  const backup = journal.backup ? resolveInsideRoot(journal.backup) : null;
  if (!fs.existsSync(destination)) {
    await fs.promises.rm(stagingRoot, { recursive: true, force: true });
    if (backup && backup.startsWith(path.join(root, '.scryba-backups') + path.sep)) {
      await fs.promises.rm(backup, { recursive: true, force: true });
    }
    await fs.promises.rm(journalPath, { force: true });
    return true;
  }
  const projectPath = path.join(destination, 'project.json');
  if (fs.lstatSync(destination).isSymbolicLink() || !fs.existsSync(projectPath) || fs.lstatSync(projectPath).isSymbolicLink()) {
    throw new Error('A pasta importada registrada para recuperação está incompleta ou insegura; nenhum arquivo foi removido.');
  }
  const project = JSON.parse(await fs.promises.readFile(projectPath, 'utf8'));
  if (project?.id !== journal.projectId) throw new Error('O ID do projeto não corresponde ao registro de recuperação; nenhum arquivo foi removido.');
  const index = readIndex(root);
  const entry = {
    id: project.id,
    title: project.title,
    type: project.type,
    folderPath: path.relative(root, destination) || '.'
  };
  let nextIndex;
  if (journal.strategy === 'replace') {
    nextIndex = index.filter(item => item.id !== project.id);
    nextIndex.push(entry);
  } else {
    const existing = index.find(item => item.id === project.id);
    if (existing && path.resolve(root, existing.folderPath || '.') !== destination) {
      throw new Error('A recuperação encontrou outro projeto com o mesmo ID; nenhum arquivo foi sobrescrito.');
    }
    nextIndex = existing ? index.map(item => item.id === project.id ? entry : item) : [...index, entry];
  }
  await writeAtomicJson(path.join(root, 'projects-index.json'), nextIndex);
  if (journal.strategy === 'replace' && previousFolder && previousFolder !== destination) {
    await fs.promises.rm(previousFolder, { recursive: true, force: true }).catch(() => {});
  }
  await fs.promises.rm(stagingRoot, { recursive: true, force: true });
  await fs.promises.rm(journalPath, { force: true });
  return true;
}

function listIndexedProjects(storageRoot) {
  const index = readIndex(storageRoot);
  const paths = new Map();
  for (const entry of index) {
    if (!entry?.folderPath) continue;
    const candidate = path.isAbsolute(entry.folderPath) ? path.resolve(entry.folderPath) : path.resolve(storageRoot, entry.folderPath);
    if (inside(storageRoot, candidate)) paths.set(candidate.toLowerCase(), candidate);
  }
  for (const base of [storageRoot, path.join(storageRoot, 'projects')]) {
    if (!fs.existsSync(base)) continue;
    for (const item of fs.readdirSync(base, { withFileTypes: true })) {
      if (!item.isDirectory() || item.isSymbolicLink()) continue;
      const candidate = path.join(base, item.name);
      if (fs.existsSync(path.join(candidate, 'project.json'))) paths.set(candidate.toLowerCase(), candidate);
    }
  }
  const projects = [];
  for (const folderPath of paths.values()) {
    try {
      const project = JSON.parse(fs.readFileSync(path.join(folderPath, 'project.json'), 'utf8'));
      if (project?.id) projects.push({ project, folderPath });
    } catch (_) {}
  }
  return { index, projects };
}

async function findDuplicate(storageRoot, incomingProject, manifest) {
  const { projects } = listIndexedProjects(storageRoot);
  const matches = projects.filter(item => item.project.id === incomingProject.id);
  if (!matches.length) return { kind: 'none', titleCollision: projects.some(item => String(item.project.title).toLocaleLowerCase() === String(incomingProject.title).toLocaleLowerCase()) };
  const packedMedia = manifest.files.filter(file => file.path.startsWith('assets/media/')).map(file => file.sha256.toLowerCase()).sort();
  const packedAudio = manifest.files.filter(file => file.path.startsWith('assets/audio/')).map(file => file.sha256.toLowerCase()).sort();
  const packedOpaque = manifest.files.filter(file => file.path.startsWith('assets/opaque/'))
    .map(file => ({ path: file.path, size: file.size, sha256: file.sha256.toLowerCase() }))
    .sort((left, right) => left.path.localeCompare(right.path));
  const incomingProjectContent = comparableProject(incomingProject);
  for (const match of matches) {
    if (comparableProject(match.project) !== incomingProjectContent) continue;
    const existingMedia = await hashReferencedMedia(match.project, match.folderPath);
    const existingAudio = await hashAudioDirectory(match.folderPath);
    const existingOpaque = await hashOpaqueDirectory(match.folderPath);
    if (JSON.stringify(existingMedia) === JSON.stringify([...new Set(packedMedia)].sort()) &&
        JSON.stringify(existingAudio) === JSON.stringify(packedAudio) &&
        JSON.stringify(existingOpaque) === JSON.stringify(packedOpaque)) {
      return { kind: 'same', folderPath: match.folderPath, project: { id: match.project.id, title: match.project.title } };
    }
  }
  return { kind: 'different', folderPath: matches[0].folderPath, project: { id: matches[0].project.id, title: matches[0].project.title } };
}

async function copyArchiveSnapshot(sourcePath, targetPath, onProgress = () => {}, totalBytes = 0) {
  const hash = crypto.createHash('sha256'); let size = 0;
  const measure = new Transform({ transform(chunk, _encoding, callback) {
    size += chunk.length; hash.update(chunk);
    onProgress({ phase: 'snapshot', bytes: size, totalBytes, progress: totalBytes ? Math.round(size / totalBytes * 5) : 0 });
    callback(null, chunk);
  } });
  await pipeline(fs.createReadStream(sourcePath), measure, fs.createWriteStream(targetPath, { flags: 'wx' }));
  return { size, sha256: hash.digest('hex') };
}

async function readEntryJson(entry, maxBytes) {
  if (entry.uncompressedSize > maxBytes) throw new Error(`${entry.filename} excede o limite de leitura.`);
  const data = await entry.getData(new Uint8ArrayWriter());
  if (data.byteLength > maxBytes) throw new Error(`${entry.filename} excede o limite de leitura.`);
  return JSON.parse(Buffer.from(data).toString('utf8'));
}

async function prepareImport({ sourcePath, storageRoot, tempDirectory, onProgress = () => {} }) {
  const root = fs.mkdtempSync(path.join(tempDirectory, 'scryba-import-preview-'));
  const archivePath = path.join(root, 'snapshot.scryba');
  try {
    const sourceStat = await fs.promises.stat(sourcePath);
    if (!sourceStat.isFile()) throw new Error('O pacote selecionado não é um arquivo regular.');
    if (sourceStat.size > VALIDATOR_LIMITS.maxArchiveBytes) throw new Error(`O pacote excede o limite de ${VALIDATOR_LIMITS.maxArchiveBytes} bytes.`);
    const snapshot = await copyArchiveSnapshot(sourcePath, archivePath, onProgress, sourceStat.size);
    onProgress({ phase: 'validating', progress: 5 });
    const validation = await validateScrybaPackage(archivePath, { onProgress });
    if (!['valid', 'valid-with-warnings', 'incomplete'].includes(validation.status)) {
      await fs.promises.rm(root, { recursive: true, force: true });
      return { success: false, error: validation.failures.map(item => item.message).join('\n') || `Pacote ${validation.status}.`, validation };
    }
    const zipReader = new ZipReader(new FileHandleReader(archivePath), { strictness: 'strict', filenameValidation: 'strict', useWebWorkers: false });
    try {
      const entries = await zipReader.getEntries();
      const byName = new Map(entries.map(entry => [entry.filename, entry]));
      const manifest = await readEntryJson(byName.get('manifest.json'), 8 * 1024 * 1024);
      const project = await readEntryJson(byName.get('project/project.json'), MAX_PROJECT_JSON);
      const resourceMap = await readEntryJson(byName.get('metadata/resource-map.json'), MAX_MAP_JSON);
      const conflict = await findDuplicate(storageRoot, project, manifest);
      const mediaCount = manifest.files.filter(file => file.path.startsWith('assets/media/')).length;
      const audioCount = manifest.files.filter(file => file.path.startsWith('assets/audio/')).length;
      const historyCount = manifest.files.filter(file => file.path.startsWith('history/')).length;
      const locations = project.locations || project.places || project.world?.locations || [];
      return {
        success: true, snapshot, archivePath, root, validation, manifest, project, resourceMap, conflict,
        preview: {
          title: project.title || manifest.project.title || 'Projeto sem nome', type: project.type || manifest.project.type || 'unknown',
          description: project.description || '', id: project.id, chapters: project.chapters?.length || 0,
          characters: project.characters?.length || 0, locations: Array.isArray(locations) ? locations.length : 0,
          diagramNodes: project.diagram?.nodes?.length || 0, moodboard: project.moodboard?.length || 0,
          media: mediaCount, audio: audioCount, history: historyCount, integrity: validation.status,
          warnings: validation.warnings
        }
      };
    } finally {
      await zipReader.close().catch(() => {});
      await zipReader.reader?.close?.().catch(() => {});
    }
  } catch (error) {
    await fs.promises.rm(root, { recursive: true, force: true }).catch(() => {});
    return { success: false, error: error.message };
  }
}

function applyResourceMap(project, resourceMap, archiveFiles) {
  const available = new Set(archiveFiles);
  for (const item of resourceMap.references) {
    if (!item || item.status !== 'included' || typeof item.path !== 'string') continue;
    if (!safeZipPath(item.path) || !available.has(item.path) || !/^(assets\/(audio|media)\/)/.test(item.path)) throw new Error(`Mapa de recursos aponta para um arquivo ausente ou inválido: ${item.path}`);
    if (/^history\//.test(item.reference || '')) continue;
    applyMappedReference(project, item.reference, item.path);
  }
  clearSourceAbsoluteRefs(project);
}

function clearSourceAbsoluteRefs(project) {
  // Packages with older maps may retain absolute image paths; never persist paths from the source machine.
  for (const ref of collectStringRefs(project)) {
    if (!path.isAbsolute(ref.value) && !/^file:/i.test(ref.value)) continue;
    if (/^https?:\/\//i.test(ref.value)) continue;
    if (ref.htmlPointer) {
      const html = getPointer(project, ref.htmlPointer);
      setPointer(project, ref.htmlPointer, html.replace(ref.value, ''));
    } else setPointer(project, ref.pointer, '');
  }
}

function applyMappedReference(project, reference, internalPath) {
  const pointer = String(reference || '').replace(/#htmlsrc\d+$/, '');
  const pointerParts = pointer.split('/').slice(1).map(part => part.replace(/~1/g, '/').replace(/~0/g, '~'));
  if (!pointer.startsWith('/') || pointerParts.some(part => ['__proto__', 'prototype', 'constructor'].includes(part))) throw new Error(`Caminho de referência JSON inválido: ${reference}`);
  const marker = String(reference || '').match(/^(.*)#htmlsrc(\d+)$/);
  if (marker) {
    const html = getPointer(project, marker[1]);
    if (typeof html !== 'string') throw new Error(`Referência HTML inválida no mapa: ${reference}`);
    const sourcePattern = /(\bsrc\s*=\s*)(["'])(.*?)\2/gi;
    let index = -1;
    const next = html.replace(sourcePattern, (whole, prefix, quote) => {
      index++;
      return index === Number(marker[2]) ? `${prefix}${quote}${internalPath}${quote}` : whole;
    });
    setPointer(project, marker[1], next);
  } else {
    try { setPointer(project, reference, internalPath); }
    catch (_) { throw new Error(`Referência inválida no mapa de recursos: ${reference}`); }
  }
}

async function extractAndImport(session, { storageRoot, strategy = 'import', confirmReplace = async () => true, onProgress = () => {} }) {
  if (await hashFile(session.archivePath).then(value => value.sha256) !== session.snapshot.sha256) throw new Error('O pacote preparado foi alterado. Selecione-o novamente.');
  const revalidation = await validateScrybaPackage(session.archivePath, { onProgress });
  if (!['valid', 'valid-with-warnings', 'incomplete'].includes(revalidation.status)) throw new Error(revalidation.failures.map(item => item.message).join('\n') || 'O pacote deixou de ser válido.');
  if (path.resolve(storageRoot) !== path.resolve(session.storageRoot)) throw new Error('A pasta central de armazenamento mudou durante a importação.');
  let current = await findDuplicate(storageRoot, session.project, session.manifest);
  const preflight = current;
  if (current.kind === 'same') throw new Error('Este projeto, com o mesmo conteúdo, já existe no Scryba.');
  if (current.kind === 'different' && !['copy', 'replace'].includes(strategy)) throw new Error('Escolha importar como cópia, substituir com backup ou cancelar.');
  if (current.kind !== 'different' && strategy !== 'import') throw new Error('A opção de duplicata não corresponde ao estado atual do armazenamento.');
  if (current.kind === 'different' && strategy === 'replace' && !(await confirmReplace(current.project))) throw new Error('Substituição cancelada pelo usuário.');

  const stagingRoot = fs.mkdtempSync(path.join(storageRoot, '.scryba-import-'));
  const stagedProject = path.join(stagingRoot, 'project');
  let destination = null;
  let backup = null;
  let indexTemp = null;
  let indexCommitted = false;
  let projectCommitted = false;
  let cleanupWarning = '';
  let journalWritten = false;
  try {
    fs.mkdirSync(stagedProject, { recursive: true });
    const zipReader = new ZipReader(new FileHandleReader(session.archivePath), { strictness: 'strict', filenameValidation: 'strict', useWebWorkers: false });
    try {
      const entries = await zipReader.getEntries();
      const byName = new Map(entries.map(entry => [entry.filename, entry]));
      const inventory = new Map(session.manifest.files.map(item => [item.path, item]));
      let completed = 0;
      for (const entry of entries) {
        if (entry.filename === 'manifest.json') continue;
        const item = inventory.get(entry.filename);
        if (!item || !safeZipPath(entry.filename)) throw new Error(`Entrada sem inventário ou caminho inseguro: ${entry.filename}`);
        let relativePath;
        if (entry.filename === 'project/project.json') relativePath = 'project.json';
        else if (entry.filename.startsWith('history/')) relativePath = `.scryba-history/${entry.filename.slice('history/'.length)}`;
        else relativePath = entry.filename;
        if (!/^(project\.json|\.scryba-history\/|assets\/|metadata\/)/.test(relativePath)) throw new Error(`Papel de arquivo não permitido: ${relativePath}`);
        const target = path.resolve(stagedProject, ...relativePath.split('/'));
        if (!inside(stagedProject, target)) throw new Error(`Caminho de extração escaparia do staging: ${entry.filename}`);
        await fs.promises.mkdir(path.dirname(target), { recursive: true });
        const handle = await fs.promises.open(target, 'wx');
        const hash = crypto.createHash('sha256'); let size = 0; let position = 0;
        try {
          const sink = new WritableStream({
            async write(chunk) {
              const buffer = Buffer.from(chunk); size += buffer.length;
              if (size > item.size || size > 512 * 1024 * 1024) throw new Error(`Tamanho excedido durante extração: ${entry.filename}`);
              hash.update(buffer);
              let written = 0;
              while (written < buffer.length) {
                const result = await handle.write(buffer, written, buffer.length - written, position + written);
                if (!result.bytesWritten) throw new Error(`Falha ao gravar ${entry.filename}`);
                written += result.bytesWritten;
              }
              position += buffer.length;
            }
          });
          await entry.getData(sink, { checkCrc32: true });
          await handle.sync();
        } finally { await handle.close(); }
        if (size !== item.size || hash.digest('hex').toLowerCase() !== item.sha256.toLowerCase()) throw new Error(`Integridade divergente após extração: ${entry.filename}`);
        completed++;
        onProgress({ phase: 'extracting', progress: Math.round(completed / session.manifest.files.length * 75), completed, total: session.manifest.files.length });
      }
      const projectPath = path.join(stagedProject, 'project.json');
      const project = JSON.parse(await fs.promises.readFile(projectPath, 'utf8'));
      applyResourceMap(project, session.resourceMap, [...inventory.keys()]);
      let projectId = project.id;
      if (current.kind === 'different' && strategy === 'copy') projectId = `project-${crypto.randomUUID()}`;
      project.id = projectId;
      project.folderPath = '';
      project.lastSavedAt = new Date().toISOString();
      await fs.promises.writeFile(projectPath, JSON.stringify(project, null, 2), { flag: 'w' });

      // Re-hash each extracted archive member from disk before committing the folder.
      let verified = 0;
      for (const item of session.manifest.files) {
        if (item.path === 'project/project.json') continue; // The project copy intentionally receives a new local folderPath below.
        const relativePath = item.path === 'project/project.json' ? 'project.json' : item.path.startsWith('history/') ? `.scryba-history/${item.path.slice(8)}` : item.path;
        const filePath = path.resolve(stagedProject, ...relativePath.split('/'));
        if (!inside(stagedProject, filePath)) throw new Error(`Caminho restaurado inseguro: ${relativePath}`);
        const actual = await hashFile(filePath);
        if (actual.size !== item.size || actual.sha256 !== item.sha256) throw new Error(`Arquivo restaurado falhou na conferência: ${item.path}`);
        verified++;
        onProgress({ phase: 'verifying', progress: 75 + Math.round(verified / session.manifest.files.length * 15), completed: verified, total: session.manifest.files.length });
      }
      if (current.kind === 'different' && strategy === 'copy') {
        for (const item of session.manifest.files.filter(file => file.path.startsWith('history/'))) {
          const snapshotPath = path.join(stagedProject, '.scryba-history', item.path.slice('history/'.length));
          try {
            const snapshot = JSON.parse(await fs.promises.readFile(snapshotPath, 'utf8'));
            if (snapshot && typeof snapshot === 'object' && !Array.isArray(snapshot) && Object.hasOwn(snapshot, 'id')) {
              snapshot.id = projectId;
              await fs.promises.writeFile(snapshotPath, JSON.stringify(snapshot, null, 2), 'utf8');
            }
          } catch (error) { throw new Error(`Não foi possível associar o histórico à cópia: ${error.message}`); }
        }
      }

      const historyMap = new Map();
      for (const reference of session.resourceMap.references) {
        const match = String(reference.reference || '').match(/^history\/([^/]+\.json)(\/.*)$/i);
        if (!match || reference.status !== 'included') continue;
        if (!safeZipPath(reference.path) || !inventory.has(reference.path)) throw new Error(`Referência histórica inválida: ${reference.path}`);
        if (!historyMap.has(match[1])) historyMap.set(match[1], []);
        historyMap.get(match[1]).push({ reference: match[2], path: reference.path });
      }
      for (const [fileName, references] of historyMap) {
        const snapshotPath = path.join(stagedProject, '.scryba-history', fileName);
        const snapshotStat = await fs.promises.stat(snapshotPath);
        if (snapshotStat.size > MAX_PROJECT_JSON) throw new Error(`O snapshot ${fileName} excede o limite de reconstrução segura.`);
        const snapshot = JSON.parse(await fs.promises.readFile(snapshotPath, 'utf8'));
        for (const reference of references) applyMappedReference(snapshot, reference.reference, reference.path);
        clearSourceAbsoluteRefs(snapshot);
        if (current.kind === 'different' && strategy === 'copy' && snapshot && typeof snapshot === 'object' && Object.hasOwn(snapshot, 'id')) snapshot.id = projectId;
        await fs.promises.writeFile(snapshotPath, JSON.stringify(snapshot, null, 2), 'utf8');
      }

      return await withStorageCommitLock(storageRoot, async () => {
      current = await findDuplicate(storageRoot, session.project, session.manifest);
      if (current.kind === 'same') throw new Error('Este projeto, com o mesmo conteúdo, já existe no Scryba.');
      if (current.kind === 'different' && !['copy', 'replace'].includes(strategy)) throw new Error('O projeto mudou durante a importação. Escolha importar como cópia, substituir com backup ou cancelar.');
      if (current.kind !== 'different' && strategy !== 'import') throw new Error('O armazenamento mudou durante a importação. Revise a opção de duplicata e tente novamente.');
      if (strategy === 'replace' && current.kind === 'different' &&
          (preflight.kind !== 'different' || comparableProject(preflight.project) !== comparableProject(current.project)) &&
          !(await confirmReplace(current.project))) {
        throw new Error('Substituição cancelada pelo usuário.');
      }

      const { index, projects } = listIndexedProjects(storageRoot);
      const safeBase = safeName(project.title);
      const names = new Set(projects.map(item => path.basename(item.folderPath).toLocaleLowerCase()));
      let folderName = safeBase; let suffix = 2;
      while (names.has(folderName.toLocaleLowerCase()) || fs.existsSync(path.join(storageRoot, folderName))) folderName = `${safeBase} (${suffix++})`;
      destination = path.join(storageRoot, folderName);
      if (!inside(storageRoot, destination) || fs.existsSync(destination)) throw new Error('Não foi possível reservar uma pasta segura para o projeto.');
      project.folderPath = destination;
      await fs.promises.writeFile(projectPath, JSON.stringify(project, null, 2), { flag: 'w' });

      if (current.kind === 'different' && strategy === 'replace') {
        if (!current.folderPath || !inside(storageRoot, current.folderPath)) throw new Error('O projeto existente está fora da pasta central e não pode ser substituído com segurança.');
        if (path.resolve(current.folderPath) === path.resolve(storageRoot) || fs.lstatSync(current.folderPath).isSymbolicLink()) throw new Error('A pasta do projeto existente é insegura para substituição.');
        const backupRoot = path.join(storageRoot, '.scryba-backups');
        if (fs.existsSync(backupRoot) && fs.lstatSync(backupRoot).isSymbolicLink()) throw new Error('A pasta de backups é um link simbólico e não pode ser usada.');
        await fs.promises.mkdir(backupRoot, { recursive: true });
        backup = path.join(backupRoot, `${safeName(current.project.id)}-${new Date().toISOString().replace(/[:.]/g, '-')}`);
        await fs.promises.cp(current.folderPath, backup, { recursive: true, errorOnExist: true, force: false, dereference: false });
      }

      const journalPath = path.join(storageRoot, '.scryba-import-journal.json');
      if (fs.existsSync(journalPath)) throw new Error('Há uma importação anterior pendente de recuperação; reinicie o aplicativo antes de continuar.');
      await writeAtomicJson(journalPath, {
        version: 1,
        projectId: project.id,
        strategy,
        destination: path.relative(storageRoot, destination),
        stagingRoot: path.relative(storageRoot, stagingRoot),
        ...(current.kind === 'different' && strategy === 'replace' ? {
          previousFolder: path.relative(storageRoot, current.folderPath),
          backup: path.relative(storageRoot, backup)
        } : {})
      });
      journalWritten = true;
      await fs.promises.rename(stagedProject, destination);
      projectCommitted = true;
      const nextIndex = [...index];
      for (const discovered of projects) {
        if (nextIndex.some(item => item.id === discovered.project.id)) continue;
        nextIndex.push({ id: discovered.project.id, title: discovered.project.title, type: discovered.project.type, folderPath: path.relative(storageRoot, discovered.folderPath) || '.' });
      }
      const existingIndex = nextIndex.findIndex(item => item.id === current.project?.id || (strategy === 'replace' && item.id === projectId));
      const indexEntry = { id: project.id, title: project.title, type: project.type, folderPath: path.relative(storageRoot, destination) || '.' };
      if (current.kind === 'different' && strategy === 'replace') {
        const replaceIndex = nextIndex.findIndex(item => item.id === project.id);
        if (replaceIndex >= 0) nextIndex[replaceIndex] = indexEntry; else nextIndex.push(indexEntry);
      } else {
        if (existingIndex >= 0 && strategy === 'copy') nextIndex.push(indexEntry);
        else nextIndex.push(indexEntry);
      }
      const indexPath = path.join(storageRoot, 'projects-index.json');
      indexTemp = path.join(storageRoot, `.projects-index-${crypto.randomUUID()}.tmp`);
      await fs.promises.writeFile(indexTemp, JSON.stringify(nextIndex, null, 2), { flag: 'wx' });
      await fs.promises.rename(indexTemp, indexPath);
      indexCommitted = true;
      if (current.kind === 'different' && strategy === 'replace' && current.folderPath !== destination) {
        try { await fs.promises.rm(current.folderPath, { recursive: true, force: false }); }
        catch (error) { cleanupWarning = `A versão anterior foi preservada em ${current.folderPath}; a cópia de segurança também está em ${backup}. (${error.message})`; }
      }
      if (journalWritten) {
        try { await fs.promises.rm(path.join(storageRoot, '.scryba-import-journal.json'), { force: true }); }
        catch (error) {
          cleanupWarning = [cleanupWarning, `A importação foi concluída, mas o registro de recuperação não pôde ser removido: ${error.message}`].filter(Boolean).join(' ');
        }
      }
      onProgress({ phase: 'complete', progress: 100 });
      // Keep transport completeness visible to every caller. A committed project may
      // still be incomplete when the package declared missing source resources.
      return {
        success: true,
        project,
        backupPath: backup,
        duplicate: current.kind,
        cleanupWarning,
        integrity: revalidation.status,
        warnings: revalidation.warnings
      };
      });
    } finally {
      await zipReader.close().catch(() => {});
      await zipReader.reader?.close?.().catch(() => {});
    }
  } catch (error) {
    if (indexTemp) await fs.promises.rm(indexTemp, { force: true }).catch(() => {});
    if (projectCommitted && !indexCommitted && destination) await fs.promises.rm(destination, { recursive: true, force: true }).catch(() => {});
    if (backup && !indexCommitted) await fs.promises.rm(backup, { recursive: true, force: true }).catch(() => {});
    if (journalWritten && !indexCommitted) await fs.promises.rm(path.join(storageRoot, '.scryba-import-journal.json'), { force: true }).catch(() => {});
    throw error;
  } finally {
    await fs.promises.rm(stagingRoot, { recursive: true, force: true }).catch(() => {});
  }
}

module.exports = { prepareImport, extractAndImport, findDuplicate, listIndexedProjects, comparableProject, hashReferencedMedia, hashAudioDirectory, hashOpaqueDirectory, recoverPendingImport, safeName, hashFile };
