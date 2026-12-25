import { test, expect } from '../../fixtures/local-event';
import {
  prepareAttendee,
  recoverAttendee,
} from '../../support/local-participant';
import { arrangeExpedition } from '../../support/local-game';
import { loginStaff } from '../../pages/staff.page';
import { checked } from '../../../../scripts/local-runtime.mjs';

test('FLOW-006 @P0 operator replacement rejects a former operator delayed submission and scores the new operator once', async ({
  page,
  browser,
  event,
}) => {
  test.setTimeout(150000);
  const original = await prepareAttendee(event);
  const setup = await arrangeExpedition(event, original.participantId);
  const replacement = await prepareAttendee(event, {
    fullName: 'Peserta Pengganti UI',
    nickname: 'Pengganti UI',
    phone: '+6281234567891',
  });
  const roster = checked(
    await setup.client.rpc('get_staff_dashboard', { p_event: event.id }),
    'Read handover roster',
  );
  checked(
    await setup.client.rpc('manage_teams', {
      p_event: event.id,
      p_version: roster.rosterVersion,
      p_action: 'assign',
      p_payload: {
        participantId: replacement.participantId,
        teamId: setup.teamId,
        reason: 'Peserta susulan bergabung ke kelompok aktif',
      },
    }),
    'Arrange late arrival group',
  );
  const mission = (await setup.game()).missions.find((m) => m.code === 1)!;
  await setup.send('open_session', {
    missionId: mission.id,
    minutes: 15,
    note: 'Operator handover fixture',
  });
  await recoverAttendee(page, event, original.recoveryCode);
  await page.goto('/e/' + event.slug + '/game');
  await page.getByRole('button', { name: 'Mulai misi', exact: true }).click();
  for (const n of [1, 2, 3])
    await page
      .getByLabel('Kesamaan ' + n, { exact: true })
      .fill('Kesamaan awal kelompok ' + n);
  await page
    .getByRole('checkbox', { name: 'Pengirim UI', exact: true })
    .check();
  let release!: () => void, signal!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const requested = new Promise<void>((resolve) => {
    signal = resolve;
  });
  await page.route('**/rest/v1/rpc/game_command', async (route) => {
    if (route.request().postDataJSON()?.p_action === 'submit') {
      signal();
      await held;
    }
    await route.continue();
  });
  const admin = await browser.newPage(),
    next = await browser.newPage(),
    reviewer = await browser.newPage();
  try {
    await page
      .getByRole('button', { name: 'Kirim jawaban', exact: true })
      .click();
    await requested;
    await loginStaff(admin, event.slug, event);
    const nav = admin.getByRole('navigation', { name: 'Menu panitia' });
    await nav.getByRole('button', { name: 'Kegiatan', exact: true }).click();
    await nav
      .getByRole('button', { name: 'Misi & Lentera', exact: true })
      .click();
    await admin
      .getByText('Pengaturan acara, pengirim jawaban & kelompok', {
        exact: true,
      })
      .click();
    await admin
      .getByText('Pengirim jawaban & pendamping kelompok', { exact: true })
      .click();
    const team = (await setup.game()).teams.find((t) => t.id === setup.teamId)!;
    const teamForm = admin.locator('form').filter({
      has: admin.getByRole('heading', { name: team.name, exact: true }),
    });
    await teamForm
      .getByRole('combobox', { name: /^Pengirim jawaban/ })
      .selectOption(replacement.participantId);
    await teamForm
      .getByLabel('Alasan memilih petugas')
      .fill('Pengirim pengganti setelah peserta susulan hadir');
    await teamForm
      .getByRole('button', { name: 'Simpan pengirim jawaban', exact: true })
      .click();
    await expect
      .poll(
        async () =>
          (await setup.game()).teams.find((t) => t.id === setup.teamId)
            ?.operatorId,
      )
      .toBe(replacement.participantId);
    const rejected = page.waitForResponse(
      (response) =>
        response.url().endsWith('/rest/v1/rpc/game_command') &&
        response.request().postDataJSON()?.p_action === 'submit',
    );
    release();
    expect((await rejected).ok()).toBe(false);
    await expect(page.getByRole('alert')).toContainText(
      'Jawaban hanya bisa dikirim anggota yang dipilih panitia',
    );
    await expect(
      page.getByRole('button', { name: 'Kirim jawaban', exact: true }),
    ).toHaveCount(0);
    let snapshot = await setup.game();
    expect(
      snapshot.assignments.find(
        (a) => a.teamId === setup.teamId && a.missionId === mission.id,
      )?.submissions,
    ).toHaveLength(0);
    expect(snapshot.ledger).toHaveLength(0);
    await recoverAttendee(
      next,
      event,
      replacement.recoveryCode,
      'Pengganti UI',
    );
    await next.goto('/e/' + event.slug + '/game');
    for (const n of [1, 2, 3])
      await next
        .getByLabel('Kesamaan ' + n, { exact: true })
        .fill('Kesamaan pengganti kelompok ' + n);
    await next
      .getByRole('checkbox', { name: 'Pengganti UI', exact: true })
      .check();
    await next
      .getByRole('checkbox', { name: 'Pengirim UI', exact: true })
      .check();
    await next
      .getByRole('button', { name: 'Kirim jawaban', exact: true })
      .click();
    await expect(
      next.getByText('Jawaban sudah masuk dan menunggu penilaian.', {
        exact: true,
      }),
    ).toBeVisible();
    await loginStaff(reviewer, event.slug, event.reviewer, 'reviews');
    await reviewer.getByRole('button', { name: /Nilai Sesi 1/ }).click();
    await reviewer
      .getByRole('checkbox', { name: /Saya sudah cek kiriman/ })
      .check();
    await reviewer
      .getByRole('button', {
        name: 'Selesaikan misi & tambah 30 Lentera',
        exact: true,
      })
      .click();
    await expect.poll(async () => (await setup.game()).total).toBe(30);
    snapshot = await setup.game();
    expect(snapshot.ledger).toHaveLength(1);
    const assignment = snapshot.assignments.find(
      (a) => a.teamId === setup.teamId && a.missionId === mission.id,
    )!;
    expect(assignment.submissions).toHaveLength(1);
    expect(assignment.submissions[0].answer).toMatchObject({
      similarities: [1, 2, 3].map((n) => 'Kesamaan pengganti kelompok ' + n),
    });
    expect(assignment.submissions[0].reviews).toHaveLength(1);
    await page.reload();
    await expect(
      page.getByRole('button', { name: 'Kirim jawaban', exact: true }),
    ).toHaveCount(0);
  } finally {
    release();
    await Promise.all([admin.close(), next.close(), reviewer.close()]);
  }
});
