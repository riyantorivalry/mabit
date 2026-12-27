import { test, expect } from '../../fixtures/scene';
test('QUIZ-001 @P0 saves first option, hides feedback and waits for explicit next', async ({
  page,
  scene,
}) => {
  await scene.authenticate();
  await page.goto('/e/ui-smoke/quiz');
  await page.getByRole('button', { name: /Tema UI/ }).click();
  await expect(
    page.getByRole('button', { name: 'Kirim jawaban', exact: true }),
  ).toBeDisabled();
  await page.getByRole('radio', { name: /Pilihan pertama/ }).check();
  await page
    .getByRole('button', { name: 'Kirim jawaban', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Lanjut', exact: true }),
  ).toBeVisible();
  const answer = scene.calls.find((c) => c.name === 'answer_quiz');
  expect(answer?.body.p_selected).toBe(0);
  expect(
    scene.calls.filter((c) => c.name === 'start_quiz_question'),
  ).toHaveLength(1);
  await expect(page.getByText('Jawaban benar', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Lanjut', exact: true }).click();
  await expect(
    page.getByText('Pertanyaan UI 12', { exact: true }),
  ).toBeVisible();
  expect(
    scene.calls.filter((c) => c.name === 'start_quiz_question'),
  ).toHaveLength(2);
});
test('QUIZ-002 @P0 expired server deadline survives reload', async ({
  page,
  scene,
}) => {
  await scene.authenticate();
  const q = scene.quiz.questions[0];
  q.attempt = {
    startedAt: new Date(Date.now() - 20000).toISOString(),
    expiresAt: new Date(Date.now() - 10000).toISOString(),
    expired: true,
  };
  await page.goto('/e/ui-smoke/quiz');
  await page.getByRole('button', { name: /Tema UI/ }).click();
  await expect(
    page.getByRole('button', { name: 'Lanjut', exact: true }),
  ).toBeVisible();
  expect(
    scene.calls.filter((c) => c.name === 'start_quiz_question'),
  ).toHaveLength(0);
  await page.reload();
  await page.getByRole('button', { name: /Tema UI/ }).click();
  await expect(
    page.getByRole('button', { name: 'Lanjut', exact: true }),
  ).toBeVisible();
  expect(
    scene.calls.filter((c) => c.name === 'start_quiz_question'),
  ).toHaveLength(0);
});
for (const reason of ['quiet', 'missions', 'closed']) {
  test(
    'QUIZ-block-' + reason + ' @P0 blocks starting questions',
    async ({ page, scene }) => {
      await scene.authenticate();
      scene.quiz.canPlay = false;
      scene.quiz.blockReason = reason;
      await page.goto('/e/ui-smoke/quiz');
      if (reason === 'missions' || reason === 'quiet') {
        await expect(
          page.getByRole('heading', { name: 'Fokus ke kegiatan dulu, yuk.' }),
        ).toBeVisible();
        await expect(page.getByRole('button', { name: /Tema UI/ })).toHaveCount(
          0,
        );
      } else {
        await page.getByRole('button', { name: /Tema UI/ }).click();
        await expect(
          page.getByRole('button', { name: 'Lanjut', exact: true }),
        ).toBeDisabled();
      }
      expect(
        scene.calls.filter((c) => c.name === 'start_quiz_question'),
      ).toHaveLength(0);
    },
  );
}
test('QUIZ-003 @P0 read-only review reveals explanation without permitting answers', async ({
  page,
  scene,
}) => {
  await scene.authenticate();
  scene.quiz.reviewOpen = true;
  scene.quiz.canPlay = false;
  scene.quiz.questions[0].correctIndex = 0;
  scene.quiz.questions[0].explanation = 'Pembahasan sintetis';
  await page.goto('/e/ui-smoke/quiz');
  await page.getByRole('button', { name: /Tema UI/ }).click();
  await expect(page.getByText('Pembahasan sintetis')).toBeVisible();
  await expect(page.getByRole('radio').first()).toBeDisabled();
  expect(scene.calls.filter((c) => c.name === 'answer_quiz')).toHaveLength(0);
});
test('REQ-001 empty required quiz shows an informative state', async ({
  page,
  scene,
}) => {
  await scene.authenticate();
  await page.goto('/e/ui-smoke/required-quiz');
  await expect(
    page.getByText(/Belum ada kuis wajib yang dibuka/),
  ).toBeVisible();
});
