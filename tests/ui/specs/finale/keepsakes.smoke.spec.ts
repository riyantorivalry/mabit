import { readFile } from 'node:fs/promises';
import { test, expect } from '../../fixtures/scene';
test('CAP-001 @P0 capsule stays private until publication', async ({
  page,
  scene,
}) => {
  await scene.authenticate();
  scene.capsule.message = 'PESAN RAHASIA';
  await page.goto('/e/ui-smoke/capsule');
  await expect(
    page.getByRole('heading', { name: 'Pesan & Kartu Kenangan belum dibuka' }),
  ).toBeVisible();
  await expect(page.getByText('PESAN RAHASIA')).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Unduh kartu kenangan' }),
  ).toHaveCount(0);
});
test('CAP-002 published card downloads a 2000x1320 PNG before any survey', async ({
  page,
  scene,
}) => {
  await scene.authenticate();
  scene.capsule.unlocked = true;
  scene.capsule.message = 'Terima kasih';
  scene.capsule.award = {
    nickname: 'Sahabat UI',
    teamName: 'Salman',
    eventTitle: 'Mabit UI',
    completedMissions: 5,
    badge: 'Sahabat Seperjalanan',
    issuedAt: new Date().toISOString(),
  };
  await page.goto('/e/ui-smoke/capsule');
  const next = page.waitForEvent('download');
  await page
    .getByRole('button', { name: 'Unduh kartu kenangan', exact: true })
    .click();
  const download = await next;
  expect(await download.failure()).toBeNull();
  const bytes = await readFile((await download.path())!);
  expect(bytes.subarray(1, 4).toString()).toBe('PNG');
  expect(bytes.readUInt32BE(16)).toBe(2000);
  expect(bytes.readUInt32BE(20)).toBe(1320);
  expect(scene.calls.filter((c) => c.name === 'finale_command')).toHaveLength(
    0,
  );
});
test('MEM-001 locked book allows preparing photos without exposing PDF', async ({
  page,
  scene,
}) => {
  await scene.authenticate();
  await page.goto('/e/ui-smoke/memories');
  await expect(
    page.getByRole('heading', { name: 'Buku Kenangan', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Siapkan foto untuk bukumu', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Cetak atau simpan PDF' }),
  ).toHaveCount(0);
});
test('MEM-002 published book invokes print and supports print media', async ({
  page,
  scene,
}) => {
  await scene.authenticate();
  scene.book.unlocked = true;
  scene.book.identity = {
    nickname: 'Sahabat UI',
    name: 'Peserta UI',
    eventTitle: 'Mabit UI',
    date: null,
    teamName: null,
    quizRank: null,
    quizScore: 0,
    friendRank: null,
    friendCount: 0,
    teamRank: null,
    teamScore: null,
  };
  await page.addInitScript(() => {
    window.print = () => {
      document.documentElement.dataset.printed = 'yes';
    };
  });
  await page.goto('/e/ui-smoke/memories');
  await page
    .getByRole('button', { name: 'Cetak atau simpan PDF', exact: true })
    .click();
  await expect(page.locator('html')).toHaveAttribute('data-printed', 'yes');
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.memory-controls')).toBeHidden();
  await expect(page.locator('.memory-book')).toBeVisible();
});
test('DIS-001 projector hides stale scores in quiet mode', async ({
  page,
  scene,
}) => {
  await scene.authenticate('display');
  scene.display.mode = 'quiet';
  await page.goto('/e/ui-smoke/display');
  await expect(
    page.getByRole('heading', { name: 'Waktunya hening' }),
  ).toBeVisible();
  await expect(page.getByText('Juara UI', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Salman Al-Farisi', { exact: true })).toHaveCount(
    0,
  );
});
test('DIS-002 projector supports explicit manual ranking selection', async ({
  page,
  scene,
}) => {
  await scene.authenticate('display');
  await page.goto('/e/ui-smoke/display');
  await page.getByRole('button', { name: 'Manual', exact: true }).click();
  await page
    .getByRole('button', { name: '10 besar kuis', exact: true })
    .click();
  await expect(page.getByText('Juara UI', { exact: true })).toBeVisible();
});
test('DIS-003 projector clears old data after authorization fails', async ({
  page,
  scene,
}) => {
  await scene.authenticate('display');
  await page.goto('/e/ui-smoke/display');
  await expect(
    page.getByText('Salman Al-Farisi', { exact: true }),
  ).toBeVisible();
  scene.handlers.get_display_snapshot = () => {
    throw new Error('FORBIDDEN');
  };
  // The connected projector refreshes through its five-second polling cycle.
  await expect(
    page.getByRole('heading', { name: 'Layar belum terhubung' }),
  ).toBeVisible();
  await expect(page.getByText('Salman Al-Farisi', { exact: true })).toHaveCount(
    0,
  );
});
