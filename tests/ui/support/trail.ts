import { expect, type Page } from '@playwright/test';
import { setTimeout as delay } from 'node:timers/promises';
import { missionActivity, type Mission } from '../../../src/features/game/api';

// Synthetic locations, spaced beyond the sum of adjacent waypoint radii.
export const trailPoints = Array.from({ length: 5 }, (_, index) => ({
  name: index === 4 ? 'Majlis UI' : `Pos UI ${index + 1}`,
  latitude: -7.8 + index * 0.0015,
  longitude: 110.36,
  radius: 30,
  hint: `Titik simulasi ${index + 1}`,
}));

export async function configureTrail(page: Page, teamId = '') {
  const nav = page.getByRole('navigation', { name: 'Menu panitia' });
  await nav.getByRole('button', { name: 'Pengaturan', exact: true }).click();
  await nav.getByRole('button', { name: 'Pos Misi 5', exact: true }).click();
  const panel = page.getByRole('region', { name: 'Pengaturan pos Misi 5' });
  await panel
    .getByRole('combobox', { name: 'Atur pos untuk', exact: true })
    .selectOption(teamId);
  for (const [index, point] of trailPoints.entries()) {
    await panel
      .getByRole('combobox', { name: 'Titik yang diatur', exact: true })
      .selectOption(String(index));
    await panel
      .getByRole('textbox', { name: 'Nama titik', exact: true })
      .fill(point.name);
    await panel
      .getByRole('spinbutton', { name: 'Lintang', exact: true })
      .fill(String(point.latitude));
    await panel
      .getByRole('spinbutton', { name: 'Bujur', exact: true })
      .fill(String(point.longitude));
    await panel
      .getByRole('spinbutton', { name: 'Radius (meter)', exact: true })
      .fill(String(point.radius));
    await panel
      .getByRole('textbox', {
        name: 'Petunjuk jalan atau penanda',
        exact: true,
      })
      .fill(point.hint);
  }
  await panel
    .getByRole('button', {
      name: teamId ? 'Simpan pos kelompok' : 'Simpan pos utama',
      exact: true,
    })
    .click();
  await expect(
    panel.getByText(
      'Pos tersimpan. Keempat pos dan titik finis sudah siap dipakai.',
      { exact: true },
    ),
  ).toBeVisible();
}

export async function completeTrail(page: Page) {
  await page.bringToFront();
  const context = page.context();
  await context.grantPermissions(['geolocation'], {
    origin: new URL(page.url()).origin,
  });
  const trail = page.getByRole('region', { name: 'Peta dan pesan jelajah' });
  await context.setGeolocation({
    latitude: trailPoints[0].latitude,
    longitude: trailPoints[0].longitude,
    accuracy: 5,
  });
  await trail
    .getByRole('button', { name: 'Aktifkan GPS', exact: true })
    .click();
  for (const [index, point] of trailPoints.entries()) {
    await context.setGeolocation({
      latitude: point.latitude,
      longitude: point.longitude,
      accuracy: 5,
    });
    // Both the UI and server require two fresh readings at least one second apart.
    await delay(1200);
    await context.setGeolocation({
      latitude: point.latitude,
      longitude: point.longitude,
      accuracy: 5,
    });
    await expect(
      trail.locator('.trail-stop-list > li').nth(index),
    ).toContainText('Sudah tiba');
  }
  await expect(
    trail.getByRole('heading', { name: 'Susun pesan kalian', exact: true }),
  ).toBeVisible();
  await trail
    .getByRole('button', { name: 'Naikkan Sambut', exact: true })
    .click();
  await trail
    .getByRole('button', { name: 'Naikkan Sambut', exact: true })
    .click();
  await trail
    .getByRole('button', { name: 'Naikkan Sepakati', exact: true })
    .click();
  await trail
    .getByRole('button', { name: 'Selesaikan misi', exact: true })
    .click();
  await expect(
    trail.getByText('Misi selesai · 50 Lentera.', { exact: true }),
  ).toBeVisible();
}

export async function fillMissionAnswer(
  page: Page,
  mission: Mission,
  game: { tasks: { id: string; assignmentId: string | null }[] },
) {
  const activity = missionActivity(mission);
  if (activity === 'care') {
    const task = game.tasks.find((task) => !task.assignmentId);
    expect(task, 'A free care task is available').toBeDefined();
    await page.getByLabel('Pilih tugas yang tersedia').selectOption(task!.id);
    await page
      .getByRole('button', { name: 'Ambil tugas ini', exact: true })
      .click();
    await expect(
      page.getByText('Tugas kelompok:', { exact: false }),
    ).toBeVisible();
  }
  await page
    .locator('.mission-form textarea')
    .fill(
      activity === 'knowledge'
        ? [1, 2, 3, 4, 5, 6, 7]
            .map((n) => `${n}. Pelajaran ukhuwah dan tanggung jawab bersama`)
            .join('\n')
        : 'Kami membagi peran, berdiskusi bersama, melaksanakan tugas dengan aman, dan mencatat hasil serta pelajaran kelompok.',
    );
}
