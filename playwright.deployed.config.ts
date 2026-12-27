import { defineConfig, devices } from '@playwright/test';
const baseURL = process.env.UI_DEPLOYED_URL;
if (!baseURL || new URL(baseURL).protocol !== 'https:')
  throw new Error('Set UI_DEPLOYED_URL to an authorized HTTPS deployment.');
export default defineConfig({
  testDir: './tests/ui/deployed',
  testMatch: '**/*.pw.ts',
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: { ...devices['Desktop Chrome'], baseURL, trace: 'retain-on-failure' },
  outputDir: 'test-results/deployed',
});
