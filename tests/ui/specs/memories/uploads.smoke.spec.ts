import { test, expect } from '../../fixtures/scene';
test('PHOTO-001 invalid format is rejected before any upload mutation', async ({
  page,
  scene,
}) => {
  await scene.authenticate();
  await page.goto('/e/ui-smoke/memories');
  await page.getByText('Siapkan foto untuk bukumu', { exact: true }).click();
  await page.locator('input[type=file]').setInputFiles({
    name: 'invalid.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('not an image'),
  });
  await page.getByRole('button', { name: 'Simpan foto', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('maksimal 12 MB');
  expect(scene.calls.filter((c) => c.name === 'manage_memory')).toHaveLength(0);
});
test('PHOTO-002 valid PNG previews and sends compressed image after explicit save', async ({
  page,
  scene,
}) => {
  await scene.authenticate();
  await page.goto('/e/ui-smoke/memories');
  await page.getByText('Siapkan foto untuk bukumu', { exact: true }).click();
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 32;
    canvas.getContext('2d')!.fillRect(0, 0, 32, 32);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await page.locator('input[type=file]').setInputFiles({
    name: 'synthetic.png',
    mimeType: 'image/png',
    buffer: Buffer.from(png, 'base64'),
  });
  await expect(
    page.getByRole('img', { name: 'Pratinjau foto yang akan disimpan' }),
  ).toBeVisible();
  expect(scene.calls.filter((c) => c.name === 'manage_memory')).toHaveLength(0);
  await page.getByRole('button', { name: 'Simpan foto', exact: true }).click();
  await expect(
    page.getByText(/Foto sudah disimpan untuk kenangan/),
  ).toBeVisible();
  expect(
    scene.calls.find((c) => c.name === 'manage_memory')?.body.p_payload.image,
  ).toMatch(/^data:image\/jpeg;base64,/);
});
test('PHOTO-003 camera permission denial offers gallery fallback', async ({
  page,
  scene,
}) => {
  await scene.authenticate();
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException('Denied', 'NotAllowedError');
    };
  });
  await page.goto('/e/ui-smoke/memories');
  await page.getByText('Siapkan foto untuk bukumu', { exact: true }).click();
  await page.getByRole('radio', { name: 'Foto langsung', exact: true }).check();
  await page.getByRole('button', { name: 'Ambil selfie', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Pilih dari galeri', exact: true })
    .click();
  await expect(page.locator('input[type=file]')).toBeVisible();
});
