import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, afterAll, it, expect } from 'vitest';
import { quizSchema } from '../../src/features/quiz/api';

let db: PGlite;
const event = 'd1c96752-6abe-45bb-8702-8d754ee3e815';
const admin = crypto.randomUUID(),
  first = crypto.randomUUID(),
  second = crypto.randomUUID();
let firstId: string,
  answeredId: string,
  expiredId: string,
  unopenedId: string,
  selected: number;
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
const start = (actor: string, id: string) =>
  as(actor, () =>
    db.query('select public.start_quiz_question($1,$2)', [event, id]),
  );
const answer = (actor: string, id: string, choice: number) =>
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
    '202611140008_quiz_random_order.sql',
  ])
    await db.exec(readFileSync('supabase/migrations/' + file, 'utf8'));
  await db.exec(readFileSync('supabase/seed.sql', 'utf8'));
  for (const actor of [admin, first, second])
    await db.query('insert into auth.users values($1,$2)', [
      actor,
      actor + '@example.test',
    ]);
  await db.query(
    "insert into public.event_staff(event_id,auth_user_id,role) values($1,$2,'admin')",
    [event, admin],
  );
  for (const [actor, nickname] of [
    [first, 'Teman Pertama'],
    [second, 'Teman Kedua'],
  ]) {
    const id = (
      await db.query<{ id: string }>(
        'insert into public.participants(event_id,nickname) values($1,$2) returning id',
        [event, nickname],
      )
    ).rows[0].id;
    if (actor === first) firstId = id;
    await db.query('insert into public.participant_bindings values($1,$2,$3)', [
      id,
      event,
      actor,
    ]);
  }
  const questions = (await snapshot(admin, true)).questions;
  [answeredId, expiredId, unopenedId] = questions.slice(0, 3).map((q) => q.id);
  await start(first, answeredId);
  const q = (await snapshot()).questions.find((q) => q.id === answeredId)!;
  selected = q.options.indexOf(
    questions[0].options[questions[0].correctIndex!],
  );
  await answer(first, answeredId, selected);
  await start(first, expiredId);
  await db.query(
    "update public.quiz_attempts set started_at=now()-interval '11 seconds',expires_at=now()-interval '1 second' where participant_id=$1 and question_id=$2",
    [firstId, expiredId],
  );
  // Apply over existing answers/expired attempts, not just an empty event.
  await db.exec(
    readFileSync(
      'supabase/migrations/202611140009_quiz_delayed_feedback.sql',
      'utf8',
    ),
  );
}, 30000);
afterAll(async () => {
  await db.close();
});

it('keeps personal total visible but seals keys, explanations, sources and per-question correctness for saved and expired questions', async () => {
  const data = await snapshot();
  expect(data.score).toBe(10);
  expect(data.reviewOpen).toBe(false);
  expect(
    data.questions.every(
      (q) =>
        q.correctIndex === null && q.explanation === null && q.source === null,
    ),
  ).toBe(true);
  expect(data.questions.find((q) => q.id === answeredId)!.answer).toEqual({
    selectedIndex: selected,
    correct: null,
    points: null,
  });
  expect(data.questions.find((q) => q.id === expiredId)!.attempt!.expired).toBe(
    true,
  );
  const unopened = data.questions.find((q) => q.id === unopenedId)!;
  expect(unopened.prompt).toBe('');
  expect(unopened.options).toEqual([]);
});
it('also seals start/retry responses and keeps admin editing access separate from participant access', async () => {
  const result = await start(second, answeredId);
  const data = quizSchema.parse(
    (result.rows[0] as { start_quiz_question: unknown }).start_quiz_question,
  );
  expect(
    data.questions.every(
      (q) => q.correctIndex === null && q.explanation === null,
    ),
  ).toBe(true);
  const original = (await snapshot(admin, true)).questions.find(
    (q) => q.id === answeredId,
  )!;
  const shown = data.questions.find((q) => q.id === answeredId)!;
  const chosen = shown.options.indexOf(
    original.options[original.correctIndex!],
  );
  await answer(second, answeredId, chosen);
  await answer(second, answeredId, chosen);
  const saved = await snapshot(second);
  expect(saved.score).toBe(10);
  expect(
    saved.questions.find((q) => q.id === answeredId)!.answer!.correct,
  ).toBeNull();
  await expect(snapshot(first, true)).rejects.toThrow('FORBIDDEN');
  await expect(
    as(first, () => db.query('select * from public.quiz_questions')),
  ).rejects.toThrow('permission denied');
  expect(
    (await snapshot(admin, true)).questions.every(
      (q) => q.correctIndex !== null && q.explanation !== null,
    ),
  ).toBe(true);
});
it('does not open feedback on a closed event or when rankings are merely hidden', async () => {
  await db.query("update public.events set status='finished' where id=$1", [
    event,
  ]);
  expect((await snapshot()).reviewOpen).toBe(false);
  expect(
    (await snapshot()).questions.find((q) => q.id === answeredId)!.correctIndex,
  ).toBeNull();
  await db.query("update public.events set status='live' where id=$1", [event]);
  await as(admin, () =>
    db.query("select public.set_quiz_ranking($1,'hide',0)", [event]),
  );
  const hidden = await snapshot();
  expect(hidden.rankingState).toBe('hidden');
  expect(hidden.reviewOpen).toBe(false);
  expect(hidden.score).toBe(10);
  expect(
    hidden.questions.every(
      (q) => q.correctIndex === null && q.explanation === null,
    ),
  ).toBe(true);
});
it('opens feedback for all published questions only at the global final announcement and preserves shuffled indices and earned points', async () => {
  await as(admin, () =>
    db.query("select public.set_quiz_ranking($1,'reveal',1)", [event]),
  );
  const final = await snapshot(),
    canonical = await snapshot(admin, true);
  expect(final.reviewOpen).toBe(true);
  expect(final.canPlay).toBe(false);
  expect(final.score).toBe(10);
  for (const q of final.questions) {
    const original = canonical.questions.find((x) => x.id === q.id)!;
    expect(q.options[q.correctIndex!]).toBe(
      original.options[original.correctIndex!],
    );
    expect(q.explanation).toBe(original.explanation);
    expect(q.source).toBe(original.source);
  }
  expect(final.questions.find((q) => q.id === answeredId)!.answer).toEqual({
    selectedIndex: selected,
    correct: true,
    points: 10,
  });
  expect(
    final.questions.find((q) => q.id === unopenedId)!.prompt.length,
  ).toBeGreaterThan(0);
  await answer(first, answeredId, selected);
  expect((await snapshot()).score).toBe(10);
  await expect(start(first, unopenedId)).rejects.toThrow('QUIZ_BLOCKED_FINAL');
});
