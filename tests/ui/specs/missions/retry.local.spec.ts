import type { Page } from '@playwright/test';
import { test, expect } from '../../fixtures/local-event';
import {
  prepareAttendee,
  recoverAttendee,
} from '../../support/local-participant';
import { arrangeExpedition } from '../../support/local-game';
import { loginStaff } from '../../pages/staff.page';

test.afterEach(async ({ page }) => {
  // Stop intercepted polling before the isolated event fixture is deleted.
  await page.unrouteAll({ behavior: 'wait' });
});

// The server commits the first command. Only its reply is lost; snapshot delivery
// stays at the last received version until the user explicitly retries.
async function loseFirstReply(page: Page, action: string) {
  let cached = '',
    dropped = false;
  const requests: Record<string, unknown>[] = [];
  await page.route('**/rest/v1/rpc/get_game_snapshot', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    if (dropped) {
      expect(cached).not.toBe('');
      await route.fulfill({
        headers: { 'access-control-allow-origin': '*' },
        contentType: 'application/json',
        body: cached,
      });
      return;
    }
    const response = await route.fetch();
    expect(response.ok()).toBe(true);
    cached = await response.text();
    await route.fulfill({ response });
  });
  await page.route('**/rest/v1/rpc/game_command', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    const body = route.request().postDataJSON();
    if (body.p_action !== action) return route.continue();
    requests.push(body);
    if (requests.length === 1) {
      dropped = true;
      const response = await route.fetch();
      expect(response.ok()).toBe(true);
      await route.abort('connectionfailed');
    } else {
      const response = await route.fetch();
      expect(response.ok()).toBe(true);
      dropped = false;
      await route.fulfill({ response });
    }
  });
  return requests;
}

test('FLOW-007 @P0 explicit retries after lost committed replies reuse the request and score exactly once', async ({
  page,
  browser,
  event,
}) => {
  test.setTimeout(150000);
  const attendee = await prepareAttendee(event);
  const setup = await arrangeExpedition(event, attendee.participantId);
  const mission = (await setup.game()).missions.find((m) => m.code === 1)!;
  await setup.send('open_session', {
    missionId: mission.id,
    minutes: 15,
    note: 'Explicit retry fixture',
  });
  const submits = await loseFirstReply(page, 'submit');
  await recoverAttendee(page, event, attendee.recoveryCode);
  await page.goto('/e/' + event.slug + '/game');
  await page.getByRole('button', { name: 'Mulai misi', exact: true }).click();
  for (const n of [1, 2, 3])
    await page
      .getByLabel('Kesamaan ' + n, { exact: true })
      .fill('Kesamaan sintetis nomor ' + n);
  await page
    .getByRole('checkbox', { name: 'Pengirim UI', exact: true })
    .check();
  await page
    .getByRole('button', { name: 'Kirim jawaban', exact: true })
    .click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByLabel('Kesamaan 2', { exact: true })).toHaveValue(
    'Kesamaan sintetis nomor 2',
  );
  await expect
    .poll(
      async () =>
        (await setup.game()).assignments.find((a) => a.missionId === mission.id)
          ?.submissions.length,
    )
    .toBe(1);
  await page
    .getByRole('button', { name: 'Kirim jawaban', exact: true })
    .click();
  await expect(
    page.getByText('Jawaban sudah masuk dan menunggu penilaian.', {
      exact: true,
    }),
  ).toBeVisible();
  expect(submits).toHaveLength(2);
  expect(submits[1]).toEqual(submits[0]);
  expect(submits[0].p_request).toEqual(expect.any(String));
  const reviewer = await browser.newPage();
  try {
    const reviews = await loseFirstReply(reviewer, 'review');
    await loginStaff(reviewer, event.slug, event.reviewer, 'reviews');
    await reviewer.getByRole('button', { name: /Nilai Sesi 1/ }).click();
    await reviewer
      .getByRole('checkbox', { name: /Saya sudah cek kiriman/ })
      .check();
    const approve = reviewer.getByRole('button', {
      name: 'Selesaikan misi & tambah 30 Lentera',
      exact: true,
    });
    await approve.click();
    await expect(reviewer.getByRole('alert')).toBeVisible();
    await expect.poll(async () => (await setup.game()).total).toBe(30);
    await approve.click();
    await expect(
      reviewer.getByRole('heading', {
        name: '0 kiriman menunggu',
        exact: true,
      }),
    ).toBeVisible();
    expect(reviews).toHaveLength(2);
    expect(reviews[1]).toEqual(reviews[0]);
    const final = await setup.game();
    const assignment = final.assignments.find(
      (a) => a.missionId === mission.id,
    )!;
    expect(assignment.submissions).toHaveLength(1);
    expect(assignment.submissions[0].reviews).toHaveLength(1);
    expect(final.ledger).toHaveLength(1);
    expect(final.total).toBe(30);
  } finally {
    await reviewer.close();
  }
});
