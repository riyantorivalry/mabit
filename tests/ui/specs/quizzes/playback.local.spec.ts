import { test, expect } from '../../fixtures/local-event';
import {
  prepareAttendee,
  recoverAttendee,
} from '../../support/local-participant';
import { loadQuiz, type QuizSnapshot } from '../../../../src/features/quiz/api';
import { checked } from '../../../../scripts/local-runtime.mjs';

test.use({ launchOptions: { slowMo: 300 } });

test('QUIZLOCAL-003 paced answers save within the real ten-second deadline at 300 ms action delay', async ({
  page,
  event,
}) => {
  test.setTimeout(180000);
  const attendee = await prepareAttendee(event);
  const staff = event.runtime.client();
  checked(
    await staff.auth.signInWithPassword({
      email: event.email,
      password: event.password,
    }),
    'Quiz playback login',
  );
  const bank = await loadQuiz(staff, event.id, true);
  const theme = bank.themes.find(
    (theme) =>
      theme.published &&
      bank.questions.filter((q) => q.themeId === theme.id && q.published)
        .length >= 3,
  )!;
  await recoverAttendee(page, event, attendee.recoveryCode);
  await page.goto(`/e/${event.slug}/quiz`);
  const [opened] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().endsWith('/rpc/start_quiz_question') &&
        response.request().method() === 'POST',
    ),
    page
      .locator('.quiz-theme')
      .filter({
        has: page.getByRole('heading', { name: theme.title, exact: true }),
      })
      .click(),
  ]);
  const snapshot = (await opened.json()) as QuizSnapshot;
  const attempt = snapshot.questions.find((q) => q.attempt)?.attempt;
  expect(attempt).toBeTruthy();
  expect(Date.parse(attempt!.expiresAt) - Date.parse(attempt!.startedAt)).toBe(
    10000,
  );
  for (let index = 0; index < 3; index++) {
    if (index)
      await page.getByRole('button', { name: 'Lanjut', exact: true }).click();
    const card = page.locator('.quiz-question[data-timed="true"]');
    await expect(card).toBeVisible();
    const prompt = await card.locator('legend').innerText();
    const question = bank.questions.find((q) => q.prompt === prompt)!;
    const option = question.options[question.correctIndex!];
    const [saved] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().endsWith('/rpc/answer_quiz') &&
          response.request().method() === 'POST',
      ),
      (async () => {
        await card
          .locator('.quiz-option')
          .filter({ has: page.getByText(option, { exact: true }) })
          .getByRole('radio')
          .check();
        await card
          .getByRole('button', { name: 'Kirim jawaban', exact: true })
          .click();
      })(),
    ]);
    expect(saved.ok()).toBe(true);
    await expect(page.locator('.quiz-score strong')).toHaveText(
      String((index + 1) * 10),
    );
  }
});
