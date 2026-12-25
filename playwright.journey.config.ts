import { defineConfig } from '@playwright/test';
import base from './playwright.config';

if (process.env.UI_BACKEND !== 'local')
  throw new Error(
    'Use npm run test:ui:journey to run against the isolated local backend.',
  );

const slowMo = Number(process.env.UI_JOURNEY_SLOW_MO ?? 250);
const stepDelay = Number(process.env.UI_JOURNEY_STEP_DELAY ?? 750);
export default defineConfig({
  ...base,
  testMatch: '**/*.journey.spec.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  // Each independently launched actor owns its trace and milestone screenshots.
  use: { ...base.use, trace: 'off', video: 'off', screenshot: 'off' },
  timeout: Math.max(900000, slowMo * 1200 + stepDelay * 30 + 240000),
  expect: { timeout: Math.max(15000, slowMo * 12 + 5000) },
  outputDir: 'test-results/journey',
  reporter: [
    ['list', { printSteps: true }],
    ['html', { outputFolder: 'playwright-report/journey', open: 'never' }],
    ['junit', { outputFile: 'test-results/journey.xml' }],
  ],
  projects: [
    { name: 'three-browser-journey', use: { browserName: 'chromium' } },
  ],
});
