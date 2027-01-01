const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { Reader, ZipReader } = require('@zip.js/zip.js');

const VALIDATOR_LIMITS = Object.freeze({
  maxArchiveBytes: 1024 * 1024 * 1024,
  maxEntries: 10_000,
  maxEntryBytes: 512 * 1024 * 1024,
  maxTotalUncompressedBytes: 2 * 1024 * 1024 * 1024,
  maxManifestBytes: 8 * 1024 * 1024,
  maxProjectJsonBytes: 64 * 1024 * 1024,
  maxCompressionRatio: 1000,
  suspiciousRatioMinimumBytes: 1024 * 1024
});

class FileHandleReader extends Reader {
  constructor(filePath) { super(null); this.filePath = filePath; this.handle = null; }
  async init() {
    if (this.initialized) return;
    this.handle = await fs.promises.open(this.filePath, 'r');
    const stat = await this.handle.stat();
    this.size = stat.size;
    this.initialized = true;
  }
  async readUint8Array(offset, length) {
    if (!this.handle) await this.init();
    if (!Number.isSafeInteger(offset) || !Number.isSafeInteger(length) || offset < 0 || length < 0 || offset > this.size) {
      throw new Error('Intervalo de leitura ZIP inválido.');
    }
    const buffer = Buffer.alloc(Math.min(length, Math.max(0, this.size - offset)));
    let filled = 0;
    while (filled < buffer.length) {
      const result = await this.handle.read(buffer, filled, buffer.length - filled, offset + filled);
      if (!result.bytesRead) break;
      filled += result.bytesRead;
    }
    const view = buffer.subarray(0, filled);
    return new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
  }
  async close() { await this.handle?.close(); this.handle = null; }
}

function fail(message, file) {
  const error = new Error(message);
  error.validationFile = file;
  throw error;
}

function safeZipPath(name) {
  if (typeof name !== 'string' || !name || name.includes('\0')) return false;
  if (name.includes('\\') || name.startsWith('/') || /^[A-Za-z]:/.test(name)) return false;
  const parts = name.split('/');
  if (parts.some(part => !part || part === '.' || part === '..')) return false;
  return true;
}

function hasExpectedRole(name) {
  return name === 'project/project.json' || name === 'metadata/resource-map.json' ||
    /^history\/[^/]+\.json$/i.test(name) || /^assets\/audio\/.+/.test(name) || /^assets\/media\/.+/.test(name) || /^assets\/opaque\/.+/.test(name);
}

function makeResult(status, details) {
  return { status, ...details };
}

async function consumeEntry(entry, { limit, collect = false, onChunk = () => {} }) {
  let size = 0;
  const chunks = collect ? [] : null;
  const hash = crypto.createHash('sha256');
  const writable = new WritableStream({
    write(chunk) {
      const buffer = Buffer.from(chunk);
      size += buffer.length;
      if (size > limit) fail(`O conteúdo descomprimido ultrapassou o limite seguro (${limit} bytes).`, entry.filename);
      hash.update(buffer);
      if (collect) chunks.push(buffer);
      onChunk(buffer.length, size);
    }
  });
  await entry.getData(writable, { checkCrc32: true });
  return { size, sha256: hash.digest('hex'), buffer: collect ? Buffer.concat(chunks, size) : undefined };
}

function validateManifestShape(manifest) {
  const required = ['format', 'formatVersion', 'exporter', 'exportedAt', 'project', 'files', 'references', 'externalResources', 'warnings'];
  for (const key of required) if (!Object.hasOwn(manifest, key)) fail(`Campo obrigatório ausente no manifesto: ${key}`, 'manifest.json');
  if (!manifest.exporter || typeof manifest.exporter !== 'object' || typeof manifest.exporter.name !== 'string' || typeof manifest.exporter.version !== 'string') fail('Campo exporter inválido no manifesto.', 'manifest.json');
  if (typeof manifest.exportedAt !== 'string' || !Number.isInteger(manifest.formatVersion)) fail('Data de exportação ou versão inválida no manifesto.', 'manifest.json');
  if (!manifest.project || typeof manifest.project !== 'object' || typeof manifest.project.id !== 'string' || typeof manifest.project.title !== 'string' || typeof manifest.project.type !== 'string' || !['complete', 'incomplete'].includes(manifest.project.completeness)) fail('Metadados do projeto inválidos no manifesto.', 'manifest.json');
  if (!Array.isArray(manifest.files) || !Array.isArray(manifest.references) || !Array.isArray(manifest.externalResources) || !Array.isArray(manifest.warnings)) fail('Inventários do manifesto devem ser listas.', 'manifest.json');
  for (const item of manifest.files) {
    if (!item || typeof item.path !== 'string' || !Number.isSafeInteger(item.size) || item.size < 0 || !/^[a-f0-9]{64}$/i.test(item.sha256 || '')) fail('Entrada inválida no inventário de arquivos.', item?.path || 'manifest.json');
  }
}

async function validateScrybaPackage(filePath, { onProgress = () => {}, limits = VALIDATOR_LIMITS } = {}) {
  const resultBase = { fileName: path.basename(filePath), project: null, formatVersion: null, checkedFiles: 0, intactFiles: 0, warningCount: 0, warnings: [], failures: [], externalResources: [] };
  let reader;
  let fileReader;
  try {
    const stat = await fs.promises.stat(filePath);
    if (!stat.isFile()) fail('O caminho selecionado não é um arquivo.');
    if (stat.size > limits.maxArchiveBytes) fail(`O pacote excede o limite de ${limits.maxArchiveBytes} bytes.`);
    fileReader = new FileHandleReader(filePath);
    reader = new ZipReader(fileReader, { strictness: 'strict', filenameValidation: 'strict', useWebWorkers: false });
    const entries = await reader.getEntries();
    if (!entries.length) fail('O ZIP não contém entradas.');
    if (entries.length > limits.maxEntries) fail(`O pacote excede o limite de ${limits.maxEntries} entradas.`);

    const byName = new Map();
    const folded = new Map();
    const zipWarnings = [...(reader.warnings || [])];
    for (const entry of entries) {
      const name = entry.filename;
      if (!safeZipPath(name)) fail('Caminho interno inseguro no ZIP.', name);
      if (entry.symlink || entry.directory || name.endsWith('/')) fail('Links simbólicos e diretórios explícitos não são suportados.', name);
      const unixType = (entry.unixMode || 0) & 0o170000;
      if (unixType && unixType !== 0o100000) fail('Tipo de entrada ZIP não suportado.', name);
      if (byName.has(name)) fail('Entrada ZIP duplicada.', name);
      const fold = name.normalize('NFC').toLocaleLowerCase('en-US');
      if (folded.has(fold)) fail(`Colisão de nomes sem diferenciar maiúsculas/minúsculas com ${folded.get(fold)}.`, name);
      byName.set(name, entry);
      folded.set(fold, name);
    }

    const manifestEntry = byName.get('manifest.json');
    if (!manifestEntry) fail('manifest.json não foi encontrado no pacote.');
    const manifestData = await consumeEntry(manifestEntry, { limit: limits.maxManifestBytes, collect: true });
    let manifest;
    try { manifest = JSON.parse(manifestData.buffer.toString('utf8')); }
    catch (_) { fail('manifest.json não contém JSON válido.', 'manifest.json'); }
    if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) fail('O manifesto precisa ser um objeto JSON.', 'manifest.json');
    resultBase.formatVersion = manifest.formatVersion ?? null;
    if (manifest.project && typeof manifest.project === 'object') resultBase.project = { id: manifest.project.id || '', title: manifest.project.title || '', type: manifest.project.type || '' };
    if (Array.isArray(manifest.externalResources)) resultBase.externalResources = manifest.externalResources;
    if (manifest.format !== 'scryba') return makeResult('incompatible', { ...resultBase, failures: [{ message: `Formato não suportado: ${String(manifest.format)}.`, file: 'manifest.json' }] });
    if (manifest.formatVersion !== 1) return makeResult('incompatible', { ...resultBase, failures: [{ message: `Versão do formato não suportada: ${String(manifest.formatVersion)}.`, file: 'manifest.json' }] });
    validateManifestShape(manifest);
    resultBase.project = { id: manifest.project.id, title: manifest.project.title, type: manifest.project.type || '' };

    const manifestInventory = new Map();
    for (const item of manifest.files) {
      if (item.path === 'manifest.json') fail('O manifesto não pode listar o próprio hash.', item.path);
      if (!safeZipPath(item.path)) fail('Caminho inseguro no inventário do manifesto.', item.path);
      if (!hasExpectedRole(item.path)) fail('O caminho inventariado não corresponde a um papel permitido no pacote.', item.path);
      const fold = item.path.normalize('NFC').toLocaleLowerCase('en-US');
      if (manifestInventory.has(fold)) fail('Caminho duplicado ou colisão no inventário do manifesto.', item.path);
      manifestInventory.set(fold, item);
    }
    if (!byName.has('project/project.json')) fail('project/project.json não foi encontrado.', 'project/project.json');
    if (!manifestInventory.has('project/project.json')) fail('project/project.json não consta no inventário.', 'project/project.json');
    if (!byName.has('metadata/resource-map.json')) fail('metadata/resource-map.json não foi encontrado.', 'metadata/resource-map.json');
    if (!manifestInventory.has('metadata/resource-map.json')) fail('metadata/resource-map.json não consta no inventário.', 'metadata/resource-map.json');

    const actualFiles = entries.filter(entry => entry.filename !== 'manifest.json');
    let declaredTotal = 0;
    for (const entry of actualFiles) {
      if (!manifestInventory.has(entry.filename.normalize('NFC').toLocaleLowerCase('en-US'))) fail('Entrada extra não inventariada pelo manifesto.', entry.filename);
    }
    for (const item of manifest.files) {
      if (!byName.has(item.path)) fail('Arquivo listado no manifesto está ausente do ZIP.', item.path);
    }
    for (const item of manifest.files) {
      declaredTotal += item.size;
      if (item.size > limits.maxEntryBytes) fail(`Tamanho individual declarado excede o limite (${limits.maxEntryBytes} bytes).`, item.path);
      if (declaredTotal > limits.maxTotalUncompressedBytes) fail(`Tamanho descomprimido total excede o limite (${limits.maxTotalUncompressedBytes} bytes).`, item.path);
    }
    for (const entry of entries) {
      if (entry.uncompressedSize > limits.maxEntryBytes) fail('Tamanho declarado pelo ZIP excede o limite individual.', entry.filename);
      if (entry.uncompressedSize > limits.suspiciousRatioMinimumBytes && entry.uncompressedSize / Math.max(1, entry.compressedSize) > limits.maxCompressionRatio) fail('Razão de compressão excede o limite de segurança.', entry.filename);
    }

    let actualTotal = 0;
    let projectData = null;
    for (let index = 0; index < actualFiles.length; index++) {
      const entry = actualFiles[index];
      const item = manifestInventory.get(entry.filename.normalize('NFC').toLocaleLowerCase('en-US'));
      if (!item) fail('Arquivo ausente no inventário.', entry.filename);
      const expectedLimit = entry.filename === 'project/project.json' ? limits.maxProjectJsonBytes : limits.maxEntryBytes;
      let data;
      try {
        data = await consumeEntry(entry, {
          limit: Math.min(expectedLimit, limits.maxTotalUncompressedBytes - actualTotal),
          collect: entry.filename === 'project/project.json' || entry.filename === 'metadata/resource-map.json'
        });
      } catch (error) { fail(`Falha ao ler ou descomprimir: ${error.message}`, entry.filename); }
      actualTotal += data.size;
      if (data.size > limits.suspiciousRatioMinimumBytes && data.size / Math.max(1, entry.compressedSize) > limits.maxCompressionRatio) fail('Razão de compressão efetiva excede o limite de segurança.', entry.filename);
      if (data.size !== item.size) fail(`Tamanho divergente: manifesto ${item.size}, conteúdo ${data.size}.`, entry.filename);
      if (data.sha256.toLowerCase() !== item.sha256.toLowerCase()) fail('Hash SHA-256 divergente.', entry.filename);
      resultBase.checkedFiles++;
      resultBase.intactFiles++;
      if (entry.filename === 'project/project.json') {
        try { projectData = JSON.parse(data.buffer.toString('utf8')); }
        catch (_) { fail('project/project.json contém JSON inválido.', entry.filename); }
        if (!projectData || typeof projectData !== 'object' || Array.isArray(projectData) || typeof projectData.id !== 'string' || !projectData.id || typeof projectData.title !== 'string' || !Array.isArray(projectData.chapters)) fail('Estrutura básica de projeto inválida.', entry.filename);
        if (projectData.id !== manifest.project.id) fail('O ID do projeto não corresponde ao manifesto.', entry.filename);
      }
      if (entry.filename === 'metadata/resource-map.json') {
        let resourceMap;
        try { resourceMap = JSON.parse(data.buffer.toString('utf8')); }
        catch (_) { fail('metadata/resource-map.json contém JSON inválido.', entry.filename); }
        if (!resourceMap || resourceMap.version !== 1 || !Array.isArray(resourceMap.references)) fail('Estrutura do mapa de recursos inválida.', entry.filename);
      }
      onProgress({ checkedFiles: resultBase.checkedFiles, totalFiles: actualFiles.length, progress: Math.round((index + 1) / actualFiles.length * 100) });
    }
    if (actualTotal !== declaredTotal) fail(`Tamanho total divergente: manifesto ${declaredTotal}, conteúdo ${actualTotal}.`);
    if (!projectData) fail('Não foi possível ler project/project.json.', 'project/project.json');
    if (zipWarnings.length) resultBase.warnings.push(...zipWarnings.map(warning => ({ message: `Aviso ZIP: ${warning.reason}`, file: warning.filename || '' })));
    if (manifest.warnings.length) resultBase.warnings.push(...manifest.warnings.map(warning => ({ message: `Aviso do exportador: ${warning.type || 'recurso'}`, file: warning.resource || warning.reference || '' })));
    if (manifest.externalResources.length) resultBase.warnings.push({ message: `${manifest.externalResources.length} recurso(s) externo(s) mantido(s) como referência.` });
    resultBase.warningCount = resultBase.warnings.length;
    const resourceWarning = manifest.warnings.some(warning => /missing|unreadable|unsafe/i.test(String(warning?.type || '')));
    if (manifest.project.completeness === 'incomplete' || resourceWarning) return makeResult('incomplete', resultBase);
    return makeResult(resultBase.warningCount ? 'valid-with-warnings' : 'valid', resultBase);
  } catch (error) {
    const failure = { message: error.message, file: error.validationFile || '' };
    const detail = { ...resultBase, failures: [...resultBase.failures, failure] };
    return makeResult('invalid', detail);
  } finally {
    try { await reader?.close(); } catch (_) {}
    try { await fileReader?.close(); } catch (_) {}
  }
}

module.exports = { validateScrybaPackage, VALIDATOR_LIMITS, safeZipPath, FileHandleReader };
