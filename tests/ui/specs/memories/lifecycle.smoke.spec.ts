import { test, expect, id } from '../../fixtures/scene';
import {
  memoryScene,
  openPhotoUpload,
  syntheticPhoto,
} from '../../support/memory';

test.beforeEach(async ({ scene }) => {
  memoryScene(scene);
  await scene.authenticate();
});

test('PHOTO-004 full activity quota preserves the draft and supports deletion then retry', async ({
  page,
  scene,
}) => {
  scene.book.photos = [0, 1, 2, 3].map((n) => ({
    id: id(160 + n),
    kind: 'personal_activity',
    caption: 'Kegiatan ' + n,
    image: null,
    participantId: id(3),
    teamId: null,
  }));
  await openPhotoUpload(page);
  await page
    .getByRole('combobox', { name: 'Jenis foto', exact: true })
    .selectOption('personal_activity');
  await page
    .locator('input[type=file]')
    .setInputFiles(await syntheticPhoto(page));
  await page.getByLabel(/Cerita singkat foto/).fill('Kegiatan baru');
  await page.getByRole('button', { name: 'Simpan foto', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText(
    'Jumlah foto sudah penuh',
  );
  await expect(page.getByLabel(/Cerita singkat foto/)).toHaveValue(
    'Kegiatan baru',
  );
  await expect(
    page.getByRole('img', { name: 'Pratinjau foto yang akan disimpan' }),
  ).toBeVisible();
  page.once('dialog', (dialog) => dialog.dismiss());
  await page
    .getByRole('button', { name: 'Hapus foto', exact: true })
    .first()
    .click();
  expect(
    scene.calls.filter(
      (c) => c.name === 'manage_memory' && c.body.p_action === 'delete_photo',
    ),
  ).toHaveLength(0);
  page.once('dialog', (dialog) => dialog.accept());
  await page
    .getByRole('button', { name: 'Hapus foto', exact: true })
    .first()
    .click();
  await expect(page.locator('.memory-photo-list > div')).toHaveCount(3);
  await page.getByRole('button', { name: 'Simpan foto', exact: true }).click();
  await expect(page.locator('.memory-photo-list > div')).toHaveCount(4);
  await expect(page.locator('.memory-photo-list')).toContainText(
    'Kegiatan baru',
  );
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('PHOTO-005 portrait replacement retains a single latest photo', async ({
  page,
  scene,
}) => {
  await openPhotoUpload(page);
  for (const [index, color] of ['#245c43', '#ce7733'].entries()) {
    await page
      .locator('input[type=file]')
      .setInputFiles(await syntheticPhoto(page, color));
    await page.getByLabel(/Cerita singkat foto/).fill('Profil ' + index);
    await page
      .getByRole('button', { name: 'Simpan foto', exact: true })
      .click();
    await expect(page.locator('.memory-photo-list')).toContainText(
      'Profil ' + index,
    );
  }
  await expect(page.locator('.memory-photo-list > div')).toHaveCount(1);
  await expect(page.locator('.memory-photo-list')).not.toContainText(
    'Profil 0',
  );
  expect(scene.calls.filter((c) => c.name === 'manage_memory')).toHaveLength(2);
});

test('PHOTO-006 a failed deletion retains its row and can be retried', async ({
  page,
  scene,
}) => {
  scene.book.photos = [
    {
      id: id(160),
      kind: 'portrait',
      caption: 'Profil tersimpan',
      image: null,
      participantId: id(3),
      teamId: null,
    },
  ];
  scene.failures.manage_memory = 'SERVER_ERROR';
  await openPhotoUpload(page);
  page.on('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Hapus foto', exact: true }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.locator('.memory-photo-list > div')).toHaveCount(1);
  await page.getByRole('button', { name: 'Hapus foto', exact: true }).click();
  await expect(page.locator('.memory-photo-list > div')).toHaveCount(0);
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('PHOTO-007 oversized and corrupt images fail before mutation, then a valid selection recovers', async ({
  page,
  scene,
}) => {
  await openPhotoUpload(page);
  await page.locator('input[type=file]').setInputFiles({
    name: 'oversize.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.alloc(12 * 1024 * 1024 + 1),
  });
  await page.getByRole('button', { name: 'Simpan foto', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('maksimal 12 MB');
  await page.locator('input[type=file]').setInputFiles({
    name: 'corrupt.png',
    mimeType: 'image/png',
    buffer: Buffer.from('not a PNG'),
  });
  await page.getByRole('button', { name: 'Simpan foto', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Foto belum bisa dibaca');
  expect(scene.calls.filter((c) => c.name === 'manage_memory')).toHaveLength(0);
  await page
    .locator('input[type=file]')
    .setInputFiles(await syntheticPhoto(page));
  await page.getByRole('button', { name: 'Simpan foto', exact: true }).click();
  await expect(page.locator('.memory-photo-list > div')).toHaveCount(1);
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('PHOTO-008 group upload revocation clears the privileged draft before another save', async ({
  page,
  scene,
}) => {
  scene.book.photoContext = { teamId: id(30), canUploadGroup: true };
  await page.clock.install();
  await openPhotoUpload(page);
  await page
    .getByRole('combobox', { name: 'Jenis foto', exact: true })
    .selectOption('group');
  await page
    .locator('input[type=file]')
    .setInputFiles(await syntheticPhoto(page));
  scene.book.photoContext.canUploadGroup = false;
  await page.clock.fastForward(15000);
  await expect(
    page.getByRole('option', { name: 'Foto kelompok', exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Simpan foto', exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole('img', { name: 'Pratinjau foto yang akan disimpan' }),
  ).toHaveCount(0);
  await page
    .locator('input[type=file]')
    .setInputFiles(await syntheticPhoto(page, '#ce7733'));
  await page.getByRole('button', { name: 'Simpan foto', exact: true }).click();
  expect(
    scene.calls.find((c) => c.name === 'manage_memory')?.body.p_payload,
  ).toMatchObject({ kind: 'portrait' });
  expect(
    scene.calls.find((c) => c.name === 'manage_memory')?.body.p_payload,
  ).not.toHaveProperty('teamId');
});
