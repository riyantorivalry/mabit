import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { localRuntime } from './local-runtime.mjs';
import { assertLocalUiFunctions } from './ui-local-preflight.mjs';
if (
  !process.argv.slice(2).some((arg) => ['--list', '--help', '-h'].includes(arg))
)
  await assertLocalUiFunctions(localRuntime());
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
