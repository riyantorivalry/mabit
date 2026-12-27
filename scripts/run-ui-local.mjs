import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
const result = spawnSync(
  process.execPath,
  [
    resolve('node_modules/@playwright/test/cli.js'),
    'test',
    ...process.argv.slice(2),
  ],
  {
    env: { ...process.env, UI_BACKEND: 'local' },
    stdio: 'inherit',
    windowsHide: true,
  },
);
process.exit(result.status ?? 1);
