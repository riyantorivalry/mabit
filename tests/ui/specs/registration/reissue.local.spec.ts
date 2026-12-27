import { test, expect } from '../../fixtures/local-event';
import {
  prepareAttendee,
  recoverAttendee,
} from '../../support/local-participant';

test('REC-LOCAL-001 reissue rotates real credentials and old codes cannot transfer ticket ownership', async ({
  page,
  browser,
  event,
}) => {
  test.setTimeout(150000);
  const attendee = await prepareAttendee(event);
  await recoverAttendee(page, event, attendee.recoveryCode);
  const credentials = page.locator('.ticket-credentials');
  if (
    !(await credentials.evaluate((node) => (node as HTMLDetailsElement).open))
  )
    await page.getByText('Tiket dan kode peserta', { exact: true }).click();
  await expect(page.locator('.participant-code')).toBeVisible();
  const oldCode = (await page.locator('.participant-code').innerText()).trim();
  await page.reload();
  await page.getByText('Tiket dan kode peserta', { exact: true }).click();
  await page
    .getByRole('button', { name: 'Buat tiket baru', exact: true })
    .click();
  const code = page.locator('.participant-code');
  await expect(code).toBeVisible();
  const newCode = (await code.innerText()).trim();
  expect(newCode).not.toBe(oldCode);
  const other = await browser.newContext();
  try {
    const recovery = await other.newPage();
    recovery.on('response', async (response) => {
      if (response.url().includes('/auth/v1/signup') && response.ok()) {
        const data = await response.json();
        if (data.user?.id) event.authUserIds.add(data.user.id);
      }
    });
    await recovery.goto('/e/' + event.slug + '/ticket');
    await recovery.getByLabel('Kode peserta', { exact: true }).fill(oldCode);
    await recovery
      .getByRole('button', { name: 'Buka tiket saya', exact: true })
      .click();
    await expect(recovery.getByRole('alert')).toContainText(
      'Kode ini tidak cocok atau sudah diganti',
    );
    await expect(
      recovery.getByRole('heading', { name: 'Buka tiketmu', exact: true }),
    ).toBeVisible();
    await recovery.getByLabel('Kode peserta', { exact: true }).fill(newCode);
    await recovery
      .getByRole('button', { name: 'Buka tiket saya', exact: true })
      .click();
    await expect(
      recovery.getByRole('heading', {
        name: 'Selamat datang, Pengirim UI!',
        exact: true,
      }),
    ).toBeVisible();
    await page.reload();
    await expect(
      page.getByRole('heading', { name: 'Buka tiketmu', exact: true }),
    ).toBeVisible();
    const stored = await event.runtime.admin
      .from('participants')
      .select('id,status,checked_in_at')
      .eq('event_id', event.id);
    expect(stored.error).toBeNull();
    expect(stored.data).toHaveLength(1);
    expect(stored.data![0]).toMatchObject({
      id: attendee.participantId,
      status: 'checked_in',
    });
    expect(stored.data![0].checked_in_at).toBeTruthy();
  } finally {
    await other.close();
  }
});
