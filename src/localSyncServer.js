const http = require('node:http');
const os = require('node:os');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const MAX_PACKAGE_BYTES = 250 * 1024 * 1024;
const SESSION_MS = 5 * 60 * 1000;

function privateAddresses() {
  const addresses = [];
  for (const entries of Object.values(os.networkInterfaces())) {
    for (const entry of entries || []) {
      if ((entry.family !== 'IPv4' && entry.family !== 4) || entry.internal) continue;
      const octets = entry.address.split('.').map(Number);
      const isPrivate = octets[0] === 10 || octets[0] === 192 && octets[1] === 168 || octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31;
      if (!isPrivate) continue;
      addresses.push(entry.address);
    }
  }
  return [...new Set(addresses)].sort((left, right) => {
    const rank = address => address.startsWith('192.168.') ? 0 : address.startsWith('10.') ? 1 : address.startsWith('172.') ? 2 : 3;
    return rank(left) - rank(right);
  });
}

function readBody(request, limit = MAX_PACKAGE_BYTES + 64) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    request.on('data', chunk => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error('O arquivo excede o limite de 250 MB.'));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => resolve(Buffer.concat(chunks)));
    request.on('error', reject);
  });
}

function encrypt(key, plain) {
  const nonce = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, nonce);
  return Buffer.concat([nonce, cipher.update(plain), cipher.final(), cipher.getAuthTag()]);
}

function decrypt(key, packet) {
  if (packet.length < 28 || packet.length > MAX_PACKAGE_BYTES + 28) throw new Error('Pacote criptografado inválido.');
  const nonce = packet.subarray(0, 12);
  const tag = packet.subarray(packet.length - 16);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, nonce);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(packet.subarray(12, -16)), decipher.final()]);
}

function sendEncryptedJson(response, status, value, key) {
  const body = encrypt(key, Buffer.from(JSON.stringify(value)));
  response.writeHead(status, {
    'content-type': 'application/octet-stream',
    'content-length': body.length,
    'cache-control': 'no-store',
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET,POST,DELETE,OPTIONS',
    'access-control-allow-headers': 'content-type,x-scryba-session',
    'access-control-allow-private-network': 'true'
  });
  response.end(body);
}

function createLocalSyncServer({ projects, tempDirectory, prepareExport, prepareIncoming, commitIncoming, cancelIncoming }) {
  const sessionToken = crypto.randomBytes(32).toString('base64url');
  const encryptionKey = crypto.randomBytes(32);
  const sessionRoot = fs.mkdtempSync(path.join(tempDirectory, 'scryba-lan-sync-'));
  const projectMap = new Map(projects.filter(project => project?.id).map(project => [String(project.id), project]));
  const expiresAt = Date.now() + SESSION_MS;
  let closed = false;
  let expireTimer;

  const server = http.createServer(async (request, response) => {
    response.setHeader('access-control-allow-origin', '*');
    response.setHeader('access-control-allow-methods', 'GET,POST,DELETE,OPTIONS');
    response.setHeader('access-control-allow-headers', 'content-type,x-scryba-session');
    response.setHeader('access-control-allow-private-network', 'true');
    response.setHeader('cache-control', 'no-store');
    if (request.method === 'OPTIONS') { response.writeHead(204); response.end(); return; }
    try {
      if (closed || Date.now() > expiresAt) throw Object.assign(new Error('A sessão de sincronização expirou.'), { status: 410 });
      if (request.headers['x-scryba-session'] !== sessionToken) throw Object.assign(new Error('Código da sessão inválido.'), { status: 401 });
      const url = new URL(request.url, 'http://localhost');

      if (request.method === 'GET' && url.pathname === '/api/info') {
        return sendEncryptedJson(response, 200, { success: true, expiresAt, projects: [...projectMap.values()].map(project => ({ id: project.id, title: project.title || 'Projeto sem nome', type: project.type || 'book' })) }, encryptionKey);
      }

      if (request.method === 'GET' && url.pathname === '/api/export') {
        const project = projectMap.get(url.searchParams.get('id'));
        if (!project) throw Object.assign(new Error('Projeto não encontrado nesta sessão.'), { status: 404 });
        const archivePath = path.join(sessionRoot, `${crypto.randomUUID()}.scryba`);
        await prepareExport(project, archivePath);
        let archive;
        try {
          const archiveStat = await fs.promises.stat(archivePath);
          if (archiveStat.size > MAX_PACKAGE_BYTES) throw Object.assign(new Error('O pacote excede o limite de 250 MB.'), { status: 413 });
          archive = await fs.promises.readFile(archivePath);
        } finally { await fs.promises.rm(archivePath, { force: true }).catch(() => {}); }
        const encrypted = encrypt(encryptionKey, archive);
        response.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': encrypted.length, 'cache-control': 'no-store', 'access-control-allow-origin': '*' });
        response.end(encrypted);
        return;
      }

      if (request.method === 'POST' && url.pathname === '/api/import') {
        const encrypted = await readBody(request);
        const archive = decrypt(encryptionKey, encrypted);
        if (archive.length < 22 || archive.subarray(0, 2).toString() !== 'PK') throw Object.assign(new Error('O arquivo recebido não é um pacote .scryba válido.'), { status: 400 });
        const sourcePath = path.join(sessionRoot, `${crypto.randomUUID()}.scryba`);
        fs.writeFileSync(sourcePath, archive, { flag: 'wx' });
        const prepared = await prepareIncoming(sourcePath);
        if (!prepared.success) throw Object.assign(new Error(prepared.error || 'Não foi possível validar o pacote recebido.'), { status: 400 });
        const uploadId = crypto.randomBytes(18).toString('base64url');
        pendingImports.set(uploadId, prepared);
        return sendEncryptedJson(response, 200, { success: true, uploadId, preview: prepared.preview, conflict: prepared.conflict, storageLabel: prepared.storageRoot }, encryptionKey);
      }

      const commitMatch = /^\/api\/import\/([A-Za-z0-9_-]+)\/commit$/.exec(url.pathname);
      if (request.method === 'POST' && commitMatch) {
        const body = await readBody(request, 4096);
        const { strategy } = JSON.parse(body.toString('utf8'));
        if (!['import', 'copy'].includes(strategy)) throw Object.assign(new Error('Estratégia de importação inválida.'), { status: 400 });
        const prepared = pendingImports.get(commitMatch[1]);
        if (!prepared) throw Object.assign(new Error('A prévia da importação expirou.'), { status: 404 });
        pendingImports.delete(commitMatch[1]);
        const result = await commitIncoming(prepared, strategy);
        return sendEncryptedJson(response, result.success ? 200 : 400, { success: result.success, integrity: result.integrity, warnings: result.warnings, cleanupWarning: result.cleanupWarning, error: result.error }, encryptionKey);
      }

      const cancelMatch = /^\/api\/import\/([A-Za-z0-9_-]+)$/.exec(url.pathname);
      if (request.method === 'DELETE' && cancelMatch) {
        const prepared = pendingImports.get(cancelMatch[1]);
        pendingImports.delete(cancelMatch[1]);
        if (prepared) await cancelIncoming(prepared);
        return sendEncryptedJson(response, 200, { success: true }, encryptionKey);
      }
      throw Object.assign(new Error('Rota desconhecida.'), { status: 404 });
    } catch (error) {
      if (!response.headersSent) sendEncryptedJson(response, error.status || 500, { success: false, error: error.message || 'Falha na sessão de sincronização.' }, encryptionKey);
      else response.destroy();
    }
  });

  const pendingImports = new Map();
  const addresses = privateAddresses();
  const host = addresses[0];
  const close = async () => {
    if (closed) return;
    closed = true;
    clearTimeout(expireTimer);
    for (const prepared of pendingImports.values()) await cancelIncoming(prepared).catch(() => {});
    pendingImports.clear();
    await new Promise(resolve => server.close(() => resolve()));
    await fs.promises.rm(sessionRoot, { recursive: true, force: true }).catch(() => {});
  };
  expireTimer = setTimeout(() => void close(), SESSION_MS);
  expireTimer.unref?.();

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '0.0.0.0', () => {
      server.removeListener('error', reject);
      resolve({ server, host, addresses, port: server.address().port, sessionToken, encryptionKey: encryptionKey.toString('base64url'), expiresAt, close });
    });
  });
}

module.exports = { createLocalSyncServer };
