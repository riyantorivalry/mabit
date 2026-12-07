import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export function startupMode(args) {
  if (args.length === 0) return 'keep';
  if (args.length === 1 && args[0] === '--fresh') return 'fresh';
  throw new Error(
    'Argumen tidak dikenal. Gunakan npm run local:start atau npm run local:fresh.',
  );
}

export function assertLocalEnvironment(source) {
  const value = source
    .match(/^VITE_SUPABASE_URL=(.+)$/m)?.[1]
    ?.trim()
    .replace(/^(['"])(.*)\1$/, '$2');
  if (
    value &&
    !['127.0.0.1', 'localhost', '[::1]'].includes(new URL(value).hostname)
  ) {
    throw new Error('.env.local menunjuk Supabase nonlokal. Reset dibatalkan.');
  }
}

export function runningDevProcesses(state, workspace, commands) {
  const fields = [
    'functionsPid',
    'vitePid',
    'pushWorkerPid',
    'eventClockPid',
    'workerPid',
  ];
  const pids = new Set(
    fields
      .map((key) => state[key])
      .filter((pid) => Number.isSafeInteger(pid) && pid > 0),
  );
  const root =
    workspace.replaceAll('\\', '/').replace(/\/+$/, '').toLowerCase() + '/';
  const markers = [
    'node_modules/supabase/',
    'node_modules/vite/',
    'scripts/push-worker.mjs',
    'scripts/event-clock.mjs',
  ];
  return commands.filter((process) => {
    const command = (process.CommandLine || '')
      .replaceAll('\\', '/')
      .toLowerCase();
    return (
      pids.has(process.ProcessId) &&
      markers.some((marker) => command.includes(root + marker))
    );
  });
}

export function freshPreflight(workspace) {
  if (!existsSync(resolve(workspace, 'supabase/config.toml')))
    throw new Error('Konfigurasi Supabase lokal tidak ditemukan.');
  const env = resolve(workspace, '.env.local');
  assertLocalEnvironment(existsSync(env) ? readFileSync(env, 'utf8') : '');
  const states = ['.local/running.json', '.local/push-running.json']
    .map((name) => resolve(workspace, name))
    .filter(existsSync)
    .map((file) => JSON.parse(readFileSync(file, 'utf8')));
  if (!states.length) return;
  let commands;
  if (process.platform === 'win32') {
    // Read only. Never kill a process based on a possibly recycled PID.
    const shell = resolve(
      process.env.SystemRoot || 'C:/Windows',
      'System32/WindowsPowerShell/v1.0/powershell.exe',
    );
    const raw = execFileSync(
      shell,
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        'ConvertTo-Json -Compress -InputObject @(Get-CimInstance Win32_Process | Select-Object ProcessId,CommandLine)',
      ],
      {
        encoding: 'utf8',
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    );
    commands = JSON.parse(raw);
  } else {
    commands = states
      .flatMap((state) => Object.values(state).filter(Number.isSafeInteger))
      .flatMap((pid) => {
        try {
          return [
            {
              ProcessId: pid,
              CommandLine: readFileSync(
                `/proc/${pid}/cmdline`,
                'utf8',
              ).replaceAll('\0', ' '),
            },
          ];
        } catch {
          return [];
        }
      });
  }
  if (
    states.some(
      (state) => runningDevProcesses(state, workspace, commands).length,
    )
  ) {
    throw new Error(
      'Aplikasi lokal masih berjalan. Tekan Ctrl+C di terminal aplikasi sebelumnya, lalu jalankan local:fresh lagi. Belum ada data yang dihapus.',
    );
  }
}

export function localResetArgs(cli, workspace) {
  // CLI 3.1 targets local by default; it has no --local flag. Never accept
  // forwarded arguments here: --remote switches this command to a hosted DB.
  return [cli, 'db', 'reset', '--workdir', workspace];
}
