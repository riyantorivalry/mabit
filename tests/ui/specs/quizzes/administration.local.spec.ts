import { test, expect } from '../../fixtures/local-event';
import {
  prepareAttendee,
  recoverAttendee,
} from '../../support/local-participant';
import { openQuizAdmin } from '../../support/quiz-admin';
import { loginStaff } from '../../pages/staff.page';
import { loadQuiz } from '../../../../src/features/quiz/api';
import { loadRequired } from '../../../../src/features/quiz/requiredApi';
import { checked } from '../../../../scripts/local-runtime.mjs';

test('QUIZLOCAL-001 @P0 bank publication and hiding persist; participant random order and deadline survive reload', async ({
  page,
  browser,
  event,
}) => {
  test.setTimeout(150000);
  const attendee = await prepareAttendee(event);
  const staff = event.runtime.client();
  checked(
    await staff.auth.signInWithPassword({
      email: event.email,
      password: event.password,
    }),
    'Quiz verifier',
  );
  const bank = () => loadQuiz(staff, event.id, true);
  const theme = (await bank()).themes[0];
  const context = await browser.newContext({ viewport: page.viewportSize()! });
  const admin = await context.newPage();
  try {
    await loginStaff(admin, event.slug, event);
    await openQuizAdmin(admin, 'Kuis pribadi', event.slug);
    await admin
      .getByRole('combobox', { name: 'Lihat tema', exact: true })
      .selectOption(theme.id);
    const form = admin.locator('form.quiz-editor').filter({
      has: admin.getByRole('textbox', { name: 'Pertanyaan', exact: true }),
    });
    const prompt = 'Pertanyaan sintetis khusus publikasi UI?';
    await form
      .getByRole('textbox', { name: 'Pertanyaan', exact: true })
      .fill(prompt);
    for (const [index, text] of ['Satu', 'Dua', 'Tiga', 'Empat'].entries())
      await form
        .getByLabel('Pilihan ' + String.fromCharCode(65 + index), {
          exact: true,
        })
        .fill(text);
    await form
      .getByLabel('Pembahasan', { exact: true })
      .fill('Pembahasan sintetis untuk otomasi.');
    await form
      .getByRole('button', { name: 'Simpan soal', exact: true })
      .click();
    await expect
      .poll(
        async () =>
          (await bank()).questions.find((q) => q.prompt === prompt)?.published,
      )
      .toBe(false);
    const draft = (await bank()).questions.find((q) => q.prompt === prompt)!;
    await recoverAttendee(page, event, attendee.recoveryCode);
    async function participantSnapshot() {
      const snapshot = page.waitForResponse(
        (r) =>
          r.url().endsWith('/rpc/get_quiz_snapshot') &&
          r.request().method() === 'POST',
      );
      await page.goto(`/e/${event.slug}/quiz`);
      return (await snapshot).json() as Promise<{
        questions: {
          id: string;
          options: string[];
          prompt: string;
          attempt: { startedAt: string; expiresAt: string } | null;
        }[];
      }>;
    }
    expect(
      (await participantSnapshot()).questions.map((q) => q.id),
    ).not.toContain(draft.id);
    const row = admin.locator('.quiz-bank article').filter({ hasText: prompt });
    await row.getByRole('button', { name: 'Ubah soal', exact: true }).click();
    await form.getByLabel('Tampilkan soal ke peserta').check();
    await form
      .getByLabel(/Rujukan ayat/)
      .fill('Rujukan sintetis https://example.test/kuis-ui');
    await form.getByLabel(/Saya sudah memastikan soal/).check();
    await form.getByLabel(/Saya sudah mengecek rujukan/).check();
    await form
      .getByRole('button', { name: 'Simpan soal', exact: true })
      .click();
    await expect
      .poll(
        async () =>
          (await bank()).questions.find((q) => q.id === draft.id)?.published,
      )
      .toBe(true);
    expect(
      (await participantSnapshot()).questions.find((q) => q.id === draft.id),
    ).toMatchObject({ prompt: '', options: [] });
    await row.getByRole('button', { name: 'Ubah soal', exact: true }).click();
    await form.getByLabel('Tampilkan soal ke peserta').uncheck();
    await form
      .getByRole('textbox', { name: 'Pertanyaan', exact: true })
      .fill(prompt + ' Diperbarui.');
    await form
      .getByRole('button', { name: 'Simpan soal', exact: true })
      .click();
    await expect
      .poll(
        async () =>
          (await bank()).questions.find((q) => q.id === draft.id)?.version,
      )
      .toBe(3);
    expect(
      (await bank()).questions.find((q) => q.id === draft.id)?.prompt,
    ).toBe(prompt + ' Diperbarui.');
    expect(
      (await participantSnapshot()).questions.map((q) => q.id),
    ).not.toContain(draft.id);

    const expectedBank = await bank();
    let starts = 0;
    page.on('request', (r) => {
      if (r.url().endsWith('/rpc/start_quiz_question') && r.method() === 'POST')
        starts++;
    });
    const opened = page.waitForResponse(
      (r) =>
        r.url().endsWith('/rpc/start_quiz_question') &&
        r.request().method() === 'POST',
    );
    await page
      .locator('.quiz-theme')
      .filter({
        has: page.getByRole('heading', { name: theme.title, exact: true }),
      })
      .click();
    const first = await (await opened).json();
    const active = first.questions.find(
      (q: { attempt: unknown }) => q.attempt,
    )!;
    const fresh = await participantSnapshot();
    expect(fresh.questions.map((q) => q.id)).toEqual(
      first.questions.map((q: { id: string }) => q.id),
    );
    expect(fresh.questions.find((q) => q.id === active.id)).toMatchObject({
      options: active.options,
      attempt: {
        startedAt: active.attempt.startedAt,
        expiresAt: active.attempt.expiresAt,
      },
    });
    await page
      .locator('.quiz-theme')
      .filter({
        has: page.getByRole('heading', { name: theme.title, exact: true }),
      })
      .click();
    await expect(page.locator('.quiz-question legend')).toHaveText(
      active.prompt,
    );
    expect(starts).toBe(1);
    const canonical = expectedBank.questions.find((q) => q.id === active.id)!;
    const selectedIndex = canonical.options.indexOf(active.options[0]);
    await page.getByRole('radio').first().check();
    await page
      .getByRole('button', { name: 'Kirim jawaban', exact: true })
      .click();
    await expect(
      page.getByRole('button', { name: 'Lanjut', exact: true }),
    ).toBeVisible();
    const answers = checked(
      await event.runtime.admin
        .from('quiz_answers')
        .select('question_id,selected_index,points')
        .eq('event_id', event.id)
        .eq('participant_id', attendee.participantId),
      'Persisted restored answer',
    );
    expect(answers).toHaveLength(1);
    expect(answers[0].question_id).toBe(active.id);
    expect(answers[0].selected_index).toBe(selectedIndex);
    expect(answers[0].points).toBe(
      selectedIndex === canonical.correctIndex ? 10 : 0,
    );
    expect(
      checked(
        await event.runtime.admin
          .from('score_transactions')
          .select('id')
          .eq('event_id', event.id),
        'Separate Lentera ledger',
      ),
    ).toHaveLength(0);
  } finally {
    await context.close();
  }
});

test('QUIZLOCAL-002 @P0 teacher exact/random assessment setup and concurrent closure preserve saved scores', async ({
  page,
  browser,
  event,
}) => {
  test.setTimeout(150000);
  const attendee = await prepareAttendee(event);
  const staff = event.runtime.client();
  checked(
    await staff.auth.signInWithPassword({
      email: event.email,
      password: event.password,
    }),
    'Assessment verifier',
  );
  const bank = await loadQuiz(staff, event.id, true);
  const theme = bank.themes[0];
  const questions = bank.questions
    .filter((q) => q.themeId === theme.id && q.published && q.source)
    .slice(0, 2);
  const snapshot = () => loadRequired(staff, event.id, true);
  const context = await browser.newContext({ viewport: page.viewportSize()! });
  const admin = await context.newPage();
  try {
    await loginStaff(admin, event.slug, event);
    await openQuizAdmin(admin, 'Kuis wajib', event.slug);
    await admin.getByLabel('Nama sesi kuis wajib').fill('Kajian tepat UI');
    await admin.getByLabel('Tema materi').selectOption(theme.id);
    for (const q of questions)
      await admin
        .locator('.required-bank-picker label')
        .filter({ hasText: q.prompt })
        .getByRole('checkbox')
        .check();
    await admin.getByRole('button', { name: 'Siapkan kuis wajib' }).click();
    await expect.poll(async () => (await snapshot()).quizzes.length).toBe(1);
    const exact = (await snapshot()).quizzes[0];
    expect(exact.state).toBe('draft');
    expect(exact.questions.map((q) => q.prompt).sort()).toEqual(
      questions.map((q) => q.prompt).sort(),
    );
    await recoverAttendee(page, event, attendee.recoveryCode);
    await page.goto(`/e/${event.slug}/required-quiz`);
    await expect(
      page.getByText(/Belum ada kuis wajib yang dibuka/),
    ).toBeVisible();

    await admin.getByLabel('Nama sesi kuis wajib').fill('Kajian acak UI');
    await admin.getByLabel('Cara memilih soal').selectOption('random');
    await admin.getByLabel('Jumlah soal untuk sesi ini').fill('1');
    await admin.getByRole('button', { name: 'Siapkan kuis wajib' }).click();
    await expect.poll(async () => (await snapshot()).quizzes.length).toBe(2);
    const random = (await snapshot()).quizzes.find(
      (q) => q.title === 'Kajian acak UI',
    )!;
    expect(random.questions).toHaveLength(1);
    expect(
      bank.questions.filter((q) => q.themeId === theme.id).map((q) => q.prompt),
    ).toContain(random.questions[0].prompt);
    const exactRow = admin
      .locator('.required-admin-session')
      .filter({ hasText: 'Kajian tepat UI' });
    await exactRow
      .getByRole('button', { name: 'Buka kuis', exact: true })
      .click();
    await expect(
      exactRow.getByRole('button', { name: 'Tutup kuis', exact: true }),
    ).toBeEnabled();
    await page.reload();
    await page.getByRole('button', { name: /Kajian tepat UI/ }).click();
    async function answerCurrent() {
      const card = page.locator('.quiz-question[data-timed="true"]');
      await expect(card).toBeVisible();
      const prompt = await card.locator('legend').innerText();
      const q = questions.find((q) => q.prompt === prompt)!;
      await card
        .locator('.quiz-option')
        .filter({
          has: page.getByText(q.options[q.correctIndex!], { exact: true }),
        })
        .getByRole('radio')
        .check();
      await card
        .getByRole('button', { name: 'Kirim jawaban', exact: true })
        .click();
    }
    await answerCurrent();
    await expect(
      page.getByRole('button', { name: /Kajian tepat UI/ }),
    ).toContainText('10/20');
    await page.getByRole('button', { name: 'Lanjut', exact: true }).click();
    let release!: () => void;
    let held = false;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route('**/rpc/play_required_quiz', async (route) => {
      if (route.request().postDataJSON()?.p_action === 'answer') {
        held = true;
        await gate;
      }
      await route.continue();
    });
    try {
      await answerCurrent();
      await expect.poll(() => held).toBe(true);
      await exactRow
        .getByRole('button', { name: 'Tutup kuis', exact: true })
        .click();
      await admin
        .getByRole('dialog')
        .getByRole('button', { name: 'Tutup pengiriman kuis', exact: true })
        .click();
      await expect
        .poll(
          async () =>
            (await snapshot()).quizzes.find((q) => q.id === exact.id)?.state,
        )
        .toBe('closed');
    } finally {
      release();
    }
    await expect(page.getByRole('alert')).toContainText(
      'belum dibuka atau sudah ditutup',
    );
    await expect(
      page.getByRole('button', { name: /Kajian tepat UI/ }),
    ).toContainText('10/20');
    await expect(page.locator('.quiz-question input:enabled')).toHaveCount(0);
    const result = (await snapshot()).quizzes
      .find((q) => q.id === exact.id)!
      .results.find((p) => p.participantId === attendee.participantId)!;
    expect(result).toMatchObject({ answered: 1, score: 10 });
    expect(
      checked(
        await event.runtime.admin
          .from('quiz_answers')
          .select('question_id')
          .eq('event_id', event.id),
        'Personal quiz separation',
      ),
    ).toHaveLength(0);
    expect(
      checked(
        await event.runtime.admin
          .from('score_transactions')
          .select('id')
          .eq('event_id', event.id),
        'Lentera separation',
      ),
    ).toHaveLength(0);
    await admin
      .locator('.required-admin-session')
      .filter({ hasText: 'Kajian acak UI' })
      .getByRole('button', { name: 'Buka kuis', exact: true })
      .click();
    await expect
      .poll(
        async () =>
          (await snapshot()).quizzes.find((q) => q.id === random.id)?.state,
      )
      .toBe('open');
  } finally {
    await context.close();
  }
});
