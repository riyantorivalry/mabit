import { test, expect } from '../../fixtures/scene';
import { arrangeRoster } from '../../support/roster';

test('ROSTER-003 pagination and filters clear selection and return to the first page', async ({
  page,
  scene,
}) => {
  const roster = arrangeRoster(scene, 21);
  roster.participants[20].status = 'registered';
  roster.participants[20].checkedInAt = null;
  await scene.authenticate('staff');
  await page.goto('/e/ui-smoke/staff');
  await expect(page.getByRole('row')).toHaveCount(21);
  await page
    .getByRole('checkbox', { name: 'Pilih Peserta Misi UI 1', exact: true })
    .check();
  await expect(
    page.getByRole('button', { name: 'Nonaktifkan peserta', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Berikutnya', exact: true }).click();
  await expect(page.getByRole('row')).toHaveCount(2);
  await expect(page.getByRole('row').last()).toContainText(
    'Peserta Misi UI 21',
  );
  await expect(
    page.getByRole('button', { name: 'Nonaktifkan peserta', exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole('textbox', { name: 'Cari peserta', exact: true })
    .fill('Peserta Misi UI 21');
  await expect(page.locator('.pagination')).toContainText('Halaman 1 dari 1');
  await expect(page.getByRole('row').last()).toContainText(
    'Peserta Misi UI 21',
  );
  await page
    .getByLabel('Filter kehadiran', { exact: true })
    .selectOption('registered');
  await page
    .getByLabel('Filter kelompok', { exact: true })
    .selectOption('none');
  await expect
    .poll(
      () =>
        scene.calls.filter((c) => c.name === 'get_staff_dashboard_page').at(-1)
          ?.body,
    )
    .toMatchObject({
      p_page: 0,
      p_search: 'Peserta Misi UI 21',
      p_status: 'registered',
      p_team: 'none',
    });
  await page.getByRole('button', { name: 'Hapus filter', exact: true }).click();
  await expect(page.getByRole('row')).toHaveCount(21);
  await expect(page.locator('.pagination')).toContainText('Halaman 1 dari 2');
});

test('ROSTER-004 deactivation requires confirmation and reactivation restores attendance', async ({
  page,
  scene,
}) => {
  const roster = arrangeRoster(scene);
  await scene.authenticate('staff');
  await page.goto('/e/ui-smoke/staff');
  const choose = page.getByRole('checkbox', {
    name: 'Pilih Peserta Misi UI 1',
    exact: true,
  });
  await choose.check();
  await page
    .getByRole('button', { name: 'Nonaktifkan peserta', exact: true })
    .click();
  let dialog = page.getByRole('dialog', {
    name: 'Nonaktifkan peserta?',
    exact: true,
  });
  await dialog.getByRole('button', { name: 'Batal', exact: true }).click();
  expect(
    scene.calls.filter((c) => c.name === 'deactivate_participant'),
  ).toHaveLength(0);
  await page
    .getByRole('button', { name: 'Nonaktifkan peserta', exact: true })
    .click();
  await dialog
    .getByRole('button', { name: 'Ya, nonaktifkan', exact: true })
    .click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole('row').last()).toContainText('Tidak aktif');
  await choose.check();
  await page
    .getByRole('button', { name: 'Aktifkan kembali', exact: true })
    .click();
  dialog = page.getByRole('dialog', {
    name: 'Aktifkan kembali peserta?',
    exact: true,
  });
  await dialog
    .getByRole('button', { name: 'Ya, aktifkan', exact: true })
    .click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole('row').last()).toContainText('Sudah hadir');
  for (const name of ['deactivate_participant', 'reactivate_participant'])
    expect(
      scene.calls.filter((c) => c.name === name).map((c) => c.body),
    ).toEqual([
      { p_event: scene.event.id, p_participant: roster.participants[0].id },
    ]);
});

test('TEAM-001 full destinations are disabled and assignment can be removed explicitly', async ({
  page,
  scene,
}) => {
  const roster = arrangeRoster(scene);
  await scene.authenticate('staff');
  await page.goto('/e/ui-smoke/staff');
  const open = page.getByRole('button', { name: 'Detail', exact: true });
  await open.click();
  const dialog = page.getByRole('dialog', {
    name: 'Detail peserta',
    exact: true,
  });
  await expect(
    dialog.getByRole('option', { name: /Bilal bin Rabah/ }),
  ).toBeDisabled();
  await dialog
    .getByRole('combobox', { name: /^Kelompok sahabat/ })
    .selectOption(roster.teams[0].id);
  await dialog
    .getByLabel('Kenapa masuk atau pindah kelompok ini?', { exact: true })
    .fill('Penempatan peserta baru');
  await dialog
    .getByRole('button', { name: 'Tempatkan peserta', exact: true })
    .click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole('row').last()).toContainText('Salman Al-Farisi');
  await open.click();
  await dialog
    .getByRole('combobox', { name: /^Kelompok sahabat/ })
    .selectOption('');
  await dialog
    .getByLabel('Kenapa masuk atau pindah kelompok ini?', { exact: true })
    .fill('Peserta menunggu penempatan ulang');
  await dialog
    .getByRole('button', { name: 'Lepas dari kelompok', exact: true })
    .click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole('row').last()).toContainText('Belum dibagi');
  expect(
    scene.calls.filter((c) => c.name === 'manage_teams').map((c) => c.body),
  ).toMatchObject([
    {
      p_version: 4,
      p_action: 'assign',
      p_payload: {
        participantId: roster.participants[0].id,
        teamId: roster.teams[0].id,
      },
    },
    {
      p_version: 5,
      p_action: 'assign',
      p_payload: { participantId: roster.participants[0].id, teamId: null },
    },
  ]);
});

test('TEAM-002 a roster version conflict preserves the draft and requires a newly reviewed dialog', async ({
  page,
  scene,
}) => {
  const roster = arrangeRoster(scene);
  await scene.authenticate('staff');
  await page.goto('/e/ui-smoke/staff');
  await page.getByRole('button', { name: 'Detail', exact: true }).click();
  const dialog = page.getByRole('dialog', {
    name: 'Detail peserta',
    exact: true,
  });
  await dialog
    .getByRole('combobox', { name: /^Kelompok sahabat/ })
    .selectOption(roster.teams[0].id);
  const reason = dialog.getByLabel('Kenapa masuk atau pindah kelompok ini?', {
    exact: true,
  });
  await reason.fill('Penempatan setelah pemeriksaan');
  roster.rosterVersion++;
  await dialog
    .getByRole('button', { name: 'Tempatkan peserta', exact: true })
    .click();
  await expect(dialog.getByRole('alert')).toContainText(
    'Ada perubahan peserta atau kelompok',
  );
  await expect(reason).toHaveValue('Penempatan setelah pemeriksaan');
  expect(scene.calls.filter((c) => c.name === 'manage_teams')).toHaveLength(1);
  await dialog
    .getByRole('button', { name: 'Tutup dialog', exact: true })
    .click();
  await page
    .locator('.dashboard-title-actions')
    .getByRole('button', { name: 'Muat ulang', exact: true })
    .click();
  await page.getByRole('button', { name: 'Detail', exact: true }).click();
  await dialog
    .getByRole('combobox', { name: /^Kelompok sahabat/ })
    .selectOption(roster.teams[0].id);
  await reason.fill('Penempatan setelah muat ulang');
  await dialog
    .getByRole('button', { name: 'Tempatkan peserta', exact: true })
    .click();
  await expect(dialog).not.toBeVisible();
  expect(
    scene.calls
      .filter((c) => c.name === 'manage_teams')
      .map((c) => c.body.p_version),
  ).toEqual([4, 5]);
});

test('TEAM-003 automatic allocation is cancellable and preserves existing membership', async ({
  page,
  scene,
}) => {
  const roster = arrangeRoster(scene, 2);
  scene.game.startedAt = null;
  roster.participants[0].teamId = roster.teams[0].id;
  roster.teams[0].count = 1;
  await scene.authenticate('staff');
  await page.goto('/e/ui-smoke/staff');
  await page
    .getByRole('button', { name: 'Kelompok peserta', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Bagi otomatis (1)', exact: true })
    .click();
  const dialog = page.getByRole('dialog', {
    name: 'Bagi kelompok otomatis',
    exact: true,
  });
  await dialog
    .getByRole('button', { name: 'Tutup dialog', exact: true })
    .click();
  expect(scene.calls.filter((c) => c.name === 'manage_teams')).toHaveLength(0);
  await page
    .getByRole('button', { name: 'Bagi otomatis (1)', exact: true })
    .click();
  await dialog
    .getByLabel('Alasan perubahan', { exact: true })
    .fill('Pembagian peserta yang belum punya kelompok');
  await dialog
    .getByRole('button', { name: 'Simpan perubahan', exact: true })
    .click();
  await expect(dialog).not.toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Bagi otomatis (0)', exact: true }),
  ).toBeDisabled();
  const card = page.locator('.team-card').filter({
    has: page.getByRole('heading', { name: 'Salman Al-Farisi', exact: true }),
  });
  await expect(card).toContainText('Peserta Misi UI 1');
  await expect(card).toContainText('Peserta Misi UI 2');
  expect(
    scene.calls.filter((c) => c.name === 'manage_teams').map((c) => c.body),
  ).toMatchObject([{ p_action: 'auto', p_version: 4 }]);
});

test('TEAM-004 creation validates capacity and recovers from duplicate group names', async ({
  page,
  scene,
}) => {
  arrangeRoster(scene);
  scene.game.startedAt = null;
  await scene.authenticate('staff');
  await page.goto('/e/ui-smoke/staff');
  await page
    .getByRole('button', { name: 'Kelompok peserta', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Tambah kelompok', exact: true })
    .click();
  const dialog = page.getByRole('dialog', {
    name: 'Tambah kelompok sahabat',
    exact: true,
  });
  await dialog
    .getByRole('combobox', { name: /^Nama sahabat/ })
    .selectOption('Salman Al-Farisi');
  await dialog
    .getByLabel('Alasan perubahan', { exact: true })
    .fill('Tambahan tempat untuk peserta');
  await dialog.getByLabel('Maksimal anggota', { exact: true }).fill('4');
  await dialog
    .getByRole('button', { name: 'Simpan perubahan', exact: true })
    .click();
  expect(scene.calls.filter((c) => c.name === 'manage_teams')).toHaveLength(0);
  await dialog.getByLabel('Maksimal anggota', { exact: true }).fill('8');
  await dialog
    .getByRole('button', { name: 'Simpan perubahan', exact: true })
    .click();
  await expect(dialog.getByRole('alert')).toContainText(
    'Nama dan penanda kelompok ini sudah dipakai',
  );
  await dialog
    .getByLabel('Penanda kelompok (boleh kosong)', { exact: true })
    .fill('2');
  await dialog
    .getByRole('button', { name: 'Simpan perubahan', exact: true })
    .click();
  await expect(dialog).not.toBeVisible();
  await expect(page.locator('.team-card')).toHaveCount(3);
  await expect(
    page.getByRole('heading', { name: /Salman Al-Farisi.*2/ }),
  ).toBeVisible();
});
