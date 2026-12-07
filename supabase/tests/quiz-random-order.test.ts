import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, afterAll, it, expect } from 'vitest';
import { quizSchema } from '../../src/features/quiz/api';

let db: PGlite;
const event = 'd1c96752-6abe-45bb-8702-8d754ee3e815';
const admin = crypto.randomUUID(),
  first = crypto.randomUUID(),
  second = crypto.randomUUID(),
  legacy = crypto.randomUUID();
let firstId: string,
  legacyId: string,
  questionId: string,
  legacyDeadline: string;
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
async function snapshot(actor = first, staff = false) {
  return as(actor, async () =>
    quizSchema.parse(
      (
        await db.query<{ data: unknown }>(
          'select public.get_quiz_snapshot($1,$2) data',
          [event, staff],
        )
      ).rows[0].data,
    ),
  );
}
const start = (actor = first, id = questionId) =>
  as(actor, () =>
    db.query('select public.start_quiz_question($1,$2)', [event, id]),
  );
const answer = (choice: number, actor = first, id = questionId) =>
  as(actor, () =>
    db.query('select public.answer_quiz($1,$2,$3)', [event, id, choice]),
  );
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
  ])
    await db.exec(readFileSync('supabase/migrations/' + file, 'utf8'));
  await db.exec(readFileSync('supabase/seed.sql', 'utf8'));
  for (const actor of [admin, first, second, legacy])
    await db.query('insert into auth.users values($1,$2)', [
      actor,
      actor + '@test.local',
    ]);
  await db.query(
    "insert into public.event_staff(event_id,auth_user_id,role) values($1,$2,'admin')",
    [event, admin],
  );
  for (const [actor, name] of [
    [first, 'Peserta Satu'],
    [second, 'Peserta Dua'],
    [legacy, 'Peserta Lama'],
  ]) {
    const id = (
      await db.query<{ id: string }>(
        'insert into public.participants(event_id,nickname) values($1,$2) returning id',
        [event, name],
      )
    ).rows[0].id;
    await db.query('insert into public.participant_bindings values($1,$2,$3)', [
      id,
      event,
      actor,
    ]);
    if (actor === first) firstId = id;
    if (actor === legacy) legacyId = id;
  }
  questionId = (await snapshot(admin, true)).questions[0].id;
  await start(legacy);
  legacyDeadline = (await snapshot(legacy)).questions.find(
    (q) => q.id === questionId,
  )!.attempt!.expiresAt;
  const oldQuestion = (await snapshot(admin, true)).questions.find(
    (q) => q.id !== questionId,
  )!;
  await db.query(
    'insert into public.quiz_answers(participant_id,event_id,question_id,selected_index,is_correct,points) values($1,$2,$3,$4,false,0)',
    [legacyId, event, oldQuestion.id, (oldQuestion.correctIndex! + 1) % 4],
  );
  await db.exec(
    readFileSync(
      'supabase/migrations/202611140008_quiz_random_order.sql',
      'utf8',
    ),
  );
  // Deliberately choose a non-identity arrangement to make grading tests exercise index translation.
  const correct = (await snapshot(admin, true)).questions.find(
    (q) => q.id === questionId,
  )!.correctIndex!;
  const seed = (
    await db.query<{ seed: string }>(
      `select candidate::text seed from (select md5(i::text)::uuid candidate from generate_series(1,100) i) s
 where array_position((select array_agg(j order by md5(candidate::text||':option:'||$1::text||':'||j::text),j) from generate_series(0,3) j),$2::integer)-1<>$2::integer limit 1`,
      [questionId, correct],
    )
  ).rows[0].seed;
  await db.query(
    'update public.quiz_participant_seeds set seed=$1 where participant_id=$2',
    [seed, firstId],
  );
}, 30000);
afterAll(async () => {
  await db.close();
});

it('keeps question order stable across refresh and changes to the participant auth binding', async () => {
  const before = (await snapshot()).questions.map((q) => q.id);
  expect((await snapshot()).questions.map((q) => q.id)).toEqual(before);
  const replacement = crypto.randomUUID();
  await db.query('insert into auth.users values($1,$2)', [
    replacement,
    'replacement@test.local',
  ]);
  await db.query(
    'update public.participant_bindings set auth_user_id=$1 where participant_id=$2',
    [replacement, firstId],
  );
  expect((await snapshot(replacement)).questions.map((q) => q.id)).toEqual(
    before,
  );
  await db.query(
    'update public.participant_bindings set auth_user_id=$1 where participant_id=$2',
    [first, firstId],
  );
});
it('assigns independent private layouts without exposing seeds, permutations, text or keys before starting', async () => {
  const one = await snapshot(),
    two = await snapshot(second);
  const seeds = (
    await db.query<{ seed: string }>(
      'select seed from public.quiz_participant_seeds where event_id=$1',
      [event],
    )
  ).rows.map((r) => r.seed);
  expect(new Set(seeds).size).toBe(3);
  expect(one.questions.map((q) => q.id)).not.toEqual(
    two.questions.map((q) => q.id),
  );
  expect(
    one.questions.every(
      (q) =>
        q.prompt === '' && q.options.length === 0 && q.correctIndex === null,
    ),
  ).toBe(true);
  expect(JSON.stringify(one)).not.toMatch(/option_order|permutation|seed/);
  await expect(
    as(first, () => db.query('select * from public.quiz_participant_seeds')),
  ).rejects.toThrow('permission denied');
});
it('shuffles only the participant choices, leaves the admin key canonical, and preserves the exact layout and deadline on resume', async () => {
  const adminBefore = (await snapshot(admin, true)).questions.find(
    (q) => q.id === questionId,
  )!;
  await start();
  const one = (await snapshot()).questions.find((q) => q.id === questionId)!;
  expect([...one.options].sort()).toEqual([...adminBefore.options].sort());
  expect(one.options).not.toEqual(adminBefore.options);
  expect(one.correctIndex).toBeNull();
  expect(one.explanation).toBeNull();
  await start();
  const resumed = (await snapshot()).questions.find(
    (q) => q.id === questionId,
  )!;
  expect(resumed.options).toEqual(one.options);
  expect(resumed.attempt).toEqual(one.attempt);
  expect(
    (await snapshot(admin, true)).questions.find((q) => q.id === questionId)!
      .options,
  ).toEqual(adminBefore.options);
});
it('grades a displayed choice against the canonical key and returns review indices in that same displayed order', async () => {
  const original = (await snapshot(admin, true)).questions.find(
    (q) => q.id === questionId,
  )!;
  const shown = (await snapshot()).questions.find((q) => q.id === questionId)!;
  const choice = shown.options.indexOf(
    original.options[original.correctIndex!],
  );
  expect(choice).not.toBe(original.correctIndex);
  await answer(choice);
  await answer(choice);
  const saved = (await snapshot()).questions.find((q) => q.id === questionId)!;
  expect(saved.answer).toEqual({
    selectedIndex: choice,
    correct: true,
    points: 10,
  });
  expect(saved.correctIndex).toBe(choice);
  expect(saved.options[saved.correctIndex!]).toBe(
    original.options[original.correctIndex!],
  );
  expect((await snapshot()).score).toBe(10);
  const stored = (
    await db.query<{ selected_index: number }>(
      'select selected_index from public.quiz_answers where participant_id=$1 and question_id=$2',
      [firstId, questionId],
    )
  ).rows[0];
  expect(stored.selected_index).toBe(original.correctIndex);
  await expect(answer((choice + 1) % 4)).rejects.toThrow('ALREADY_ANSWERED');
  await expect(
    as(first, () =>
      db.query('select public.answer_quiz_canonical($1,$2,0)', [
        event,
        questionId,
      ]),
    ),
  ).rejects.toThrow('permission denied');
});
it('keeps historical answers and attempts in their original option order during the migration', async () => {
  const canonical = (await snapshot(admin, true)).questions;
  const old = (await snapshot(legacy)).questions;
  const active = old.find((q) => q.id === questionId)!;
  expect(active.options).toEqual(
    canonical.find((q) => q.id === questionId)!.options,
  );
  expect(active.attempt!.expiresAt).toBe(legacyDeadline);
  const reviewed = old.find((q) => q.answer)!;
  expect(reviewed.options).toEqual(
    canonical.find((q) => q.id === reviewed.id)!.options,
  );
  expect(reviewed.options[reviewed.correctIndex!]).toBe(
    canonical.find((q) => q.id === reviewed.id)!.options[
      canonical.find((q) => q.id === reviewed.id)!.correctIndex!
    ],
  );
  expect(reviewed.answer!.correct).toBe(false);
  expect((await snapshot(legacy)).score).toBe(0);
});
it('grades a wrong displayed choice as zero and preserves its selected position in feedback', async () => {
  const id = (await snapshot(admin, true)).questions.find(
    (q) => q.id !== questionId,
  )!.id;
  await start(second, id);
  const original = (await snapshot(admin, true)).questions.find(
    (q) => q.id === id,
  )!;
  const shown = (await snapshot(second)).questions.find((q) => q.id === id)!;
  const correct = shown.options.indexOf(
    original.options[original.correctIndex!],
  );
  const selected = (correct + 1) % 4;
  await answer(selected, second, id);
  const result = (await snapshot(second)).questions.find((q) => q.id === id)!;
  expect(result.answer).toEqual({
    selectedIndex: selected,
    correct: false,
    points: 0,
  });
  expect(result.correctIndex).toBe(correct);
  expect((await snapshot(second)).score).toBe(0);
});
it('preserves timer, mission and final-result restrictions behind the shuffled-answer endpoint', async () => {
  await start(second);
  const shown = (await snapshot(second)).questions.find(
    (q) => q.id === questionId,
  )!;
  await db.query("update public.events set game_mode='quiet' where id=$1", [
    event,
  ]);
  await expect(answer(0, second)).rejects.toThrow('QUIZ_BLOCKED_QUIET');
  await db.query("update public.events set game_mode='active' where id=$1", [
    event,
  ]);
  await db.query(
    "update public.quiz_attempts set started_at=now()-interval '11 seconds',expires_at=now()-interval '1 second' where question_id=$1 and participant_id=(select participant_id from public.participant_bindings where auth_user_id=$2)",
    [questionId, second],
  );
  await expect(answer(0, second)).rejects.toThrow('QUIZ_TIME_UP');
  const expired = (await snapshot(second)).questions.find(
    (q) => q.id === questionId,
  )!;
  expect(expired.options).toEqual(shown.options);
  expect(expired.correctIndex).not.toBeNull();
  expect((await snapshot(second)).score).toBe(0);
});
