const http = require('node:http');
const os = require('node:os');
const crypto = require('node:crypto');

const SESSION_MS = 5 * 60 * 1000;
const MAX_PACKET_BYTES = 1024 * 1024;
const SYSTEMS = new Set(['dnd5e', 'vampire-masquerade']);

function getPrivateAddress() {
  for (const entries of Object.values(os.networkInterfaces())) {
    for (const entry of entries || []) {
      if ((entry.family !== 'IPv4' && entry.family !== 4) || entry.internal) continue;
      const [a, b] = entry.address.split('.').map(Number);
      if (a === 10 || a === 192 && b === 168 || a === 172 && b >= 16 && b <= 31) return entry.address;
    }
  }
  throw new Error('Não encontrei um endereço de rede local privado.');
}

function encrypt(key, value) {
  const nonce = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, nonce);
  return Buffer.concat([nonce, cipher.update(value), cipher.final(), cipher.getAuthTag()]);
}

function decrypt(key, packet) {
  if (packet.length < 28 || packet.length > MAX_PACKET_BYTES) throw new Error('Pacote de evolução inválido.');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, packet.subarray(0, 12));
  decipher.setAuthTag(packet.subarray(-16));
  return Buffer.concat([decipher.update(packet.subarray(12, -16)), decipher.final()]);
}

function createCharacterEvolutionServer(evolution) {
  if (!evolution || evolution.type !== 'scryba-character-evolution' || !Array.isArray(evolution.changes) || evolution.changes.length > 500) {
    throw new Error('A evolução não contém alterações válidas.');
  }
  if (evolution.version !== 1 || !SYSTEMS.has(evolution.systemId) || !String(evolution.id || '').trim() || !String(evolution.characterName || '').trim()) throw new Error('Identidade da evolução inválida.');
  for (const change of evolution.changes) {
    if (!Array.isArray(change.path) || !change.path.length || change.path.length > 16 || change.path[0] === 'advancementHistory' || change.path.some(key => ['__proto__', 'prototype', 'constructor'].includes(String(key)))) throw new Error('A evolução contém uma alteração inválida.');
  }
  if (Buffer.byteLength(JSON.stringify(evolution)) > MAX_PACKET_BYTES - 64) throw new Error('Os dados desta evolução excedem o limite permitido.');
  const host = getPrivateAddress();
  const token = crypto.randomBytes(32).toString('base64url');
  const key = crypto.randomBytes(32);
  const expiresAt = Date.now() + SESSION_MS;
  let consumed = false;
  let closed = false;
  let timer;
  const server = http.createServer((request, response) => {
    response.setHeader('access-control-allow-origin', '*');
    response.setHeader('access-control-allow-methods', 'POST,OPTIONS');
    response.setHeader('access-control-allow-headers', 'content-type,x-scryba-session');
    response.setHeader('access-control-allow-private-network', 'true');
    response.setHeader('cache-control', 'no-store');
    const reply = (status, value) => {
      const packet = encrypt(key, Buffer.from(JSON.stringify(value)));
      response.writeHead(status, { 'content-type':'application/octet-stream', 'content-length':packet.length });
      response.end(packet);
    };
    if (request.method === 'OPTIONS') { response.writeHead(204); response.end(); return; }
    if (request.method !== 'POST' || request.url !== '/api/evolution') { reply(404, { error:'Rota desconhecida.' }); return; }
    if (closed || Date.now() > expiresAt) { reply(410, { error:'A sessão de evolução expirou.' }); return; }
    if (request.headers['x-scryba-session'] !== token) { reply(401, { error:'Código da sessão inválido.' }); return; }
    if (consumed) { reply(409, { error:'Esta evolução já foi recebida.' }); return; }
    const chunks = [];
    let size = 0;
    request.on('data', chunk => {
      size += chunk.length;
      if (size > MAX_PACKET_BYTES) request.destroy();
      else chunks.push(chunk);
    });
    request.on('end', () => {
      try {
        const payload = JSON.parse(decrypt(key, Buffer.concat(chunks)).toString('utf8'));
        if (payload.type !== 'scryba-character-evolution-request' || payload.version !== 1) throw new Error('Pedido de evolução inválido.');
        consumed = true;
        reply(200, { type:'scryba-character-evolution', version:1, evolution });
        clearTimeout(timer);
        setTimeout(() => { closed = true; server.close(); key.fill(0); }, 1000).unref?.();
      } catch (error) { reply(400, { error:error.message || 'Não foi possível enviar a evolução.' }); }
    });
  });
  timer = setTimeout(() => { closed = true; server.close(); key.fill(0); }, SESSION_MS);
  timer.unref?.();
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, host, () => {
      server.removeListener('error', reject);
      resolve({
        host, port:server.address().port, token, key:key.toString('base64url'), expiresAt,
        close:() => new Promise(done => { closed = true; clearTimeout(timer); key.fill(0); if (!server.listening) done(); else server.close(done); })
      });
    });
  });
}

module.exports = { createCharacterEvolutionServer };
