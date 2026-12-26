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
        "insert into public.participants(event_id,nickname,status) values($1,$2,'registered') returning id",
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
it('blocks every activity RPC before check-in and unlocks after check-in without a team', async () => {
  const calls: [string, unknown[]][] = [
    ['get_quiz_snapshot', [event, false]],
    ['start_quiz_question', [event, questions[0]]],
    ['answer_quiz', [event, questions[0], 0]],
    ['get_required_quiz_snapshot', [event, false]],
    [
      'play_required_quiz',
      [event, crypto.randomUUID(), crypto.randomUUID(), 'start', null],
    ],
    ['get_friend_snapshot', [event, false]],
    ['add_acquaintance', [event, '{}']],
    ['get_memory_snapshot', [event, false]],
    [
      'manage_memory',
      [
        event,
        'photo',
        JSON.stringify({
          kind: 'portrait',
          image: 'data:image/jpeg;base64,/9j/AA==',
        }),
      ],
    ],
  ];
  for (const [name, args] of calls)
    await expect(rpc(u2, name, args)).rejects.toThrow('CHECK_IN_REQUIRED');
  await expect(rpc(u2, 'get_quiz_snapshot', [event, true])).rejects.toThrow(
    'FORBIDDEN',
  );
  // Wrappers cannot be bypassed through their previous function names.
  await expect(
    rpc(u2, 'start_quiz_question_before_check_in', [event, questions[0]]),
  ).rejects.toThrow('permission denied');
  await expect(
    rpc(u2, 'manage_memory_before_check_in', [event, 'photo', '{}']),
  ).rejects.toThrow('permission denied');
  for (const name of [
    'get_quiz_snapshot',
    'get_required_quiz_snapshot',
    'get_friend_snapshot',
    'get_memory_snapshot',
  ]) {
    await expect(rpc(admin, name, [event, true])).resolves.toBeDefined();
  }
  await db.query(
    "update public.participants set status='checked_in',checked_in_at=now() where id=$1",
    [p2],
  );
  for (const name of [
    'get_quiz_snapshot',
    'get_required_quiz_snapshot',
    'get_friend_snapshot',
    'get_memory_snapshot',
  ]) {
    await expect(rpc(u2, name, [event, false])).resolves.toBeDefined();
  }
  await expect(
    rpc(u2, 'start_quiz_question', [event, questions[0]]),
  ).resolves.toBeDefined();
  await expect(
    rpc(u2, 'answer_quiz', [event, questions[0], 0]),
  ).resolves.toBeDefined();
  await expect(rpc(u2, 'manage_memory', calls[8][1])).resolves.toBeDefined();
  await db.query(
    "update public.participants set status='inactive' where id=$1",
    [p2],
  );
  await expect(
    rpc(u2, 'start_quiz_question', [event, questions[1]]),
  ).rejects.toThrow('CHECK_IN_REQUIRED');
});
it('provides cleanup tasks automatically and allows reflection corrections beyond three tries', async () => {
  await db.query(
    "update public.participants set status='checked_in',checked_in_at=now() where id=$1",
    [p1],
  );
  const team = (
    await db.query<{ id: string }>(
      "insert into public.teams(event_id,companion_name) values($1,'Salman Al-Farisi') returning id",
      [event],
    )
  ).rows[0].id;
  await db.query(
    'insert into public.team_members(event_id,team_id,participant_id,assigned_by) values($1,$2,$3,$4)',
    [event, team, p1, admin],
  );
  const game = () => rpc(admin, 'get_game_snapshot', [event, true]);
  async function cmd(
    action: string,
    payload: Record<string, unknown> = {},
    user = admin,
  ) {
    const g = await game(),
      a = g.assignments.find((a: any) => a.id === payload.assignmentId);
    return rpc(user, 'game_command', [
      event,
      action,
      crypto.randomUUID(),
      a ? a.version : g.gameVersion,
      JSON.stringify(payload),
    ]);
  }
  await cmd('prepare');
  await cmd('operator', {
    teamId: team,
    participantId: p1,
    note: 'Pengirim kelompok',
  });
  const extraTeam = (
    await db.query<{ id: string }>(
      "insert into public.teams(event_id,companion_name) values($1,'Bilal bin Rabah') returning id",
      [event],
    )
  ).rows[0].id;
  await cmd('launch');
  let g = await game();
  expect(g.tasks).toHaveLength(6);
  expect(new Set(g.tasks.map((t: any) => t.description)).size).toBe(6);
  expect(g.tasks.map((t: any) => t.description)).toEqual(
    expect.arrayContaining([
      'Bersih-bersih aula majlis + kamar mandi dalam aula.',
      'Kumpulkan dan buang sampah di area halaman samping ke tempat sampah yang ditentukan.',
      'Bersih-bersih area dapur.',
      'Bersih-bersih area depan asrama + tangga.',
      'Bersih-bersih toilet luar + bawah tangga.',
      'Bersih-bersih ruang tamu depan + ruang atas.',
    ]),
  );
  expect(g.missions.find((m: any) => m.code === 2)).toMatchObject({
    title: 'Tujuh Poin Ilmu',
    maxPoints: 40,
    rubric: [
      { key: 'action', label: 'Kelengkapan tujuh poin', max: 15 },
      { key: 'empathy', label: 'Kesesuaian dengan materi ustadz', max: 15 },
      { key: 'inclusion', label: 'Kejelasan rangkuman kelompok', max: 10 },
    ],
  });
  // Another group's assignment must not create duplicate tasks for the same areas.
  await db.query(
    'insert into public.mission_assignments(event_id,mission_id,team_id) values($1,$2,$3)',
    [event, g.missions.find((m: any) => m.activity === 'care').id, extraTeam],
  );
  expect((await game()).tasks).toHaveLength(6);
  const m1 = g.missions.find((m: any) => m.code === 1),
    m2 = g.missions.find((m: any) => m.code === 2);
  await cmd('open_session', {
    missionId: m1.id,
    minutes: 15,
    note: 'Sesi pertama',
  });
  await cmd('finish_session', { missionId: m1.id, note: 'Akhiri pertama' });
  await cmd('open_session', {
    missionId: m2.id,
    minutes: 15,
    note: 'Sesi kedua',
  });
  const assignment = g.assignments.find((a: any) => a.missionId === m2.id);
  for (let i = 0; i < 4; i++) {
    await cmd('start', { assignmentId: assignment.id }, u1);
    await cmd(
      'submit',
      {
        assignmentId: assignment.id,
        answer: {
          text: 'Catatan kelompok untuk materi kajian yang kami dengarkan bersama.',
        },
      },
      u1,
    );
    g = await game();
    const a = g.assignments.find((a: any) => a.id === assignment.id);
    await cmd('review', {
      assignmentId: a.id,
      submissionId: a.submissions.at(-1).id,
      decision: i === 3 ? 'approve' : 'revise',
      scores:
        i === 3
          ? Object.fromEntries(
              m2.rubric.map((item: any) => [item.key, item.max]),
            )
          : {},
      observed: true,
      assisted: false,
      note: i === 3 ? 'Sudah sesuai' : 'Jelaskan alasan dan pembagian peran.',
    });
  }
  expect(
    (await game()).assignments.find((a: any) => a.id === assignment.id),
  ).toMatchObject({ attempts: 4, state: 'completed' });
});
