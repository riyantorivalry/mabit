import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { beforeAll, afterAll, it, expect } from 'vitest';
let db: PGlite;
const event = 'd1c96752-6abe-45bb-8702-8d754ee3e815',
  admin = crypto.randomUUID(),
  u1 = crypto.randomUUID(),
  u2 = crypto.randomUUID();
let p1: string, p2: string, theme: string, questions: string[];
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
it('binds subscriptions to participants and rejects private endpoints', async () => {
  const subscription = {
    endpoint: 'https://fcm.googleapis.com/fcm/send/test-device',
    keys: { p256dh: 'A'.repeat(87), auth: 'B'.repeat(22) },
  };
  await expect(
    rpc(u1, 'set_push_subscription', [
      event,
      JSON.stringify({
        ...subscription,
        endpoint: 'https://127.0.0.1/private',
      }),
      true,
    ]),
  ).rejects.toThrow('VALIDATION_ERROR');
  await rpc(u1, 'set_push_subscription', [
    event,
    JSON.stringify(subscription),
    true,
  ]);
  await expect(
    as(u1, () => db.query('select * from public.push_subscriptions')),
  ).rejects.toThrow('permission denied');
});
it('queues required-quiz opening once and suppresses stale closed sessions', async () => {
  const quiz = await manage('create', null, 0, {
    title: 'Kajian push',
    themeId: theme,
    count: 1,
  });
  await manage('open', quiz.id, 1);
  const jobs = (
    await db.query<{ data: any }>('select public.claim_push_deliveries() data')
  ).rows[0].data;
  expect(jobs).toHaveLength(1);
  const d = jobs[0];
  const resolve = async (token = d.token) =>
    (
      await db.query<{ data: any }>('select public.resolve_push($1,$2) data', [
        d.id,
        token,
      ])
    ).rows[0].data;
  expect((await resolve()).title).toContain('Kuis wajib');
  expect(await resolve(crypto.randomUUID())).toBeNull();
  await manage('close', quiz.id, 2);
  expect(await resolve()).toBeNull();
});
it('rechecks hidden ranking at delivery and invalidates old notices even after ranking is shown again', async () => {
  await db.query(
    'insert into public.quiz_answers(participant_id,event_id,question_id,selected_index,is_correct,points) values($1,$2,$3,0,true,10)',
    [p1, event, questions[0]],
  );
  const jobs = (
    await db.query<{ data: any }>('select public.claim_push_deliveries() data')
  ).rows[0].data;
  expect(jobs).toHaveLength(1);
  const d = jobs[0];
  const resolve = async () =>
    (
      await db.query<{ data: any }>('select public.resolve_push($1,$2) data', [
        d.id,
        d.token,
      ])
    ).rows[0].data;
  expect((await resolve()).title).toContain('10 besar');
  await db.query(
    "update public.events set quiz_ranking_state='hidden',quiz_ranking_version=quiz_ranking_version+1 where id=$1",
    [event],
  );
  expect(await resolve()).toBeNull();
  await db.query(
    'insert into public.quiz_answers(participant_id,event_id,question_id,selected_index,is_correct,points) values($1,$2,$3,0,true,10)',
    [p2, event, questions[0]],
  );
  expect(
    (
      await db.query(
        "select * from public.push_jobs where kind='rank' and participant_id=$1",
        [p2],
      )
    ).rows,
  ).toHaveLength(0);
  await db.query(
    "update public.events set quiz_ranking_state='live',quiz_ranking_version=quiz_ranking_version+1 where id=$1",
    [event],
  );
  expect(await resolve()).toBeNull();
  await expect(rpc(u1, 'resolve_push', [d.id, d.token])).rejects.toThrow(
    'permission denied',
  );
});
it('sends mission notices only to current group members and respects disabling push', async () => {
  const team = (
    await db.query<{ id: string }>(
      "insert into public.teams(event_id,companion_name) values($1,'Bilal bin Rabah') returning id",
      [event],
    )
  ).rows[0].id;
  await db.query(
    'insert into public.team_members(event_id,team_id,participant_id,assigned_by) values($1,$2,$3,$4)',
    [event, team, p1, admin],
  );
  const mission = (
    await db.query<{ id: string }>(
      "insert into public.missions(event_id,code,title,instructions,max_points) values($1,1,'Misi satu','Kenalan',30) returning id",
      [event],
    )
  ).rows[0].id;
  const assignment = (
    await db.query<{ id: string }>(
      'insert into public.mission_assignments(event_id,mission_id,team_id) values($1,$2,$3) returning id',
      [event, mission, team],
    )
  ).rows[0].id;
  await db.query(
    "update public.mission_assignments set state='available',opens_at=now(),closes_at=now()+interval '10 minutes' where id=$1",
    [assignment],
  );
  const jobs = (
    await db.query<{ data: any }>('select public.claim_push_deliveries() data')
  ).rows[0].data;
  expect(jobs).toHaveLength(1);
  const d = jobs[0];
  const resolve = async () =>
    (
      await db.query<{ data: any }>('select public.resolve_push($1,$2) data', [
        d.id,
        d.token,
      ])
    ).rows[0].data;
  expect((await resolve()).path).toContain('/game');
  await rpc(u1, 'set_push_subscription', [
    event,
    JSON.stringify({
      endpoint: 'https://fcm.googleapis.com/fcm/send/test-device',
    }),
    false,
  ]);
  expect(await resolve()).toBeNull();
});
