import { test, expect } from '../../fixtures/scene';

test('GAME-003 changing the team filter during a save does not strand mission controls', async ({
  page,
  scene,
}) => {
  await scene.authenticate('staff');
  scene.game.isAdmin = true;
  scene.game.startedAt = null;
  let release!: () => void, signal!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const requested = new Promise<void>((resolve) => {
    signal = resolve;
  });
  scene.handlers.game_command = async (body) => {
    signal();
    await held;
    scene.game.mode = body.p_payload.mode;
    scene.game.gameVersion++;
  };
  try {
    await page.goto('/e/ui-smoke/staff');
    const nav = page.getByRole('navigation', { name: 'Menu panitia' });
    await nav.getByRole('button', { name: 'Kegiatan', exact: true }).click();
    await nav
      .getByRole('button', { name: 'Misi & Lentera', exact: true })
      .click();
    await page
      .getByLabel('Alasan jeda permainan', { exact: true })
      .fill('Waktu istirahat bersama');
    await page
      .getByRole('button', { name: 'Jeda permainan', exact: true })
      .click();
    await requested;
    await page
      .getByRole('combobox', { name: 'Kelompok', exact: true })
      .selectOption(scene.game.teams[0].id);
    release();
    await expect(
      page.getByRole('button', { name: 'Lanjutkan permainan', exact: true }),
    ).toBeEnabled();
    await expect(
      page
        .locator('.staff-game > .section-toolbar')
        .getByRole('button', { name: 'Muat ulang', exact: true }),
    ).toBeEnabled();
    expect(scene.calls.filter((c) => c.name === 'game_command')).toHaveLength(
      1,
    );
  } finally {
    release();
  }
});
