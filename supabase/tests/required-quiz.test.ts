import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { beforeAll, afterAll, it, expect } from 'vitest';
let db: PGlite;
const event = 'd1c96752-6abe-45bb-8702-8d754ee3e815',
  admin = crypto.randomUUID(),
  u1 = crypto.randomUUID(),
  u2 = crypto.randomUUID();
let p1: string,
  p2: string,
  theme: string,
  session: string,
  randomSession: string,
  questions: string[],
  items: string[];
async function as<T>(user: string, fn: () => Promise<T>) {
  await db.exec(`set role authenticated;set "request.jwt.claim.sub"='${user}'`);
  try {
    return await fn();
  } finally {
    await db.exec('reset role');
  }
}
async function rpc<T = any>(user: string, name: string, args: unknown[]) {
  return as(
    user,
    async () =>
      (
        await db.query<{ data: T }>(
          `select public.${name}(${args.map((_, i) => '$' + (i + 1)).join(',')}) data`,
          args,
        )
      ).rows[0].data,
  );
}
const snap = (user = u1, staff = false) =>
  rpc(user, 'get_required_quiz_snapshot', [event, staff]);
const play = (
  user: string,
  item: string,
  action = 'start',
  selected: number | null = null,
  quiz = session,
) => rpc(user, 'play_required_quiz', [event, quiz, item, action, selected]);
const manage = (
  action: string,
  id: string | null,
  version: number,
  payload = {},
) =>
  rpc(admin, 'manage_required_quiz', [
    event,
    action,
    id,
    version,
    JSON.stringify(payload),
  ]);
beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key,email text,phone text,is_anonymous boolean not null default false,raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;`,
  );
  for (const file of readdirSync('supabase/migrations')
    .filter((f) => f.endsWith('.sql'))
    .sort())
    await db.exec(readFileSync('supabase/migrations/' + file, 'utf8'));
  await db.exec(readFileSync('supabase/seed.sql', 'utf8'));
  for (const user of [admin, u1, u2])
    await db.query(
      'insert into auth.users(id,email,is_anonymous) values($1,$2,$3)',
      [user, user + '@example.test', user !== admin],
    );
  await db.query(
    "insert into public.event_staff(event_id,auth_user_id,role) values($1,$2,'admin')",
    [event, admin],
  );
  for (const [user, name] of [
    [u1, 'Ahmad'],
    [u2, 'Budi'],
  ]) {
    const p = (
      await db.query<{ id: string }>(
        "insert into public.participants(event_id,nickname,status) values($1,$2,'checked_in') returning id",
        [event, name],
      )
    ).rows[0].id;
    if (user === u1) p1 = p;
    else p2 = p;
    await db.query('insert into public.participant_bindings values($1,$2,$3)', [
      p,
      event,
      user,
    ]);
  }
  theme = (
    await db.query<{ id: string }>(
      "select id from public.quiz_themes where event_id=$1 and seed_code='adab'",
      [event],
    )
  ).rows[0].id;
  questions = (
    await db.query<{ id: string }>(
      'select id from public.quiz_questions where event_id=$1 and theme_id=$2 and published order by id',
      [event, theme],
    )
  ).rows.map((q) => q.id);
}, 45000);
afterAll(async () => {
  await db.close();
});
it('has an extensible 100-question bank with no three-question ceiling per theme', async () => {
  const data = await rpc(admin, 'get_quiz_snapshot', [event, true]);
  expect(data.questions.filter((q: any) => q.published)).toHaveLength(100);
  expect(questions).toHaveLength(20);
  await db.query('select public.seed_event_quiz($1)', [event]);
  expect(
    (
      await db.query(
        'select 1 from public.quiz_questions where event_id=$1 and published',
        [event],
      )
    ).rows,
  ).toHaveLength(100);
  const extra = await rpc(admin, 'manage_quiz', [
    event,
    'question',
    null,
    0,
    JSON.stringify({
      themeId: theme,
      prompt: 'Tambahan soal adab sesuai rujukan?',
      options: ['Satu', 'Dua', 'Tiga', 'Empat'],
      correctIndex: 0,
      explanation: 'Draf soal tambahan.',
      source: '',
      published: false,
    }),
  ]);
  expect(extra.id).toBeTruthy();
});
it('allows only admins to prepare exact selected questions and hides drafts from participants', async () => {
  const payload = {
    title: 'Setelah kajian adab',
    themeId: theme,
    count: 3,
    questionIds: questions.slice(0, 3),
    note: 'Kerjakan setelah kajian selesai.',
  };
  await expect(
    rpc(u1, 'manage_required_quiz', [
      event,
      'create',
      null,
      0,
      JSON.stringify(payload),
    ]),
  ).rejects.toThrow('FORBIDDEN');
  await expect(
    manage('create', null, 0, {
      ...payload,
      questionIds: [questions[0], questions[0], questions[1]],
    }),
  ).rejects.toThrow('VALIDATION_ERROR');
  const wrong = (
    await db.query<{ id: string }>(
      'select id from public.quiz_questions where theme_id<>$1 and published limit 1',
      [theme],
    )
  ).rows[0].id;
  await expect(
    manage('create', null, 0, {
      ...payload,
      questionIds: [wrong, ...questions.slice(0, 2)],
    }),
  ).rejects.toThrow('INSUFFICIENT_QUESTIONS');
  session = (await manage('create', null, 0, payload)).id;
  expect((await snap()).quizzes).toEqual([]);
  const staff = await snap(admin, true),
    s = staff.quizzes.find((s: any) => s.id === session);
  expect(s.questions).toHaveLength(3);
  const copied = (
    await db.query<{ source_question_id: string }>(
      'select source_question_id from public.required_quiz_items where quiz_id=$1',
      [session],
    )
  ).rows.map((q) => q.source_question_id);
  expect(new Set(copied)).toEqual(new Set(payload.questionIds));
  items = s.questions.map((q: any) => q.id);
  await expect(manage('open', session, 99)).rejects.toThrow('VERSION_CONFLICT');
  await manage('open', session, 1);
});
it('can prepare the entire theme at once and keeps copied questions independent of later bank edits', async () => {
  randomSession = (
    await manage('create', null, 0, {
      title: 'Tantangan lengkap adab',
      themeId: theme,
      count: 20,
    })
  ).id;
  const saved = (
    await db.query<{ prompt: string; source_question_id: string }>(
      'select prompt,source_question_id from public.required_quiz_items where quiz_id=$1 limit 1',
      [randomSession],
    )
  ).rows[0];
  await db.query(
    "update public.quiz_questions set prompt='Perubahan sesudah kuis disiapkan' where id=$1",
    [saved.source_question_id],
  );
  expect(
    (await snap(admin, true)).quizzes.find((s: any) => s.id === randomSession)
      .questions,
  ).toHaveLength(20);
  expect(
    (
      await db.query<{ prompt: string }>(
        'select prompt from public.required_quiz_items where quiz_id=$1 and source_question_id=$2',
        [randomSession, saved.source_question_id],
      )
    ).rows[0].prompt,
  ).toBe(saved.prompt);
});
it('hides unstarted texts and answer keys, persists random layout, and prevents two simultaneous timers', async () => {
  const before = (await snap()).quizzes[0];
  expect(
    before.questions.every(
      (q: any) =>
        q.prompt === '' && q.options.length === 0 && q.correctIndex === null,
    ),
  ).toBe(true);
  const started = (await play(u1, items[0])).quizzes[0],
    q = started.questions.find((q: any) => q.id === items[0]);
  expect(q.prompt).toBeTruthy();
  expect(q.options).toHaveLength(4);
  expect(q.correctIndex).toBeNull();
  expect(q.explanation).toBeNull();
  expect(q.source).toBeNull();
  expect(
    Date.parse(q.attempt.expiresAt) - Date.parse(q.attempt.startedAt),
  ).toBe(10000);
  const again = (await play(u1, items[0])).quizzes[0].questions.find(
    (q: any) => q.id === items[0],
  );
  expect(again.options).toEqual(q.options);
  expect(again.attempt.expiresAt).toBe(q.attempt.expiresAt);
  await expect(play(u1, items[1])).rejects.toThrow('QUIZ_ATTEMPT_ACTIVE');
  await expect(
    rpc(u1, 'start_quiz_question', [event, questions[4]]),
  ).rejects.toThrow('QUIZ_ATTEMPT_ACTIVE');
  expect(
    (await snap(u2)).quizzes[0].questions.every((q: any) => q.prompt === ''),
  ).toBe(true);
});
it('scores canonical answers only once without adding points to trivia or Lentera', async () => {
  const truth = (
    await db.query<{ correct_index: number; option_order: number[] }>(
      'select i.correct_index,a.option_order from public.required_quiz_items i join public.required_quiz_attempts a on a.item_id=i.id join public.required_quiz_runs r on r.id=a.run_id where i.id=$1 and r.participant_id=$2',
      [items[0], p1],
    )
  ).rows[0];
  const choice = truth.option_order.indexOf(truth.correct_index),
    answer = await play(u1, items[0], 'answer', choice);
  expect(answer.quizzes[0].score).toBe(10);
  expect(answer.quizzes[0].completed).toBe(1);
  expect(
    answer.quizzes[0].questions.find((q: any) => q.id === items[0]).answer
      .correct,
  ).toBeNull();
  expect(
    (await play(u1, items[0], 'answer', (choice + 1) % 4)).quizzes[0].score,
  ).toBe(10);
  expect((await rpc(u1, 'get_quiz_snapshot', [event, false])).score).toBe(0);
  expect(
    (await db.query('select * from public.score_transactions')).rows,
  ).toHaveLength(0);
});
it('honors quiet mode and ordinary trivia timers in both directions', async () => {
  await db.query("update public.events set game_mode='quiet' where id=$1", [
    event,
  ]);
  await expect(play(u1, items[1])).rejects.toThrow('QUIZ_BLOCKED_QUIET');
  await db.query("update public.events set game_mode='active' where id=$1", [
    event,
  ]);
  await rpc(u2, 'start_quiz_question', [event, questions[5]]);
  await expect(play(u2, items[0])).rejects.toThrow('QUIZ_ATTEMPT_ACTIVE');
  await rpc(u2, 'answer_quiz', [event, questions[5], 0]);
});
it('does not reset expired questions and tracks answers separately from timeouts', async () => {
  await play(u1, items[1]);
  await db.query(
    "update public.required_quiz_attempts set expires_at=now()-interval '1 second' where item_id=$1",
    [items[1]],
  );
  const again = await play(u1, items[1]);
  expect(again.quizzes[0].completed).toBe(2);
  await expect(play(u1, items[1], 'answer', 0)).rejects.toThrow('QUIZ_TIME_UP');
  await play(u1, items[2]);
  const truth = (
    await db.query<{ correct_index: number; option_order: number[] }>(
      'select i.correct_index,a.option_order from public.required_quiz_items i join public.required_quiz_attempts a on a.item_id=i.id join public.required_quiz_runs r on r.id=a.run_id where i.id=$1 and r.participant_id=$2',
      [items[2], p1],
    )
  ).rows[0];
  expect(
    (
      await play(
        u1,
        items[2],
        'answer',
        truth.option_order.indexOf(truth.correct_index),
      )
    ).quizzes[0].completed,
  ).toBe(3);
  const row = (await snap(admin, true)).quizzes
    .find((s: any) => s.id === session)
    .results.find((p: any) => p.participantId === p1);
  expect(row).toMatchObject({ completed: 3, answered: 2, score: 20 });
});
it('includes late participants in open assignments and the admin completion list', async () => {
  const user = crypto.randomUUID();
  await db.query('insert into auth.users(id,is_anonymous) values($1,true)', [
    user,
  ]);
  const p = (
    await db.query<{ id: string }>(
      "insert into public.participants(event_id,nickname,status) values($1,'Peserta terlambat','checked_in') returning id",
      [event],
    )
  ).rows[0].id;
  await db.query('insert into public.participant_bindings values($1,$2,$3)', [
    p,
    event,
    user,
  ]);
  const late = (await snap(user)).quizzes[0];
  expect(late).toMatchObject({
    questionCount: 3,
    completed: 0,
    score: 0,
    canPlay: true,
  });
  expect(
    (await snap(admin, true)).quizzes
      .find((s: any) => s.id === session)
      .results.some((r: any) => r.participantId === p),
  ).toBe(true);
});
it('adds published questions beyond the initial twenty without changing existing mandatory work or scores', async () => {
  const before = await rpc(u1, 'get_quiz_snapshot', [event, false]);
  await rpc(admin, 'manage_quiz', [
    event,
    'question',
    null,
    0,
    JSON.stringify({
      themeId: theme,
      prompt:
        'Tangan mana yang Nabi ajarkan dipakai Umar bin Abi Salamah ketika makan?',
      options: [
        'Kanan',
        'Kiri saja',
        'Keduanya wajib sekaligus',
        'Tidak ada nasihat tentang tangan',
      ],
      correctIndex: 0,
      explanation:
        'Nasihat Nabi dalam riwayat ini mencakup makan dengan tangan kanan.',
      source: 'Sahih al-Bukhari 5376 - https://sunnah.com/bukhari:5376',
      published: true,
      themeFit: true,
      sourceChecked: true,
    }),
  ]);
  const after = await rpc(u1, 'get_quiz_snapshot', [event, false]);
  expect(after.questions.filter((q: any) => q.themeId === theme)).toHaveLength(
    21,
  );
  expect(after.score).toBe(before.score);
  expect((await snap()).quizzes[0]).toMatchObject({
    questionCount: 3,
    completed: 3,
    score: 20,
  });
});
it('closes sessions without fake completion, protects private tables, and delays feedback until the final reveal', async () => {
  await manage('close', session, 2);
  await expect(play(u2, items[0])).rejects.toThrow('ASSESSMENT_CLOSED');
  expect((await snap(u2)).quizzes[0].completed).toBe(0);
  for (const table of [
    'required_quizzes',
    'required_quiz_items',
    'required_quiz_runs',
    'required_quiz_attempts',
  ])
    await expect(
      as(u1, () => db.query(`select * from public.${table}`)),
    ).rejects.toThrow('permission denied');
  await expect(snap(u1, true)).rejects.toThrow('FORBIDDEN');
  await expect(
    rpc(u1, 'start_quiz_before_required', [event, questions[0]]),
  ).rejects.toThrow('permission denied');
  const quiz = await rpc(admin, 'get_quiz_snapshot', [event, true]);
  await rpc(admin, 'set_quiz_ranking', [event, 'hide', quiz.rankingVersion]);
  await rpc(admin, 'set_quiz_ranking', [
    event,
    'reveal',
    quiz.rankingVersion + 1,
  ]);
  const final = await snap();
  expect(final.reviewOpen).toBe(true);
  expect(
    final.quizzes[0].questions.every(
      (q: any) => q.correctIndex !== null && q.explanation && q.source,
    ),
  ).toBe(true);
  expect(final.quizzes[0].score).toBe(20);
  await expect(manage('open', randomSession, 1)).rejects.toThrow(
    'QUIZ_BLOCKED_FINAL',
  );
});
