import { test, expect, id, type Scene } from '../../fixtures/scene';
function prepare(scene: Scene, code: number) {
  scene.game.missions = [1, 2, 3, 4, 5].map((n) => ({
    id: id(30 + n),
    code: n,
    title: 'Misi UI ' + n,
    instructions: 'Panduan sintetis',
    maxPoints: 30,
    rubric: [],
  }));
  scene.game.assignments = scene.game.missions.map((m) => ({
    id: id(40 + m.code),
    missionId: m.id,
    teamId: id(30),
    version: 1,
    attempts: 0,
    state:
      m.code < code ? 'completed' : m.code === code ? 'in_progress' : 'locked',
    opensAt: new Date().toISOString(),
    closesAt: new Date(Date.now() + 900000).toISOString(),
    pausedAt: null,
    location: 'Pos UI',
    score: m.code < code ? 30 : null,
    submissions: [],
  }));
  scene.game.sessions = scene.game.missions.map((m) => ({
    missionId: m.id,
    openedAt: null,
    endedAt: m.code < code ? new Date().toISOString() : null,
  }));
}
for (const code of [1, 2, 3, 4, 5]) {
  test(
    'MIS-' +
      code +
      ' @P0 submits the corresponding mission form without optimistic points',
    async ({ page, scene }) => {
      await scene.authenticate();
      prepare(scene, code);
      if (code === 5)
        scene.game.tasks = [
          {
            id: id(70),
            description: 'Rapikan perlengkapan',
            assignmentId: null,
          },
        ];
      await page.goto('/e/ui-smoke/game');
      if (code === 1) {
        for (const n of [1, 2, 3])
          await page
            .getByLabel('Kesamaan ' + n, { exact: true })
            .fill('Kesamaan berbeda ' + n);
        await page
          .getByRole('checkbox', { name: 'Sahabat UI', exact: true })
          .check();
      } else {
        if (code === 5) {
          await expect(
            page.getByRole('button', { name: 'Kirim jawaban', exact: true }),
          ).toBeDisabled();
          await page
            .getByLabel('Pilih tugas yang tersedia')
            .selectOption(id(70));
          await page
            .getByRole('button', { name: 'Ambil tugas ini', exact: true })
            .click();
        }
        await page
          .locator('.mission-form textarea')
          .fill(
            code === 3
              ? '1. Saling mendengarkan\n2. Berbagi ilmu\n3. Menghormati teman\n4. Belajar sabar\n5. Menjaga amanah\n6. Menolong sesama\n7. Menjaga persaudaraan'
              : 'Hasil diskusi dan pembagian peran kelompok telah dilaporkan.',
          );
      }
      await page
        .getByRole('button', { name: 'Kirim jawaban', exact: true })
        .click();
      await expect(
        page.getByText('Jawaban sudah masuk dan menunggu penilaian.', {
          exact: true,
        }),
      ).toBeVisible();
      const command = scene.calls.find(
        (c) => c.name === 'game_command' && c.body.p_action === 'submit',
      );
      expect(command?.body.p_payload.assignmentId).toBe(id(40 + code));
      if (code === 1)
        expect(command?.body.p_payload.answer.members).toEqual([id(3)]);
      if (code === 5)
        expect(command?.body.p_payload.answer.taskId).toBe(id(70));
      await expect(page.locator('.energy-card progress')).toHaveAttribute(
        'value',
        '0',
      );
    },
  );
}
test('MIS-006 @P0 retries keep the request ID and preserve the answer draft', async ({
  page,
  scene,
}) => {
  await scene.authenticate();
  prepare(scene, 2);
  scene.failures.game_command = 'VERSION_CONFLICT';
  await page.goto('/e/ui-smoke/game');
  const answer = page.locator('.mission-form textarea');
  await answer.fill('Jawaban tetap tersimpan saat koneksi gagal.');
  await page
    .getByRole('button', { name: 'Kirim jawaban', exact: true })
    .click();
  await expect(page.getByRole('alert')).toContainText('Ada data baru');
  await expect(answer).toHaveValue(
    'Jawaban tetap tersimpan saat koneksi gagal.',
  );
  await page
    .getByRole('button', { name: 'Kirim jawaban', exact: true })
    .click();
  await expect(
    page.getByText('Jawaban sudah masuk dan menunggu penilaian.', {
      exact: true,
    }),
  ).toBeVisible();
  const calls = scene.calls.filter((c) => c.name === 'game_command');
  expect(calls).toHaveLength(2);
  expect(calls[0].body.p_request).toBe(calls[1].body.p_request);
});
test('MIS-007 quiet mode disables a restored draft and hides score', async ({
  page,
  scene,
}) => {
  await scene.authenticate();
  prepare(scene, 2);
  await page.goto('/e/ui-smoke/game');
  await page.locator('.mission-form textarea').fill('Draf pribadi kelompok');
  scene.game.mode = 'quiet';
  await page.reload();
  await expect(page.locator('.mission-form textarea')).toHaveValue(
    'Draf pribadi kelompok',
  );
  await expect(page.locator('.mission-form textarea')).toBeDisabled();
  await expect(page.locator('.energy-card')).toHaveCount(0);
  scene.game.mode = 'active';
  await page.reload();
  await expect(page.locator('.mission-form textarea')).toBeEnabled();
  await expect(page.locator('.mission-form textarea')).toHaveValue(
    'Draf pribadi kelompok',
  );
});
test('MIS-008 ordinary members see the mission but cannot submit', async ({
  page,
  scene,
}) => {
  await scene.authenticate();
  prepare(scene, 2);
  scene.game.teams[0].canSubmit = false;
  await page.goto('/e/ui-smoke/game');
  await expect(
    page.getByRole('heading', { name: 'Misi UI 2', exact: true }),
  ).toBeVisible();
  await expect(page.locator('.mission-form')).toHaveCount(0);
  expect(scene.calls.filter((c) => c.name === 'game_command')).toHaveLength(0);
});
