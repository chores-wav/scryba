const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { ZipWriter } = require('@zip.js/zip.js');
const { Readable, Writable } = require('node:stream');
const { finished } = require('node:stream/promises');

const FORMAT = 'scryba';
const FORMAT_VERSION = 1;

function safeInternalPath(value) {
  const normalized = String(value).replace(/\\/g, '/');
  if (!normalized || normalized.startsWith('/') || /^[A-Za-z]:/.test(normalized) || normalized.split('/').some(part => !part || part === '.' || part === '..')) {
    throw new Error(`Caminho interno inseguro: ${value}`);
  }
  return normalized;
}

function hashFile(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const input = fs.createReadStream(filePath);
    let size = 0;
    input.on('data', chunk => { size += chunk.length; hash.update(chunk); });
    input.on('error', reject);
    input.on('end', () => resolve({ size, sha256: hash.digest('hex') }));
  });
}

function decodeDataUrl(url) {
  const match = /^data:(image\/[a-z0-9.+-]+)?(;base64)?,(.*)$/is.exec(url);
  if (!match) return null;
  const mime = (match[1] || 'image/png').toLowerCase();
  const ext = ({ 'image/jpeg': 'jpg', 'image/svg+xml': 'svg', 'image/webp': 'webp', 'image/gif': 'gif' })[mime] || 'png';
  return { mime, ext, buffer: match[2] ? Buffer.from(match[3], 'base64') : Buffer.from(decodeURIComponent(match[3])) };
}

function collectStringRefs(value, pointer = '', out = []) {
  if (typeof value === 'string') {
    if (/^data:image\//i.test(value) || /(?:avatar|image|img|media|url|src)/i.test(pointer)) out.push({ pointer, value });
    if (/(?:html|content)/i.test(pointer)) {
      const pattern = /\bsrc\s*=\s*(["'])(.*?)\1/gi;
      let match; let index = 0;
      while ((match = pattern.exec(value))) out.push({ pointer: `${pointer}#htmlsrc${index++}`, htmlPointer: pointer, quote: match[1], value: match[2] });
    }
  } else if (Array.isArray(value)) value.forEach((entry, index) => collectStringRefs(entry, `${pointer}/${index}`, out));
  else if (value && typeof value === 'object') Object.entries(value).forEach(([key, entry]) => collectStringRefs(entry, `${pointer}/${key}`, out));
  return out;
}

function getAtPointer(object, pointer) {
  return pointer.split('/').slice(1).reduce((value, key) => value?.[key.replace(/~1/g, '/').replace(/~0/g, '~')], object);
}
function setAtPointer(object, pointer, value) {
  const parts = pointer.split('/').slice(1).map(key => key.replace(/~1/g, '/').replace(/~0/g, '~'));
  const key = parts.pop();
  const parent = parts.reduce((item, part) => item[part], object);
  parent[key] = value;
}

async function prepareProject({ projectData, outputPath, appVersion = '1.0.0', onProgress = () => {} }) {
  if (!projectData || typeof projectData !== 'object' || !projectData.id) throw new Error('Projeto inválido para exportação.');
  const project = structuredClone(projectData);
  delete project.folderPath;
  const sourceRoot = projectData.folderPath ? path.resolve(projectData.folderPath) : null;
  const staging = fs.mkdtempSync(path.join(path.dirname(outputPath), '.scryba-export-'));
  const entries = [];
  const references = [];
  const externalResources = [];
  const warnings = [];
  const resourcePaths = new Map();
  let outputCreated = false;
  const addBuffer = async (internalPath, buffer) => {
    internalPath = safeInternalPath(internalPath);
    const target = path.join(staging, ...internalPath.split('/'));
    fs.mkdirSync(path.dirname(target), { recursive: true });
    await fs.promises.writeFile(target, buffer, { flag: 'wx' });
    entries.push({ path: internalPath, source: target, ...(await hashFile(target)) });
    return internalPath;
  };
  const addFile = async (filePath, internalPath) => {
    internalPath = safeInternalPath(internalPath);
    const target = path.join(staging, ...internalPath.split('/'));
    fs.mkdirSync(path.dirname(target), { recursive: true });
    await fs.promises.copyFile(filePath, target, fs.constants.COPYFILE_EXCL);
    entries.push({ path: internalPath, source: target, ...(await hashFile(target)) });
    return internalPath;
  };
  try {
    onProgress({ phase: 'collecting', progress: 5 });
    await addBuffer('project/project.json', Buffer.from(JSON.stringify(project, null, 2), 'utf8'));
    const refs = collectStringRefs(project);
    const seenPointers = new Set();
    let index = 0;
    for (const ref of refs) {
      if (seenPointers.has(ref.pointer)) continue;
      seenPointers.add(ref.pointer);
      const value = ref.value;
      if (/^https?:\/\//i.test(value) || value.startsWith('//')) {
        externalResources.push({ reference: ref.pointer, url: value });
        continue;
      }
      let source;
      let data;
      if (value.startsWith('data:image/')) data = decodeDataUrl(value);
      else {
        try {
          if (/^file:/i.test(value)) source = require('node:url').fileURLToPath(value);
          else if (path.isAbsolute(value)) source = value;
          else if (sourceRoot) {
            source = path.resolve(sourceRoot, value.replace(/^\.\//, ''));
            if (!isInside(sourceRoot, source)) {
              warnings.push({ type: 'unsafe-reference', reference: ref.pointer, resource: value });
              references.push({ reference: ref.pointer, status: 'unsafe', original: value });
              continue;
            }
          }
        } catch (_) {}
      }
      let sourceDigest = null;
      if (!data && source && fs.existsSync(source)) {
        try { sourceDigest = (await hashFile(source)).sha256; }
        catch (error) {
          warnings.push({ type: 'unreadable-resource', reference: ref.pointer, resource: value, message: error.message });
          references.push({ reference: ref.pointer, status: 'unreadable', original: value });
          continue;
        }
      }
      const key = data ? crypto.createHash('sha256').update(data.buffer).digest('hex') : sourceDigest ? `${sourceDigest}:${path.extname(source).toLowerCase()}` : null;
      if (!data && (!source || !fs.existsSync(source) || !fs.statSync(source).isFile())) {
        warnings.push({ type: 'missing-resource', reference: ref.pointer, resource: value });
        references.push({ reference: ref.pointer, status: 'missing', original: value });
        continue;
      }
      let internalPath = resourcePaths.get(key);
      if (!internalPath) {
        const ext = data?.ext || path.extname(source).slice(1).toLowerCase() || 'bin';
        const digest = data ? key : sourceDigest;
        internalPath = `assets/media/${digest}.${ext}`;
        await (data ? addBuffer(internalPath, data.buffer) : addFile(source, internalPath));
        resourcePaths.set(key, internalPath);
      }
      const extension = data?.ext || path.extname(source || '').slice(1).toLowerCase();
      if (!data && !['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg', 'avif', 'ico'].includes(extension)) {
        references.push({ reference: ref.pointer, status: 'external', original: value });
        continue;
      }
      if (ref.htmlPointer) {
        const html = getAtPointer(project, ref.htmlPointer);
        const escapedOriginal = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        setAtPointer(project, ref.htmlPointer, html.replace(new RegExp(`(\\bsrc\\s*=\\s*)(["'])${escapedOriginal}\\2`, 'i'), `$1${ref.quote}${internalPath}${ref.quote}`));
      } else setAtPointer(project, ref.pointer, internalPath);
      references.push({ reference: ref.pointer, status: 'included', path: internalPath });
      onProgress({ phase: 'collecting', progress: Math.min(75, 5 + Math.round(++index / Math.max(refs.length, 1) * 65)) });
    }
    // Include referenced project audio files and available audio directory contents.
    if (sourceRoot) {
      const audioRoot = path.join(sourceRoot, 'assets', 'audio');
      if (fs.existsSync(audioRoot)) {
        const walk = async dir => {
          for (const item of await fs.promises.readdir(dir, { withFileTypes: true })) {
            const full = path.join(dir, item.name);
            if (item.isDirectory()) await walk(full);
            else if (item.isFile()) {
              const rel = path.relative(audioRoot, full).split(path.sep).join('/');
              try { await addFile(full, `assets/audio/${rel}`); }
              catch (error) { warnings.push({ type: 'unreadable-resource', resource: full, message: error.message }); }
            }
          }
        };
        await walk(audioRoot);
      }
      const opaqueRoot = path.join(sourceRoot, 'assets', 'opaque');
      if (fs.existsSync(opaqueRoot)) {
        const walk = async dir => {
          for (const item of await fs.promises.readdir(dir, { withFileTypes: true })) {
            const full = path.join(dir, item.name);
            if (item.isDirectory()) await walk(full);
            else if (item.isFile()) {
              const relative = path.relative(opaqueRoot, full).split(path.sep).join('/');
              try { await addFile(full, `assets/opaque/${relative}`); }
              catch (error) { warnings.push({ type: 'unreadable-resource', resource: full, message: error.message }); }
            }
          }
        };
        await walk(opaqueRoot);
      }
      const historyRoot = path.join(sourceRoot, '.scryba-history');
      if (fs.existsSync(historyRoot)) {
        for (const entry of await fs.promises.readdir(historyRoot, { withFileTypes: true })) {
          if (!entry.isFile() || !/^\d{4}-.*\.json$/i.test(entry.name)) continue;
          const full = path.join(historyRoot, entry.name);
          try {
            const snapshot = JSON.parse(await fs.promises.readFile(full, 'utf8'));
            const historical = collectStringRefs(snapshot);
            for (const ref of historical) {
              if (/^https?:\/\//i.test(ref.value)) { externalResources.push({ reference: `history/${entry.name}${ref.pointer}`, url: ref.value }); continue; }
              const historicalPath = path.isAbsolute(ref.value) ? ref.value : path.resolve(sourceRoot, ref.value.replace(/^\.\//, ''));
              if (!path.isAbsolute(ref.value) && !isInside(sourceRoot, historicalPath)) {
                warnings.push({ type: 'unsafe-historical-reference', snapshot: entry.name, reference: ref.pointer, resource: ref.value });
                references.push({ reference: `history/${entry.name}${ref.pointer}`, status: 'unsafe', original: ref.value });
                continue;
              }
              if (!fs.existsSync(historicalPath) || !fs.statSync(historicalPath).isFile()) {
                warnings.push({ type: 'missing-historical-resource', snapshot: entry.name, reference: ref.pointer, resource: ref.value });
                continue;
              }
              const digest = (await hashFile(historicalPath)).sha256;
              const historicalKey = `${digest}:${path.extname(historicalPath).toLowerCase()}`;
              let historicalInternal = resourcePaths.get(historicalKey);
              if (!resourcePaths.has(historicalKey)) {
                const internal = `assets/media/${digest}.${path.extname(historicalPath).slice(1) || 'bin'}`;
                if (!entries.some(item => item.path === internal)) await addFile(historicalPath, internal);
                resourcePaths.set(historicalKey, internal);
                historicalInternal = internal;
              }
              references.push({ reference: `history/${entry.name}${ref.pointer}`, status: 'included', path: historicalInternal });
            }
            await addFile(full, `history/${entry.name}`);
          } catch (error) { warnings.push({ type: 'unreadable-history', resource: entry.name, message: error.message }); }
        }
      }
    }
    // Replace the project file with its portable copy after media references were rewritten.
    const projectEntry = entries.find(entry => entry.path === 'project/project.json');
    await fs.promises.writeFile(projectEntry.source, JSON.stringify(project, null, 2), 'utf8');
    Object.assign(projectEntry, await hashFile(projectEntry.source));
    const complete = warnings.length === 0;
    const resourceMap = { version: 1, references };
    await addBuffer('metadata/resource-map.json', Buffer.from(JSON.stringify(resourceMap, null, 2), 'utf8'));
    const manifest = {
      format: FORMAT, formatVersion: FORMAT_VERSION,
      exporter: { name: 'Scryba', version: appVersion }, exportedAt: new Date().toISOString(),
      project: { id: project.id, title: project.title || '', type: project.type || 'unknown', completeness: complete ? 'complete' : 'incomplete' },
      files: entries.map(({ path: filePath, size, sha256 }) => ({ path: filePath, size, sha256 })),
      references, externalResources: [...new Map(externalResources.map(item => [JSON.stringify(item), item])).values()], warnings
    };
    await addBuffer('manifest.json', Buffer.from(JSON.stringify(manifest, null, 2), 'utf8'));
    onProgress({ phase: 'writing', progress: 80, warnings: warnings.length });
    const reserved = fs.openSync(outputPath, 'wx');
    fs.closeSync(reserved);
    outputCreated = true;
    const fileStream = fs.createWriteStream(outputPath, { flags: 'w' });
    const fileFinished = finished(fileStream);
    const writer = new ZipWriter(Writable.toWeb(fileStream), { zip64: true, bufferedWrite: false, useWebWorkers: false });
    for (const entry of entries) {
      await writer.add(entry.path, Readable.toWeb(fs.createReadStream(entry.source)), { level: 6, zip64: true });
    }
    await writer.close();
    await fileFinished;
    const archiveStat = await fs.promises.stat(outputPath);
    if (archiveStat.size < 22) throw new Error('O arquivo ZIP ficou incompleto.');
    const archiveHandle = await fs.promises.open(outputPath, 'r');
    try {
      const endRecord = Buffer.alloc(22);
      const { bytesRead } = await archiveHandle.read(endRecord, 0, endRecord.length, archiveStat.size - endRecord.length);
      if (bytesRead !== endRecord.length || endRecord.readUInt32LE(0) !== 0x06054b50) throw new Error('A validação do arquivo ZIP falhou.');
    } finally { await archiveHandle.close(); }
    onProgress({ phase: 'complete', progress: 100, warnings: warnings.length });
    return { success: true, outputPath, warnings, manifest };
  } catch (error) {
    if (outputCreated) { try { await fs.promises.rm(outputPath, { force: true }); } catch (_) {} }
    throw error;
  } finally {
    await fs.promises.rm(staging, { recursive: true, force: true }).catch(() => {});
  }
}

function isInside(root, target) {
  const relative = path.relative(root, target);
  return relative === '' || (!relative.startsWith('..' + path.sep) && relative !== '..' && !path.isAbsolute(relative));
}

module.exports = { prepareProject, safeInternalPath, collectStringRefs, decodeDataUrl, hashFile };
