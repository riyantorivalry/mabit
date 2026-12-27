import { test, expect } from '../../fixtures/local-event';
import { RegistrationPage } from '../../pages/registration.page';
import { checked } from '../../../../scripts/local-runtime.mjs';
test('CON-002 @P0 two browser registrations compete for the final place', async ({
  browser,
  event,
}) => {
  test.setTimeout(120000);
  checked(
    await event.runtime.admin
      .from('events')
      .update({ capacity: 1 })
      .eq('id', event.id),
    'Arrange final seat',
  );
  const actors = [await browser.newPage(), await browser.newPage()];
  let release!: () => void,
    arrived = 0;
  const barrier = new Promise<void>((resolve) => {
    release = resolve;
  });
  try {
    for (const [index, page] of actors.entries()) {
      page.on('response', async (response) => {
        if (response.url().includes('/auth/v1/signup') && response.ok()) {
          const data = await response.json();
          if (data.user?.id) event.authUserIds.add(data.user.id);
        }
      });
      const registration = new RegistrationPage(page);
      await registration.open(event.slug);
      await registration.fill(index === 0 ? '081234567890' : '081234567891');
      await registration.review();
      await page.route('**/functions/v1/registration', async (route) => {
        if (route.request().postDataJSON().operation === 'register') {
          if (++arrived === 2) release();
          await barrier;
        }
        await route.continue();
      });
    }
    const responses = actors.map((page) =>
      page.waitForResponse(
        (r) =>
          r.url().endsWith('/functions/v1/registration') &&
          r.request().postDataJSON().operation === 'register',
      ),
    );
    await Promise.all(
      actors.map((page) => new RegistrationPage(page).confirm()),
    );
    const results = await Promise.all(responses);
    expect(results.filter((r) => r.ok())).toHaveLength(1);
    const winner = results.findIndex((r) => r.ok()),
      loser = 1 - winner;
    await expect(actors[winner]).toHaveURL(/\/ticket$/);
    await expect(actors[loser].getByRole('alert')).toContainText(
      'tempatnya sudah penuh',
    );
    const participants = checked(
      await event.runtime.admin
        .from('participants')
        .select('id')
        .eq('event_id', event.id),
      'Persisted final seat',
    );
    expect(participants).toHaveLength(1);
  } finally {
    await Promise.all(actors.map((page) => page.close()));
  }
});
