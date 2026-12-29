import { test, expect } from '../../fixtures/local-event';
import {
  prepareAttendee,
  recoverAttendee,
} from '../../support/local-participant';
import { arrangeExpedition } from '../../support/local-game';
import { loginStaff } from '../../pages/staff.page';
import { checked } from '../../../../scripts/local-runtime.mjs';
import { missionActivity } from '../../../../src/features/game/api';
import {
  configureTrail,
  completeTrail,
  fillMissionAnswer,
} from '../../support/trail';

test('FLOW-003 @P0 five current activities reach 190 with one ledger entry per completion', async ({
  page,
  browser,
  event,
}) => {
  test.setTimeout(240000);
  const attendee = await prepareAttendee(event);
  const setup = await arrangeExpedition(event, attendee.participantId);
  await recoverAttendee(page, event, attendee.recoveryCode);
  const reviewer = await browser.newPage();
  try {
    await loginStaff(reviewer, event.slug, event.reviewer, 'reviews');
    if (
      (await setup.game()).missions.some(
        (mission) => mission.activity === 'trail',
      )
    ) {
      const routeAdmin = await browser.newPage();
      try {
        await loginStaff(routeAdmin, event.slug, event);
        await configureTrail(routeAdmin);
      } finally {
        await routeAdmin.close();
      }
    }
    let total = 0;
    for (const code of [1, 2, 3, 4, 5]) {
      const snapshot = await setup.game();
      const mission = snapshot.missions.find((m) => m.code === code)!;
      const activity = missionActivity(mission);
      await setup.send('open_session', {
        missionId: mission.id,
        minutes: 15,
        note: 'Open isolated mission UI',
      });
      await page.goto('/e/' + event.slug + '/game');
      await page
        .getByRole('button', {
          name: activity === 'trail' ? 'Mulai jelajah' : 'Mulai misi',
          exact: true,
        })
        .click();
      if (activity === 'trail') {
        await completeTrail(page);
      } else if (code === 1) {
        for (const [n, text] of [
          'Suka membaca',
          'Suka berjalan pagi',
          'Suka belajar bersama',
        ].entries())
          await page
            .getByLabel('Kesamaan ' + (n + 1), { exact: true })
            .fill(text);
        await page
          .getByRole('checkbox', { name: 'Pengirim UI', exact: true })
          .check();
      } else {
        await fillMissionAnswer(page, mission, await setup.game());
      }
      if (activity !== 'trail') {
        await page
          .getByRole('button', { name: 'Kirim jawaban', exact: true })
          .click();
        await expect(
          page.getByText('Jawaban sudah masuk dan menunggu penilaian.', {
            exact: true,
          }),
        ).toBeVisible();
        expect((await setup.game()).total).toBe(total);
        await reviewer.reload();
        await reviewer
          .getByRole('button', { name: new RegExp('Nilai Sesi ' + code) })
          .click();
        for (const [index, rubric] of mission.rubric.entries())
          await reviewer
            .locator('.review-form input[type=number]')
            .nth(index)
            .fill(String(rubric.max));
        await reviewer
          .getByRole('checkbox', { name: /Saya sudah cek kiriman/ })
          .check();
        await reviewer
          .getByRole('button', {
            name: 'Selesaikan misi & tambah ' + mission.maxPoints + ' Lentera',
            exact: true,
          })
          .click();
        await expect(
          reviewer.getByRole('heading', {
            name: '0 kiriman menunggu',
            exact: true,
          }),
        ).toBeVisible();
      }
      total += mission.maxPoints;
      const after = await setup.game();
      expect(after.total).toBe(total);
      expect(after.ledger).toHaveLength(code);
      const assignment = after.assignments.find(
        (a) => a.missionId === mission.id && a.teamId === setup.teamId,
      )!;
      expect(assignment.state).toBe('completed');
      expect(assignment.score).toBe(mission.maxPoints);
      const completion = checked(
        await event.runtime.admin
          .from('mission_completions')
          .select('effective_score')
          .eq('assignment_id', assignment.id)
          .single(),
        'Read completion',
      );
      expect(completion.effective_score).toBe(mission.maxPoints);
      await setup.send('finish_session', {
        missionId: mission.id,
        note: 'End isolated mission UI',
      });
      expect((await setup.game()).total).toBe(total);
    }
    expect(total).toBe(190);
    await page.reload();
    await expect(page.locator('.energy-card progress')).toHaveAttribute(
      'value',
      '190',
    );
    const admin = await browser.newPage();
    try {
      await loginStaff(admin, event.slug, event);
      const nav = admin.getByRole('navigation', { name: 'Menu panitia' });
      await nav.getByRole('button', { name: 'Penutup', exact: true }).click();
      await nav
        .getByRole('button', { name: 'Sesi Penutup', exact: true })
        .click();
      await admin
        .getByLabel('Pesan panitia di Pesan & Kartu Kenangan')
        .fill('Setiap langkah kecil berarti bagi persaudaraan kita bersama.');
      await admin
        .getByRole('button', { name: 'Simpan pesan penutup', exact: true })
        .click();
      await admin
        .getByRole('button', { name: 'Mulai Susun Pesan Bersama', exact: true })
        .click();
      await admin
        .getByRole('button', {
          name: 'Bagikan dan tampilkan potongan',
          exact: true,
        })
        .click();
      await admin
        .getByRole('button', { name: 'Selesaikan susunan', exact: true })
        .click();
      await admin
        .getByRole('button', {
          name: 'Buka Pesan & Kartu Kenangan untuk peserta',
          exact: true,
        })
        .click();
      await admin
        .getByRole('dialog')
        .getByRole('button', {
          name: 'Buka dan tampilkan di proyektor',
          exact: true,
        })
        .click();
      await expect(
        admin.getByRole('heading', {
          name: 'Pesan & Kartu Kenangan sudah dibuka',
          exact: true,
        }),
      ).toBeVisible();
      await page.goto('/e/' + event.slug + '/capsule');
      await expect(
        page.getByRole('button', { name: 'Unduh kartu kenangan', exact: true }),
      ).toBeVisible();
      const awards = checked(
        await event.runtime.admin
          .from('capsule_awards')
          .select('participant_id')
          .eq('event_id', event.id),
        'Published card',
      );
      expect(awards).toHaveLength(1);
    } finally {
      await admin.close();
    }
  } finally {
    await reviewer.close();
  }
});

test('CON-001 @P0 simultaneous browser approvals produce one score', async ({
  page,
  browser,
  event,
}) => {
  test.setTimeout(120000);
  const attendee = await prepareAttendee(event);
  const setup = await arrangeExpedition(event, attendee.participantId);
  const mission = (await setup.game()).missions.find((m) => m.code === 1)!;
  await setup.send('open_session', {
    missionId: mission.id,
    minutes: 15,
    note: 'Concurrent review fixture',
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
  const first = await browser.newPage(),
    second = await browser.newPage();
  try {
    for (const actor of [first, second]) {
      await loginStaff(actor, event.slug, event.reviewer, 'reviews');
      await actor.getByRole('button', { name: /Nilai Sesi 1/ }).click();
      await actor
        .getByRole('checkbox', { name: /Saya sudah cek kiriman/ })
        .check();
    }
    let release!: () => void;
    let arrived = 0;
    const barrier = new Promise<void>((resolve) => {
      release = resolve;
    });
    for (const actor of [first, second])
      await actor.route('**/rest/v1/rpc/game_command', async (route) => {
        if (route.request().postDataJSON().p_action === 'review') {
          arrived++;
          if (arrived === 2) release();
          await barrier;
        }
        await route.continue();
      });
    const responses = [first, second].map((actor) =>
      actor.waitForResponse(
        (r) =>
          r.url().endsWith('/game_command') &&
          r.request().postDataJSON().p_action === 'review',
      ),
    );
    await Promise.all(
      [first, second].map((actor) =>
        actor
          .getByRole('button', {
            name: 'Selesaikan misi & tambah 30 Lentera',
            exact: true,
          })
          .click(),
      ),
    );
    const results = await Promise.all(responses);
    expect(results.filter((r) => r.ok())).toHaveLength(1);
    const snapshot = await setup.game();
    expect(snapshot.total).toBe(30);
    expect(snapshot.ledger).toHaveLength(1);
    expect(
      snapshot.assignments.filter((a) => a.state === 'completed'),
    ).toHaveLength(1);
  } finally {
    await Promise.all([first.close(), second.close()]);
  }
});
