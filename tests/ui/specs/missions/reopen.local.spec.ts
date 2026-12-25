import { test, expect } from '../../fixtures/local-event';
import {
  prepareAttendee,
  recoverAttendee,
} from '../../support/local-participant';
import { arrangeExpedition } from '../../support/local-game';
import { loginStaff } from '../../pages/staff.page';

test('FLOW-005 @P0 reopening a session preserves drafts and lost save responses do not duplicate scores', async ({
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
    note: 'Reopening fixture',
  });
  await recoverAttendee(page, event, attendee.recoveryCode);
  await page.goto('/e/' + event.slug + '/game');
  await page.getByRole('button', { name: 'Mulai misi', exact: true }).click();
  for (const n of [1, 2, 3])
    await page
      .getByLabel('Kesamaan ' + n, { exact: true })
      .fill('Kesamaan kelompok nomor ' + n);
  await page
    .getByRole('checkbox', { name: 'Pengirim UI', exact: true })
    .check();
  const admin = await browser.newPage(),
    reviewer = await browser.newPage();
  try {
    await loginStaff(admin, event.slug, event);
    const nav = admin.getByRole('navigation', { name: 'Menu panitia' });
    await nav.getByRole('button', { name: 'Kegiatan', exact: true }).click();
    await nav
      .getByRole('button', { name: 'Misi & Lentera', exact: true })
      .click();
    await admin
      .getByRole('button', {
        name: 'Akhiri Sesi 1 untuk semua kelompok',
        exact: true,
      })
      .click();
    await admin
      .getByRole('dialog', { name: 'Akhiri Sesi 1', exact: true })
      .getByRole('button', {
        name: 'Akhiri sesi untuk semua kelompok',
        exact: true,
      })
      .click();
    await expect
      .poll(
        async () =>
          (await setup.game()).sessions?.find((s) => s.missionId === mission.id)
            ?.endedAt,
      )
      .toBeTruthy();
    await page.reload();
    await expect(
      page.getByRole('button', { name: 'Kirim jawaban', exact: true }),
    ).toHaveCount(0);
    await admin.getByRole('tab', { name: /^1 Kita Punya Kesamaan/ }).click();
    const resume = admin.getByRole('button', {
      name: 'Buka kembali Sesi 1 untuk kirim jawaban',
      exact: true,
    });
    await expect(resume).toBeDisabled();
    await admin
      .getByLabel('Alasan membuka kembali sesi', { exact: true })
      .fill('Beri kesempatan menyelesaikan jawaban kelompok');
    await resume.click();
    await expect
      .poll(
        async () =>
          (await setup.game()).sessions?.find((s) => s.missionId === mission.id)
            ?.endedAt,
      )
      .toBeNull();
    expect((await setup.game()).ledger).toHaveLength(0);
    await page.reload();
    await page.getByRole('button', { name: 'Mulai misi', exact: true }).click();
    await expect(page.getByLabel('Kesamaan 2', { exact: true })).toHaveValue(
      'Kesamaan kelompok nomor 2',
    );
    let droppedSubmission = false;
    await page.route('**/rest/v1/rpc/game_command', async (route) => {
      if (
        !droppedSubmission &&
        route.request().postDataJSON()?.p_action === 'submit'
      ) {
        const response = await route.fetch();
        expect(response.ok()).toBeTruthy();
        droppedSubmission = true;
        await route.abort('connectionfailed');
      } else await route.continue();
    });
    await page
      .getByRole('button', { name: 'Kirim jawaban', exact: true })
      .click();
    await expect.poll(() => droppedSubmission).toBe(true);
    await expect
      .poll(
        async () =>
          (await setup.game()).assignments.find(
            (a) => a.missionId === mission.id,
          )?.state,
      )
      .toBe('submitted');
    await page.reload();
    await expect(
      page.getByText('Jawaban sudah masuk dan menunggu penilaian.', {
        exact: true,
      }),
    ).toBeVisible();
    expect(
      (await setup.game()).assignments.find((a) => a.missionId === mission.id)
        ?.submissions,
    ).toHaveLength(1);
    expect((await setup.game()).ledger).toHaveLength(0);
    await loginStaff(reviewer, event.slug, event.reviewer, 'reviews');
    await reviewer.getByRole('button', { name: /Nilai Sesi 1/ }).click();
    await reviewer
      .getByRole('checkbox', { name: /Saya sudah cek kiriman/ })
      .check();
    let droppedReview = false;
    await reviewer.route('**/rest/v1/rpc/game_command', async (route) => {
      if (
        !droppedReview &&
        route.request().postDataJSON()?.p_action === 'review'
      ) {
        const response = await route.fetch();
        expect(response.ok()).toBeTruthy();
        droppedReview = true;
        await route.abort('connectionfailed');
      } else await route.continue();
    });
    await reviewer
      .getByRole('button', {
        name: 'Selesaikan misi & tambah 30 Lentera',
        exact: true,
      })
      .click();
    await expect.poll(() => droppedReview).toBe(true);
    await expect.poll(async () => (await setup.game()).total).toBe(30);
    await reviewer.reload();
    await expect(
      reviewer.getByRole('heading', {
        name: '0 kiriman menunggu',
        exact: true,
      }),
    ).toBeVisible();
    const final = await setup.game();
    expect(final.ledger).toHaveLength(1);
    expect(
      final.assignments.find((a) => a.missionId === mission.id)?.submissions[0]
        .reviews,
    ).toHaveLength(1);
  } finally {
    await Promise.all([admin.close(), reviewer.close()]);
  }
});
