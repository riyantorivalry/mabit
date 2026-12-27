import { test, expect, id } from '../../fixtures/scene';

test.use({ viewport: { width: 620, height: 780 } });

test('FIN-003 issued participant puzzle text remains visible in a narrow window', async ({
  page,
  scene,
}) => {
  await scene.authenticate();
  scene.finale.startedAt = new Date().toISOString();
  scene.finale.phase = 'puzzle';
  scene.finale.fragments = [
    {
      id: id(90),
      teamId: scene.game.teams[0].id,
      teamName: scene.game.teams[0].name,
      body: 'Potongan pesan untuk persaudaraan bersama',
      issued: true,
      sequence: 1,
      fallbackReason: null,
      eligible: true,
    },
  ];
  await page.goto('/e/ui-smoke/game');
  await expect(page.locator('.personal-fragment blockquote')).toBeVisible();
  await expect(page.locator('.personal-fragment blockquote')).toHaveText(
    'Potongan pesan untuk persaudaraan bersama',
  );
});

test('FIN-004 completed projector puzzle text remains visible in a narrow window', async ({
  page,
  scene,
}) => {
  await scene.authenticate('display');
  scene.display.phase = 'ready';
  scene.display.solution = 'Pesan puzzle yang sudah lengkap';
  await page.goto('/e/ui-smoke/display');
  await expect(page.locator('.projection-puzzle blockquote')).toBeVisible();
  await expect(page.locator('.projection-puzzle blockquote')).toHaveText(
    scene.display.solution,
  );
});
