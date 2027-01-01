const http = require('node:http');
const os = require('node:os');
const crypto = require('node:crypto');

const SESSION_MS = 5 * 60 * 1000;
const MAX_PACKET_BYTES = 8 * 1024 * 1024;
const SYSTEMS = new Set(['dnd5e', 'vampire-masquerade']);

function privateAddresses() {
  const candidates = [];
  for (const [interfaceName, entries] of Object.entries(os.networkInterfaces())) {
    for (const entry of entries || []) {
      if ((entry.family !== 'IPv4' && entry.family !== 4) || entry.internal) continue;
      const [a, b] = entry.address.split('.').map(Number);
      if (!(a === 10 || a === 192 && b === 168 || a === 172 && b >= 16 && b <= 31)) continue;
      candidates.push({ address: entry.address, interfaceName });
    }
  }
  return [...new Map(candidates.sort((left, right) => {
    const rank = value => /wi-?fi|wlan|ethernet/i.test(value.interfaceName) ? 0 : 1;
    return rank(left) - rank(right);
  }).map(item => [item.address, item])).values()];
}

function encrypt(key, bytes) {
  const nonce = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, nonce);
  return Buffer.concat([nonce, cipher.update(bytes), cipher.final(), cipher.getAuthTag()]);
}

function decrypt(key, packet) {
  if (packet.length < 28 || packet.length > MAX_PACKET_BYTES) throw new Error('Pacote de personagem inválido.');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, packet.subarray(0, 12));
  decipher.setAuthTag(packet.subarray(-16));
  return Buffer.concat([decipher.update(packet.subarray(12, -16)), decipher.final()]);
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    request.on('data', chunk => {
      size += chunk.length;
      if (size > MAX_PACKET_BYTES) {
        reject(Object.assign(new Error('A ficha excede o limite de 5 MB.'), { status: 413 }));
        request.destroy();
      } else chunks.push(chunk);
    });
    request.on('end', () => resolve(Buffer.concat(chunks)));
    request.on('error', reject);
  });
}

function validatePacket(value) {
  if (!value || value.type !== 'scryba-character-share' || value.version !== 1 || !value.character || typeof value.character !== 'object') throw new Error('O pacote não é uma ficha SCRYBA válida.');
  const source = value.character;
  const name = String(source.name || '').trim();
  const systemId = String(source.systemId || '');
  if (!name || name.length > 120 || !SYSTEMS.has(systemId)) throw new Error('Nome ou sistema da ficha inválido.');
  if (!source.sheets || typeof source.sheets !== 'object' || !source.sheets[systemId] || typeof source.sheets[systemId] !== 'object') throw new Error('A ficha não contém os dados do sistema selecionado.');
  const portrait = source.portrait;
  if (portrait !== null && portrait !== undefined && (typeof portrait !== 'string' || portrait.length > 7 * 1024 * 1024 || !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(portrait))) throw new Error('O retrato precisa ser uma imagem incorporada JPEG, PNG ou WebP de até 5 MB.');
  return {
    name,
    systemId,
    characterType: source.characterType === 'npc' ? 'npc' : 'pj',
    role: String(source.role || '').slice(0, 240),
    summary: String(source.summary || '').slice(0, 10000),
    biography: String(source.biography || '').slice(0, 10000),
    personality: String(source.personality || '').slice(0, 10000),
    appearance: String(source.appearance || '').slice(0, 10000),
    notes: String(source.notes || '').slice(0, 10000),
    portrait: portrait || null,
    sheets: { [systemId]: source.sheets[systemId] }
  };
}

function createCharacterShareServer({ onCharacterShare = () => {} } = {}) {
  const token = crypto.randomBytes(32).toString('base64url');
  const key = crypto.randomBytes(32);
  const addresses = privateAddresses();
  const host = addresses[0]?.address;
  if (!host) throw new Error('Não encontrei um endereço de rede local. Conecte o dispositivo à mesma rede do jogador e tente novamente.');
  const expiresAt = Date.now() + SESSION_MS;
  const transferId = crypto.randomUUID();
  let pending = null;
  let acceptedPacket = false;
  let serverClosed = false;
  let timer;
  let closeResolve;

  const server = http.createServer(async (request, response) => {
    response.setHeader('access-control-allow-origin', '*');
    response.setHeader('access-control-allow-methods', 'POST,OPTIONS');
    response.setHeader('access-control-allow-headers', 'content-type,x-scryba-session');
    response.setHeader('access-control-allow-private-network', 'true');
    response.setHeader('cache-control', 'no-store');
    if (request.method === 'OPTIONS') { response.writeHead(204); response.end(); return; }
    const send = (status, value) => {
      const packet = encrypt(key, Buffer.from(JSON.stringify(value)));
      response.writeHead(status, { 'content-type':'application/octet-stream', 'content-length':packet.length });
      response.end(packet);
    };
    try {
      if (request.method !== 'POST' || request.url !== '/api/character') throw Object.assign(new Error('Rota desconhecida.'), { status:404 });
      if (Date.now() > expiresAt || serverClosed) throw Object.assign(new Error('A sessão de recebimento expirou.'), { status:410 });
      if (request.headers['x-scryba-session'] !== token) throw Object.assign(new Error('Código da sessão inválido.'), { status:401 });
      if (acceptedPacket) throw Object.assign(new Error('Esta sessão já recebeu uma ficha.'), { status:409 });
      acceptedPacket = true;
      const character = validatePacket(JSON.parse(decrypt(key, await readBody(request)).toString('utf8')));
      pending = { transferId, character };
      send(200, { success:true, transferId, character:{ name:character.name, systemId:character.systemId, characterType:character.characterType, role:character.role } });
      onCharacterShare({ transferId, character });
      setImmediate(() => server.close());
    } catch (error) {
      send(error.status || 400, { success:false, error:error.message || 'Não foi possível receber a ficha.' });
    }
  });

  const close = () => new Promise(resolve => {
    if (serverClosed) { resolve(); return; }
    serverClosed = true;
    clearTimeout(timer);
    if (!server.listening) { resolve(); return; }
    server.close(() => resolve());
  });
  timer = setTimeout(() => { void close().finally(() => { pending = null; }); }, SESSION_MS);
  timer.unref?.();

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, host, () => {
      server.removeListener('error', reject);
      resolve({
        host, port:server.address().port, token, key:key.toString('base64url'), expiresAt,
        close,
        resolveCharacterShare(id) {
          if (!pending || id !== transferId) return false;
          pending = null;
          void close();
          return true;
        },
        cancelCharacterShare(id) {
          if (id !== transferId) return false;
          pending = null;
          void close();
          return true;
        }
      });
    });
  });
}

module.exports = { createCharacterShareServer };
