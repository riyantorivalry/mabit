import { test, expect } from '../../fixtures/local-event';
import { checked } from '../../../../scripts/local-runtime.mjs';
import { loginStaff } from '../../pages/staff.page';
import {
  prepareAttendee,
  recoverAttendee,
} from '../../support/local-participant';

test('FLOW-002 @P0 assign team, select operator, submit mission and approve as assigned reviewer', async ({
  page: participantPage,
  context,
  event,
}) => {
  test.slow();
  const attendee = await prepareAttendee(event);
  await recoverAttendee(participantPage, event, attendee.recoveryCode);
  // Each actor has a separate browser context, cookies and localStorage.
  // All actors follow the selected device, including mobile roster interaction.
  const staffPage = await context.browser()!.newPage();
  const reviewerPage = await context.browser()!.newPage();
  try {
    expect(staffPage.viewportSize()).toEqual(participantPage.viewportSize());
    expect(reviewerPage.viewportSize()).toEqual(participantPage.viewportSize());
    await loginStaff(staffPage, event.slug, event);
    await staffPage
      .getByRole('button', { name: 'Kelompok peserta', exact: true })
      .click();
    await staffPage
      .getByRole('button', { name: 'Buat 6 kelompok awal', exact: true })
      .click();
    const initialize = staffPage.getByRole('dialog', {
      name: 'Buat kelompok awal',
    });
    await initialize
      .getByLabel('Alasan perubahan')
      .fill('Menyiapkan kelompok pengujian UI');
    await initialize
      .getByRole('button', { name: 'Simpan perubahan', exact: true })
      .click();
    await expect(initialize).not.toBeVisible();
    await expect(staffPage.locator('.team-card')).toHaveCount(6);
    const team = checked(
      await event.runtime.admin
        .from('teams')
        .select('id,companion_name')
        .eq('event_id', event.id)
        .eq('companion_name', 'Salman Al-Farisi')
        .single(),
      'Read initialized team',
    );

    // Switching tabs can briefly show an earlier cached roster version.
    // Reload before opening a mutation form to review the latest membership.
    await staffPage.reload();
    await expect(
      staffPage.getByRole('button', { name: 'Daftar peserta', exact: true }),
    ).toBeVisible();
    const row = staffPage
      .getByRole('row')
      .filter({ hasText: 'Peserta Misi UI' });
    await row.getByRole('button', { name: 'Detail', exact: true }).click();
    const detail = staffPage.getByRole('dialog', { name: 'Detail peserta' });
    await detail.getByLabel('Kelompok sahabat').selectOption(team.id);
    await detail
      .getByLabel('Kenapa masuk atau pindah kelompok ini?')
      .fill('Penempatan manual untuk misi UI');
    await detail
      .getByRole('button', { name: 'Tempatkan peserta', exact: true })
      .click();
    await expect(detail).not.toBeVisible();
    const membership = checked(
      await event.runtime.admin
        .from('team_members')
        .select('team_id,assigned_by')
        .eq('event_id', event.id)
        .eq('participant_id', attendee.participantId)
        .eq('active', true)
        .single(),
      'Persisted team membership',
    );
    expect(membership.team_id).toBe(team.id);

    await staffPage
      .getByRole('button', { name: 'Kegiatan', exact: true })
      .click();
    await staffPage
      .getByRole('button', { name: 'Siapkan lima misi utama', exact: true })
      .click();
    await expect(
      staffPage.getByRole('button', { name: 'Mulai permainan', exact: true }),
    ).toBeVisible();
    await participantPage.goto('/e/' + event.slug + '/game');
    await expect(
      participantPage.getByRole('heading', {
        name: team.companion_name,
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      participantPage.getByRole('button', { name: 'Mulai misi', exact: true }),
    ).toHaveCount(0);
    await expect(
      participantPage.getByText('Belum dipilih panitia', { exact: false }),
    ).toBeVisible();

    await staffPage
      .getByText('Pengirim jawaban & pendamping kelompok', { exact: true })
      .click();
    const teamForm = staffPage.locator('form').filter({
      has: staffPage.getByRole('heading', {
        name: team.companion_name,
        exact: true,
      }),
    });
    await teamForm
      .getByRole('combobox')
      .first()
      .selectOption(attendee.participantId);
    await teamForm
      .getByLabel('Alasan memilih petugas')
      .fill('Operator yang sudah check-in');
    await teamForm
      .getByRole('button', { name: 'Simpan pengirim jawaban', exact: true })
      .click();
    await expect
      .poll(
        async () =>
          checked(
            await event.runtime.admin
              .from('team_operators')
              .select('participant_id')
              .eq('event_id', event.id)
              .eq('team_id', team.id)
              .maybeSingle(),
            'Persisted operator',
          )?.participant_id,
      )
      .toBe(attendee.participantId);

    // A successful command remounts controls and collapses their details.
    await expect(teamForm.getByLabel('Alasan memilih petugas')).toBeHidden();
    await staffPage
      .getByText('Pengirim jawaban & pendamping kelompok', { exact: true })
      .click();
    await teamForm
      .getByLabel('Panitia yang cek jawaban')
      .selectOption(event.reviewer.id);
    await teamForm
      .getByLabel('Alasan memilih petugas')
      .fill('Pendamping khusus kelompok UI');
    await teamForm
      .getByRole('button', { name: 'Simpan petugas', exact: true })
      .click();
    await expect
      .poll(
        async () =>
          checked(
            await event.runtime.admin
              .from('mission_reviewers')
              .select('auth_user_id')
              .eq('event_id', event.id)
              .eq('team_id', team.id)
              .maybeSingle(),
            'Persisted reviewer',
          )?.auth_user_id,
      )
      .toBe(event.reviewer.id);
    await staffPage
      .getByRole('button', { name: 'Mulai permainan', exact: true })
      .click();
    await staffPage
      .getByRole('dialog', { name: 'Mulai permainan' })
      .getByRole('button', { name: 'Mulai dan tetapkan target', exact: true })
      .click();
    const sessionOpened = staffPage.waitForResponse(
      (response) =>
        response.url().endsWith('/rest/v1/rpc/game_command') &&
        response.request().postDataJSON()?.p_action === 'open_session',
    );
    await staffPage
      .getByRole('button', { name: /Buka Sesi 1 untuk 1 kelompok siap/ })
      .click();
    expect((await sessionOpened).ok()).toBe(true);

    await participantPage.reload();
    await participantPage
      .getByRole('button', { name: 'Mulai misi', exact: true })
      .click();
    const similarities = [
      'Suka membaca buku',
      'Senang berjalan pagi',
      'Ingin belajar bersama',
    ];
    for (const [index, value] of similarities.entries()) {
      await participantPage
        .getByLabel('Kesamaan ' + (index + 1), { exact: true })
        .fill(value);
    }
    await participantPage
      .getByRole('checkbox', { name: 'Pengirim UI', exact: true })
      .check();
    await participantPage
      .getByRole('button', { name: 'Kirim jawaban', exact: true })
      .click();
    await expect(
      participantPage.getByText('Jawaban sudah masuk dan menunggu penilaian.', {
        exact: true,
      }),
    ).toBeVisible();
    const mission = checked(
      await event.runtime.admin
        .from('missions')
        .select('id,max_points')
        .eq('event_id', event.id)
        .eq('code', 1)
        .single(),
      'Read mission',
    );
    expect(mission.max_points).toBe(30);
    const assignment = checked(
      await event.runtime.admin
        .from('mission_assignments')
        .select('id,state')
        .eq('event_id', event.id)
        .eq('team_id', team.id)
        .eq('mission_id', mission.id)
        .single(),
      'Persisted submission state',
    );
    expect(assignment.state).toBe('submitted');
    const submission = checked(
      await event.runtime.admin
        .from('mission_submissions')
        .select('id,answer')
        .eq('event_id', event.id)
        .eq('assignment_id', assignment.id)
        .single(),
      'Persisted answer',
    );
    expect(submission.answer).toEqual({
      similarities,
      members: [attendee.participantId],
    });
    const ledger = async () =>
      checked(
        await event.runtime.admin
          .from('score_transactions')
          .select('delta,actor_id,assignment_id')
          .eq('event_id', event.id),
        'Read score ledger',
      );
    expect(await ledger()).toEqual([]);

    await loginStaff(reviewerPage, event.slug, event.reviewer, 'reviews');
    await reviewerPage.getByRole('button', { name: /Nilai Sesi 1/ }).click();
    const approve = reviewerPage.getByRole('button', {
      name: 'Selesaikan misi & tambah 30 Lentera',
      exact: true,
    });
    await approve.click();
    await expect(
      reviewerPage.getByRole('checkbox', { name: /Saya sudah cek kiriman/ }),
    ).toBeFocused();
    expect(await ledger()).toEqual([]);
    await reviewerPage
      .getByRole('checkbox', { name: /Saya sudah cek kiriman/ })
      .check();
    await reviewerPage
      .getByLabel(/Catatan petugas/)
      .fill('Tiga kesamaan dan partisipasi telah diperiksa');
    await approve.click();
    await expect(
      reviewerPage.getByRole('heading', {
        name: '0 kiriman menunggu',
        exact: true,
      }),
    ).toBeVisible();
    const completion = checked(
      await event.runtime.admin
        .from('mission_completions')
        .select('effective_score,review_id')
        .eq('event_id', event.id)
        .eq('assignment_id', assignment.id)
        .single(),
      'Persisted completion',
    );
    expect(completion.effective_score).toBe(30);
    const review = checked(
      await event.runtime.admin
        .from('mission_reviews')
        .select('id,reviewer_id,decision')
        .eq('event_id', event.id)
        .eq('submission_id', submission.id)
        .single(),
      'Persisted reviewer decision',
    );
    expect(review).toMatchObject({
      id: completion.review_id,
      reviewer_id: event.reviewer.id,
      decision: 'approve',
    });
    expect(await ledger()).toEqual([
      { delta: 30, actor_id: event.reviewer.id, assignment_id: assignment.id },
    ]);
    await participantPage.reload();
    await expect(
      participantPage.getByText(
        'Jawaban disetujui. Kamu bisa main kuis pribadi jika tersedia.',
        { exact: true },
      ),
    ).toBeVisible();
    await expect(
      participantPage.locator('.energy-card progress'),
    ).toHaveAttribute('value', '30');
    await staffPage.reload();
    await staffPage
      .getByRole('button', { name: 'Kegiatan', exact: true })
      .click();
    await expect(staffPage.locator('.energy-card progress')).toHaveAttribute(
      'value',
      '30',
    );
    await reviewerPage.reload();
    await expect(
      reviewerPage.getByRole('heading', {
        name: '0 kiriman menunggu',
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      reviewerPage.getByRole('button', { name: /Selesaikan misi & tambah/ }),
    ).toHaveCount(0);
    expect(await ledger()).toHaveLength(1); // Reload cannot award the same completion twice.
  } finally {
    await Promise.all([staffPage.close(), reviewerPage.close()]);
  }
});
