import { test, expect } from '../../fixtures/scene';
import { requiredParticipantScene } from '../../support/quiz-admin';

test('REQ-003 @P0 failed first-question start can retry without reloading the page', async ({
  page,
  scene,
}) => {
  requiredParticipantScene(scene);
  scene.failures.play_required_quiz = 'SERVER_ERROR';
  await scene.authenticate();
  await page.goto('/e/ui-smoke/required-quiz');
  await page.getByRole('button', { name: /Kajian UI/ }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  const retry = page.getByRole('button', { name: 'Lanjut', exact: true });
  await expect(retry).toBeVisible();
  await retry.click();
  await expect(page.getByRole('radio').first()).toBeEnabled();
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(
    scene.calls.filter((c) => c.name === 'play_required_quiz'),
  ).toHaveLength(2);
});

test('REQ-004 @P0 concurrent teacher closure rejects an in-flight answer without adding points', async ({
  page,
  scene,
}) => {
  requiredParticipantScene(scene);
  const original = scene.handlers.play_required_quiz;
  scene.handlers.play_required_quiz = (body) => {
    if (body.p_action === 'answer') {
      scene.required.quizzes[0].state = 'closed';
      scene.required.quizzes[0].canPlay = false;
      throw Error('ASSESSMENT_CLOSED');
    }
    return original(body);
  };
  await scene.authenticate();
  await page.goto('/e/ui-smoke/required-quiz');
  await page.getByRole('button', { name: /Kajian UI/ }).click();
  await page.getByRole('radio').first().check();
  await page
    .getByRole('button', { name: 'Kirim jawaban', exact: true })
    .click();
  await expect(page.getByRole('alert')).toContainText(
    'belum dibuka atau sudah ditutup',
  );
  await expect(page.getByRole('radio').first()).toBeDisabled();
  await expect(page.getByText('Panitia sudah menutup kuis ini.')).toBeVisible();
  await expect(page.getByRole('button', { name: /Kajian UI/ })).toContainText(
    '0/20',
  );
  expect(
    scene.calls.filter(
      (c) => c.name === 'play_required_quiz' && c.body.p_action === 'answer',
    ),
  ).toHaveLength(1);
});
