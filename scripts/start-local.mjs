import { spawn } from 'node:child_process';
import { createWriteStream, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { localRuntime } from './local-runtime.mjs';
import { startupMode, freshPreflight, localResetArgs } from './local-fresh.mjs';

// Always use this checkout, even when launched from a different directory.
const workspace = fileURLToPath(new URL('..', import.meta.url));
process.chdir(workspace);
const cli = resolve('node_modules/supabase/dist/supabase.js');
const children = [];
mkdirSync('.local', { recursive: true });
function start(args, log, inherit = false) {
  const output = createWriteStream(log, { flags: 'a' });
  const child = spawn(process.execPath, args, {
    windowsHide: true,
    stdio: [
      'ignore',
      inherit ? 'inherit' : 'pipe',
      inherit ? 'inherit' : 'pipe',
    ],
  });
  if (!inherit) {
    child.stdout.pipe(output);
    child.stderr.pipe(output);
  }
  child.once('exit', () => output.end());
  children.push(child);
  return child;
}
async function completed(child) {
  await new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', (code) =>
      code === 0
        ? resolve()
        : reject(
            new Error(
              `Layanan gagal (exit ${code}). Periksa log privat di .local/.`,
            ),
          ),
    );
  });
}
async function main() {
  const mode = startupMode(process.argv.slice(2));
  if (mode === 'fresh') {
    freshPreflight(workspace);
    console.log(
      'MULAI ULANG: semua data Supabase lokal akan dihapus, termasuk peserta, acara, foto, jawaban, skor, dan akun.',
    );
  }
  console.log(
    mode === 'fresh'
      ? 'Menyiapkan Supabase lokal untuk mulai ulang (tanpa OTP)...'
      : 'Menyiapkan Supabase lokal (data tetap tersimpan, tanpa OTP)...',
  );
  const excluded = [
    'logflare',
    'vector',
    'imgproxy',
    'supavisor',
    'realtime',
    'storage-api',
    'studio',
    'postgres-meta',
    'mailpit',
  ];
  try {
    await completed(
      start(
        [cli, 'start', ...excluded.flatMap((name) => ['--exclude', name])],
        '.local/services.log',
      ),
    );
  } catch (error) {
    // CLI can return a nonzero status for deliberately excluded optional services.
    // Continue only if the required local Auth gateway actually responds.
    const state = localRuntime();
    const response = await fetch(state.url + '/auth/v1/health', {
      headers: { apikey: state.anonKey },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw error;
  }
  if (mode === 'fresh') {
    localRuntime(); // Verify that the running API belongs to a local instance.
    await completed(start(localResetArgs(cli, workspace), '.local/reset.log'));
    console.log(
      'Database lokal sudah direset. Menyiapkan acara dan akun uji...',
    );
  } else {
    await completed(start([cli, 'migration', 'up'], '.local/migrations.log'));
  }
  await completed(
    start([resolve('scripts/setup-local.mjs')], '.local/setup.log', true),
  );
  await completed(
    start(
      [resolve('scripts/setup-push-local.mjs')],
      '.local/push-setup.log',
      true,
    ),
  );
  const runtime = localRuntime();
  const functions = start(
    [cli, 'functions', 'serve', '--env-file', 'supabase/.env.local'],
    '.local/functions.log',
  );
  let ready = false;
  for (let i = 0; i < 60; i++) {
    if (functions.exitCode !== null)
      throw new Error('Edge Function berhenti. Periksa .local/functions.log.');
    try {
      const response = await fetch(runtime.url + '/functions/v1/check-in', {
        method: 'POST',
        headers: {
          apikey: runtime.anonKey,
          'Content-Type': 'application/json',
        },
        body: '{}',
        signal: AbortSignal.timeout(3000),
      });
      const data = await response.json();
      if (response.status === 401 && data.code === 'UNAUTHORIZED') {
        ready = true;
        break;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 1000));
  }
  if (!ready)
    throw new Error('Edge Functions belum siap. Periksa .local/functions.log.');
  const available = (port) =>
    new Promise((resolve) => {
      const server = createServer();
      server.once('error', () => resolve(false));
      server.listen(Number(port), '127.0.0.1', () =>
        server.close(() => resolve(true)),
      );
    });
  let port = process.env.MABIT_PORT;
  if (!port) {
    for (const candidate of ['5173', '5174'])
      if (await available(candidate)) {
        port = candidate;
        break;
      }
  }
  if (!port || !/^\d{4,5}$/.test(port) || Number(port) > 65535)
    throw new Error('Port 5173/5174 terpakai atau MABIT_PORT tidak valid.');
  const eventClock = start(
    [resolve('scripts/event-clock.mjs'), '--local'],
    '.local/event-clock.log',
  );
  const pushWorker = start(
    [resolve('scripts/push-worker.mjs'), '--local'],
    '.local/push-worker.log',
  );
  const vite = start(
    [
      resolve('node_modules/vite/bin/vite.js'),
      '--host',
      '127.0.0.1',
      '--port',
      port,
      '--strictPort',
    ],
    '.local/vite.log',
  );
  let frontend = false;
  for (let i = 0; i < 30; i++) {
    if (vite.exitCode !== null) break;
    try {
      if (
        (
          await fetch(`http://127.0.0.1:${port}`, {
            signal: AbortSignal.timeout(2000),
          })
        ).ok
      ) {
        frontend = true;
        break;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 1000));
  }
  if (!frontend)
    throw new Error(
      'Frontend belum siap atau port terpakai. Gunakan MABIT_PORT=5174; periksa .local/vite.log.',
    );
  writeFileSync(
    '.local/running.json',
    JSON.stringify(
      {
        url: `http://127.0.0.1:${port}`,
        startedAt: new Date().toISOString(),
        functionsPid: functions.pid,
        vitePid: vite.pid,
        pushWorkerPid: pushWorker.pid,
        eventClockPid: eventClock.pid,
      },
      null,
      2,
    ) + '\n',
  );
  console.log(`Aplikasi siap: http://127.0.0.1:${port}/e/jejak-sahabat`);
  console.log(
    'Akun uji tersimpan di .local/demo-accounts.json. Ctrl+C menghentikan proses dev; data Supabase tetap ada.',
  );
  await Promise.race([completed(functions), completed(vite)]);
}
function stop() {
  for (const child of children) if (child.exitCode === null) child.kill();
}
process.on('SIGINT', () => {
  stop();
  process.exit(0);
});
process.on('SIGTERM', () => {
  stop();
  process.exit(0);
});
main().catch((error) => {
  console.error(error.message);
  stop();
  process.exitCode = 1;
});
