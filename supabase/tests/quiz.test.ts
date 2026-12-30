import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, afterAll, it, expect } from 'vitest';
import { quizSchema } from '../../src/features/quiz/api';
import { displaySchema } from '../../src/features/finale/api';

let db: PGlite;
const event = 'd1c96752-6abe-45bb-8702-8d754ee3e815',
  other = crypto.randomUUID();
const admin = crypto.randomUUID(),
  display = crypto.randomUUID(),
  user = crypto.randomUUID(),
  outsider = crypto.randomUUID(),
  facilitator = crypto.randomUUID();
let participant: string, theme: string, question: string;
async function as<T>(actor: string, fn: () => Promise<T>) {
  await db.exec(
    `set role authenticated;set "request.jwt.claim.sub"='${actor}'`,
  );
  try {
    return await fn();
  } finally {
    await db.exec('reset role');
  }
}
async function snapshot(actor = user, staff = false, scope = event) {
  return as(actor, async () =>
    quizSchema.parse(
      (
        await db.query<{ data: unknown }>(
          'select public.get_quiz_snapshot($1,$2) data',
          [scope, staff],
        )
      ).rows[0].data,
    ),
  );
}
const answer = (selected: number, actor = user, id = question, scope = event) =>
  as(actor, () =>
    db.query('select public.answer_quiz($1,$2,$3)', [scope, id, selected]),
  );
const start = (id = question, actor = user) =>
  as(actor, () =>
    db.query('select public.start_quiz_question($1,$2)', [event, id]),
  );
const manage = (
  action: string,
  id: string | null,
  version: number,
  payload: Record<string, unknown>,
  actor = admin,
  scope = event,
) =>
  as(actor, () =>
    db.query('select public.manage_quiz($1,$2,$3,$4,$5)', [
      scope,
      action,
      id,
      version,
      JSON.stringify(payload),
    ]),
  );
const body = (themeId = theme) => ({
  themeId,
  prompt: 'Saat berbeda pendapat, apa pilihanmu?',
  options: [
    'Dengarkan dengan sopan',
    'Potong pembicaraan',
    'Tinggalkan teman',
    'Naikkan suara',
  ],
  correctIndex: 0,
  explanation: 'Dengarkan dahulu agar saling memahami.',
  source: '',
  published: true,
});
async function board(actor = display) {
  return as(actor, async () =>
    displaySchema.parse(
      (
        await db.query<{ data: unknown }>(
          'select public.get_display_snapshot($1) data',
          [event],
        )
      ).rows[0].data,
    ),
  );
}
beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key,email text);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;`,
  );
  for (const file of [
    '202611140001_registration.sql',
    '202611140002_staff_dashboard.sql',
    '202611140003_missions.sql',
    '202611140004_finale_capsule.sql',
    '202611140005_participant_codes.sql',
    '202611140006_personal_quiz.sql',
    '202611140007_quiz_timer_and_final_ranking.sql',
    '202611140012_acquaintance_challenge.sql',
    '202612290053_projector_friend_ranking.sql',
  ])
    await db.exec(readFileSync('supabase/migrations/' + file, 'utf8'));
  await db.exec(readFileSync('supabase/seed.sql', 'utf8'));
  await db.query(
    "insert into public.events(id,slug,title,description,status,capacity) values($1,'other-quiz','Other','', 'live',20)",
    [other],
  );
  for (const id of [admin, display, user, outsider, facilitator])
    await db.query('insert into auth.users values($1,$2)', [
      id,
      id + '@example.test',
    ]);
  await db.query(
    "insert into public.event_staff(event_id,auth_user_id,role) values($1,$2,'admin'),($1,$3,'display'),($1,$4,'facilitator')",
    [event, admin, display, facilitator],
  );
  participant = (
    await db.query<{ id: string }>(
      "insert into public.participants(event_id,nickname) values($1,'Teman Kuis') returning id",
      [event],
    )
  ).rows[0].id;
  await db.query('insert into public.participant_bindings values($1,$2,$3)', [
    participant,
    event,
    user,
  ]);
  await manage('theme', null, 0, {
    title: 'Tema buatan admin',
    description: 'Coba bersama',
    published: true,
  });
  theme = (await snapshot(admin, true)).themes.find(
    (t) => t.title === 'Tema buatan admin',
  )!.id;
  await manage('question', null, 0, body());
  question = (await snapshot(admin, true)).questions.find(
    (q) => q.themeId === theme,
  )!.id;
}, 30000);
afterAll(async () => {
  await db.close();
});

it('seeds five relevant themes and fifteen questions in new events, with no leaked keys before answering', async () => {
  const data = await snapshot();
  expect(data.themes).toHaveLength(6);
  expect(data.questions).toHaveLength(16);
  expect(data.canPlay).toBe(true);
  expect(data.score).toBe(0);
  expect(
    data.questions.every(
      (q) =>
        q.correctIndex === null && q.explanation === null && q.source === null,
    ),
  ).toBe(true);
  expect(
    data.questions.every((q) => q.prompt === '' && q.options.length === 0),
  ).toBe(true);
  expect(
    (
      await db.query<{ n: number }>(
        'select count(*)::int n from public.quiz_questions where event_id=$1',
        [other],
      )
    ).rows[0].n,
  ).toBe(15);
});
it('protects answer keys and writes from direct reads, anonymous callers, display users and other events', async () => {
  await expect(
    as(user, () => db.query('select * from public.quiz_questions')),
  ).rejects.toThrow('permission denied');
  await expect(snapshot(outsider)).rejects.toThrow('REGISTRATION_REQUIRED');
  await expect(snapshot(display, true)).rejects.toThrow('FORBIDDEN');
  await expect(
    manage(
      'theme',
      null,
      0,
      { title: 'Not allowed', description: '', published: true },
      facilitator,
    ),
  ).rejects.toThrow('FORBIDDEN');
  await expect(answer(0, outsider)).rejects.toThrow('REGISTRATION_REQUIRED');
  await expect(answer(0, user, question, other)).rejects.toThrow(
    'REGISTRATION_REQUIRED',
  );
  await expect(
    manage('question', null, 0, body(), admin, other),
  ).rejects.toThrow('FORBIDDEN');
  await db.exec('set role anon');
  try {
    await expect(
      db.query('select public.get_quiz_snapshot($1,false)', [event]),
    ).rejects.toThrow('permission denied');
  } finally {
    await db.exec('reset role');
  }
});
it('scores on the server before check-in, exposes feedback only afterwards, and replays a retry without extra points', async () => {
  await expect(answer(4)).rejects.toThrow('VALIDATION_ERROR');
  await expect(answer(0)).rejects.toThrow('QUIZ_START_REQUIRED');
  await start();
  const first = (await snapshot()).questions.find((q) => q.id === question)!;
  expect(first.options).toHaveLength(4);
  expect(first.correctIndex).toBeNull();
  expect(
    Date.parse(first.attempt!.expiresAt) - Date.parse(first.attempt!.startedAt),
  ).toBe(10000);
  await start();
  expect(
    (await snapshot()).questions.find((q) => q.id === question)!.attempt!
      .expiresAt,
  ).toBe(first.attempt!.expiresAt);
  await expect(
    start((await snapshot()).questions.find((q) => q.id !== question)!.id),
  ).rejects.toThrow('QUIZ_ATTEMPT_ACTIVE');
  await answer(0);
  await answer(0);
  const data = await snapshot(),
    q = data.questions.find((q) => q.id === question)!;
  expect(q.answer).toEqual({ selectedIndex: 0, correct: true, points: 10 });
  expect(q.correctIndex).toBe(0);
  expect(q.explanation).toContain('Dengarkan');
  expect(data.score).toBe(10);
  await expect(answer(1)).rejects.toThrow('ALREADY_ANSWERED');
  expect((await snapshot()).score).toBe(10);
  expect(
    (
      await db.query<{ n: number }>(
        'select count(*)::int n from public.score_transactions',
      )
    ).rows[0].n,
  ).toBe(0);
});
it('gives zero for a wrong answer and prevents replacing it after learning the key', async () => {
  const q = (await snapshot()).questions.find((q) => q.id !== question)!;
  const key = (await snapshot(admin, true)).questions.find(
    (v) => v.id === q.id,
  )!.correctIndex!;
  await start(q.id);
  await answer((key + 1) % 4, user, q.id);
  expect(
    (await snapshot()).questions.find((v) => v.id === q.id)!.answer?.points,
  ).toBe(0);
  await expect(answer(key, user, q.id)).rejects.toThrow('ALREADY_ANSWERED');
});
it('hides draft themes and questions and rejects submissions to them', async () => {
  const t = (await snapshot(admin, true)).themes.find((t) => t.id === theme)!;
  await manage('theme', theme, t.version, {
    title: t.title,
    description: t.description,
    published: false,
  });
  expect((await snapshot()).questions.some((q) => q.id === question)).toBe(
    false,
  );
  await manage('question', null, 0, {
    ...body(),
    prompt: 'Soal tersembunyi untuk dicoba',
    published: false,
  });
  const hidden = (await snapshot(admin, true)).questions.find(
    (q) => q.prompt === 'Soal tersembunyi untuk dicoba',
  )!;
  await expect(answer(0, user, hidden.id)).rejects.toThrow(
    'QUESTION_UNAVAILABLE',
  );
  expect((await snapshot()).questions.some((q) => q.id === hidden.id)).toBe(
    false,
  );
  await manage('theme', theme, t.version + 1, {
    title: t.title,
    description: t.description,
    published: true,
  });
});
it('freezes scored content, allows hiding it, retains earned score and rejects stale admin edits', async () => {
  const q = (await snapshot(admin, true)).questions.find(
    (q) => q.id === question,
  )!;
  await expect(
    manage('question', question, q.version, { ...body(), correctIndex: 1 }),
  ).rejects.toThrow('QUESTION_FROZEN');
  await manage('question', question, q.version, {
    ...body(),
    published: false,
  });
  expect((await snapshot()).score).toBe(10);
  await expect(manage('question', question, q.version, body())).rejects.toThrow(
    'VERSION_CONFLICT',
  );
  await manage('question', question, q.version + 1, body());
});
it('validates distinct choices, an integer key and event ownership before accepting admin content', async () => {
  await expect(
    manage('question', null, 0, { ...body(), options: ['A', 'a ', 'C', 'D'] }),
  ).rejects.toThrow('VALIDATION_ERROR');
  await expect(
    manage('question', null, 0, { ...body(), correctIndex: 0.5 }),
  ).rejects.toThrow('VALIDATION_ERROR');
  const foreignTheme = (
    await db.query<{ id: string }>(
      'select id from public.quiz_themes where event_id=$1 limit 1',
      [other],
    )
  ).rows[0].id;
  await expect(manage('question', null, 0, body(foreignTheme))).rejects.toThrow(
    'FORBIDDEN',
  );
});
it('returns only the event top ten, ranks tied scores by time earned and shares only nicknames and scores', async () => {
  for (let i = 0; i < 12; i++) {
    const id = (
      await db.query<{ id: string }>(
        'insert into public.participants(event_id,nickname) values($1,$2) returning id',
        [event, 'Peserta ' + i],
      )
    ).rows[0].id;
    await db.query(
      'insert into public.quiz_answers(participant_id,event_id,question_id,selected_index,is_correct,points,submitted_at) values($1,$2,$3,0,true,10,$4)',
      [id, event, question, new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString()],
    );
  }
  const data = await board();
  expect(data.quizLeaderboard).toHaveLength(10);
  expect(data.quizLeaderboard[0]).toEqual({
    rank: 1,
    nickname: 'Peserta 0',
    score: 10,
    correct: 1,
  });
  expect(data.quizLeaderboard[9].nickname).toBe('Peserta 9');
  expect(JSON.stringify(data.quizLeaderboard)).not.toMatch(
    /participantId|phone|fullName|correctIndex|auth_user/,
  );
  await expect(board(user)).rejects.toThrow('FORBIDDEN');
  await db.query(
    `insert into public.acquaintances(event_id,participant_id,friend_id,origin,hobby,likes,dislikes)
     select $1, p.id, $2, 'Asal pribadi', 'Hobi pribadi', 'Suka pribadi', 'Tidak suka pribadi'
     from public.participants p where p.event_id=$1 and p.nickname like 'Peserta %'`,
    [event, participant],
  );
  const friends = (await board()).friendLeaderboard;
  expect(friends).toHaveLength(10);
  expect(friends?.[0]).toEqual({
    rank: 1,
    nickname: expect.stringMatching(/^Peserta /),
    count: 1,
  });
  expect(JSON.stringify(friends)).not.toContain('pribadi');
});
it('redacts the entire leaderboard and pauses personal quizzes during quiet mode', async () => {
  await db.query("update public.events set game_mode='quiet' where id=$1", [
    event,
  ]);
  expect((await board()).quizLeaderboard).toEqual([]);
  expect((await board()).friendLeaderboard).toEqual([]);
  expect((await snapshot()).canPlay).toBe(false);
  expect((await snapshot()).blockReason).toBe('quiet');
  await expect(start()).rejects.toThrow('QUIZ_BLOCKED_QUIET');
  await db.query("update public.events set game_mode='active' where id=$1", [
    event,
  ]);
});
it('expires a question after ten server seconds and prevents resetting its clock or editing it after opening', async () => {
  const q = (await snapshot()).questions.find((q) => !q.answer)!;
  await start(q.id);
  const adminQ = (await snapshot(admin, true)).questions.find(
    (v) => v.id === q.id,
  )!;
  await expect(
    manage('question', q.id, adminQ.version, {
      themeId: adminQ.themeId,
      prompt: 'Pertanyaan yang diubah',
      options: adminQ.options,
      correctIndex: adminQ.correctIndex,
      explanation: adminQ.explanation,
      source: adminQ.source,
      published: true,
    }),
  ).rejects.toThrow('QUESTION_FROZEN');
  await db.query(
    "update public.quiz_attempts set started_at=now()-interval '11 seconds',expires_at=now()-interval '1 second' where participant_id=$1 and question_id=$2",
    [participant, q.id],
  );
  await expect(answer(adminQ.correctIndex!, user, q.id)).rejects.toThrow(
    'QUIZ_TIME_UP',
  );
  const ended = (await snapshot()).questions.find((v) => v.id === q.id)!;
  expect(ended.attempt?.expired).toBe(true);
  expect(ended.correctIndex).toBe(adminQ.correctIndex);
  expect(ended.answer).toBeNull();
  await start(q.id);
  expect(
    (await snapshot()).questions.find((v) => v.id === q.id)!.attempt,
  ).toEqual(ended.attempt);
});
it('blocks the entire quiz from mission launch until every group assignment is completed', async () => {
  const q = (await snapshot()).questions.find(
    (q) => !q.answer && !q.attempt,
  )!.id;
  await start(q);
  const teamId = (
    await db.query<{ id: string }>(
      "insert into public.teams(event_id,companion_name) values($1,'Salman Al-Farisi') returning id",
      [event],
    )
  ).rows[0].id;
  await db.query(
    'insert into public.team_members(event_id,team_id,participant_id,assigned_by) values($1,$2,$3,$4)',
    [event, teamId, participant, admin],
  );
  await as(admin, () =>
    db.query("select public.game_command($1,'prepare',$2,0,'{}')", [
      event,
      crypto.randomUUID(),
    ]),
  );
  await as(admin, () =>
    db.query("select public.game_command($1,'launch',$2,1,'{}')", [
      event,
      crypto.randomUUID(),
    ]),
  );
  expect((await snapshot()).blockReason).toBe('missions');
  await expect(start(q)).rejects.toThrow('QUIZ_BLOCKED_MISSIONS');
  await expect(answer(0, user, q)).rejects.toThrow('QUIZ_BLOCKED_MISSIONS');
  await db.query(
    "update public.mission_assignments set state='completed' where event_id=$1",
    [event],
  );
  expect((await snapshot()).canPlay).toBe(true);
});
it('automatically hides rankings at the finale and keeps them inaccessible through public RPCs', async () => {
  await db.query(
    'insert into public.event_finales(event_id,puzzle_started_at) values($1,now())',
    [event],
  );
  expect((await snapshot(admin, true)).rankingState).toBe('hidden');
  expect((await board()).quizLeaderboard).toEqual([]);
  expect((await board()).quizRankingState).toBe('hidden');
  expect((await board()).friendLeaderboard).toEqual([]);
  await expect(
    as(user, () =>
      db.query("select public.set_quiz_ranking($1,'reveal',1)", [event]),
    ),
  ).rejects.toThrow('FORBIDDEN');
  await expect(
    as(display, () =>
      db.query('select public.quiz_leaderboard_before_final($1)', [event]),
    ),
  ).rejects.toThrow('permission denied');
  await expect(
    as(display, () =>
      db.query('select public.display_snapshot_before_quiz_final($1)', [event]),
    ),
  ).rejects.toThrow('permission denied');
});
it('reveals and freezes the final ranking atomically, closes quizzes and rejects stale or repeated publication', async () => {
  const state = await snapshot(admin, true);
  await expect(
    as(admin, () =>
      db.query("select public.set_quiz_ranking($1,'reveal',$2)", [
        event,
        state.rankingVersion - 1,
      ]),
    ),
  ).rejects.toThrow('VERSION_CONFLICT');
  await as(admin, () =>
    db.query("select public.set_quiz_ranking($1,'reveal',$2)", [
      event,
      state.rankingVersion,
    ]),
  );
  const final = await board();
  expect(final.quizRankingState).toBe('revealed');
  expect(final.quizLeaderboard).toHaveLength(10);
  expect(final.friendLeaderboard).toHaveLength(10);
  expect((await snapshot()).blockReason).toBe('final');
  await expect(start()).rejects.toThrow('QUIZ_BLOCKED_FINAL');
  await db.query(
    "update public.participants set status='inactive' where event_id=$1 and nickname='Peserta 0'",
    [event],
  );
  expect((await board()).quizLeaderboard).toEqual(final.quizLeaderboard);
  await db.query('delete from public.acquaintances where event_id=$1', [event]);
  expect((await board()).friendLeaderboard).toEqual(final.friendLeaderboard);
  await expect(
    as(admin, () =>
      db.query("select public.set_quiz_ranking($1,'hide',$2)", [
        event,
        state.rankingVersion + 1,
      ]),
    ),
  ).rejects.toThrow('QUIZ_FINAL');
});
it('blocks new answers in finished events but keeps feedback and retry recovery, and removes inactive participants from the board', async () => {
  const q = (await snapshot()).questions.find((q) => !q.answer)!;
  await db.query("update public.events set status='finished' where id=$1", [
    event,
  ]);
  expect((await snapshot()).canPlay).toBe(false);
  await expect(answer(0, user, q.id)).rejects.toThrow('QUIZ_BLOCKED_CLOSED');
  await answer(0);
  expect((await snapshot()).score).toBe(10);
  await db.query(
    "update public.participants set status='inactive' where event_id=$1 and nickname='Peserta 0'",
    [event],
  );
  expect((await board()).quizLeaderboard[0].nickname).toBe('Peserta 0'); // Published ranking remains frozen.
  await db.query(
    "update public.participants set status='inactive' where id=$1",
    [participant],
  );
  await expect(snapshot()).rejects.toThrow('REGISTRATION_REQUIRED');
});
