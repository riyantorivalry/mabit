import { test, expect } from '../../fixtures/local-event';
import { loginStaff } from '../../pages/staff.page';
import { configureTrail, trailPoints } from '../../support/trail';
import { checked } from '../../../../scripts/local-runtime.mjs';

test('TRAIL-LOCAL-001 main routes can be saved before preparation and team overrides reset to the main route', async ({
  page,
  event,
}) => {
  test.setTimeout(120000);
  await loginStaff(page, event.slug, event);
  await configureTrail(page);
  const staff = event.runtime.client();
  checked(
    await staff.auth.signInWithPassword({
      email: event.email,
      password: event.password,
    }),
    'Route verification login',
  );
  const snapshot = async () =>
    checked(
      await staff.rpc('get_mabit_trail', { p_event: event.id, p_staff: true }),
      'Read saved routes',
    );
  expect((await snapshot()).route.waypoints).toMatchObject(trailPoints);
  const nav = page.getByRole('navigation', { name: 'Menu panitia' });
  await nav.getByRole('button', { name: 'Kehadiran', exact: true }).click();
  await nav
    .getByRole('button', { name: 'Kelompok peserta', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Buat 6 kelompok awal', exact: true })
    .click();
  const initial = page.getByRole('dialog', {
    name: 'Buat kelompok awal',
    exact: true,
  });
  await initial
    .getByLabel('Alasan perubahan')
    .fill('Kelompok untuk pemeriksaan rute terpisah');
  await initial
    .getByRole('button', { name: 'Simpan perubahan', exact: true })
    .click();
  await expect(initial).not.toBeVisible();
  const team = (await snapshot()).routeTeams[0];
  await nav.getByRole('button', { name: 'Pengaturan', exact: true }).click();
  await nav.getByRole('button', { name: 'Pos Misi 5', exact: true }).click();
  const panel = page.getByRole('region', { name: 'Pengaturan pos Misi 5' });
  await panel
    .getByRole('combobox', { name: 'Atur pos untuk', exact: true })
    .selectOption(team.id);
  await expect(
    panel.getByRole('textbox', { name: 'Nama titik', exact: true }),
  ).toHaveValue('Majlis UI');
  const latitude = trailPoints[4].latitude + 0.0015;
  await panel
    .getByRole('spinbutton', { name: 'Lintang', exact: true })
    .fill(String(latitude));
  await panel
    .getByRole('button', { name: 'Simpan pos kelompok', exact: true })
    .click();
  await expect(
    panel.getByRole('button', {
      name: 'Pakai kembali pos utama',
      exact: true,
    }),
  ).toBeVisible();
  expect(
    (await snapshot()).teamRoutes[team.id].waypoints[4].latitude,
  ).toBeCloseTo(latitude);
  expect((await snapshot()).route.waypoints[4].latitude).toBeCloseTo(
    trailPoints[4].latitude,
  );
  await panel
    .getByRole('button', { name: 'Pakai kembali pos utama', exact: true })
    .click();
  const reset = page.getByRole('dialog', {
    name: 'Pakai pos utama?',
    exact: true,
  });
  await reset
    .getByRole('button', { name: 'Pakai pos utama', exact: true })
    .click();
  await expect(reset).not.toBeVisible();
  expect((await snapshot()).teamRoutes[team.id]).toBeUndefined();
  await expect(
    panel.getByRole('textbox', { name: 'Nama titik', exact: true }),
  ).toHaveValue('Majlis UI');
  await expect(
    panel.getByRole('spinbutton', { name: 'Lintang', exact: true }),
  ).toHaveValue(String(trailPoints[4].latitude));
});
