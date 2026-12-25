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
    baseURL: 'http://127.0.0.1:5174',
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
    url: 'http://127.0.0.1:5174',
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      VITE_SUPABASE_URL: runtime?.url ?? 'http://127.0.0.1:54321',
      VITE_SUPABASE_PUBLISHABLE_KEY: runtime?.anonKey ?? 'ui-smoke-public-key',
      VITE_EVENT_SLUG: 'ui-smoke',
      VITE_PUSH_PUBLIC_KEY: '',
    },
  },
});
