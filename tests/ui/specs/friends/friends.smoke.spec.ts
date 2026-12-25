import { test, expect } from '../../fixtures/scene';
test('FRI-001 consent is required and saving sends only the entered acquaintance', async ({
  page,
  scene,
}) => {
  await scene.authenticate();
  await page.goto('/e/ui-smoke/friends');
  const open = page.getByRole('button', { name: 'Catat kenalan', exact: true });
  await open.focus();
  await open.press('Enter');
  const dialog = page.getByRole('dialog', {
    name: 'Siapa yang baru kamu kenal?',
  });
  for (const [label, value] of [
    ['Kode kenalan teman', 'K-XYZ789'],
    ['Nama panggilan teman', 'Teman UI'],
    ['Asal kota / komunitas', 'Depok'],
    ['Hobi temanmu', 'Membaca'],
    ['Hal yang disukai', 'Belajar'],
    ['Hal yang tidak disukai', 'Bising'],
  ]) {
    await dialog.getByLabel(label, { exact: true }).fill(value);
  }
  await dialog
    .getByRole('button', { name: 'Simpan kenalan', exact: true })
    .click();
  expect(scene.calls.filter((c) => c.name === 'add_acquaintance')).toHaveLength(
    0,
  );
  await dialog.getByRole('checkbox').check();
  await dialog
    .getByRole('button', { name: 'Simpan kenalan', exact: true })
    .click();
  await expect(dialog).not.toBeVisible();
  await expect(open).toBeFocused();
  expect(
    scene.calls.find((c) => c.name === 'add_acquaintance')?.body.p_payload,
  ).toMatchObject({ code: 'K-XYZ789', nickname: 'Teman UI', met: true });
  await expect(page.getByText('Teman UI', { exact: true })).toBeVisible();
});
test('FRI-002 invalid/self acquaintance displays a recoverable error', async ({
  page,
  scene,
}) => {
  await scene.authenticate();
  scene.failures.add_acquaintance = 'SELF_FRIEND';
  await page.goto('/e/ui-smoke/friends');
  await page
    .getByRole('button', { name: 'Catat kenalan', exact: true })
    .click();
  const dialog = page.getByRole('dialog');
  for (const input of await dialog.locator('input:not([type=checkbox])').all())
    await input.fill('Sahabat UI');
  await dialog.getByRole('checkbox').check();
  await dialog
    .getByRole('button', { name: 'Simpan kenalan', exact: true })
    .click();
  await expect(dialog.getByRole('alert')).toContainText('bukan dirimu sendiri');
});
test('FRI-003 hidden ranking does not expose stale leaderboard names', async ({
  page,
  scene,
}) => {
  await scene.authenticate();
  scene.friends.rankingState = 'hidden';
  scene.friends.leaderboard = [{ rank: 1, nickname: 'RAHASIA', count: 100 }];
  await page.goto('/e/ui-smoke/friends');
  await expect(
    page.getByRole('heading', { name: 'Tambah teman, tambah cerita' }),
  ).toBeVisible();
  await expect(page.getByText('RAHASIA', { exact: true })).toHaveCount(0);
});
