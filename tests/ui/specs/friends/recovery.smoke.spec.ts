import { test, expect } from '../../fixtures/scene';

for (const [suffix, error, message] of [
  ['004', 'FRIEND_NOT_FOUND', 'Nama panggilan dan kode kenalan belum cocok'],
  ['005', 'VALIDATION_ERROR', 'Lengkapi nama, kode kenalan'],
  ['006', 'RATE_LIMITED', 'Batas percobaan sementara tercapai'],
]) {
  test(`FRI-${suffix} failed acquaintance save preserves the form and allows an explicit retry`, async ({
    page,
    scene,
  }) => {
    scene.failures.add_acquaintance = error;
    await scene.authenticate();
    await page.goto('/e/ui-smoke/friends');
    await page
      .getByRole('button', { name: 'Catat kenalan', exact: true })
      .click();
    const dialog = page.getByRole('dialog');
    for (const [label, value] of [
      ['Kode kenalan teman', 'K-ABC234'],
      ['Nama panggilan teman', 'Teman UI'],
      ['Asal kota / komunitas', error === 'VALIDATION_ERROR' ? '  ' : 'Depok'],
      ['Hobi temanmu', 'Membaca'],
      ['Hal yang disukai', 'Belajar'],
      ['Hal yang tidak disukai', 'Bising'],
    ])
      await dialog.getByLabel(label, { exact: true }).fill(value);
    await dialog.getByRole('checkbox').check();
    await dialog
      .getByRole('button', { name: 'Simpan kenalan', exact: true })
      .click();
    await expect(dialog.getByRole('alert')).toBeVisible();
    if (message) await expect(dialog.getByRole('alert')).toContainText(message);
    await expect(dialog.getByLabel('Nama panggilan teman')).toHaveValue(
      'Teman UI',
    );
    await expect(dialog.getByRole('checkbox')).toBeChecked();
    await expect(page.locator('.friend-entry')).toHaveCount(0);
    if (error === 'VALIDATION_ERROR')
      await dialog.getByLabel('Asal kota / komunitas').fill('Depok');
    await dialog
      .getByRole('button', { name: 'Simpan kenalan', exact: true })
      .click();
    await expect(dialog).not.toBeVisible();
    await expect(page.locator('.friend-entry h3')).toHaveText('Teman UI');
    expect(
      scene.calls.filter((c) => c.name === 'add_acquaintance'),
    ).toHaveLength(2);
  });
}
