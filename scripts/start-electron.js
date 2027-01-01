// ELECTRON_RUN_AS_NODE is sometimes inherited from the development environment.
// The desktop start command must launch Electron's app runtime instead of Node mode.
delete process.env.ELECTRON_RUN_AS_NODE;

const { spawn } = require('node:child_process');
const electronPath = require('electron');
const electronArgs = ['.', ...process.argv.slice(2)];
const child = spawn(electronPath, electronArgs, { env: process.env, stdio: 'inherit' });

child.on('error', error => {
  console.error('Não foi possível iniciar o Electron:', error.message);
  process.exitCode = 1;
});
child.on('close', code => {
  process.exitCode = code ?? 1;
});

['SIGINT', 'SIGTERM'].forEach(signal => {
  process.on(signal, () => child.kill(signal));
});
