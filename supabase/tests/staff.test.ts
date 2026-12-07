import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, afterAll, it, expect } from 'vitest';
let db: PGlite;
const event = 'd1c96752-6abe-45bb-8702-8d754ee3e815',
  otherEvent = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const admin = '11111111-1111-4111-8111-111111111111',
  outsider = '22222222-2222-4222-8222-222222222222';
let ids: string[] = [];
const companions = [
  'Abu Bakar Ash-Shiddiq',
  'Umar bin Khattab',
  'Utsman bin Affan',
  'Ali bin Abi Thalib',
  'Bilal bin Rabah',
  'Salman Al-Farisi',
];
async function asUser<T>(id: string, fn: () => Promise<T>) {
  await db.exec(`set role authenticated;set "request.jwt.claim.sub"='${id}'`);
  try {
    return await fn();
  } finally {
    await db.exec('reset role');
  }
}
async function version() {
  return (
    await db.query<{ roster_version: number }>(
      'select roster_version from public.events where id=$1',
      [event],
    )
  ).rows[0].roster_version;
}
async function manage(
  action: string,
  payload: Record<string, unknown> = {},
  v?: number,
) {
  const ver = v ?? (await version());
  return asUser(admin, () =>
    db.query('select public.manage_teams($1,$2,$3,$4)', [
      event,
      action,
      ver,
      JSON.stringify({ reason: 'Test penempatan', ...payload }),
    ]),
  );
}
async function snapshot() {
  return asUser(
    admin,
    async () =>
      (
        await db.query<{
          data: {
            participants: { id: string; teamId: string | null }[];
            teams: { id: string; count: number; capacity: number }[];
            rosterVersion: number;
          };
        }>('select public.get_staff_dashboard($1) data', [event])
      ).rows[0].data,
  );
}
async function check(
  ticket: string,
  confirm: boolean,
  actor = admin,
  scope = event,
) {
  return (
    await db.query<{
      data: {
        status: string;
        alreadyCheckedIn: boolean;
        fullName: string;
        teamName: string | null;
      };
    }>('select public.staff_check_in($1,$2,$3,$4) data', [
      actor,
      scope,
      ticket,
      confirm,
    ])
  ).rows[0].data;
}
beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;`,
  );
  for (const file of [
    '202611140001_registration.sql',
    '202611140002_staff_dashboard.sql',
    '202611140005_participant_codes.sql',
  ])
    await db.exec(readFileSync('supabase/migrations/' + file, 'utf8'));
  await db.exec(readFileSync('supabase/seed.sql', 'utf8'));
  await db.query('insert into auth.users values($1),($2)', [admin, outsider]);
  await db.query(
    'insert into public.event_staff(event_id,auth_user_id) values($1,$2)',
    [event, admin],
  );
  await db.query(
    "insert into public.events(id,slug,title,description,capacity,status) values($1,'other','Other','Other',100,'live')",
    [otherEvent],
  );
  // Fixtures bypass registration only to exercise roster operations with more participants.
  for (let i = 0; i < 13; i++) {
    const { rows } = await db.query<{ id: string }>(
      'insert into public.participants(event_id,nickname) values($1,$2) returning id',
      [event, 'Peserta ' + i],
    );
    const id = rows[0].id;
    ids.push(id);
    await db.query(
      'insert into public.participant_private values($1,$2,$3,$4,$5,false,null,null,false,null,$6)',
      [
        id,
        event,
        'Nama Lengkap ' + i,
        '+62812345678' + String(i).padStart(2, '0'),
        'Bekasi',
        '2026-11-14',
      ],
    );
    await db.query(
      "insert into public.participant_tokens values($1,$2,$3,now()+interval '1 day')",
      [id, 'ticket-' + i, 'recovery-' + i],
    );
  }
  await db.query('insert into public.participant_bindings values($1,$2,$3)', [
    ids[0],
    event,
    outsider,
  ]);
}, 30000);
afterAll(async () => {
  await db.close();
});
it('denies unassigned users and cross-event admins', async () => {
  await expect(
    asUser(outsider, () =>
      db.query('select public.get_staff_dashboard($1)', [event]),
    ),
  ).rejects.toThrow('FORBIDDEN');
  await expect(
    asUser(admin, () =>
      db.query('select public.get_staff_dashboard($1)', [otherEvent]),
    ),
  ).rejects.toThrow('FORBIDDEN');
  await expect(
    asUser(outsider, () =>
      db.query('select public.manage_teams($1,$2,0,$3)', [
        event,
        'initialize',
        '{"reason":"attack"}',
      ]),
    ),
  ).rejects.toThrow('FORBIDDEN');
});
it('returns the authorized roster but does not grant raw data or staff escalation', async () => {
  expect((await snapshot()).participants).toHaveLength(13);
  await asUser(admin, async () => {
    expect(
      (await db.query('select * from public.participant_private')).rows,
    ).toHaveLength(0);
    await expect(
      db.query('select * from public.participant_tokens'),
    ).rejects.toThrow('permission denied');
    await expect(
      db.query(
        'insert into public.event_staff(event_id,auth_user_id) values($1,$2)',
        [otherEvent, admin],
      ),
    ).rejects.toThrow('permission denied');
    await expect(
      db.query('select public.staff_check_in($1,$2,$3,true)', [
        admin,
        event,
        'ticket-0',
      ]),
    ).rejects.toThrow('permission denied');
  });
});
it('creates six groups and rejects stale edits and duplicates', async () => {
  const v = await version();
  await manage('initialize');
  expect((await snapshot()).teams).toHaveLength(6);
  await expect(manage('initialize', {}, v)).rejects.toThrow('VERSION_CONFLICT');
  await expect(manage('initialize')).rejects.toThrow('TEAMS_EXIST');
  await expect(
    manage('create', { companionName: companions[0], label: '', capacity: 8 }),
  ).rejects.toThrow('duplicate key');
});
it('preserves manual assignments and balances only unassigned participants', async () => {
  const team = (await snapshot()).teams[0].id;
  await manage('assign', { participantId: ids[0], teamId: team });
  await manage('auto');
  const s = await snapshot();
  expect(s.participants.every((p) => p.teamId)).toBe(true);
  expect(s.participants.find((p) => p.id === ids[0])?.teamId).toBe(team);
  expect(
    Math.max(...s.teams.map((t) => t.count)) -
      Math.min(...s.teams.map((t) => t.count)),
  ).toBeLessThanOrEqual(1);
  expect(s.teams.reduce((n, t) => n + t.count, 0)).toBe(13);
});
it('keeps assignment history, supports unassigning and rejects cross-event IDs', async () => {
  const s = await snapshot(),
    original = s.participants.find((p) => p.id === ids[0])!.teamId!;
  const next = s.teams.find((t) => t.id !== original)!.id;
  await manage('assign', { participantId: ids[0], teamId: next });
  expect(
    (
      await db.query(
        'select * from public.team_members where participant_id=$1',
        [ids[0]],
      )
    ).rows,
  ).toHaveLength(2);
  await expect(
    manage('assign', { participantId: ids[0], teamId: crypto.randomUUID() }),
  ).rejects.toThrow('TEAM_NOT_FOUND');
  await manage('assign', { participantId: ids[0], teamId: null });
  expect(
    (await snapshot()).participants.find((p) => p.id === ids[0])?.teamId,
  ).toBeNull();
  await manage('assign', { participantId: ids[0], teamId: next });
});
it('new registrations use the existing transaction and invalidate open grouping versions', async () => {
  const before = await version(),
    actor = crypto.randomUUID();
  await db.exec('begin');
  try {
    await db.query('insert into auth.users values($1)', [actor]);
    const form = {
      fullName: 'Peserta Baru',
      nickname: 'Baru',
      phone: '+6281212345678',
      origin: 'Depok',
      isStudying: false,
      isWorking: false,
      photoConsent: false,
    };
    await db.query(
      'select public.register_participant($1,$2,$3,$4,$5,$6,$7,$8)',
      [
        actor,
        crypto.randomUUID(),
        'payload-new',
        'phone-new',
        event,
        JSON.stringify(form),
        'ticket-new',
        'recovery-new',
      ],
    );
    expect(await version()).toBe(before + 1);
    expect((await snapshot()).participants).toHaveLength(14);
    await db.exec(
      `set role authenticated; set "request.jwt.claim.sub"='${admin}'`,
    );
    await expect(
      db.query('select public.manage_teams($1,$2,$3,$4)', [
        event,
        'auto',
        before,
        '{"reason":"Test stale roster"}',
      ]),
    ).rejects.toThrow('VERSION_CONFLICT');
  } finally {
    await db.exec('rollback');
  }
});
it('enforces capacity and rolls back automatic distribution if slots are insufficient', async () => {
  await db.exec('update public.teams set capacity=5');
  const s = await snapshot(),
    target = s.teams[0];
  const extra = await db.query<{ id: string }>(
    "insert into public.participants(event_id,nickname) select $1,'Extra '||i from generate_series(1,25) i returning id",
    [event],
  );
  const before = await version();
  await expect(manage('auto')).rejects.toThrow('INSUFFICIENT_CAPACITY');
  expect(await version()).toBe(before);
  const needed = 5 - target.count;
  for (const p of extra.rows.slice(0, needed))
    await manage('assign', { participantId: p.id, teamId: target.id });
  await expect(
    manage('assign', {
      participantId: extra.rows[needed].id,
      teamId: target.id,
    }),
  ).rejects.toThrow('TEAM_FULL');
  await db.query(
    'delete from public.team_members where participant_id=any($1::uuid[])',
    [extra.rows.map((p) => p.id)],
  );
  await db.query('delete from public.participants where id=any($1::uuid[])', [
    extra.rows.map((p) => p.id),
  ]);
  await db.exec('update public.teams set capacity=8');
});
it('preview does not check in; confirmation is idempotent with one audit record', async () => {
  const preview = await check('ticket-0', false);
  expect(preview.status).toBe('registered');
  expect(preview.fullName).toBe('Nama Lengkap 0');
  expect(preview.teamName).toBeTruthy();
  const first = await check('ticket-0', true);
  expect(first.status).toBe('checked_in');
  expect(first.alreadyCheckedIn).toBe(false);
  expect((await check('ticket-0', true)).alreadyCheckedIn).toBe(true);
  const r = await db.query<{ count: number }>(
    "select count(*)::int count from public.audit_logs where action='participant.checked_in' and target_id=$1",
    [ids[0]],
  );
  expect(r.rows[0].count).toBe(1);
});
it('accepts recovery-code hashes at check-in without changing the owner binding', async () => {
  const before = (
    await db.query(
      'select * from public.participant_bindings where participant_id=$1',
      [ids[0]],
    )
  ).rows;
  expect((await check('recovery-0', false)).fullName).toBe('Nama Lengkap 0');
  expect((await check('recovery-0', true)).alreadyCheckedIn).toBe(true);
  expect(
    (
      await db.query(
        'select * from public.participant_bindings where participant_id=$1',
        [ids[0]],
      )
    ).rows,
  ).toEqual(before);
});
it('reveals own group only after check-in', async () => {
  const mine = await asUser(outsider, () =>
    db.query<{ data: unknown }>('select public.get_my_team($1) data', [event]),
  );
  expect(mine.rows[0].data).toBeTruthy();
  await db.query(
    "update public.participants set status='registered' where id=$1",
    [ids[0]],
  );
  const hidden = await asUser(outsider, () =>
    db.query<{ data: unknown }>('select public.get_my_team($1) data', [event]),
  );
  expect(hidden.rows[0].data).toBeNull();
});
it('rejects invalid, inactive, expired, wrong-event and rotated tickets', async () => {
  await expect(check('unknown', true)).rejects.toThrow('INVALID_TICKET');
  await expect(check('ticket-0', true, outsider)).rejects.toThrow('FORBIDDEN');
  await db.query(
    'insert into public.event_staff(event_id,auth_user_id) values($1,$2)',
    [otherEvent, admin],
  );
  await expect(check('ticket-0', true, admin, otherEvent)).rejects.toThrow(
    'INVALID_TICKET',
  );
  await db.query(
    "update public.participants set status='inactive' where id=$1",
    [ids[1]],
  );
  await expect(check('ticket-1', true)).rejects.toThrow('PARTICIPANT_INACTIVE');
  await db.query(
    "update public.participant_tokens set expires_at=now()-interval '1 day' where participant_id=$1",
    [ids[2]],
  );
  await expect(check('ticket-2', true)).rejects.toThrow('INVALID_TICKET');
  await db.query(
    'update public.participant_tokens set ticket_hash=$1 where participant_id=$2',
    ['new-ticket-0', ids[0]],
  );
  await expect(check('ticket-0', true)).rejects.toThrow('INVALID_TICKET');
});
it('blocks mutation for closed events and revoked committee access', async () => {
  await db.query("update public.events set status='finished' where id=$1", [
    event,
  ]);
  await expect(manage('auto')).rejects.toThrow('EVENT_CLOSED');
  await expect(check('ticket-3', true)).rejects.toThrow('EVENT_CLOSED');
  await db.query(
    'update public.event_staff set active=false where event_id=$1',
    [event],
  );
  await expect(snapshot()).rejects.toThrow('FORBIDDEN');
});
