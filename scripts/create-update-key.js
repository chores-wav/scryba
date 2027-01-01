const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const projectRoot = path.resolve(__dirname, '..');
const keyDirectory = path.join(projectRoot, '.secrets');
const keyFile = path.join(keyDirectory, 'update-private-key.pem');
const builderCli = path.join(projectRoot, 'node_modules', 'electron-builder', 'cli.js');

if (fs.existsSync(keyFile)) {
  console.error(`A chave já existe em ${keyFile}. Ela foi preservada.`);
  process.exit(1);
}

fs.mkdirSync(keyDirectory, { recursive: true });
const result = spawnSync(process.execPath, [builderCli, 'create-update-key', '--out', keyFile], {
  cwd: projectRoot,
  stdio: 'inherit'
});

if (result.error) {
  console.error(result.error.message);
  process.exit(1);
}
process.exit(result.status ?? 1);
