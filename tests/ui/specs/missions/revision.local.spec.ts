import { test, expect } from '../../fixtures/local-event';
import {
  prepareAttendee,
  recoverAttendee,
} from '../../support/local-participant';
import { arrangeExpedition } from '../../support/local-game';
import { loginStaff } from '../../pages/staff.page';

test('FLOW-004 @P0 revision preserves answers and correction appends a ledger delta', async ({
  page,
  browser,
  event,
}) => {
  test.setTimeout(150000);
  const attendee = await prepareAttendee(event),
    setup = await arrangeExpedition(event, attendee.participantId);
  const mission = (await setup.game()).missions.find((m) => m.code === 1)!;
  await setup.send('open_session', {
    missionId: mission.id,
    minutes: 15,
    note: 'Revision fixture',
  });
  await recoverAttendee(page, event, attendee.recoveryCode);
  await page.goto('/e/' + event.slug + '/game');
  await page.getByRole('button', { name: 'Mulai misi', exact: true }).click();
  for (const n of [1, 2, 3])
    await page
      .getByLabel('Kesamaan ' + n, { exact: true })
      .fill('Kesamaan berbeda ' + n);
  await page
    .getByRole('checkbox', { name: 'Pengirim UI', exact: true })
    .check();
  await page
    .getByRole('button', { name: 'Kirim jawaban', exact: true })
    .click();
  await expect(
    page.getByText('Jawaban sudah masuk dan menunggu penilaian.', {
      exact: true,
    }),
  ).toBeVisible();
  const reviewer = await browser.newPage(),
    admin = await browser.newPage();
  try {
    await loginStaff(reviewer, event.slug, event.reviewer, 'reviews');
    await reviewer.getByRole('button', { name: /Nilai Sesi 1/ }).click();
    await reviewer
      .locator('.review-form')
      .getByRole('combobox')
      .selectOption('revise');
    await reviewer
      .getByLabel(/Catatan petugas/)
      .fill('Jelaskan kesamaan pertama dengan lebih rinci');
    await reviewer
      .getByRole('button', { name: 'Kirim catatan perbaikan', exact: true })
      .click();
    await expect(
      reviewer.getByRole('heading', {
        name: '0 kiriman menunggu',
        exact: true,
      }),
    ).toBeVisible();
    expect((await setup.game()).ledger).toHaveLength(0);
    await page.reload();
    await page
      .getByRole('button', { name: 'Perbaiki jawaban', exact: true })
      .click();
    await expect(page.getByLabel('Kesamaan 2', { exact: true })).toHaveValue(
      'Kesamaan berbeda 2',
    );
    await page
      .getByLabel('Kesamaan 1', { exact: true })
      .fill('Suka membaca buku ilmu bersama');
    await page
      .getByRole('button', { name: 'Kirim jawaban', exact: true })
      .click();
    await expect(
      page.getByText('Jawaban sudah masuk dan menunggu penilaian.', {
        exact: true,
      }),
    ).toBeVisible();
    await reviewer.reload();
    await reviewer.getByRole('button', { name: /Nilai Sesi 1/ }).click();
    await expect(
      reviewer.getByRole('heading', { name: 'Cek jawaban #2', exact: true }),
    ).toBeVisible();
    await reviewer
      .getByRole('checkbox', { name: /Saya sudah cek kiriman/ })
      .check();
    await reviewer
      .getByRole('button', {
        name: 'Selesaikan misi & tambah 30 Lentera',
        exact: true,
      })
      .click();
    await expect(
      reviewer.getByRole('heading', {
        name: '0 kiriman menunggu',
        exact: true,
      }),
    ).toBeVisible();
    expect((await setup.game()).total).toBe(30);
    await loginStaff(admin, event.slug, event);
    await admin
      .getByRole('navigation', { name: 'Menu panitia' })
      .getByRole('button', { name: 'Kegiatan', exact: true })
      .click();
    await admin.locator('.assignment-row').click();
    await admin.getByLabel(/Nilai baru/).fill('20');
    await admin
      .getByLabel('Alasan mengubah nilai', { exact: true })
      .fill('Koreksi hasil observasi bersama kelompok');
    await admin
      .getByRole('button', { name: 'Simpan nilai baru', exact: true })
      .click();
    await expect.poll(async () => (await setup.game()).total).toBe(20);
    const snapshot = await setup.game(),
      assignment = snapshot.assignments.find(
        (a) => a.missionId === mission.id,
      )!;
    expect(
      snapshot.ledger.map((entry) => entry.delta).sort((a, b) => a - b),
    ).toEqual([-10, 30]);
    expect(assignment.submissions).toHaveLength(2);
    expect(assignment.submissions[0].reviews[0].decision).toBe('revise');
    expect(assignment.submissions[1].reviews[0].decision).toBe('approve');
    expect(assignment.score).toBe(20);
  } finally {
    await Promise.all([reviewer.close(), admin.close()]);
  }
});
