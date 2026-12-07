import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, afterAll, it, expect } from 'vitest';
import { displaySchema } from '../../src/features/finale/api';
let db: PGlite;
const event = 'd1c96752-6abe-45bb-8702-8d754ee3e815',
  other = crypto.randomUUID();
const admin = crypto.randomUUID(),
  display = crypto.randomUUID(),
  user1 = crypto.randomUUID(),
  user2 = crypto.randomUUID(),
  outsider = crypto.randomUUID();
let t1: string, t2: string, p1: string, p2: string;
type Frag = {
  id: string;
  teamId: string;
  body: string | null;
  sequence: number | null;
  issued: boolean;
  eligible: boolean;
};
type Finale = {
  version: number;
  phase: string;
  message: string | null;
  solution: string | null;
  fragments: Frag[];
  completedAt: string | null;
  unlockedAt: string | null;
  overrideReason: string | null;
};
type Capsule = {
  unlocked: boolean;
  message: string | null;
  award: { nickname: string; completedMissions: number } | null;
  survey: { favorite: string } | null;
};
async function as<T>(user: string, fn: () => Promise<T>) {
  await db.exec(`set role authenticated;set "request.jwt.claim.sub"='${user}'`);
  try {
    return await fn();
  } finally {
    await db.exec('reset role');
  }
}
async function finale(user = admin, staff = true, scope = event) {
  return as(
    user,
    async () =>
      (
        await db.query<{ data: Finale }>(
          'select public.get_finale_snapshot($1,$2) data',
          [scope, staff],
        )
      ).rows[0].data,
  );
}
async function screen(user = display, scope = event) {
  return as(user, async () =>
    displaySchema.parse(
      (
        await db.query<{ data: unknown }>(
          'select public.get_display_snapshot($1) data',
          [scope],
        )
      ).rows[0].data,
    ),
  );
}
async function capsule(user = user1) {
  return as(
    user,
    async () =>
      (
        await db.query<{ data: Capsule }>(
          'select public.get_capsule_snapshot($1) data',
          [event],
        )
      ).rows[0].data,
  );
}
async function cmd(
  action: string,
  payload: Record<string, unknown> = {},
  user = admin,
  version?: number,
  request = crypto.randomUUID(),
  scope = event,
) {
  const v = version ?? (await finale(admin, true, scope)).version;
  return as(user, () =>
    db.query('select public.finale_command($1,$2,$3,$4,$5)', [
      scope,
      action,
      request,
      v,
      JSON.stringify(payload),
    ]),
  );
}
// Score fixture preserves all relational invariants. Mission workflow itself is covered in missions.test.ts.
async function complete(team: string, code: number) {
  const a = (
    await db.query<{ id: string; max_points: number }>(
      'select a.id,m.max_points from public.mission_assignments a join public.missions m on m.id=a.mission_id where a.team_id=$1 and m.code=$2',
      [team, code],
    )
  ).rows[0];
  const s = (
    await db.query<{ id: string }>(
      'insert into public.mission_submissions(event_id,assignment_id,revision_no,submitted_by,answer) values($1,$2,1,$3,$4) returning id',
      [event, a.id, user1, '{"text":"Hasil kelompok"}'],
    )
  ).rows[0].id;
  const r = (
    await db.query<{ id: string }>(
      "insert into public.mission_reviews(event_id,submission_id,reviewer_id,decision,scores,note) values($1,$2,$3,'approve','{}','Fixture') returning id",
      [event, s, admin],
    )
  ).rows[0].id;
  await db.query(
    'insert into public.mission_completions(assignment_id,event_id,effective_score,review_id) values($1,$2,$3,$4)',
    [a.id, event, a.max_points, r],
  );
  await db.query(
    "insert into public.score_transactions(event_id,team_id,assignment_id,delta,reason,actor_id) values($1,$2,$3,$4,'Validasi',$5)",
    [event, team, a.id, a.max_points, admin],
  );
  await db.query(
    "update public.mission_assignments set state='completed' where id=$1",
    [a.id],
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
  ])
    await db.exec(readFileSync('supabase/migrations/' + file, 'utf8'));
  await db.exec(readFileSync('supabase/seed.sql', 'utf8'));
  for (const id of [admin, display, user1, user2, outsider])
    await db.query('insert into auth.users values($1,$2)', [
      id,
      id + '@example.test',
    ]);
  await db.query(
    "insert into public.event_staff(event_id,auth_user_id,role) values($1,$2,'admin'),($1,$3,'display')",
    [event, admin, display],
  );
  const teams = (
    await db.query<{ id: string }>(
      "insert into public.teams(event_id,companion_name) values($1,'Salman Al-Farisi'),($1,'Bilal bin Rabah') returning id",
      [event],
    )
  ).rows;
  [t1, t2] = teams.map((t) => t.id);
  for (const [user, team, name] of [
    [user1, t1, 'Farhan'],
    [user2, t2, 'Bilal'],
  ] as const) {
    const p = (
      await db.query<{ id: string }>(
        "insert into public.participants(event_id,nickname,status) values($1,$2,'checked_in') returning id",
        [event, name],
      )
    ).rows[0].id;
    if (user === user1) p1 = p;
    else p2 = p;
    await db.query('insert into public.participant_bindings values($1,$2,$3)', [
      p,
      event,
      user,
    ]);
    await db.query(
      'insert into public.team_members(event_id,team_id,participant_id,assigned_by) values($1,$2,$3,$4)',
      [event, team, p, admin],
    );
  }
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
  for (let i = 1; i <= 5; i++) await complete(t1, i);
  await db.query(
    "insert into public.events(id,slug,title,description,capacity,status,game_started_at,target_energy) values($1,'other','Other','Other',10,'live',now(),100)",
    [other],
  );
  await db.query(
    'insert into public.event_staff(event_id,auth_user_id) values($1,$2)',
    [other, admin],
  );
}, 30000);
afterAll(async () => {
  await db.close();
});
it('display reads only safe aggregates; all raw/private and mutation paths are denied', async () => {
  const s = await screen();
  expect(s.total).toBe(190);
  expect(s.teams).toHaveLength(2);
  expect(Object.keys(s.teams[0]).sort()).toEqual([
    'completed',
    'name',
    'score',
  ]);
  expect(s.message).toBeNull();
  await expect(screen(outsider)).rejects.toThrow('FORBIDDEN');
  await expect(screen(display, other)).rejects.toThrow('FORBIDDEN');
  await as(display, async () => {
    for (const table of [
      'event_finales',
      'capsule_awards',
      'finale_fragments',
      'survey_responses',
      'participant_tokens',
      'mission_submissions',
    ])
      await expect(db.query('select * from public.' + table)).rejects.toThrow(
        'permission denied',
      );
    await expect(
      db.query('select public.get_staff_dashboard($1)', [event]),
    ).rejects.toThrow('FORBIDDEN');
  });
  await expect(cmd('start_puzzle', {}, display)).rejects.toThrow('FORBIDDEN');
  expect((await capsule()).unlocked).toBe(false);
  expect((await capsule()).message).toBeNull();
});
it('starts one fragment per game team, conceals solution/content until release and replays safely', async () => {
  const before = await finale(),
    request = crypto.randomUUID();
  await cmd('start_puzzle', {}, admin, before.version, request);
  await cmd('start_puzzle', {}, admin, before.version, request);
  const f = await finale();
  expect(f.fragments).toHaveLength(2);
  expect((await screen()).fragments.every((f) => f.body === null)).toBe(true);
  expect((await screen()).solution).toBeNull();
  const own = await finale(user1, false);
  expect(own.fragments).toHaveLength(1);
  expect(own.fragments[0].teamId).toBe(t1);
  expect(own.fragments[0].body).toBeNull();
  expect(own.solution).toBeNull();
  expect(own.message).toBeNull();
  await expect(
    cmd('message', { message: 'Tamper' }, admin, before.version, request),
  ).rejects.toThrow('IDEMPOTENCY_CONFLICT');
});
it('checks full completion for self-release and requires a reasoned admin fallback', async () => {
  await cmd('issue', { teamId: t1 }, user1);
  await expect(cmd('complete_puzzle')).rejects.toThrow('FRAGMENTS_MISSING');
  expect((await finale(user1, false)).fragments[0].body).toBeTruthy();
  await expect(cmd('issue', { teamId: t2 }, user1)).rejects.toThrow(
    'FORBIDDEN',
  );
  await expect(cmd('issue', { teamId: t2 }, user2)).rejects.toThrow(
    'FALLBACK_REASON_REQUIRED',
  );
  await expect(cmd('issue', { teamId: t2, note: 'short' })).rejects.toThrow(
    'FALLBACK_REASON_REQUIRED',
  );
  await cmd('issue', {
    teamId: t2,
    note: 'Kelompok berhalangan; fasilitator membawa cadangan.',
  });
  expect((await finale()).fragments.every((f) => f.issued)).toBe(true);
  expect(
    (await db.query('select * from public.score_transactions')).rows,
  ).toHaveLength(5);
});
it('rejects duplicate/foreign fragment orders, then verifies the actual puzzle solution', async () => {
  const f = await finale(),
    ids = f.fragments.map((f) => f.id);
  await expect(cmd('order', { fragmentIds: [ids[0], ids[0]] })).rejects.toThrow(
    'INVALID_PUZZLE_ORDER',
  );
  await expect(
    cmd('order', { fragmentIds: [ids[0], crypto.randomUUID()] }),
  ).rejects.toThrow('INVALID_PUZZLE_ORDER');
  await expect(cmd('complete_puzzle')).rejects.toThrow('PUZZLE_NOT_SOLVED');
  const expected = [...f.fragments]
    .sort((a, b) => a.sequence! - b.sequence!)
    .map((f) => f.id);
  const oldVersion = f.version;
  await cmd('order', { fragmentIds: expected });
  await expect(cmd('complete_puzzle', {}, admin, oldVersion)).rejects.toThrow(
    'VERSION_CONFLICT',
  );
  await cmd('complete_puzzle');
  expect((await finale()).completedAt).toBeTruthy();
  expect((await screen()).solution).toBeTruthy();
});
it('never opens automatically; eligibility uses the current ledger and requires both conditions', async () => {
  expect((await finale()).phase).toBe('puzzle');
  await expect(cmd('unlock')).rejects.toThrow('UNLOCK_REASON_REQUIRED');
  expect((await capsule()).unlocked).toBe(false);
  await complete(t2, 1);
  await complete(t2, 2);
  expect((await screen()).total).toBe(270);
  expect((await finale()).phase).toBe('ready');
  expect((await capsule()).unlocked).toBe(false);
  const second = (
    await db.query<{ id: string; version: number }>(
      'select a.id,a.version from public.mission_assignments a join public.missions m on m.id=a.mission_id where a.team_id=$1 and m.code=2',
      [t2],
    )
  ).rows[0];
  await as(admin, () =>
    db.query("select public.game_command($1,'correct',$2,$3,$4)", [
      event,
      crypto.randomUUID(),
      second.version,
      JSON.stringify({
        assignmentId: second.id,
        score: 40,
        note: 'Koreksi untuk uji target dinamis',
      }),
    ]),
  );
  expect((await finale()).phase).toBe('puzzle');
  await expect(cmd('unlock')).rejects.toThrow('UNLOCK_REASON_REQUIRED');
  await as(admin, () =>
    db.query("select public.game_command($1,'correct',$2,$3,$4)", [
      event,
      crypto.randomUUID(),
      second.version + 1,
      JSON.stringify({
        assignmentId: second.id,
        score: 50,
        note: 'Pemulihan nilai setelah pemeriksaan',
      }),
    ]),
  );
  expect((await finale()).phase).toBe('ready');
  const a = (
    await db.query<{ id: string }>(
      'select assignment_id as id from public.mission_completions limit 1',
    )
  ).rows[0].id;
  await db.query(
    'update public.mission_completions set effective_score=effective_score-1 where assignment_id=$1',
    [a],
  );
  await expect(
    cmd('unlock', { note: 'Even override must reconcile.' }),
  ).rejects.toThrow('SCORE_RECONCILIATION_REQUIRED');
  await db.query(
    'update public.mission_completions set effective_score=effective_score+1 where assignment_id=$1',
    [a],
  );
});
it('publishes explicit capsule content and snapshots one award per attendee without a survey gate', async () => {
  await cmd('message', {
    message: 'Terima kasih sudah bertumbuh bersama. Sampai bertemu lagi!',
  });
  const f = await finale(),
    request = crypto.randomUUID();
  await cmd('unlock', {}, admin, f.version, request);
  await cmd('unlock', {}, admin, f.version, request);
  expect(
    (await db.query('select * from public.capsule_awards')).rows,
  ).toHaveLength(2);
  const mine = await capsule();
  expect(mine.unlocked).toBe(true);
  expect(mine.award?.nickname).toBe('Farhan');
  expect(mine.award?.completedMissions).toBe(5);
  expect(mine.survey).toBeNull();
  expect((await capsule(user2)).award?.nickname).toBe('Bilal');
  expect((await screen()).phase).toBe('unlocked');
  expect((await screen()).message).toContain('Terima kasih');
  await expect(
    cmd('message', { message: 'Perubahan setelah diterbitkan' }),
  ).rejects.toThrow('FINALE_FINISHED');
});
it('stores optional private survey responses without changing awards or public output', async () => {
  await cmd(
    'survey',
    {
      madeFriend: true,
      favorite: 'Puzzle kelompok',
      improvement: 'Tambah waktu kenalan',
    },
    user1,
    0,
  );
  expect((await capsule()).survey?.favorite).toBe('Puzzle kelompok');
  expect((await capsule(user2)).survey).toBeNull();
  expect(JSON.stringify(await screen())).not.toContain('Tambah waktu kenalan');
  await cmd(
    'survey',
    { madeFriend: false, favorite: 'Diskusi', improvement: '' },
    user1,
    0,
  );
  expect(
    (await db.query('select * from public.survey_responses')).rows,
  ).toHaveLength(1);
  await expect(
    cmd(
      'survey',
      { madeFriend: 'true', favorite: '', improvement: '' },
      user1,
      0,
    ),
  ).rejects.toThrow('VALIDATION_ERROR');
  expect((await capsule()).award?.nickname).toBe('Farhan');
});
it('keeps attendance keepsakes available to participants who checked in and left early', async () => {
  await db.query(
    "update public.participants set status='inactive',checked_in_at=clock_timestamp() where id=$1",
    [p2],
  );
  expect((await capsule(user2)).award?.nickname).toBe('Bilal');
  await cmd(
    'survey',
    { madeFriend: true, favorite: 'Kenalan sebelum pulang', improvement: '' },
    user2,
    0,
  );
  expect((await capsule(user2)).survey?.favorite).toBe(
    'Kenalan sebelum pulang',
  );
});
it('provides late attendee awards idempotently and requires current owner binding', async () => {
  const late = crypto.randomUUID();
  const id = (
    await db.query<{ id: string }>(
      "insert into public.participants(event_id,nickname,status) values($1,'Peserta Susulan','checked_in') returning id",
      [event],
    )
  ).rows[0].id;
  await db.query('insert into auth.users values($1,$2)', [
    late,
    'late@example.test',
  ]);
  await db.query('insert into public.participant_bindings values($1,$2,$3)', [
    id,
    event,
    late,
  ]);
  expect((await capsule(late)).award).toBeNull();
  await cmd('claim_capsule', {}, late, 0);
  await cmd('claim_capsule', {}, late, 0);
  expect((await capsule(late)).award?.nickname).toBe('Peserta Susulan');
  await db.query(
    'update public.participant_bindings set auth_user_id=$1 where participant_id=$2',
    [outsider, p1],
  );
  await expect(capsule(user1)).rejects.toThrow('CHECK_IN_REQUIRED');
  expect((await capsule(outsider)).award?.nickname).toBe('Farhan');
});
it('supports audited early opening with a meaningful reason without completing the puzzle implicitly', async () => {
  await expect(
    cmd('unlock', {}, admin, undefined, undefined, other),
  ).rejects.toThrow('UNLOCK_REASON_REQUIRED');
  await cmd(
    'unlock',
    { note: 'Jadwal acara dipersingkat karena kondisi lokasi.' },
    admin,
    undefined,
    undefined,
    other,
  );
  const f = await finale(admin, true, other);
  expect(f.overrideReason).toContain('Jadwal acara');
  expect(f.completedAt).toBeNull();
  expect(f.phase).toBe('unlocked');
});
it('quiet projection is fully redacted; role revocation takes effect on next request', async () => {
  await db.query("update public.events set game_mode='quiet' where id=$1", [
    event,
  ]);
  const s = await screen();
  expect(s.phase).toBe('quiet');
  expect(s.total).toBeNull();
  expect(s.teams).toEqual([]);
  expect(s.fragments).toEqual([]);
  expect(s.message).toBeNull();
  await db.query(
    'update public.event_staff set active=false where auth_user_id=$1',
    [display],
  );
  await expect(screen()).rejects.toThrow('FORBIDDEN');
});
it('enforces capsule access expiry on reads and writes', async () => {
  await db.query(
    "update public.event_finales set capsule_expires_at=clock_timestamp()-interval '1 second' where event_id=$1",
    [event],
  );
  await expect(capsule(user2)).rejects.toThrow('CAPSULE_EXPIRED');
  await expect(
    cmd(
      'survey',
      { madeFriend: true, favorite: 'Test', improvement: '' },
      user2,
      0,
    ),
  ).rejects.toThrow('CAPSULE_EXPIRED');
});
