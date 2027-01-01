const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const projectRoot = path.resolve(__dirname, '..');
const localKeyFile = path.join(projectRoot, '.secrets', 'update-private-key.pem');
const builderCli = path.join(projectRoot, 'node_modules', 'electron-builder', 'cli.js');
const env = { ...process.env };

if (!env.ELECTRON_BUILDER_UPDATE_SIGN_KEY && !env.ELECTRON_BUILDER_UPDATE_SIGN_KEY_FILE) {
  if (!fs.existsSync(localKeyFile)) {
    console.error('Chave de atualização ausente. Gere-a com `npm run updates:keygen` ou configure ELECTRON_BUILDER_UPDATE_SIGN_KEY_FILE.');
    process.exit(1);
  }
  env.ELECTRON_BUILDER_UPDATE_SIGN_KEY_FILE = localKeyFile;
}

const extraArgs = process.argv.slice(2);
const args = ['--win', 'nsis', '--x64'];
if (!extraArgs.some(arg => arg === '--publish' || arg.startsWith('--publish='))) args.push('--publish', 'never');
args.push(...extraArgs);

const result = spawnSync(process.execPath, [builderCli, ...args], {
  cwd: projectRoot,
  env,
  stdio: 'inherit'
});

if (result.error) {
  console.error(result.error.message);
  process.exit(1);
}
process.exit(result.status ?? 1);
