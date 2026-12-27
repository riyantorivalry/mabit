import type { Page } from '@playwright/test';
import { test, expect } from '../../fixtures/local-event';
import {
  prepareAttendee,
  recoverAttendee,
} from '../../support/local-participant';
import { openPhotoUpload, syntheticPhoto } from '../../support/memory';
import { checked } from '../../../../scripts/local-runtime.mjs';
import type { Book } from '../../../../src/features/memory/api';

test('MEMLOCAL-001 @P0 photo replacement, quota/delete recovery and acquaintance privacy persist across participant sessions', async ({
  page,
  browser,
  event,
}) => {
  test.setTimeout(180000);
  const a = await prepareAttendee(event, {
    fullName: 'Pemilik UI A',
    nickname: 'Pemilik A',
  });
  const b = await prepareAttendee(event, {
    fullName: 'Pemilik UI B',
    nickname: 'Pemilik B',
    phone: '+6281234567891',
  });
  const context = await browser.newContext({ viewport: page.viewportSize()! });
  const other = await context.newPage();
  async function upload(target: Page, caption: string, color: string) {
    await target
      .locator('input[type=file]')
      .setInputFiles(await syntheticPhoto(target, color));
    await target.getByLabel(/Cerita singkat foto/).fill(caption);
    await target
      .getByRole('button', { name: 'Simpan foto', exact: true })
      .click();
    await expect(target.locator('.memory-photo-list')).toContainText(caption);
  }
  async function memory(target: Page): Promise<Book> {
    const response = target.waitForResponse(
      (r) =>
        r.url().endsWith('/rpc/get_memory_snapshot') &&
        r.request().method() === 'POST',
    );
    await target.goto(`/e/${event.slug}/memories`);
    return (await response).json();
  }
  try {
    await recoverAttendee(page, event, a.recoveryCode, 'Pemilik A');
    await openPhotoUpload(page, event.slug);
    await upload(page, 'Profil A lama', '#245c43');
    await upload(page, 'Profil A terbaru', '#ce7733');
    await expect(page.locator('.memory-photo-list > div')).toHaveCount(1);
    await expect(page.locator('.memory-photo-list')).not.toContainText(
      'Profil A lama',
    );
    await page
      .getByRole('combobox', { name: 'Jenis foto', exact: true })
      .selectOption('personal_activity');
    for (let n = 0; n < 4; n++) {
      await upload(page, `Privat A ${n}`, '#245c43');
      await expect(page.locator('.memory-photo-list > div')).toHaveCount(n + 2);
    }
    await page
      .locator('input[type=file]')
      .setInputFiles(await syntheticPhoto(page, '#ce7733'));
    await page.getByLabel(/Cerita singkat foto/).fill('Privat A pengganti');
    await page
      .getByRole('button', { name: 'Simpan foto', exact: true })
      .click();
    await expect(page.getByRole('alert')).toContainText(
      'Jumlah foto sudah penuh',
    );
    expect(
      checked(
        await event.runtime.admin
          .from('memory_photos')
          .select('id')
          .eq('event_id', event.id)
          .eq('participant_id', a.participantId),
        'Quota persistence',
      ),
    ).toHaveLength(5);
    page.once('dialog', (dialog) => dialog.accept());
    await page
      .locator('.memory-photo-list > div')
      .filter({ hasText: 'Privat A 0' })
      .getByRole('button', { name: 'Hapus foto', exact: true })
      .click();
    await expect(page.locator('.memory-photo-list > div')).toHaveCount(4);
    await page
      .getByRole('button', { name: 'Simpan foto', exact: true })
      .click();
    await expect(page.locator('.memory-photo-list')).toContainText(
      'Privat A pengganti',
    );
    await expect(page.locator('.memory-photo-list > div')).toHaveCount(5);

    await recoverAttendee(other, event, b.recoveryCode, 'Pemilik B');
    const empty = await memory(other);
    expect(empty.photos).toEqual([]);
    await other.getByText('Siapkan foto untuk bukumu', { exact: true }).click();
    await upload(other, 'Profil B', '#4268bb');
    const ownB = await memory(other);
    expect(ownB.photos).toHaveLength(1);
    expect(ownB.photos[0].participantId).toBe(b.participantId);
    const profileB = ownB.photos[0].image!;

    await other.goto(`/e/${event.slug}/friends`);
    const codeB = (await other.locator('.friend-code code').innerText()).trim();
    await page.goto(`/e/${event.slug}/friends`);
    await page
      .getByRole('button', { name: 'Catat kenalan', exact: true })
      .click();
    const dialog = page.getByRole('dialog');
    for (const [label, value] of [
      ['Kode kenalan teman', codeB],
      ['Nama panggilan teman', 'Pemilik B'],
      ['Asal kota / komunitas', 'Depok sintetis'],
      ['Hobi temanmu', 'Catatan privat A tentang B'],
      ['Hal yang disukai', 'Belajar bersama'],
      ['Hal yang tidak disukai', 'Bising'],
    ])
      await dialog.getByLabel(label, { exact: true }).fill(value);
    await dialog.getByRole('checkbox').check();
    await dialog
      .getByRole('button', { name: 'Simpan kenalan', exact: true })
      .click();
    await expect(dialog).not.toBeVisible();
    await expect(page.locator('.friend-entry')).toHaveCount(1);
    await expect(
      page.getByRole('img', { name: 'Foto profil Pemilik B', exact: true }),
    ).toHaveAttribute('src', profileB);

    const friends = other.waitForResponse(
      (r) =>
        r.url().endsWith('/rpc/get_friend_snapshot') &&
        r.request().method() === 'POST',
    );
    await other.reload();
    const privateNotesB = await (await friends).json();
    expect(privateNotesB.entries).toEqual([]);
    expect(privateNotesB.count).toBe(0);
    await expect(
      other.getByText('Catatan privat A tentang B', { exact: true }),
    ).toHaveCount(0);
    const ownA = await memory(page);
    expect(ownA.photos).toHaveLength(5);
    expect(
      ownA.photos.every((photo) => photo.participantId === a.participantId),
    ).toBe(true);
    expect(ownA.photos.some((photo) => photo.id === ownB.photos[0].id)).toBe(
      false,
    );
    const stillOwnB = await memory(other);
    expect(stillOwnB.photos.map((photo) => photo.id)).toEqual(
      ownB.photos.map((photo) => photo.id),
    );
    expect(
      stillOwnB.photos.some((photo) => photo.caption.startsWith('Privat A')),
    ).toBe(false);
  } finally {
    await context.close();
  }
});
