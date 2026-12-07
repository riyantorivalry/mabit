import assert from 'node:assert/strict';
import { randomInt, randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { localRuntime, checked, accounts, signIn } from './local-runtime.mjs';

const runtime = localRuntime(),
  credentials = accounts();
const admin = await signIn(runtime.client(), credentials.admin);
const display = await signIn(runtime.client(), credentials.display);
const slug = `quiz-e2e-${Date.now()}`;
const event = checked(
  await runtime.admin
    .from('events')
    .insert({
      slug,
      title: 'Simulasi Kuis Pribadi',
      description: 'Data sintetis uji kuis.',
      status: 'live',
      capacity: 20,
      registration_open: true,
    })
    .select('id')
    .single(),
  'Acara kuis',
);
for (const role of ['admin', 'display'])
  checked(
    await runtime.admin.from('event_staff').insert({
      event_id: event.id,
      auth_user_id: credentials[role].userId,
      role,
      active: true,
    }),
    'Akses kuis',
  );
const snapshot = (client, staff = false) =>
  client
    .rpc('get_quiz_snapshot', { p_event: event.id, p_staff: staff })
    .then((r) => checked(r, 'Snapshot kuis'));
const edit = (action, payload, id = null, version = 0) =>
  admin
    .rpc('manage_quiz', {
      p_event: event.id,
      p_action: action,
      p_id: id,
      p_version: version,
      p_payload: payload,
    })
    .then((r) => checked(r, 'Simpan ' + action));
const theme = (await snapshot(admin, true)).themes.find(
  (t) => t.title === 'Ukhuwah & kerja bareng',
);
const payload = {
  themeId: theme.id,
  prompt: 'Bagaimana Nabi mengajarkan menolong saudara yang berbuat zalim?',
  options: [
    'Mencegahnya berbuat zalim',
    'Membela semua tindakannya',
    'Menyembunyikan kesalahannya',
    'Membiarkannya terus berbuat zalim',
  ],
  correctIndex: 0,
  explanation: 'Mencegah kezalimannya merupakan pertolongan kepadanya.',
  source: 'Sahih al-Bukhari 2444 - https://sunnah.com/bukhari:2444',
  published: true,
  themeFit: true,
  sourceChecked: true,
};
const question = await edit('question', payload);
const participants = [];
const submittedChoices = [];
for (let i = 0; i < 2; i++) {
  const client = runtime.client();
  checked(await client.auth.signInAnonymously(), 'Sesi tanpa OTP');
  const receipt = await client.functions.invoke('registration', {
    body: {
      operation: 'register',
      eventId: event.id,
      requestId: randomUUID(),
      privacyNoticeVersion: '2026-11-14',
      form: {
        fullName: `Peserta Uji Kuis ${i + 1}`,
        nickname: `Teman Kuis ${i + 1}`,
        phone: `+62812${randomInt(10000000, 99999999)}`,
        origin: 'Data Uji Lokal',
        isStudying: false,
        isWorking: false,
        studyMajor: null,
        institution: null,
        occupation: null,
        privacyAccepted: true,
        photoConsent: false,
      },
    },
  });
  checked(receipt, 'Registrasi tanpa OTP');
  const locked = await client.rpc('get_quiz_snapshot', {
    p_event: event.id,
    p_staff: false,
  });
  assert(locked.error?.message.includes('CHECK_IN_REQUIRED'));
  checked(
    await admin.functions.invoke('check-in', {
      body: {
        eventId: event.id,
        ticket: receipt.data.recoveryCode,
        confirm: true,
      },
    }),
    'Check-in sebelum kuis',
  );
  participants.push(client);
  const initial = await snapshot(client);
  assert.equal(initial.themes.length, 5);
  assert.equal(initial.questions.length, 101);
  assert(
    initial.questions.every(
      (q) => q.correctIndex === null && q.explanation === null,
    ),
  );
  const q = initial.questions.find((q) => q.id === question.id);
  assert(q);
  assert.equal(q.prompt, '');
  assert.deepEqual(q.options, []);
  const started = checked(
    await client.rpc('start_quiz_question', {
      p_event: event.id,
      p_question: q.id,
    }),
    'Mulai soal 10 detik',
  );
  const attempt = started.questions.find((v) => v.id === q.id).attempt;
  assert.equal(
    Date.parse(attempt.expiresAt) - Date.parse(attempt.startedAt),
    10000,
  );
  const resumed = checked(
    await client.rpc('start_quiz_question', {
      p_event: event.id,
      p_question: q.id,
    }),
    'Lanjutkan soal',
  );
  assert.equal(
    resumed.questions.find((v) => v.id === q.id).attempt.expiresAt,
    attempt.expiresAt,
  );
  const shown = started.questions.find((v) => v.id === q.id);
  assert.deepEqual(
    resumed.questions.find((v) => v.id === q.id).options,
    shown.options,
  );
  const choice = shown.options.indexOf(payload.options[i]);
  submittedChoices.push(choice);
  checked(
    await client.rpc('answer_quiz', {
      p_event: event.id,
      p_question: q.id,
      p_selected: choice,
    }),
    'Jawab kuis',
  );
  checked(
    await client.rpc('answer_quiz', {
      p_event: event.id,
      p_question: q.id,
      p_selected: choice,
    }),
    'Ulang request jawaban',
  );
  const saved = await snapshot(client);
  assert.equal(saved.score, i === 0 ? 10 : 0);
  assert.equal(
    saved.questions.find((q) => q.id === question.id).correctIndex,
    null,
  );
  assert.equal(saved.reviewOpen, false);
  const savedAnswer = saved.questions.find((q) => q.id === question.id);
  assert.equal(savedAnswer.answer.correct, null);
  assert.equal(savedAnswer.answer.points, null);
  assert.equal(savedAnswer.explanation, null);
}
const tamper = await participants[0].rpc('answer_quiz', {
  p_event: event.id,
  p_question: question.id,
  p_selected: (submittedChoices[0] + 1) % 4,
});
assert(tamper.error?.message.includes('ALREADY_ANSWERED'));
const frozen = await admin.rpc('manage_quiz', {
  p_event: event.id,
  p_action: 'question',
  p_id: question.id,
  p_version: 1,
  p_payload: { ...payload, correctIndex: 1 },
});
assert(frozen.error?.message.includes('QUESTION_FROZEN'));
const leaked = await participants[0].from('quiz_questions').select('*');
assert(leaked.error);
const screen = checked(
  await display.rpc('get_display_snapshot', { p_event: event.id }),
  'Papan skor',
);
assert.equal(screen.quizLeaderboard.length, 1);
assert.equal(screen.quizLeaderboard[0].nickname, 'Teman Kuis 1');
assert.equal(screen.quizLeaderboard[0].score, 10);
assert.equal(screen.total, 0);
const before = await snapshot(admin, true),
  seeded = before.questions.find((q) => q.themeId !== theme.id);
const seededStarted = checked(
  await participants[0].rpc('start_quiz_question', {
    p_event: event.id,
    p_question: seeded.id,
  }),
  'Mulai soal tema awal',
);
checked(
  await participants[0].rpc('answer_quiz', {
    p_event: event.id,
    p_question: seeded.id,
    p_selected: seededStarted.questions
      .find((q) => q.id === seeded.id)
      .options.indexOf(seeded.options[seeded.correctIndex]),
  }),
  'Soal tema awal',
);
assert.equal((await snapshot(participants[0])).score, 20);
checked(
  await runtime.admin
    .from('events')
    .update({ game_mode: 'quiet' })
    .eq('id', event.id),
  'Mode hening',
);
assert.deepEqual(
  checked(
    await display.rpc('get_display_snapshot', { p_event: event.id }),
    'Layar hening',
  ).quizLeaderboard,
  [],
);
checked(
  await runtime.admin
    .from('events')
    .update({ game_mode: 'active' })
    .eq('id', event.id),
  'Lanjutkan acara',
);
const timed = before.questions.find(
  (q) => q.id !== seeded.id && q.themeId !== theme.id,
);
const begun = checked(
  await participants[0].rpc('start_quiz_question', {
    p_event: event.id,
    p_question: timed.id,
  }),
  'Mulai soal kedaluwarsa',
);
const deadline = begun.questions.find((q) => q.id === timed.id).attempt
  .expiresAt;
await new Promise((resolve) => setTimeout(resolve, 10300));
const late = await participants[0].rpc('answer_quiz', {
  p_event: event.id,
  p_question: timed.id,
  p_selected: timed.correctIndex,
});
assert(late.error?.message.includes('QUIZ_TIME_UP'));
const retry = checked(
  await participants[0].rpc('start_quiz_question', {
    p_event: event.id,
    p_question: timed.id,
  }),
  'Coba buka soal yang sudah lewat',
);
assert.equal(
  retry.questions.find((q) => q.id === timed.id).attempt.expiresAt,
  deadline,
);
assert.equal(retry.score, 20);
assert(
  retry.questions.every(
    (q) =>
      q.correctIndex === null && q.explanation === null && q.source === null,
  ),
);
let ranking = await snapshot(admin, true);
checked(
  await admin.rpc('set_quiz_ranking', {
    p_event: event.id,
    p_action: 'hide',
    p_version: ranking.rankingVersion,
  }),
  'Sembunyikan peringkat',
);
const hidden = checked(
  await display.rpc('get_display_snapshot', { p_event: event.id }),
  'Peringkat tersembunyi',
);
assert.equal(hidden.quizRankingState, 'hidden');
assert.deepEqual(hidden.quizLeaderboard, []);
const bypass = await display.rpc('quiz_leaderboard_before_final', {
  p_event: event.id,
});
assert(bypass.error);
ranking = await snapshot(admin, true);
checked(
  await admin.rpc('set_quiz_ranking', {
    p_event: event.id,
    p_action: 'reveal',
    p_version: ranking.rankingVersion,
  }),
  'Umumkan peringkat akhir',
);
const final = checked(
  await display.rpc('get_display_snapshot', { p_event: event.id }),
  'Peringkat akhir',
);
assert.equal(final.quizRankingState, 'revealed');
assert.equal(final.quizLeaderboard[0].score, 20);
assert.equal((await snapshot(participants[0])).blockReason, 'final');
const review = await snapshot(participants[0]);
assert.equal(review.reviewOpen, true);
const reviewed = review.questions.find((q) => q.id === question.id);
assert.equal(
  reviewed.options[reviewed.correctIndex],
  payload.options[payload.correctIndex],
);
assert.equal(reviewed.answer.selectedIndex, submittedChoices[0]);
assert.equal(reviewed.answer.correct, true);
assert.equal(reviewed.explanation, payload.explanation);
mkdirSync('.local', { recursive: true });
writeFileSync(
  '.local/quiz-e2e-latest.json',
  JSON.stringify(
    {
      slug,
      eventId: event.id,
      checks: 'passed',
      score: 20,
      completedAt: new Date().toISOString(),
    },
    null,
    2,
  ) + '\n',
);
console.log(
  'PASS: admin membuat soal dalam tema acara; dua peserta daftar tanpa OTP, kuis terkunci sebelum check-in, lalu bisa menjawab setelah check-in.',
);
console.log(
  'PASS: jawaban dinilai server, retry tidak menambah skor, kunci tersembunyi, soal terjawab terkunci.',
);
console.log(
  'PASS: skor kuis terpisah dari Lentera, peringkat proyektor benar, mode hening menyembunyikan peringkat.',
);
console.log(
  'PASS: timer server 10 detik, refresh tidak mengulang waktu, peringkat disembunyikan lalu diumumkan dan dikunci.',
);
console.log(
  'PASS: skor pribadi tetap terlihat; kunci, hasil per soal dan pembahasan baru dibuka setelah pengumuman akhir.',
);
