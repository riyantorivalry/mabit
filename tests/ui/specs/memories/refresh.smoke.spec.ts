import { test, expect } from '../../fixtures/scene';
import {
  memoryScene,
  openPhotoUpload,
  syntheticPhoto,
} from '../../support/memory';

test('PHOTO-009 ticket photo uploads preserve their draft through a temporary memory refresh failure', async ({
  page,
  scene,
}) => {
  memoryScene(scene);
  await scene.authenticate();
  await page.clock.install();
  await page.goto('/e/ui-smoke/ticket');
  await page
    .locator('.ticket-details > summary')
    .filter({ hasText: /^Foto pribadi$/ })
    .click();
  await page.getByText('Siapkan foto untuk bukumu', { exact: true }).click();
  await page
    .locator('input[type=file]')
    .setInputFiles(await syntheticPhoto(page));
  await page.getByLabel(/Cerita singkat foto/).fill('Foto dari tiket');
  await page.route(
    '**/rest/v1/rpc/get_memory_snapshot',
    async (route) => {
      await route.fulfill({
        status: 503,
        headers: { 'access-control-allow-origin': '*' },
        json: { message: 'Service unavailable' },
      });
    },
    { times: 1 },
  );
  await page.clock.fastForward(15000);
  await expect(page.getByRole('alert')).toContainText(
    'Buku kenangan belum bisa diperbarui',
  );
  await expect(page.getByLabel(/Cerita singkat foto/)).toHaveValue(
    'Foto dari tiket',
  );
  await expect(
    page.getByRole('img', { name: 'Pratinjau foto yang akan disimpan' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Coba lagi', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.getByRole('button', { name: 'Simpan foto', exact: true }).click();
  await expect(page.locator('.memory-photo-list')).toContainText(
    'Foto dari tiket',
  );
});

test('MEM-003 transient background failure retains the photo draft and allows explicit recovery', async ({
  page,
  scene,
}) => {
  memoryScene(scene);
  await scene.authenticate();
  await page.clock.install();
  await openPhotoUpload(page);
  await page
    .locator('input[type=file]')
    .setInputFiles(await syntheticPhoto(page));
  await page
    .getByLabel(/Cerita singkat foto/)
    .fill('Cerita yang belum disimpan');
  await page.route(
    '**/rest/v1/rpc/get_memory_snapshot',
    async (route) => {
      await route.fulfill({
        status: 503,
        headers: { 'access-control-allow-origin': '*' },
        json: { message: 'Service unavailable' },
      });
    },
    { times: 1 },
  );
  await page.clock.fastForward(15000);
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByLabel(/Cerita singkat foto/)).toHaveValue(
    'Cerita yang belum disimpan',
  );
  await expect(
    page.getByRole('img', { name: 'Pratinjau foto yang akan disimpan' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Coba lagi', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.getByRole('button', { name: 'Simpan foto', exact: true }).click();
  await expect(page.locator('.memory-photo-list')).toContainText(
    'Cerita yang belum disimpan',
  );
});

test('MEM-004 access denial hides cached private memories and can recover after authorization returns', async ({
  page,
  scene,
}) => {
  await scene.authenticate();
  await page.clock.install();
  await openPhotoUpload(page);
  await page.getByLabel(/Cerita singkat foto/).fill('Draf privat');
  scene.failures.get_memory_snapshot = 'FORBIDDEN';
  await page.clock.fastForward(15000);
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.locator('.memory-view')).toHaveCount(0);
  await page.route(
    '**/rest/v1/rpc/get_memory_snapshot',
    async (route) => {
      await route.abort('connectionfailed');
    },
    { times: 1 },
  );
  await page.getByRole('button', { name: 'Coba lagi', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText(
    'Buku kenangan belum bisa diperbarui',
  );
  await expect(page.locator('.memory-view')).toHaveCount(0);
  await page.getByRole('button', { name: 'Coba lagi', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Buku Kenangan', exact: true }),
  ).toBeVisible();
  await page.getByText('Siapkan foto untuk bukumu', { exact: true }).click();
  await expect(page.getByLabel(/Cerita singkat foto/)).toHaveValue('');
});
