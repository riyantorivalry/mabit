import { spawn, spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
const uiPort = process.env.UI_TEST_PORT ?? '5174';
if (
  !/^\d{4,5}$/.test(uiPort) ||
  Number(uiPort) < 1024 ||
  Number(uiPort) > 65535
)
  throw Error('UI_TEST_PORT must be an integer between 1024 and 65535.');

const run = (file, args) =>
  spawnSync(process.execPath, [resolve(file), ...args], {
    stdio: 'inherit',
    windowsHide: true,
  });
for (const [file, args] of [
  ['node_modules/typescript/bin/tsc', ['-b']],
  ['node_modules/vite/bin/vite.js', ['build', '--mode', 'ui']],
]) {
  const result = run(file, args);
  if (result.status !== 0) process.exit(result.status ?? 1);
}
const server = spawn(
  process.execPath,
  [
    resolve('node_modules/vite/bin/vite.js'),
    'preview',
    '--host',
    '127.0.0.1',
    '--port',
    uiPort,
    '--strictPort',
  ],
  { stdio: 'inherit', windowsHide: true },
);
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.kill(signal));
}
server.on('exit', (code) => process.exit(code ?? 0));
