import { delimiter, join } from 'node:path';
import { defineConfig, devices } from '@playwright/test';
import { localRuntime } from './scripts/local-runtime.mjs';

// IDE-hosted Windows sessions may omit taskkill/cmd from PATH.
if (process.platform === 'win32' && process.env.SystemRoot) {
  process.env.PATH =
    join(process.env.SystemRoot, 'System32') +
    delimiter +
    (process.env.PATH ?? '');
}
const local = process.env.UI_BACKEND === 'local';
const uiPort = process.env.UI_TEST_PORT ?? '5174';
if (
  !/^\d{4,5}$/.test(uiPort) ||
  Number(uiPort) < 1024 ||
  Number(uiPort) > 65535
)
  throw Error('UI_TEST_PORT must be an integer between 1024 and 65535.');
const uiUrl = `http://127.0.0.1:${uiPort}`;
// Discovery must work without Docker; execution still validates the local API.
const runtime =
  local && !process.argv.includes('--list') ? localRuntime() : null;
export default defineConfig({
  testDir: './tests/ui/specs',
  testMatch: local ? '**/*.local.spec.ts' : '**/*.smoke.spec.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 2,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  outputDir: 'test-results/ui',
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['junit', { outputFile: 'test-results/ui.xml' }],
  ],
  use: {
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    baseURL: uiUrl,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile-chromium', use: { ...devices['Pixel 7'] } },
    ...(process.env.UI_CROSS_BROWSER === '1'
      ? [
          { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
          { name: 'webkit', use: { ...devices['Desktop Safari'] } },
          { name: 'mobile-webkit', use: { ...devices['iPhone 13'] } },
        ]
      : []),
  ],
  webServer: {
    command: 'node scripts/start-ui-tests.mjs',
    url: uiUrl,
    reuseExistingServer: local && process.env.UI_REUSE_LOCAL_SERVER === '1',
    timeout: 120_000,
    env: {
      UI_TEST_PORT: uiPort,
      VITE_SUPABASE_URL: runtime?.url ?? 'http://127.0.0.1:54321',
      VITE_SUPABASE_PUBLISHABLE_KEY: runtime?.anonKey ?? 'ui-smoke-public-key',
      VITE_EVENT_SLUG: 'ui-smoke',
      VITE_PUSH_PUBLIC_KEY: '',
    },
  },
});
