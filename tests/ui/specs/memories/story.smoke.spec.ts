import { readFile } from 'node:fs/promises';
import { test, expect, id } from '../../fixtures/scene';
import { syntheticPhoto, unlockedBook } from '../../support/memory';

test.beforeEach(async ({ scene }) => {
  unlockedBook(scene);
  await scene.authenticate();
});

test('STORY-001 generated Story downloads a real 1080 by 1920 PNG and regenerates after headline changes', async ({
  page,
}) => {
  await page.goto('/e/ui-smoke/memories');
  await expect(
    page.getByRole('link', { name: 'Unduh PNG', exact: true }),
  ).toHaveCount(0);
  await page.getByText('Buat Story', { exact: true }).click();
  const preview = page.getByRole('img', {
    name: 'Pratinjau kartu kenangan untuk Story',
  });
  await expect(preview).toBeVisible();
  const original = await preview.getAttribute('src');
  const options = page.getByRole('combobox', {
    name: 'Kalimat di Story',
    exact: true,
  });
  await options.selectOption({ index: 1 });
  await expect(preview).not.toHaveAttribute('src', original!);
  const download = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Unduh PNG', exact: true }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('kenangan-mabit-story.png');
  const bytes = await readFile((await file.path())!);
  expect(bytes.subarray(0, 8)).toEqual(
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  );
  expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([
    1080, 1920,
  ]);
});

for (const outcome of ['success', 'cancel', 'failure'] as const) {
  test(`STORY-share-${outcome} validates the file-share path without invoking a native share sheet`, async ({
    page,
  }) => {
    await page.addInitScript((outcome) => {
      Object.defineProperty(navigator, 'canShare', {
        configurable: true,
        value: () => true,
      });
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: async (data: ShareData) => {
          const file = data.files![0];
          document.documentElement.dataset.sharedFile = `${file.name}|${file.type}|${file.size}`;
          if (outcome !== 'success')
            throw new DOMException(
              'Synthetic share outcome',
              outcome === 'cancel' ? 'AbortError' : 'NotAllowedError',
            );
        },
      });
    }, outcome);
    await page.goto('/e/ui-smoke/memories');
    await page.getByText('Buat Story', { exact: true }).click();
    await page.getByRole('button', { name: 'Bagikan', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute(
      'data-shared-file',
      /^kenangan-mabit-story\.png\|image\/png\|[1-9]\d*$/,
    );
    if (outcome === 'failure')
      await expect(
        page.getByText(/Pakai Unduh PNG, lalu unggah/),
      ).toBeVisible();
    else
      await expect(page.getByText(/Pakai Unduh PNG, lalu unggah/)).toHaveCount(
        0,
      );
    await expect(
      page.getByRole('link', { name: 'Unduh PNG', exact: true }),
    ).toBeVisible();
  });
}

test('STORY-002 an unreadable main photo can be replaced with a usable photo for export', async ({
  page,
  scene,
}) => {
  const photo = await syntheticPhoto(page);
  scene.book.photos = [
    {
      id: id(160),
      kind: 'group',
      caption: 'Rusak',
      image: 'data:image/jpeg;base64,INVALID',
      teamId: id(30),
      participantId: null,
    },
    {
      id: id(161),
      kind: 'portrait',
      caption: 'Profil UI',
      image: 'data:image/png;base64,' + photo.buffer.toString('base64'),
      teamId: null,
      participantId: id(3),
    },
  ];
  await page.goto('/e/ui-smoke/memories');
  await page.getByText('Buat Story', { exact: true }).click();
  await expect(page.locator('.social-card').getByRole('alert')).toContainText(
    'Foto utama belum bisa dibaca',
  );
  await page
    .getByRole('combobox', { name: 'Foto utama', exact: true })
    .selectOption(id(161));
  await expect(
    page.getByRole('img', { name: 'Pratinjau kartu kenangan untuk Story' }),
  ).toBeVisible();
  await expect(page.locator('.social-card').getByRole('alert')).toHaveCount(0);
});
