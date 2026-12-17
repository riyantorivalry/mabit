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
let first: string, second: string;
it('enforces expiry before clock worker runs, closes public registration, and queues one closing push', async () => {
  await db.query(
    "update public.participants set status='checked_in' where id=$1",
    [p1],
  );
  await rpc(u1, 'start_quiz_question', [event, questions[0]]);
  await rpc(u1, 'set_push_subscription', [
    event,
    JSON.stringify({
      endpoint: 'https://fcm.googleapis.com/fcm/send/closing-test',
      keys: { p256dh: 'A'.repeat(87), auth: 'B'.repeat(22) },
    }),
    true,
  ]);
  await db.query(
    "update public.events set ends_at=now()-interval '1 second',quiz_ranking_state='hidden' where id=$1",
    [event],
  );
  try {
    const calls: [string, unknown[]][] = [
      ['start_quiz_question', [event, questions[1]]],
      ['answer_quiz', [event, questions[0], 0]],
      [
        'play_required_quiz',
        [event, crypto.randomUUID(), crypto.randomUUID(), 'start', null],
      ],
      ['add_acquaintance', [event, '{}']],
      ['manage_memory', [event, 'photo', '{}']],
    ];
    for (const [name, args] of calls)
      await expect(rpc(u1, name, args)).rejects.toThrow('EVENT_CLOSED');
    await expect(
      db.query('select public.staff_check_in($1,$2,$3,true)', [
        admin,
        event,
        'invalid',
      ]),
    ).rejects.toThrow('EVENT_CLOSED');
    const info = await rpc(u2, 'get_public_event', ['jejak-sahabat']);
    expect(info).toMatchObject({
      status: 'finished',
      registration_open: false,
    });
    const jobs = await db.query<{ id: string }>(
      "select id from public.push_jobs where event_id=$1 and participant_id=$2 and kind='event_finished'",
      [event, p1],
    );
    expect(jobs.rows).toHaveLength(1);
    await rpc(u2, 'get_public_event', ['jejak-sahabat']);
    expect(
      (
        await db.query(
          "select id from public.push_jobs where event_id=$1 and participant_id=$2 and kind='event_finished'",
          [event, p1],
        )
      ).rows,
    ).toHaveLength(1);
    await db.query('select public.claim_push_deliveries()');
    const delivery = (
      await db.query<{ id: string; token: string }>(
        'select id,token from public.push_deliveries where job_id=$1',
        [jobs.rows[0].id],
      )
    ).rows[0];
    const push = (
      await db.query<{ data: any }>('select public.resolve_push($1,$2) data', [
        delivery.id,
        delivery.token,
      ])
    ).rows[0].data;
    expect(push).toMatchObject({
      title: 'Acara sudah usai',
      path: '/e/jejak-sahabat/ticket',
    });
    await expect(
      db.query(
        "insert into public.participants(event_id,nickname) values($1,'Terlambat')",
        [event],
      ),
    ).rejects.toThrow('REGISTRATION_UNAVAILABLE');
  } finally {
    await db.query(
      "update public.events set status='live',registration_open=true,ends_at=null,auto_finished_at=null,quiz_ranking_state='live' where id=$1",
      [event],
    );
  }
});
const form = (slug: string) => ({
  slug,
  title: 'Mabit terjadwal ' + slug,
  description: 'Acara Pemuda MTA Depok DIY',
  location: 'Depok DIY',
  startsAt: new Date(Date.now() + 3600000).toISOString(),
  endsAt: new Date(Date.now() + 7200000).toISOString(),
  capacity: 100,
  registrationOpen: true,
});
it('restricts event creation to permanent admins', async () => {
  await expect(
    rpc(u1, 'manage_event', [
      null,
      0,
      JSON.stringify(form('peserta-tidak-boleh')),
    ]),
  ).rejects.toThrow('FORBIDDEN');
  await expect(rpc(u1, 'get_managed_events', [])).rejects.toThrow('FORBIDDEN');
});
it('creates multiple isolated events, assigns the creator admin, and seeds each bank', async () => {
  first = (
    await rpc(admin, 'manage_event', [
      null,
      0,
      JSON.stringify(form('mabit-pertama')),
    ])
  ).id;
  second = (
    await rpc(admin, 'manage_event', [
      null,
      0,
      JSON.stringify(form('mabit-kedua')),
    ])
  ).id;
  const list = await rpc(admin, 'get_managed_events', []);
  expect(list.canCreate).toBe(true);
  expect(
    list.events.filter((e: any) => [first, second].includes(e.id)),
  ).toHaveLength(2);
  expect(list.events.find((e: any) => e.id === first)).toMatchObject({
    slug: 'mabit-pertama',
    canEdit: true,
    version: 0,
  });
  expect(
    (await rpc(admin, 'get_quiz_snapshot', [second, true])).questions,
  ).toHaveLength(100);
});
it('validates schedule, stable registration links, duplicate slugs and optimistic versions', async () => {
  await expect(
    rpc(admin, 'manage_event', [
      null,
      0,
      JSON.stringify(form('mabit-pertama')),
    ]),
  ).rejects.toThrow('EVENT_SLUG_TAKEN');
  const p = form('mabit-pertama');
  await expect(
    rpc(admin, 'manage_event', [
      first,
      0,
      JSON.stringify({ ...p, endsAt: p.startsAt }),
    ]),
  ).rejects.toThrow('VALIDATION_ERROR');
  await expect(
    rpc(admin, 'manage_event', [
      first,
      0,
      JSON.stringify({ ...p, slug: 'ganti-link' }),
    ]),
  ).rejects.toThrow('EVENT_SLUG_FIXED');
  await rpc(admin, 'manage_event', [
    first,
    0,
    JSON.stringify({ ...p, title: 'Judul diperbarui' }),
  ]);
  await expect(
    rpc(admin, 'manage_event', [first, 0, JSON.stringify(p)]),
  ).rejects.toThrow('VERSION_CONFLICT');
});
it('blocks new game and registration at the exact deadline before the clock runs', async () => {
  await db.query(
    "update public.events set ends_at=now()-interval '1 second',quiz_ranking_state='hidden' where id=$1",
    [first],
  );
  const block = (
    await db.query<{ value: string }>(
      'select public.quiz_block_reason($1) value',
      [first],
    )
  ).rows[0].value;
  expect(block).toBe('closed');
  await expect(
    db.query(
      "insert into public.participants(event_id,nickname) values($1,'Peserta lewat waktu')",
      [first],
    ),
  ).rejects.toThrow('REGISTRATION_UNAVAILABLE');
  await expect(
    rpc(admin, 'game_command', [
      first,
      'prepare',
      crypto.randomUUID(),
      0,
      '{}',
    ]),
  ).rejects.toThrow('EVENT_CLOSED');
});
it('automatically finishes only due events without exposing ranking or changing other schedules', async () => {
  expect(
    (await db.query<{ n: number }>('select public.finish_due_events() n'))
      .rows[0].n,
  ).toBe(1);
  const list = await rpc(admin, 'get_managed_events', []);
  expect(list.events.find((e: any) => e.id === first)).toMatchObject({
    status: 'finished',
    registrationOpen: false,
  });
  expect(list.events.find((e: any) => e.id === second).status).toBe('live');
  expect(list.events.find((e: any) => e.id === event).status).toBe('live');
  expect(
    (
      await db.query<{ state: string }>(
        'select quiz_ranking_state state from public.events where id=$1',
        [first],
      )
    ).rows[0].state,
  ).toBe('hidden');
  expect(
    (await db.query<{ n: number }>('select public.finish_due_events() n'))
      .rows[0].n,
  ).toBe(0);
  await expect(
    rpc(admin, 'manage_event', [
      first,
      2,
      JSON.stringify(form('mabit-pertama')),
    ]),
  ).rejects.toThrow('EVENT_FINISHED');
  await expect(rpc(u1, 'finish_due_events', [])).rejects.toThrow(
    'permission denied',
  );
});
