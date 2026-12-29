import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { localRuntime } from './local-runtime.mjs';
import { assertLocalUiFunctions } from './ui-local-preflight.mjs';

const { values } = parseArgs({
  options: {
    'slow-mo': { type: 'string', default: '250' },
    'step-delay': { type: 'string', default: '750' },
    hold: { type: 'string' },
    headless: { type: 'boolean', default: false },
    'use-dev-server': { type: 'boolean', default: false },
    help: { type: 'boolean', default: false },
  },
});
if (values.help) {
  console.log(`Run a fresh local event in five isolated Chromium windows in three browser processes.
Start Docker and npm run local:start first. Existing event data is preserved.

npm run test:ui:journey -- --slow-mo 250 --step-delay 750 --hold 10000

--slow-mo     Delay browser actions by 0-5000 milliseconds (default 250)
--step-delay  Pause between major stages by 0-30000 milliseconds (default 750)
--hold        Keep the final state visible for 0-300000 milliseconds (default 10000)
--headless    Hide the five windows; use --slow-mo 0 --step-delay 0 for fast checks
--use-dev-server  Reuse the local frontend already running on port 5174

Three participants register, check in and join three different teams.
Each team completes five missions for 190 points (570 total), then claims its fragment.
Participants take quizzes and record introductions.
Quiz and perkenalan rankings are hidden, announced and checked before the finale.
Quiz questions retain their real 10-second deadline: use --slow-mo 1000 or less.
Use --step-delay for longer pauses outside timed questions.

The event closes at its scheduled ending through the local event-clock worker.
The closing stage waits in real time, usually one to three minutes.
The test cleans up its own synthetic event/accounts after the windows close.`);
  process.exit(0);
}
function milliseconds(name, value, max) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > max)
    throw new Error(`${name} must be an integer between 0 and ${max}.`);
  return String(parsed);
}
const env = {
  ...process.env,
  UI_BACKEND: 'local',
  UI_JOURNEY_HEADED: values.headless ? '0' : '1',
  UI_REUSE_LOCAL_SERVER: values['use-dev-server'] ? '1' : '0',
  UI_JOURNEY_SLOW_MO: milliseconds('slow-mo', values['slow-mo'], 5000),
  UI_JOURNEY_STEP_DELAY: milliseconds(
    'step-delay',
    values['step-delay'],
    30000,
  ),
  UI_JOURNEY_HOLD: milliseconds(
    'hold',
    values.hold ?? (values.headless ? '0' : '10000'),
    300000,
  ),
};
await assertLocalUiFunctions(localRuntime());
const result = spawnSync(
  process.execPath,
  [
    resolve('node_modules/@playwright/test/cli.js'),
    'test',
    '--config',
    'playwright.journey.config.ts',
  ],
  { env, stdio: 'inherit', windowsHide: true },
);
process.exit(result.status ?? 1);
