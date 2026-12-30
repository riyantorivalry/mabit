import { test, expect } from '../../fixtures/scene';
test.use({ timezoneId: 'America/Los_Angeles' });
const tabs = [
  ['Kehadiran', 'Daftar peserta', 'Mabit UI'],
  ['Kehadiran', 'Check-in', 'Periksa tiket peserta'],
  ['Kehadiran', 'Kelompok peserta', 'Kelompok peserta'],
  ['Kegiatan', 'Misi & Lentera', 'Misi & Lentera'],
  ['Kegiatan', 'Penilaian', 'Penilaian misi'],
  ['Kegiatan', 'Kuis pribadi', 'Bikin soal seru buat peserta.'],
  ['Kegiatan', 'Kuis wajib', 'Kuis setelah kajian'],
  ['Kegiatan', 'Rekap kenalan', 'Rekap kenalan'],
  ['Penutup', 'Buku Kenangan', 'Buku Kenangan peserta'],
  ['Penutup', 'Sesi Penutup', 'Sesi Penutup & Kenangan'],
  ['Penutup', 'Kritik dan saran', 'Kritik dan saran peserta'],
  ['Pengaturan', 'Kelola Panitia', 'Kelola Panitia'],
  ['Pengaturan', 'Undangan Panitia', 'Undangan Panitia'],
  ['Pengaturan', 'Susunan acara', 'Susunan acara'],
  ['Pengaturan', 'Pos Misi 5', 'Pos Misi 5'],
];
for (const [category, tab, heading] of tabs) {
  test(
    'STAFF-' + tab + ' opens its administrative destination',
    async ({ page, scene }) => {
      await scene.authenticate('staff');
      scene.game.isAdmin = true;
      await page.goto('/e/ui-smoke/staff');
      const nav = page.getByRole('navigation', { name: 'Menu panitia' });
      await nav.getByRole('button', { name: category, exact: true }).click();
      await nav.getByRole('button', { name: new RegExp('^' + tab) }).click();
      await expect(
        page.getByRole('heading', { name: heading, exact: true }).first(),
      ).toBeVisible();
      await expect(
        nav.getByRole('button', { name: new RegExp('^' + tab) }),
      ).toHaveAttribute('aria-current', 'page');
      await expect(page.getByRole('alert')).toHaveCount(0);
    },
  );
}
test('STAFF locked Mission 5 still shows saved checkpoints and switches to team points', async ({
  page,
  scene,
}) => {
  await scene.authenticate('staff');
  scene.game.isAdmin = true;
  const teamId = '55555555-5555-4555-8555-555555555555';
  const waypoints = Array.from({ length: 5 }, (_, index) => ({
    name: index === 4 ? 'Majlis UI' : `Titik utama ${index + 1}`,
    latitude: -7.8 + index * 0.002,
    longitude: 110.36,
    radius: 30,
    hint: '',
  }));
  const route = { version: 1, waypoints, path: [] };
  scene.handlers.get_mabit_trail = () => ({
    route,
    locked: true,
    groups: [],
    visits: [],
    routeTeams: [{ id: teamId, name: 'Kelompok UI' }],
    teamRoutes: {
      [teamId]: {
        ...route,
        waypoints: [
          { ...waypoints[0], name: 'Titik khusus' },
          ...waypoints.slice(1),
        ],
      },
    },
  });
  await page.goto('/e/ui-smoke/staff');
  const nav = page.getByRole('navigation', { name: 'Menu panitia' });
  await nav.getByRole('button', { name: 'Pengaturan', exact: true }).click();
  await nav.getByRole('button', { name: 'Pos Misi 5', exact: true }).click();
  const panel = page.getByRole('region', { name: 'Pengaturan pos Misi 5' });
  const points = panel.getByRole('list', { name: 'Pos tersimpan' });
  await expect(points.getByRole('listitem')).toHaveCount(5);
  await expect(points).toContainText('Titik utama 1');
  await expect(panel.getByLabel('Peta pos Jejak Pesan Terpisah')).toBeVisible();
  await expect(panel.getByRole('button', { name: /Simpan pos/ })).toHaveCount(
    0,
  );
  await panel
    .getByRole('combobox', { name: 'Atur pos untuk' })
    .selectOption(teamId);
  await expect(points).toContainText('Titik khusus');
  await expect(points).not.toContainText('Titik utama 1');
});
test('STAFF Mission 5 monitoring shows both destinations and the age of each location', async ({
  page,
  scene,
}) => {
  await scene.authenticate('staff');
  scene.game.isAdmin = true;
  scene.game.missions = [
    {
      id: '77777777-7777-4777-8777-777777777777',
      code: 5,
      activity: 'trail',
      title: 'Jejak Pesan Terpisah',
      instructions: '',
      maxPoints: 50,
      rubric: [],
    },
  ];
  const first = scene.game.teams[0].id;
  const second = '55555555-5555-4555-8555-555555555555';
  const waypoints = Array.from({ length: 5 }, (_, index) => ({
    name: index === 4 ? 'Majlis UI' : `Titik ${index + 1}`,
    hint: '',
    radius: 30,
    latitude: -7.8 + index * 0.002,
    longitude: 110.36,
  }));
  scene.handlers.get_mabit_trail = () => ({
    locked: true,
    route: { version: 1, waypoints, path: [] },
    visits: [],
    groups: [
      { teamId: first, complete: false, returned: false, visited: 1 },
      { teamId: second, complete: false, returned: false, visited: 4 },
    ],
    routeTeams: [{ id: second, name: 'Kelompok Kedua' }],
    teamRoutes: {
      [first]: {
        version: 1,
        waypoints: waypoints.map((point, index) =>
          index === 1 ? { ...point, name: 'Titik Khusus' } : point,
        ),
        path: [],
      },
    },
  });
  scene.handlers.get_mabit_trail_locations = () => ({
    serverTime: '2026-12-31T03:00:00Z',
    locations: {
      [first]: {
        latitude: -7.8,
        longitude: 110.36,
        updatedAt: '2026-12-31T02:59:57Z',
      },
      [second]: {
        latitude: -7.79,
        longitude: 110.36,
        updatedAt: '2026-12-31T02:59:30Z',
      },
    },
  });
  await page.goto('/e/ui-smoke/staff');
  await page
    .getByRole('navigation', { name: 'Menu panitia' })
    .getByRole('button', { name: 'Kegiatan', exact: true })
    .click();
  await page.getByText('Progres Jejak Pesan Terpisah', { exact: true }).click();
  const panel = page.getByRole('region', { name: 'Progres jelajah kelompok' });
  await expect(panel.getByLabel('Peta posisi kelompok')).toBeVisible();
  const firstRow = panel
    .getByRole('listitem')
    .filter({ hasText: 'Salman Al-Farisi' });
  await expect(firstRow).toContainText('Pos 2 · Titik Khusus');
  await expect(firstRow).toContainText(/Diperbarui.*09[.:]59[.:]57 WIB/);
  const secondRow = panel
    .getByRole('listitem')
    .filter({ hasText: 'Kelompok Kedua' });
  await expect(secondRow).toContainText('Finis · Majlis UI');
  await expect(secondRow).toContainText(/Lokasi lama.*09[.:]59[.:]30 WIB/);
});
test('EVENT-002 creation converts WIB entry to UTC independently of browser timezone', async ({
  page,
  scene,
}) => {
  await scene.authenticate('staff');
  scene.game.isAdmin = true;
  scene.handlers.manage_event = () => ({ slug: 'ui-smoke' });
  await page.goto('/e/ui-smoke/staff');
  await page.locator('.event-console > summary').click();
  await page
    .getByRole('button', { name: 'Buat acara baru', exact: true })
    .click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Nama acara', { exact: true }).fill('Acara UI');
  await dialog
    .getByLabel('Mulai (WIB)', { exact: true })
    .fill('2027-01-01T18:00');
  await dialog
    .getByLabel('Selesai (WIB)', { exact: true })
    .fill('2027-01-02T06:00');
  await dialog.getByLabel('Lokasi', { exact: true }).fill('Depok');
  await dialog
    .getByLabel('Cerita singkat acara', { exact: true })
    .fill('Acara sintetis');
  await dialog
    .getByRole('button', { name: 'Simpan acara', exact: true })
    .click();
  await expect(dialog).not.toBeVisible();
  expect(
    scene.calls.find((c) => c.name === 'manage_event')?.body.p_payload,
  ).toMatchObject({
    startsAt: '2027-01-01T11:00:00.000Z',
    endsAt: '2027-01-01T23:00:00.000Z',
  });
});
test('FIN-001 capsule publication requires explicit confirmation and override reason', async ({
  page,
  scene,
}) => {
  await scene.authenticate('staff');
  scene.game.isAdmin = true;
  await page.goto('/e/ui-smoke/staff');
  const nav = page.getByRole('navigation', { name: 'Menu panitia' });
  await nav.getByRole('button', { name: 'Penutup', exact: true }).click();
  await nav.getByRole('button', { name: 'Sesi Penutup', exact: true }).click();
  const open = page.getByRole('button', {
    name: 'Buka Pesan & Kartu Kenangan untuk peserta',
    exact: true,
  });
  await expect(open).toBeDisabled();
  await page.getByRole('checkbox', { name: /Buka lebih awal/ }).check();
  await page
    .getByLabel('Alasan pembukaan khusus', { exact: true })
    .fill('Acara diakhiri sesuai keputusan panitia');
  await open.click();
  expect(scene.calls.filter((c) => c.name === 'finale_command')).toHaveLength(
    0,
  );
  const dialog = page.getByRole('dialog', {
    name: 'Buka Pesan & Kartu Kenangan',
  });
  await dialog.getByRole('button', { name: 'Batal', exact: true }).click();
  expect(scene.calls.filter((c) => c.name === 'finale_command')).toHaveLength(
    0,
  );
  await open.click();
  await dialog
    .getByRole('button', {
      name: 'Buka dan tampilkan di proyektor',
      exact: true,
    })
    .click();
  await expect(dialog).not.toBeVisible();
  expect(
    scene.calls.find((c) => c.name === 'finale_command')?.body,
  ).toMatchObject({
    p_action: 'unlock',
    p_payload: { note: 'Acara diakhiri sesuai keputusan panitia' },
  });
});

test('FIN-002 keeps controls disabled until the reviewed snapshot refresh completes', async ({
  page,
  scene,
}) => {
  await scene.authenticate('staff');
  scene.game.isAdmin = true;
  let saved = false,
    reads = 0;
  let release!: () => void, signal!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const requested = new Promise<void>((resolve) => {
    signal = resolve;
  });
  scene.handlers.finale_command = (body) => {
    if (body.p_action === 'message') {
      saved = true;
      scene.finale.message = body.p_payload.message;
      scene.finale.version++;
    }
  };
  scene.handlers.get_finale_snapshot = async () => {
    if (saved && ++reads >= 2) {
      signal();
      await held;
    }
    return scene.finale;
  };
  try {
    await page.goto('/e/ui-smoke/staff');
    const nav = page.getByRole('navigation', { name: 'Menu panitia' });
    await nav.getByRole('button', { name: 'Penutup', exact: true }).click();
    await nav
      .getByRole('button', { name: 'Sesi Penutup', exact: true })
      .click();
    await page
      .getByLabel('Pesan panitia di Pesan & Kartu Kenangan')
      .fill('Pesan yang disimpan dan ditinjau');
    await page
      .getByRole('button', { name: 'Simpan pesan penutup', exact: true })
      .click();
    await requested;
    const start = page.getByRole('button', {
      name: 'Mulai Susun Pesan Bersama',
      exact: true,
    });
    await expect(start).toBeDisabled();
    release();
    await expect(start).toBeEnabled();
    await start.click();
    await expect
      .poll(
        () =>
          scene.calls.filter(
            (c) =>
              c.name === 'finale_command' && c.body.p_action === 'start_puzzle',
          ).length,
      )
      .toBe(1);
    expect(
      scene.calls.find(
        (c) =>
          c.name === 'finale_command' && c.body.p_action === 'start_puzzle',
      )?.body.p_version,
    ).toBe(2);
  } finally {
    release();
  }
});
