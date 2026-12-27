import { test, expect } from '../../fixtures/scene';

test('GAME-001 keeps mission controls disabled until their reviewed snapshot refresh completes', async ({
  page,
  scene,
}) => {
  await scene.authenticate('staff');
  scene.game.isAdmin = true;
  scene.game.startedAt = null;
  let saved = false,
    reads = 0;
  let release!: () => void, signal!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const requested = new Promise<void>((resolve) => {
    signal = resolve;
  });
  scene.handlers.game_command = (body) => {
    if (body.p_action === 'mode') {
      saved = true;
      scene.game.mode = body.p_payload.mode;
      scene.game.gameVersion++;
    }
  };
  scene.handlers.get_game_snapshot = async () => {
    if (saved && ++reads >= 2) {
      signal();
      await held;
    }
    return scene.game;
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
    const pause = page.getByRole('button', {
      name: 'Jeda permainan',
      exact: true,
    });
    await pause.click();
    await requested;
    await expect(pause).toBeDisabled();
    await expect(
      page.getByLabel('Alasan jeda permainan', { exact: true }),
    ).toBeDisabled();
    release();
    await page
      .getByLabel('Alasan melanjutkan permainan', { exact: true })
      .fill('Istirahat sudah selesai');
    await page
      .getByRole('button', { name: 'Lanjutkan permainan', exact: true })
      .click();
    await expect
      .poll(() => scene.calls.filter((c) => c.name === 'game_command').length)
      .toBe(2);
    expect(
      scene.calls.filter((c) => c.name === 'game_command').map((c) => c.body),
    ).toMatchObject([
      { p_action: 'mode', p_version: 1, p_payload: { mode: 'quiet' } },
      { p_action: 'mode', p_version: 2, p_payload: { mode: 'active' } },
    ]);
  } finally {
    release();
  }
});

test('GAME-002 allows a failed mission command to retry with the same request identity', async ({
  page,
  scene,
}) => {
  await scene.authenticate('staff');
  scene.game.isAdmin = true;
  scene.game.startedAt = null;
  scene.failures.game_command = 'CONNECTION_INTERRUPTED';
  scene.handlers.game_command = (body) => {
    scene.game.mode = body.p_payload.mode;
    scene.game.gameVersion++;
  };
  await page.goto('/e/ui-smoke/staff');
  const nav = page.getByRole('navigation', { name: 'Menu panitia' });
  await nav.getByRole('button', { name: 'Kegiatan', exact: true }).click();
  await nav
    .getByRole('button', { name: 'Misi & Lentera', exact: true })
    .click();
  const reason = page.getByLabel('Alasan jeda permainan', { exact: true });
  await reason.fill('Waktu istirahat bersama');
  const pause = page.getByRole('button', {
    name: 'Jeda permainan',
    exact: true,
  });
  await pause.click();
  await expect(page.getByRole('alert')).toContainText(
    'Cek internetmu, lalu coba lagi.',
  );
  await expect(pause).toBeEnabled();
  await expect(reason).toHaveValue('Waktu istirahat bersama');
  await pause.click();
  await expect(
    page.getByRole('button', { name: 'Lanjutkan permainan', exact: true }),
  ).toBeEnabled();
  const commands = scene.calls.filter((c) => c.name === 'game_command');
  expect(commands).toHaveLength(2);
  expect(commands[0].body.p_request).toEqual(expect.any(String));
  expect(commands[1].body).toEqual(commands[0].body);
});
