import { test, expect, id } from '../../fixtures/scene';
import { openQuizAdmin, quizAdminScene } from '../../support/quiz-admin';

test.beforeEach(async ({ scene }) => {
  quizAdminScene(scene);
  await scene.authenticate('staff');
});

test('QUIZADMIN-001 creates, publishes, edits and hides a bank question', async ({
  page,
  scene,
}) => {
  await openQuizAdmin(page, 'Kuis pribadi');
  const form = page.locator('.quiz-editor').filter({
    has: page.getByRole('textbox', { name: 'Pertanyaan', exact: true }),
  });
  await form
    .getByRole('textbox', { name: 'Pertanyaan', exact: true })
    .fill('Pertanyaan baru untuk UI?');
  for (const [index, text] of ['Satu', 'Dua', 'Tiga', 'Empat'].entries())
    await form
      .getByLabel('Pilihan ' + String.fromCharCode(65 + index), { exact: true })
      .fill(text);
  await form.getByLabel('Jawaban yang benar').selectOption('1');
  await form
    .getByLabel('Pembahasan', { exact: true })
    .fill('Pembahasan sintetis untuk UI.');
  await form.getByRole('button', { name: 'Simpan soal', exact: true }).click();
  const row = page
    .locator('.quiz-bank article')
    .filter({ hasText: 'Pertanyaan baru untuk UI?' });
  await expect(row).toContainText('Disembunyikan');
  await row.getByRole('button', { name: 'Ubah soal', exact: true }).click();
  await form.getByLabel('Tampilkan soal ke peserta').check();
  await form
    .getByLabel(/Rujukan ayat/)
    .fill('Rujukan sintetis https://example.test/soal');
  await form.getByLabel(/Saya sudah memastikan soal/).check();
  await form.getByLabel(/Saya sudah mengecek rujukan/).check();
  await form.getByRole('button', { name: 'Simpan soal', exact: true }).click();
  await expect(row).toContainText('Ditampilkan');
  await row.getByRole('button', { name: 'Ubah soal', exact: true }).click();
  await form
    .getByRole('textbox', { name: 'Pertanyaan', exact: true })
    .fill('Pertanyaan baru sudah diperbarui?');
  await form.getByLabel('Tampilkan soal ke peserta').uncheck();
  await form.getByRole('button', { name: 'Simpan soal', exact: true }).click();
  await expect(
    page
      .locator('.quiz-bank article')
      .filter({ hasText: 'Pertanyaan baru sudah diperbarui?' }),
  ).toContainText('Disembunyikan');
  const writes = scene.calls.filter((c) => c.name === 'manage_quiz');
  expect(
    writes.map((c) => [
      c.body.p_id,
      c.body.p_version,
      c.body.p_payload.published,
    ]),
  ).toEqual([
    [null, 0, false],
    [id(13), 1, true],
    [id(13), 2, false],
  ]);
  expect(writes[1].body.p_payload).toMatchObject({
    correctIndex: 1,
    themeFit: true,
    sourceChecked: true,
  });
});

test('QUIZADMIN-002 rejects duplicate options and requires publication source and review', async ({
  page,
  scene,
}) => {
  await openQuizAdmin(page, 'Kuis pribadi');
  await page
    .locator('.quiz-bank article')
    .first()
    .getByRole('button', { name: 'Ubah soal', exact: true })
    .click();
  const form = page.locator('.quiz-editor').filter({
    has: page.getByRole('textbox', { name: 'Pertanyaan', exact: true }),
  });
  await form
    .getByLabel('Pilihan B', { exact: true })
    .fill('  PILIHAN PERTAMA  ');
  await form.getByLabel(/Saya sudah memastikan soal/).check();
  await form.getByLabel(/Saya sudah mengecek rujukan/).check();
  await form.getByRole('button', { name: 'Simpan soal', exact: true }).click();
  await expect(form.getByRole('alert')).toHaveText(
    'Isi empat pilihan yang berbeda, ya.',
  );
  expect(scene.calls.filter((c) => c.name === 'manage_quiz')).toHaveLength(0);
  await form.getByLabel('Pilihan B', { exact: true }).fill('Pilihan kedua');
  await form.getByLabel(/Rujukan ayat/).fill('');
  await form.getByRole('button', { name: 'Simpan soal', exact: true }).click();
  expect(scene.calls.filter((c) => c.name === 'manage_quiz')).toHaveLength(0);
  await form
    .getByLabel(/Rujukan ayat/)
    .fill('Rujukan sintetis https://example.test/soal');
  await form.getByLabel(/Saya sudah mengecek rujukan/).uncheck();
  await form.getByRole('button', { name: 'Simpan soal', exact: true }).click();
  expect(scene.calls.filter((c) => c.name === 'manage_quiz')).toHaveLength(0);
});

test('QUIZADMIN-003 opened questions freeze their content while hiding remains available', async ({
  page,
  scene,
}) => {
  scene.quiz.questions[0].hasAnswers = true;
  await openQuizAdmin(page, 'Kuis pribadi');
  await page
    .locator('.quiz-bank article')
    .first()
    .getByRole('button', { name: 'Ubah soal', exact: true })
    .click();
  await expect(
    page.getByRole('textbox', { name: 'Pertanyaan', exact: true }),
  ).toBeDisabled();
  await expect(page.getByLabel('Jawaban yang benar')).toBeDisabled();
  await page.getByLabel('Tampilkan soal ke peserta').uncheck();
  await page.getByRole('button', { name: 'Simpan soal', exact: true }).click();
  await expect(page.locator('.quiz-bank article').first()).toContainText(
    'Disembunyikan',
  );
  expect(scene.calls.find((c) => c.name === 'manage_quiz')?.body).toMatchObject(
    {
      p_id: id(11),
      p_version: 1,
      p_payload: {
        prompt: 'Pertanyaan UI 11',
        correctIndex: 0,
        published: false,
      },
    },
  );
});

test('QUIZADMIN-004 fixed theme titles remain read-only while description and visibility can change', async ({
  page,
  scene,
}) => {
  await openQuizAdmin(page, 'Kuis pribadi');
  await page
    .locator('.quiz-admin-themes')
    .getByRole('button', { name: /Tema UI/ })
    .click();
  await expect(page.getByLabel('Nama tema', { exact: true })).toHaveAttribute(
    'readonly',
    '',
  );
  await page
    .getByLabel(/Cerita singkat tema/)
    .fill('Tema disimpan untuk sesi berikutnya.');
  await page.getByLabel('Tampilkan tema ke peserta').uncheck();
  await page.getByRole('button', { name: 'Simpan tema', exact: true }).click();
  await expect(page.locator('.quiz-admin-themes')).toContainText(
    'Disembunyikan',
  );
  expect(scene.calls.find((c) => c.name === 'manage_quiz')?.body).toMatchObject(
    {
      p_action: 'theme',
      p_id: id(10),
      p_version: 1,
      p_payload: { title: 'Tema UI', published: false },
    },
  );
});

test('REQADMIN-001 teacher selects exact questions, opens a draft and confirms closure', async ({
  page,
  scene,
}) => {
  await openQuizAdmin(page, 'Kuis wajib');
  await page.getByLabel('Nama sesi kuis wajib').fill('Kajian pilihan guru');
  await page.getByLabel('Tema materi').selectOption(id(10));
  await expect(
    page.getByRole('button', { name: 'Siapkan kuis wajib' }),
  ).toBeDisabled();
  await page.getByRole('checkbox', { name: /Pertanyaan UI 12/ }).check();
  await page.getByLabel(/Arahan peserta/).fill('Jawab sesuai kajian.');
  await page.getByRole('button', { name: 'Siapkan kuis wajib' }).click();
  const row = page
    .locator('.required-admin-session')
    .filter({ hasText: 'Kajian pilihan guru' });
  await expect(row).toContainText('Belum dibuka');
  expect(
    scene.calls.find((c) => c.name === 'manage_required_quiz')?.body.p_payload,
  ).toEqual({
    title: 'Kajian pilihan guru',
    note: 'Jawab sesuai kajian.',
    themeId: id(10),
    count: 1,
    questionIds: [id(12)],
  });
  await row.getByRole('button', { name: 'Buka kuis', exact: true }).click();
  await expect(row).toContainText('Sedang dibuka');
  await row.getByRole('button', { name: 'Tutup kuis', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Batal', exact: true })
    .click();
  expect(
    scene.calls.filter((c) => c.name === 'manage_required_quiz'),
  ).toHaveLength(2);
  await row.getByRole('button', { name: 'Tutup kuis', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Tutup pengiriman kuis', exact: true })
    .click();
  await expect(row).toContainText('Ditutup');
  expect(
    scene.calls
      .filter((c) => c.name === 'manage_required_quiz')
      .map((c) => [c.body.p_action, c.body.p_version]),
  ).toEqual([
    ['create', 0],
    ['open', 1],
    ['close', 2],
  ]);
});

test('REQADMIN-002 random selection enforces availability and preserves a failed draft for retry', async ({
  page,
  scene,
}) => {
  await openQuizAdmin(page, 'Kuis wajib');
  await page.getByLabel('Nama sesi kuis wajib').fill('Kajian acak');
  await page.getByLabel('Tema materi').selectOption(id(10));
  await page.getByLabel('Cara memilih soal').selectOption('random');
  await page.getByLabel('Jumlah soal untuk sesi ini').fill('3');
  await expect(
    page.getByRole('button', { name: 'Siapkan kuis wajib' }),
  ).toBeDisabled();
  await page.getByLabel('Jumlah soal untuk sesi ini').fill('2');
  scene.failures.manage_required_quiz = 'INSUFFICIENT_QUESTIONS';
  await page.getByRole('button', { name: 'Siapkan kuis wajib' }).click();
  await expect(page.getByRole('alert')).toContainText(
    'Jumlah soal melebihi bank soal',
  );
  await expect(page.getByLabel('Nama sesi kuis wajib')).toHaveValue(
    'Kajian acak',
  );
  await expect(page.getByLabel('Jumlah soal untuk sesi ini')).toHaveValue('2');
  await page.getByLabel('Jumlah soal untuk sesi ini').fill('1');
  await page.getByRole('button', { name: 'Siapkan kuis wajib' }).click();
  await expect(page.locator('.required-admin-session')).toContainText(
    'Kajian acak',
  );
  const payload = scene.calls
    .filter((c) => c.name === 'manage_required_quiz')
    .at(-1)!.body.p_payload;
  expect(payload).toMatchObject({
    title: 'Kajian acak',
    themeId: id(10),
    count: 1,
  });
  expect(payload).not.toHaveProperty('questionIds');
});

test('REQADMIN-003 final announcement disables new assessments and draft opening', async ({
  page,
  scene,
}) => {
  scene.required.reviewOpen = true;
  scene.required.quizzes = [
    {
      id: id(80),
      title: 'Kajian terkunci',
      note: '',
      themeId: id(10),
      state: 'draft',
      version: 1,
      openedAt: null,
      questionCount: 1,
      completed: 0,
      score: 0,
      canPlay: false,
      questions: [],
      results: [],
    },
  ];
  await openQuizAdmin(page, 'Kuis wajib');
  await expect(page.getByLabel('Nama sesi kuis wajib')).toBeDisabled();
  await expect(
    page.getByRole('button', { name: 'Siapkan kuis wajib' }),
  ).toBeDisabled();
  await expect(
    page.getByRole('button', { name: 'Buka kuis', exact: true }),
  ).toBeDisabled();
  expect(
    scene.calls.filter((c) => c.name === 'manage_required_quiz'),
  ).toHaveLength(0);
});
