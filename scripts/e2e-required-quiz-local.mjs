import assert from 'node:assert/strict';
import { randomUUID, randomInt } from 'node:crypto';
import { writeFileSync, mkdirSync } from 'node:fs';
import { localRuntime, accounts, signIn, checked } from './local-runtime.mjs';
const runtime = localRuntime(),
  credentials = accounts(),
  admin = await signIn(runtime.client(), credentials.admin),
  stamp = Date.now(),
  slug = 'required-quiz-' + stamp;
const event = checked(
  await runtime.admin
    .from('events')
    .insert({
      slug,
      title: 'Simulasi kuis wajib MTA Depok DIY',
      description: 'Simulasi kuis pemahaman sesuai kajian.',
      status: 'live',
      registration_open: true,
      capacity: 20,
    })
    .select('id')
    .single(),
  'Event',
);
checked(
  await runtime.admin.from('event_staff').insert({
    event_id: event.id,
    auth_user_id: credentials.admin.userId,
    role: 'admin',
  }),
  'Admin event',
);
const rpc = async (client, name, args) =>
  checked(await client.rpc(name, args), name);
const bank = await rpc(admin, 'get_quiz_snapshot', {
  p_event: event.id,
  p_staff: true,
});
assert.equal(bank.questions.filter((q) => q.published).length, 100);
const theme = bank.themes.find((t) => t.title === 'Adab sehari-hari'),
  ids = bank.questions
    .filter((q) => q.themeId === theme.id && q.published)
    .slice(0, 3)
    .map((q) => q.id);
const session = await rpc(admin, 'manage_required_quiz', {
  p_event: event.id,
  p_action: 'create',
  p_id: null,
  p_version: 0,
  p_payload: {
    title: 'Sesudah kajian adab',
    themeId: theme.id,
    count: 3,
    questionIds: ids,
    note: 'Kuis pemahaman sesuai materi.',
  },
});
const random = await rpc(admin, 'manage_required_quiz', {
  p_event: event.id,
  p_action: 'create',
  p_id: null,
  p_version: 0,
  p_payload: {
    title: 'Tantangan adab seluruh bank',
    themeId: theme.id,
    count: 20,
  },
});
const snapshot = (client, staff = false) =>
  rpc(client, 'get_required_quiz_snapshot', {
    p_event: event.id,
    p_staff: staff,
  });
const people = [];
async function register(i) {
  const client = runtime.client();
  checked(await client.auth.signInAnonymously(), 'Anonymous participant');
  const receipt = checked(
    await client.functions.invoke('registration', {
      body: {
        operation: 'register',
        eventId: event.id,
        requestId: randomUUID(),
        privacyNoticeVersion: '2026-11-14',
        form: {
          fullName: 'Peserta Kuis Wajib ' + i,
          nickname: 'Peserta Wajib ' + i,
          phone: `0812${randomInt(10000000, 99999999)}`,
          origin: 'Depok DIY',
          isStudying: false,
          isWorking: false,
          studyMajor: null,
          institution: null,
          occupation: null,
          privacyAccepted: true,
          photoConsent: false,
        },
      },
    }),
    'Registration',
  );
  const p = { client, id: receipt.participantId };
  const locked = await client.rpc('get_required_quiz_snapshot', {
    p_event: event.id,
    p_staff: false,
  });
  assert(locked.error?.message.includes('CHECK_IN_REQUIRED'));
  checked(
    await admin.functions.invoke('check-in', {
      body: { eventId: event.id, ticket: receipt.recoveryCode, confirm: true },
    }),
    'Check-in sebelum kuis wajib',
  );
  people.push(p);
  return p;
}
const one = await register(1),
  two = await register(2);
assert.deepEqual((await snapshot(one.client)).quizzes, []);
await rpc(admin, 'manage_required_quiz', {
  p_event: event.id,
  p_action: 'open',
  p_id: session.id,
  p_version: 1,
  p_payload: {},
});
const staff = await snapshot(admin, true),
  tasks = staff.quizzes.find((s) => s.id === session.id).questions;
assert.equal(
  staff.quizzes.find((s) => s.id === random.id).questions.length,
  20,
);
for (const item of tasks) {
  const args = {
    p_event: event.id,
    p_quiz: session.id,
    p_item: item.id,
    p_action: 'start',
    p_selected: null,
  };
  const started = await rpc(one.client, 'play_required_quiz', args),
    shown = started.quizzes[0].questions.find((q) => q.id === item.id);
  assert.equal(shown.correctIndex, null);
  assert.equal(
    Date.parse(shown.attempt.expiresAt) - Date.parse(shown.attempt.startedAt),
    10000,
  );
  const selected = shown.options.indexOf(item.options[item.correctIndex]);
  const answerArgs = { ...args, p_action: 'answer', p_selected: selected };
  await rpc(one.client, 'play_required_quiz', answerArgs);
  await rpc(one.client, 'play_required_quiz', answerArgs);
}
const done = (await snapshot(one.client)).quizzes[0];
assert.equal(done.completed, 3);
assert.equal(done.score, 30);
assert(
  done.questions.every(
    (q) => q.answer.correct === null && q.explanation === null,
  ),
);
assert.equal(
  (
    await rpc(one.client, 'get_quiz_snapshot', {
      p_event: event.id,
      p_staff: false,
    })
  ).score,
  0,
);
const timeoutArgs = {
  p_event: event.id,
  p_quiz: session.id,
  p_item: tasks[0].id,
  p_action: 'start',
  p_selected: null,
};
const first = await rpc(two.client, 'play_required_quiz', timeoutArgs),
  deadline = first.quizzes[0].questions.find((q) => q.id === tasks[0].id)
    .attempt.expiresAt;
await new Promise((resolve) => setTimeout(resolve, 10300));
const timeout = await two.client.rpc('play_required_quiz', {
  ...timeoutArgs,
  p_action: 'answer',
  p_selected: 0,
});
assert(timeout.error?.message.includes('QUIZ_TIME_UP'));
const repeated = await rpc(two.client, 'play_required_quiz', timeoutArgs);
assert.equal(
  repeated.quizzes[0].questions.find((q) => q.id === tasks[0].id).attempt
    .expiresAt,
  deadline,
);
assert.equal(repeated.quizzes[0].completed, 1);
const late = await register(3);
assert.equal((await snapshot(late.client)).quizzes[0].completed, 0);
const results = (await snapshot(admin, true)).quizzes.find(
  (s) => s.id === session.id,
).results;
assert.equal(results.find((p) => p.participantId === one.id).score, 30);
assert.equal(results.length, 3);
mkdirSync('.local', { recursive: true });
writeFileSync(
  '.local/required-quiz-latest.json',
  JSON.stringify(
    {
      slug,
      eventId: event.id,
      sessionId: session.id,
      themeId: theme.id,
      checks: 'passed',
      completedAt: new Date().toISOString(),
    },
    null,
    2,
  ),
);
writeFileSync(
  '.local/required-quiz-session.json',
  JSON.stringify({
    session: (await late.client.auth.getSession()).data.session,
    participantId: late.id,
  }),
);
console.log(
  'PASS: bank 100 soal tanpa kuota tema, pemilihan soal kajian, sesi wajib, registrasi tanpa OTP, timer nyata 10 detik, retry aman, nilai terpisah, hasil panitia, dan peserta terlambat.',
);
