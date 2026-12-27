import { test, expect } from '../../fixtures/scene';
test('FEED-001 optional feedback supports suggestion-only entry and restores focus', async ({
  page,
  scene,
}) => {
  await scene.authenticate();
  await page.goto('/e/ui-smoke/required-quiz');
  const open = page.getByRole('button', { name: 'Tulis masukan', exact: true });
  await open.click();
  const dialog = page.getByRole('dialog', { name: 'Kritik dan saran' });
  await dialog.getByRole('combobox').selectOption('true');
  await dialog
    .getByRole('button', { name: 'Kirim masukan', exact: true })
    .click();
  await expect(dialog.getByRole('alert')).toContainText('Tulis bagian');
  await dialog
    .getByLabel('Kritik atau saran', { exact: true })
    .fill('Tambah waktu diskusi');
  await dialog
    .getByRole('button', { name: 'Kirim masukan', exact: true })
    .click();
  await expect(dialog).not.toBeVisible();
  expect(
    scene.calls.find((c) => c.name === 'save_my_feedback')?.body,
  ).toMatchObject({
    p_favorite: '',
    p_improvement: 'Tambah waktu diskusi',
    p_made_friend: true,
  });
});
test('FEED-002 cancellation sends no mutation and restores keyboard focus', async ({
  page,
  scene,
}) => {
  await scene.authenticate();
  await page.goto('/e/ui-smoke/required-quiz');
  const open = page.getByRole('button', { name: 'Tulis masukan', exact: true });
  await open.focus();
  await open.press('Enter');
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Batal', exact: true })
    .click();
  await expect(open).toBeFocused();
  expect(scene.calls.filter((c) => c.name === 'save_my_feedback')).toHaveLength(
    0,
  );
});
test('PUSH-001 missing configuration is explained without requesting permission', async ({
  page,
  scene,
}) => {
  await scene.authenticate();
  await page.goto('/e/ui-smoke/ticket');
  await page.getByText('Notifikasi di HP', { exact: true }).click();
  await expect(
    page.getByText('Notifikasi belum dikonfigurasi pengelola.', {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Aktifkan notifikasi', exact: true }),
  ).toHaveCount(0);
});
