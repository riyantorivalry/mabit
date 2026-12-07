import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  startupMode,
  assertLocalEnvironment,
  runningDevProcesses,
  localResetArgs,
} from './local-fresh.mjs';

test('reset is opt-in and rejects remote or forwarded arguments', () => {
  assert.equal(startupMode([]), 'keep');
  assert.equal(startupMode(['--fresh']), 'fresh');
  for (const args of [
    ['--remote'],
    ['--fresh', '--remote'],
    ['--fresh', '--workdir', 'other'],
  ]) {
    assert.throws(() => startupMode(args));
  }
  assert.deepEqual(localResetArgs('cli.js', 'D:/Project/mabit'), [
    'cli.js',
    'db',
    'reset',
    '--workdir',
    'D:/Project/mabit',
  ]);
});

test('hosted or malformed frontend URL blocks reset, local URLs are allowed', () => {
  for (const url of [
    'https://project.supabase.co',
    'https://127.0.0.1.evil.test',
    'invalid',
  ]) {
    assert.throws(() => assertLocalEnvironment(`VITE_SUPABASE_URL=${url}\n`));
  }
  for (const source of [
    '',
    'VITE_SUPABASE_URL=http://127.0.0.1:54321',
    'VITE_SUPABASE_URL="http://localhost:54321"',
    'VITE_SUPABASE_URL=http://[::1]:54321',
  ]) {
    assert.doesNotThrow(() => assertLocalEnvironment(source));
  }
});

test('detects own running services but ignores recycled PIDs and other checkouts', () => {
  const state = {
    vitePid: 50,
    eventClockPid: 51,
    functionsPid: 52,
    pushWorkerPid: 53,
  };
  const commands = [
    {
      ProcessId: 50,
      CommandLine:
        'node "D:\\Project\\mabit\\node_modules\\vite\\bin\\vite.js"',
    },
    { ProcessId: 51, CommandLine: 'unrelated.exe' },
    {
      ProcessId: 52,
      CommandLine: 'node D:/another/node_modules/supabase/dist/supabase.js',
    },
    {
      ProcessId: 53,
      CommandLine: 'node D:/Project/mabit/scripts/push-worker.mjs --local',
    },
    {
      ProcessId: 99,
      CommandLine: 'node D:/Project/mabit/scripts/event-clock.mjs --local',
    },
  ];
  assert.deepEqual(
    runningDevProcesses(state, 'D:/Project/mabit', commands).map(
      (p) => p.ProcessId,
    ),
    [50, 53],
  );
  assert.deepEqual(
    runningDevProcesses(state, 'D:/Project/mabit/', commands).map(
      (p) => p.ProcessId,
    ),
    [50, 53],
  );
  assert.deepEqual(
    runningDevProcesses({ vitePid: 51 }, 'D:/Project/mabit', commands),
    [],
  );
});
