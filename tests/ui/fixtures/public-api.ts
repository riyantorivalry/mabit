import { test as base, expect } from '@playwright/test';

export const test = base.extend<{
  publicApi: { finish(): void; registrationRequests: unknown[] };
}>({
  publicApi: async ({ page }, use) => {
    let finished = false;
    const registrationRequests: unknown[] = [];
    await page.route('http://127.0.0.1:54321/**', async (route) => {
      const path = new URL(route.request().url()).pathname;
      if (route.request().method() === 'OPTIONS') {
        await route.fulfill({
          status: 204,
          headers: {
            'access-control-allow-origin': '*',
            'access-control-allow-headers': '*',
            'access-control-allow-methods': '*',
          },
        });
        return;
      }
      const headers = { 'access-control-allow-origin': '*' };
      if (path === '/rest/v1/rpc/get_public_event') {
        await route.fulfill({
          headers,
          json: {
            id: 'd1c96752-6abe-45bb-8702-8d754ee3e815',
            slug: 'ui-smoke',
            title: 'Mabit UI',
            description: 'Data sintetis',
            location: 'Lokal',
            starts_at: null,
            ends_at: null,
            capacity: 100,
            registration_open: !finished,
            status: finished ? 'finished' : 'live',
            server_time: new Date().toISOString(),
          },
        });
      } else if (path === '/rest/v1/rpc/get_home_event_slug') {
        await route.fulfill({ headers, json: 'ui-smoke' });
      } else if (path.startsWith('/functions/v1/registration')) {
        registrationRequests.push(route.request().postDataJSON());
        await route.fulfill({
          status: 503,
          headers,
          json: { code: 'UNAVAILABLE' },
        });
      } else {
        // Unexpected calls fail loudly instead of silently contacting a real backend.
        await route.abort('blockedbyclient');
        throw new Error('Unhandled smoke API request: ' + path);
      }
    });
    await use({
      finish: () => {
        finished = true;
      },
      registrationRequests,
    });
  },
});
export { expect };
