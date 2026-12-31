import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { beforeAll, afterAll, it, expect } from 'vitest';
let db: PGlite;
const a = 'd1c96752-6abe-45bb-8702-8d754ee3e815',
  b = crypto.randomUUID(),
  draft = crypto.randomUUID(),
  admin = crypto.randomUUID(),
  user = crypto.randomUUID(),
  recovery = crypto.randomUUID();
let pa: string, pb: string;
async function rpc<T = any>(actor: string, name: string, args: unknown[]) {
  await db.exec(
    `set role authenticated;set "request.jwt.claim.sub"='${actor}'`,
  );
  try {
    return (
      await db.query<{ data: T }>(
        `select public.${name}(${args.map((_, i) => '$' + (i + 1)).join(',')}) data`,
        args,
      )
    ).rows[0].data;
  } finally {
    await db.exec('reset role');
  }
}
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
  for (const id of [admin, user, recovery])
    await db.query('insert into auth.users(id,is_anonymous) values($1,$2)', [
      id,
      id !== admin,
    ]);
  await db.query(
    "insert into public.events(id,slug,title,description,status,registration_open,capacity) values($1,'review-b','Review B','','live',true,100),($2,'review-draft','Private draft','Not public','draft',false,100)",
    [b, draft],
  );
  for (const event of [a, draft])
    await db.query(
      "insert into public.event_staff(event_id,auth_user_id,role) values($1,$2,'admin')",
      [event, admin],
    );
  for (const event of [a, b]) {
    const p = (
      await db.query<{ id: string }>(
        "insert into public.participants(event_id,nickname,status,checked_in_at) values($1,'Peserta Uji','checked_in',now()) returning id",
        [event],
      )
    ).rows[0].id;
    if (event === a) pa = p;
    else pb = p;
    await db.query('insert into public.participant_bindings values($1,$2,$3)', [
      p,
      event,
      user,
    ]);
    await db.query(
      "insert into public.participant_private values($1,$2,'Nama Uji','+6281234567890','Depok',false,null,null,false,null,'2026-11-14')",
      [p, event],
    );
    await db.query(
      "insert into public.memory_photos(event_id,kind,participant_id,caption,image) values($1,'portrait',$2,'Foto uji','data:image/jpeg;base64,/9j/AA==')",
      [event, p],
    );
  }
  await db.query(
    "insert into public.participant_tokens(participant_id,ticket_hash,recovery_hash,expires_at) values($1,'ticket-a','recovery-a',now()+interval '30 days')",
    [pa],
  );
}, 45000);
afterAll(async () => {
  await db.close();
});
it('R08 hides draft metadata but lets assigned staff manage it', async () => {
  expect(await rpc(user, 'get_public_event', ['review-draft'])).toBeNull();
  expect(await rpc(admin, 'get_staff_event', ['review-draft'])).toMatchObject({
    status: 'draft',
    title: 'Private draft',
  });
  expect(await rpc(user, 'get_staff_event', ['review-draft'])).toBeNull();
});
it('R07 keeps two events enabled on one endpoint and disables only the selected event', async () => {
  const sub = JSON.stringify({
    endpoint: 'https://fcm.googleapis.com/fcm/send/review-shared-device',
    keys: { p256dh: 'A'.repeat(87), auth: 'B'.repeat(22) },
  });
  for (const event of [a, b])
    await rpc(user, 'set_push_subscription', [event, sub, true]);
  expect(
    (
      await db.query(
        'select event_id from public.push_subscriptions where participant_id in($1,$2)',
        [pa, pb],
      )
    ).rows,
  ).toHaveLength(2);
  await rpc(user, 'set_push_subscription', [a, sub, false]);
  expect(
    (
      await db.query<{ active: boolean }>(
        'select active from public.push_subscriptions where event_id=$1',
        [b],
      )
    ).rows[0].active,
  ).toBe(true);
});
it('R05 rejects a code from another event before rotating or moving its binding', async () => {
  await expect(
    db.query('select public.recover_event_ticket($1,$2,$3,$4,$5,$6)', [
      recovery,
      b,
      pa,
      'new-ticket',
      'new-recovery',
      'recovery-a',
    ]),
  ).rejects.toThrow('RECOVERY_FAILED');
  expect(
    (
      await db.query<{ hash: string }>(
        'select recovery_hash hash from public.participant_tokens where participant_id=$1',
        [pa],
      )
    ).rows[0].hash,
  ).toBe('recovery-a');
});
it('R06 and R12 allow recovery and read-only memories after closure for someone who attended', async () => {
  await db.query(
    "update public.events set status='finished',registration_open=false,ends_at=now()-interval '1 hour' where id=$1",
    [a],
  );
  await db.query(
    "update public.participant_tokens set expires_at=now()-interval '1 day' where participant_id=$1",
    [pa],
  );
  await db.query(
    "insert into public.event_finales(event_id,capsule_unlocked_at,capsule_expires_at) values($1,now(),now()+interval '7 days')",
    [a],
  );
  await db.query('select public.recover_event_ticket($1,$2,$3,$4,$5,$6)', [
    recovery,
    a,
    pa,
    'new-ticket',
    'new-recovery',
    'recovery-a',
  ]);
  await db.query(
    "update public.participants set status='inactive' where id=$1",
    [pa],
  );
  expect(
    (await rpc(recovery, 'get_memory_snapshot', [a, false])).photos,
  ).toHaveLength(1);
  expect(await rpc(recovery, 'get_capsule_snapshot', [a])).toMatchObject({
    unlocked: true,
  });
  await expect(
    rpc(recovery, 'manage_memory', [a, 'photo', '{}']),
  ).rejects.toThrow('EVENT_CLOSED');
  expect((await rpc(user, 'get_quiz_snapshot', [b, false])).canPlay).toBe(true);
});
it('R14 enforces roster authorization, filtering, and a maximum of 20 rows', async () => {
  for (let i = 0; i < 24; i++) {
    const p = (
      await db.query<{ id: string }>(
        "insert into public.participants(event_id,nickname) values($1,'Peserta halaman') returning id",
        [b],
      )
    ).rows[0].id;
    await db.query(
      "insert into public.participant_private values($1,$2,'Peserta Halaman','+6281234567890','Depok',false,null,null,false,null,'2026-11-14',$3)",
      [p, b, i < 21 ? 'Cabang Depok' : i === 21 ? 'Cabang Mlati' : null],
    );
  }
  await expect(
    rpc(admin, 'get_staff_dashboard_page', [b, 0, '', 'all', 'all', false]),
  ).rejects.toThrow('FORBIDDEN');
  await db.query(
    "insert into public.event_staff(event_id,auth_user_id,role) values($1,$2,'admin')",
    [b, admin],
  );
  const first = await rpc(admin, 'get_staff_dashboard_page', [
    b,
    0,
    '',
    'all',
    'all',
    false,
  ]);
  const next = await rpc(admin, 'get_staff_dashboard_page', [
    b,
    1,
    '',
    'all',
    'all',
    false,
  ]);
  expect(first.participants).toHaveLength(20);
  expect(next.participants).toHaveLength(5);
  expect(first.stats.total).toBe(25);
  expect(
    new Set([...first.participants, ...next.participants].map((p) => p.id))
      .size,
  ).toBe(25);
  expect(first.branchOptions).toEqual(['Cabang Depok', 'Cabang Mlati']);
  const forBranch = (page: number, branch: string, status = 'all') =>
    rpc(admin, 'get_staff_dashboard_page', [
      b,
      page,
      '',
      status,
      'all',
      false,
      branch,
    ]);
  const depok = await forBranch(0, 'cabang depok');
  expect(depok.filteredTotal).toBe(21);
  expect(depok.participants).toHaveLength(20);
  expect((await forBranch(1, 'Cabang Depok')).participants).toHaveLength(1);
  expect((await forBranch(0, 'Cabang Mlati')).participants[0].branchName).toBe(
    'Cabang Mlati',
  );
  expect((await forBranch(0, '')).filteredTotal).toBe(3);
  expect(
    (await forBranch(0, '', 'checked_in')).participants.map((p) => p.id),
  ).toEqual([pb]);
  await expect(
    rpc(user, 'get_staff_dashboard_page', [b, 0, '', 'all', 'all', false, '']),
  ).rejects.toThrow('FORBIDDEN');
});
it('R04 allows approval after global closure but rejects impossible revision requests', async () => {
  const team = (
    await db.query<{ id: string }>(
      "insert into public.teams(event_id,companion_name) values($1,'Salman Al-Farisi') returning id",
      [b],
    )
  ).rows[0].id;
  await db.query(
    'insert into public.team_members(event_id,team_id,participant_id,assigned_by) values($1,$2,$3,$4)',
    [b, team, pb, admin],
  );
  const game = () => rpc(admin, 'get_game_snapshot', [b, true]);
  async function cmd(
    action: string,
    payload: Record<string, any> = {},
    actor = admin,
  ) {
    const g = await game();
    const a = g.assignments.find((a: any) => a.id === payload.assignmentId);
    return rpc(actor, 'game_command', [
      b,
      action,
      crypto.randomUUID(),
      a?.version ?? g.gameVersion,
      JSON.stringify(payload),
    ]);
  }
  await cmd('prepare');
  await cmd('operator', {
    teamId: team,
    participantId: pb,
    note: 'Pengirim uji',
  });
  await cmd('launch');
  let g = await game();
  const mission = g.missions.find((m: any) => m.code === 1),
    assignment = g.assignments.find((a: any) => a.missionId === mission.id);
  await cmd('open_session', {
    missionId: mission.id,
    minutes: 15,
    note: 'Buka sesi uji',
  });
  await cmd('start', { assignmentId: assignment.id }, user);
  await cmd(
    'submit',
    {
      assignmentId: assignment.id,
      answer: {
        similarities: ['Suka membaca', 'Suka diskusi', 'Ingin belajar'],
        members: [pb],
      },
    },
    user,
  );
  await cmd('finish_session', {
    missionId: mission.id,
    note: 'Akhiri sebelum dinilai',
  });
  // Reproduce the legacy dead-end and exercise the migration repair itself.
  await db.query(
    "update public.mission_assignments set state='revision_requested' where id=$1",
    [assignment.id],
  );
  await db.exec(
    readFileSync(
      'supabase/migrations/202612060034_closed_revision_review_queue.sql',
      'utf8',
    ),
  );
  expect(
    (await game()).assignments.find((a: any) => a.id === assignment.id).state,
  ).toBe('submitted');
  expect((await game()).total).toBe(0);
  g = await game();
  const pending = g.assignments.find((a: any) => a.id === assignment.id);
  const review = {
    assignmentId: assignment.id,
    submissionId: pending.submissions.at(-1).id,
    decision: 'revise',
    scores: {},
    note: 'Permintaan mustahil',
    observed: true,
    assisted: false,
  };
  await expect(cmd('review', review)).rejects.toThrow('SESSION_REVIEW_CLOSED');
  await cmd('review', { ...review, decision: 'approve', note: '' });
  expect(
    (await game()).assignments.find((a: any) => a.id === assignment.id).state,
  ).toBe('completed');
});
it('R15 purges only overdue event data and preserves identities used by another event', async () => {
  await expect(
    db.query('select public.purge_expired_event($1)', [b]),
  ).rejects.toThrow('RETENTION_NOT_DUE');
  await db.query(
    "update public.events set ends_at=now()-interval '91 days' where id=$1",
    [a],
  );
  await expect(rpc(user, 'purge_expired_event', [a])).rejects.toThrow(
    'permission denied',
  );
  await db.query('select public.purge_expired_event($1)', [a]);
  for (const table of [
    'participants',
    'participant_private',
    'memory_photos',
    'participant_bindings',
    'quiz_answers',
    'acquaintances',
    'push_subscriptions',
  ])
    expect(
      (await db.query(`select * from public.${table} where event_id=$1`, [a]))
        .rows,
    ).toHaveLength(0);
  expect(
    (await db.query('select id from auth.users where id=$1', [user])).rows,
  ).toHaveLength(1);
  expect(
    (await rpc(user, 'get_memory_snapshot', [b, false])).photos,
  ).toHaveLength(1);
  expect(
    (
      await db.query('select * from public.retention_runs where event_id=$1', [
        a,
      ])
    ).rows,
  ).toHaveLength(1);
  expect(
    (
      await db.query<{ data: any }>(
        'select public.purge_expired_event($1) data',
        [a],
      )
    ).rows[0].data,
  ).toMatchObject({ alreadyPurged: true });
  await db.query(
    "insert into public.rate_limits values('expired-review-test',now()-interval '3 days',1)",
  );
  await db.query('select public.purge_due_events()');
  expect(
    (
      await db.query(
        "select * from public.rate_limits where bucket='expired-review-test'",
      )
    ).rows,
  ).toHaveLength(0);
});
