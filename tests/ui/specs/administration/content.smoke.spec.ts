import { type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { test, expect, id, type Scene } from '../../fixtures/scene';

async function openTab(page: Page, category: string, name: string) {
  await page.goto('/e/ui-smoke/staff');
  const nav = page.getByRole('navigation', { name: 'Menu panitia' });
  await nav.getByRole('button', { name: category, exact: true }).click();
  await nav.getByRole('button', { name, exact: true }).click();
}
function agendaScene(scene: Scene) {
  scene.game.isAdmin = true;
  const saved = {
    version: 3,
    items: [
      {
        day: 1,
        start: '18:00',
        end: '19:00',
        activity: 'Kegiatan awal',
        lead: 'Panitia',
      },
    ],
  };
  scene.handlers.get_event_agenda = () => saved;
  scene.handlers.get_staff_event = () => ({
    ...scene.event,
    agenda: saved.items,
  });
  scene.handlers.save_event_agenda = (body) => {
    saved.items = body.p_items;
    saved.version++;
  };
  return saved;
}

test('AGENDA-001 CSV import remains a draft until reviewed and saved', async ({
  page,
  scene,
}) => {
  agendaScene(scene);
  await scene.authenticate('staff');
  await openTab(page, 'Pengaturan', 'Susunan acara');
  const panel = page.locator('.staff-agenda');
  const sampleDownload = page.waitForEvent('download');
  await panel
    .getByRole('link', { name: 'Unduh contoh CSV', exact: true })
    .click();
  const sample = await sampleDownload;
  expect(sample.suggestedFilename()).toBe('susunan-acara-mabit-depok.csv');
  expect(await sample.failure()).toBeNull();
  expect(await readFile((await sample.path())!, 'utf8')).toMatch(
    /^\uFEFF?hari,mulai,selesai,kegiatan,penanggung_jawab/,
  );
  await panel.getByLabel('Impor CSV').setInputFiles({
    name: 'synthetic-agenda.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(
      'hari,mulai,selesai,kegiatan,penanggung_jawab\n1,18:00,19:00,"Diskusi, musyawarah",Panitia\n2,00:15,00:45,Refleksi malam,Pendamping',
    ),
  });
  await expect(panel.getByRole('status')).toContainText('2 kegiatan dimuat');
  expect(
    scene.calls.filter((c) => c.name === 'save_event_agenda'),
  ).toHaveLength(0);
  await panel
    .getByLabel('Nama kegiatan', { exact: true })
    .nth(1)
    .fill('Refleksi setelah diskusi');
  await panel
    .getByRole('button', { name: 'Simpan susunan acara', exact: true })
    .click();
  await expect(panel.getByRole('status')).toContainText('Jadwal tersimpan');
  expect(
    scene.calls.find((c) => c.name === 'save_event_agenda')?.body,
  ).toMatchObject({
    p_event: scene.event.id,
    p_version: 3,
    p_items: [
      {
        day: 1,
        start: '18:00',
        end: '19:00',
        activity: 'Diskusi, musyawarah',
        lead: 'Panitia',
      },
      {
        day: 2,
        start: '00:15',
        end: '00:45',
        activity: 'Refleksi setelah diskusi',
        lead: 'Pendamping',
      },
    ],
  });
  await page
    .getByRole('button', { name: 'Lihat susunan acara', exact: true })
    .click();
  await expect(page.getByRole('dialog')).toContainText(
    'Refleksi setelah diskusi',
  );
});

test('AGENDA-002 invalid and oversized CSV files preserve the existing draft', async ({
  page,
  scene,
}) => {
  agendaScene(scene);
  await scene.authenticate('staff');
  await openTab(page, 'Pengaturan', 'Susunan acara');
  const panel = page.locator('.staff-agenda');
  const input = panel.getByLabel('Impor CSV');
  await panel
    .getByLabel('Nama kegiatan', { exact: true })
    .fill('Draf yang belum disimpan');
  await input.setInputFiles({
    name: 'large.csv',
    mimeType: 'text/csv',
    buffer: Buffer.alloc(100001, 'x'),
  });
  await expect(panel.getByRole('alert')).toContainText('maksimal 100 KB');
  await expect(panel.getByLabel('Nama kegiatan', { exact: true })).toHaveValue(
    'Draf yang belum disimpan',
  );
  await input.setInputFiles({
    name: 'invalid.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(
      'hari,mulai,selesai,kegiatan,penanggung_jawab\n1,18:00,18:00,Jam sama,Panitia',
    ),
  });
  await expect(panel.getByRole('alert')).toContainText(
    'Kegiatan ke-1 belum valid',
  );
  await expect(panel.getByLabel('Nama kegiatan', { exact: true })).toHaveValue(
    'Draf yang belum disimpan',
  );
  expect(
    scene.calls.filter((c) => c.name === 'save_event_agenda'),
  ).toHaveLength(0);
});

test('FEED-ADMIN-001 reviewing the last pending item on page two returns to a populated page', async ({
  page,
  scene,
}) => {
  scene.game.isAdmin = true;
  const entries = Array.from({ length: 21 }, (_, index) => ({
    id: id(300 + index),
    nickname: 'Masukan UI ' + (index + 1),
    madeFriend: true,
    favorite: 'Diskusi bersama',
    improvement: 'Tambah waktu',
    updatedAt: '2099-01-01T01:00:00Z',
    reviewed: false,
  }));
  scene.handlers.get_event_feedback = (body) => ({
    total: entries.length,
    pending: entries.filter((e) => !e.reviewed).length,
    items: entries
      .filter((e) => !body.p_pending || !e.reviewed)
      .slice(body.p_offset, body.p_offset + 20),
  });
  scene.handlers.mark_event_feedback_reviewed = (body) => {
    entries.find((e) => e.id === body.p_participant)!.reviewed = true;
  };
  await scene.authenticate('staff');
  await openTab(page, 'Penutup', 'Kritik dan saran');
  const panel = page.locator('.feedback-admin');
  await panel
    .getByRole('checkbox', { name: 'Hanya yang belum dibaca', exact: true })
    .check();
  await panel.getByRole('button', { name: 'Berikutnya', exact: true }).click();
  await expect(
    panel.getByRole('heading', { name: 'Masukan UI 21', exact: true }),
  ).toBeVisible();
  await panel
    .getByRole('button', { name: 'Tandai sudah dibaca', exact: true })
    .click();
  await expect(
    panel.getByRole('heading', { name: 'Masukan UI 1', exact: true }),
  ).toBeVisible();
  await expect(
    panel.getByRole('heading', { name: 'Masukan UI 21', exact: true }),
  ).toHaveCount(0);
  expect(
    scene.calls.find((c) => c.name === 'mark_event_feedback_reviewed')?.body,
  ).toMatchObject({
    p_participant: entries[20].id,
    p_updated_at: '2099-01-01T01:00:00Z',
  });
});

test('FEED-ADMIN-002 changed feedback is refreshed before a second review attempt', async ({
  page,
  scene,
}) => {
  scene.game.isAdmin = true;
  const entry = {
    id: id(350),
    nickname: 'Masukan yang berubah',
    madeFriend: true,
    favorite: 'Diskusi',
    improvement: 'Saran awal',
    updatedAt: '2099-01-01T01:00:00Z',
    reviewed: false,
  };
  scene.handlers.get_event_feedback = () => ({
    total: 1,
    pending: entry.reviewed ? 0 : 1,
    items: [entry],
  });
  scene.handlers.mark_event_feedback_reviewed = (body) => {
    if (body.p_updated_at !== entry.updatedAt)
      throw new Error('VERSION_CONFLICT');
    entry.reviewed = true;
  };
  await scene.authenticate('staff');
  await openTab(page, 'Penutup', 'Kritik dan saran');
  const panel = page.locator('.feedback-admin');
  await expect(panel.getByText('Saran awal', { exact: true })).toBeVisible();
  entry.updatedAt = '2099-01-01T02:00:00Z';
  entry.improvement = 'Saran terbaru dari peserta';
  await panel
    .getByRole('button', { name: 'Tandai sudah dibaca', exact: true })
    .click();
  await expect(panel.getByRole('alert')).toContainText('Masukan berubah');
  await expect(
    panel.getByText(entry.improvement, { exact: true }),
  ).toBeVisible();
  expect(entry.reviewed).toBe(false);
  await panel
    .getByRole('button', { name: 'Tandai sudah dibaca', exact: true })
    .click();
  await expect(panel.getByText('Sudah dibaca', { exact: true })).toBeVisible();
  expect(
    scene.calls
      .filter((c) => c.name === 'mark_event_feedback_reviewed')
      .map((c) => c.body.p_updated_at),
  ).toEqual(['2099-01-01T01:00:00Z', '2099-01-01T02:00:00Z']);
});

test('AUTH-002 staff phone login normalizes the number and rejected login preserves the identifier', async ({
  page,
  scene,
}) => {
  const session = scene.session;
  scene.session = (role = 'staff') => session(role);
  await page.goto('/e/ui-smoke/staff?login=phone');
  await page.getByLabel('Nomor HP', { exact: true }).fill('081234567890');
  await page
    .getByLabel('Kata sandi', { exact: true })
    .fill('Synthetic-password-123!');
  scene.failures.token = 'INVALID_CREDENTIALS';
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Belum bisa masuk');
  await expect(page.getByLabel('Nomor HP', { exact: true })).toHaveValue(
    '081234567890',
  );
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await expect(
    page.getByRole('navigation', { name: 'Menu panitia' }),
  ).toBeVisible();
  const calls = scene.calls.filter((c) => c.name === 'token');
  expect(calls).toHaveLength(2);
  for (const call of calls)
    expect(call.body).toMatchObject({ phone: '+6281234567890' });
});
