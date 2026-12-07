import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, afterAll, it, expect } from 'vitest';
let db: PGlite;
const event = 'd1c96752-6abe-45bb-8702-8d754ee3e815';
const actor1 = '11111111-1111-4111-8111-111111111111',
  actor2 = '22222222-2222-4222-8222-222222222222';
const form = {
  fullName: 'Ahmad Farhan',
  nickname: 'Farhan',
  phone: '+6281234567890',
  origin: 'Bekasi',
  isStudying: false,
  isWorking: false,
  studyMajor: null,
  institution: null,
  occupation: null,
  photoConsent: false,
};
const register = (
  actor: string,
  request: string,
  phoneHash: string,
  payload = 'payload',
  scope = event,
) =>
  db.query<{ result: { participantId: string; replayed: boolean } }>(
    'select public.register_participant($1,$2,$3,$4,$5,$6,$7,$8) result',
    [
      actor,
      request,
      payload,
      phoneHash,
      scope,
      JSON.stringify(form),
      'ticket-' + phoneHash + (scope === event ? '' : scope),
      'recovery-' + phoneHash + (scope === event ? '' : scope),
    ],
  );
beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$; grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated;`,
  );
  await db.exec(
    readFileSync('supabase/migrations/202611140001_registration.sql', 'utf8'),
  );
  await db.exec(readFileSync('supabase/seed.sql', 'utf8'));
  await db.query('insert into auth.users values($1),($2)', [actor1, actor2]);
}, 30000);
afterAll(async () => {
  await db.close();
});
it('registers atomically and safely replays a request', async () => {
  const req = crypto.randomUUID();
  const a = await register(actor1, req, 'phone1');
  const b = await register(actor1, req, 'phone1');
  expect(a.rows[0].result.replayed).toBe(false);
  expect(b.rows[0].result).toEqual({ ...a.rows[0].result, replayed: true });
  await expect(register(actor1, req, 'phone1', 'different')).rejects.toThrow(
    'IDEMPOTENCY_CONFLICT',
  );
});
it('rejects duplicate phone without creating a partial registration', async () => {
  await expect(register(actor2, crypto.randomUUID(), 'phone1')).rejects.toThrow(
    'REGISTRATION_UNAVAILABLE',
  );
  const count = await db.query<{ count: number }>(
    'select count(*)::int count from public.participants',
  );
  expect(count.rows[0].count).toBe(1);
});
it('allows the same person, browser identity, and phone to register for a different event', async () => {
  const second = crypto.randomUUID();
  await db.exec('begin');
  try {
    await db.query(
      "insert into public.events(id,slug,title,description,status,registration_open,capacity) values($1,'second-event','Acara kedua','','live',true,100)",
      [second],
    );
    const added = await register(
      actor1,
      crypto.randomUUID(),
      'phone1',
      'second-payload',
      second,
    );
    expect(added.rows[0].result.replayed).toBe(false);
    expect(
      (
        await db.query(
          'select event_id from public.participant_bindings where auth_user_id=$1',
          [actor1],
        )
      ).rows,
    ).toHaveLength(2);
    expect(
      (
        await db.query(
          'select event_id from public.registration_phone_claims where phone_lookup_hash=$1',
          ['phone1'],
        )
      ).rows,
    ).toHaveLength(2);
    await expect(
      register(
        actor2,
        crypto.randomUUID(),
        'phone1',
        'another-attempt',
        second,
      ),
    ).rejects.toThrow('REGISTRATION_UNAVAILABLE');
  } finally {
    await db.exec('rollback');
  }
});
it('enforces the last seat on the server', async () => {
  await db.exec('update public.events set capacity=1');
  await expect(register(actor2, crypto.randomUUID(), 'phone2')).rejects.toThrow(
    'CAPACITY_FULL',
  );
  await db.exec('update public.events set capacity=100');
  await register(actor2, crypto.randomUUID(), 'phone2');
});
it('RLS isolates private data and denies client mutation/token access', async () => {
  await db.exec(
    `set role authenticated; set "request.jwt.claim.sub"='${actor1}'`,
  );
  try {
    const rows = await db.query('select * from public.participant_private');
    expect(rows.rows).toHaveLength(1);
    await expect(
      db.query('select * from public.participant_tokens'),
    ).rejects.toThrow('permission denied');
    await expect(
      db.query("update public.participants set nickname='Hacked'"),
    ).rejects.toThrow('permission denied');
    await expect(register(actor1, crypto.randomUUID(), 'evil')).rejects.toThrow(
      'permission denied',
    );
  } finally {
    await db.exec('reset role');
  }
});
it('anonymous visitors can read published event but not participants', async () => {
  await db.exec('set role anon');
  try {
    expect((await db.query('select * from public.events')).rows).toHaveLength(
      1,
    );
    await expect(db.query('select * from public.participants')).rejects.toThrow(
      'permission denied',
    );
  } finally {
    await db.exec('reset role');
  }
});
it('recovery rotates tokens and removes old binding access', async () => {
  const { rows } = await db.query<{ id: string }>(
    `select id from public.participants where id in (select participant_id from public.participant_bindings where auth_user_id=$1)`,
    [actor1],
  );
  const actor3 = '33333333-3333-4333-8333-333333333333';
  await db.query('insert into auth.users values($1)', [actor3]);
  await db.query('select public.rotate_participant_tokens($1,$2,$3,$4,$5)', [
    actor3,
    rows[0].id,
    'new-ticket',
    'new-recovery',
    'recovery-phone1',
  ]);
  await expect(
    db.query('select public.rotate_participant_tokens($1,$2,$3,$4,$5)', [
      actor1,
      rows[0].id,
      'bad-ticket',
      'bad-recovery',
      'recovery-phone1',
    ]),
  ).rejects.toThrow('FORBIDDEN');
  await db.exec(
    `set role authenticated; set "request.jwt.claim.sub"='${actor1}'`,
  );
  try {
    expect(
      (await db.query('select * from public.participant_private')).rows,
    ).toHaveLength(0);
  } finally {
    await db.exec('reset role');
  }
});
it('rate limiting is persisted independently of registration rollback', async () => {
  for (let i = 0; i < 3; i++) {
    const r = await db.query<{ allowed: boolean }>(
      "select public.consume_registration_limit('test',2) allowed",
    );
    expect(r.rows[0].allowed).toBe(i < 2);
  }
});
