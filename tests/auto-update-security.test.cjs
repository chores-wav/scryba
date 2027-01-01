const assert = require('node:assert/strict');
const { generateKeyPairSync, sign } = require('node:crypto');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const packageJson = require('../package.json');
const { AppUpdater } = require('electron-updater');
const { canonicalizeForSigning, createManifestSignatureEntry, hashFile } = require('builder-util-runtime');

const { privateKey, publicKey: publicKeyObject } = generateKeyPairSync('ed25519');
const publicKey = publicKeyObject.export({ type: 'spki', format: 'pem' });

function signedManifest(overrides = {}) {
  const info = {
    version: '1.0.5',
    releaseDate: '2027-01-01T00:00:00.000Z',
    files: [{ url: 'Scryba-Setup-1.0.5.exe', sha512: 'test-integrity-hash', size: 1234 }],
    ...overrides
  };
  const signature = sign(null, Buffer.from(canonicalizeForSigning(info)), privateKey).toString('base64');
  info.signature = signature;
  info.signatures = [createManifestSignatureEntry(publicKey, signature)];
  return info;
}

function updaterWithEmbeddedKey() {
  const updater = Object.create(AppUpdater.prototype);
  updater.updateManifestPublicKey = null;
  updater.configOnDisk = { value: Promise.resolve({ provider: 'github', updateManifestPublicKey: publicKey }) };
  updater.logger = { debug() {}, info() {}, warn() {}, error() {} };
  updater.limitedLogger = () => ({ warn() {} });
  return updater;
}

test('Windows builder skips Authenticode while preserving the GitHub feed and allowing future certificate discovery', () => {
  assert.equal(packageJson.build.win.verifyUpdateCodeSignature, false);
  assert.equal(Object.hasOwn(packageJson.build.win, 'sign'), false);
  assert.deepEqual(packageJson.build.publish, [{ provider: 'github', owner: 'chores-wav', repo: 'scryba' }]);
  assert.equal(packageJson.build.win.target[0].target, 'nsis');
});

test('electron-updater accepts a correctly signed Ed25519 manifest using the embedded key', async () => {
  assert.equal(await updaterWithEmbeddedKey().verifyManifestSignature(signedManifest()), true);
});

test('electron-updater rejects an unsigned manifest when an Ed25519 key is embedded', async () => {
  const info = signedManifest();
  delete info.signature;
  delete info.signatures;
  await assert.rejects(updaterWithEmbeddedKey().verifyManifestSignature(info), { code: 'ERR_UPDATER_MANIFEST_NOT_SIGNED' });
});

test('electron-updater rejects an invalid or modified Ed25519 manifest', async t => {
  const info = signedManifest();
  info.signature = Buffer.alloc(64).toString('base64');
  info.signatures[0].signature = info.signature;
  await assert.rejects(updaterWithEmbeddedKey().verifyManifestSignature(info), { code: 'ERR_UPDATER_MANIFEST_SIGNATURE_INVALID' });

  const modified = signedManifest();
  modified.files[0].url = 'https://attacker.invalid/replacement.exe';
  await assert.rejects(updaterWithEmbeddedKey().verifyManifestSignature(modified), { code: 'ERR_UPDATER_MANIFEST_SIGNATURE_INVALID' });
});

test('the artifact SHA-512 integrity check detects a changed downloaded file', async t => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'scryba-update-test-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const artifact = path.join(directory, 'installer.exe');
  await fs.writeFile(artifact, 'authentic update payload');
  const expected = await hashFile(artifact);
  const info = signedManifest({ files: [{ url: 'installer.exe', sha512: expected, size: 24 }] });

  assert.equal(await updaterWithEmbeddedKey().verifyManifestSignature(info), true);
  assert.equal(await hashFile(artifact), info.files[0].sha512);

  await fs.writeFile(artifact, 'tampered update payload');
  assert.notEqual(await hashFile(artifact), info.files[0].sha512);
});

test('packaged updater retains automatic discovery, download, install-on-exit, and restart flow', async () => {
  const main = await fs.readFile(path.join(__dirname, '..', 'main.js'), 'utf8');
  assert.match(main, /if\s*\(!app\.isPackaged\s*\|\|\s*process\.platform\s*!==\s*['"]win32['"]\)/);
  assert.match(main, /autoUpdater\.autoDownload\s*=\s*true/);
  assert.match(main, /autoUpdater\.autoInstallOnAppQuit\s*=\s*true/);
  assert.match(main, /autoUpdater\.allowDowngrade\s*=\s*false/);
  assert.match(main, /autoUpdater\.checkForUpdates\(\)/);
  assert.match(main, /autoUpdater\.quitAndInstall\(\)/);
  assert.match(main, /update-downloaded/);
  assert.match(main, /autoUpdater\.on\(['"]error['"]/);
});
