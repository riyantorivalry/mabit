import { test, expect, id } from '../../fixtures/scene';
test('REQ-002 @P0 persisted required quiz waits for explicit next and retains its score', async ({
  page,
  scene,
}) => {
  await scene.authenticate();
  scene.required.quizzes = [
    {
      id: id(80),
      title: 'Kajian UI',
      note: 'Cek pemahaman',
      themeId: id(10),
      state: 'open',
      version: 1,
      openedAt: new Date().toISOString(),
      questionCount: 2,
      completed: 0,
      score: 0,
      canPlay: true,
      questions: structuredClone(scene.quiz.questions),
      results: [],
    },
  ];
  scene.handlers.play_required_quiz = (body) => {
    const quiz = scene.required.quizzes[0],
      q = quiz.questions.find((q) => q.id === body.p_item)!;
    if (body.p_action === 'start')
      q.attempt = {
        startedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 10000).toISOString(),
        expired: false,
      };
    else {
      q.answer = {
        selectedIndex: body.p_selected,
        correct: null,
        points: null,
      };
      quiz.completed++;
      quiz.score += 10;
    }
    return { ...scene.required, serverTime: new Date().toISOString() };
  };
  await page.goto('/e/ui-smoke/required-quiz');
  await page.getByRole('button', { name: /Kajian UI/ }).click();
  await page.getByRole('radio', { name: /Pilihan pertama/ }).check();
  await page
    .getByRole('button', { name: 'Kirim jawaban', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Lanjut', exact: true }),
  ).toBeVisible();
  expect(
    scene.calls.filter(
      (c) => c.name === 'play_required_quiz' && c.body.p_action === 'start',
    ),
  ).toHaveLength(1);
  await page.reload();
  await expect(
    page.getByRole('button', { name: 'Lanjut', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: /Kajian UI/ })).toContainText(
    '10/20',
  );
  expect(
    scene.calls.filter(
      (c) => c.name === 'play_required_quiz' && c.body.p_action === 'start',
    ),
  ).toHaveLength(1);
  await page.getByRole('button', { name: 'Lanjut', exact: true }).click();
  await expect(
    page.getByText('Pertanyaan UI 12', { exact: true }),
  ).toBeVisible();
});
