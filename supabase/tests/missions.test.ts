import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, afterAll, it, expect } from 'vitest';
let db: PGlite;
const event = 'd1c96752-6abe-45bb-8702-8d754ee3e815',
  otherEvent = crypto.randomUUID();
const admin = crypto.randomUUID(),
  op1 = crypto.randomUUID(),
  op2 = crypto.randomUUID(),
  member = crypto.randomUUID(),
  reviewer = crypto.randomUUID();
let t1: string, t2: string, p1: string, p2: string, p3: string;
type A = {
  id: string;
  missionId: string;
  teamId: string;
  state: string;
  version: number;
  attempts: number;
  score: number | null;
  closesAt: string | null;
  pausedAt: string | null;
  submissions: { id: string; answer: unknown }[];
};
type Snap = {
  startedAt: string | null;
  gameVersion: number;
  mode: string;
  target: number | null;
  total: number | null;
  teams: { id: string; canSubmit: boolean; score: number | null }[];
  missions: { id: string; code: number; maxPoints: number }[];
  assignments: A[];
  tasks: { id: string; description: string; assignmentId: string | null }[];
  ledger: { delta: number }[];
};
async function as<T>(user: string, fn: () => Promise<T>) {
  await db.exec(`set role authenticated;set "request.jwt.claim.sub"='${user}'`);
  try {
    return await fn();
  } finally {
    await db.exec('reset role');
  }
}
async function snapshot(user = admin, staff = true, scope = event) {
  return as(
    user,
    async () =>
      (
        await db.query<{ data: Snap }>(
          'select public.get_game_snapshot($1,$2) data',
          [scope, staff],
        )
      ).rows[0].data,
  );
}
async function assignment(code: number, team = t1) {
  const data = await snapshot();
  return data.assignments.find(
    (a) =>
      a.teamId === team &&
      a.missionId === data.missions.find((m) => m.code === code)!.id,
  )!;
}
async function cmd(
  action: string,
  payload: Record<string, unknown> = {},
  user = admin,
  version?: number,
  request = crypto.randomUUID(),
  scope = event,
) {
  let v = version;
  if (v === undefined) {
    v = payload.assignmentId
      ? (
          await db.query<{ version: number }>(
            'select version from public.mission_assignments where id=$1',
            [payload.assignmentId],
          )
        ).rows[0]?.version
      : (
          await db.query<{ game_version: number }>(
            'select game_version from public.events where id=$1',
            [scope],
          )
        ).rows[0].game_version;
  }
  return as(user, () =>
    db.query('select public.game_command($1,$2,$3,$4,$5)', [
      scope,
      action,
      request,
      v,
      JSON.stringify(payload),
    ]),
  );
}
async function open(code: number, team = t1) {
  const a = await assignment(code, team);
  await cmd(a.state === 'locked' ? 'open' : 'reopen', {
    assignmentId: a.id,
    minutes: 15,
    location: 'Meja A',
    note: 'Sesi dimulai',
  });
  await cmd('start', { assignmentId: a.id }, team === t1 ? op1 : op2);
  return await assignment(code, team);
}
async function submit(code: number, answer: unknown, user = op1, team = t1) {
  const a = await assignment(code, team);
  await cmd('submit', { assignmentId: a.id, answer }, user);
  return await assignment(code, team);
}
async function approve(
  code: number,
  scores: Record<string, number> = {},
  team = t1,
) {
  const a = await assignment(code, team);
  return cmd('review', {
    assignmentId: a.id,
    submissionId: a.submissions.at(-1)!.id,
    decision: 'approve',
    observed: true,
    scores,
    note: '',
  });
}
beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key,email text);create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;`,
  );
  for (const file of [
    '202611140001_registration.sql',
    '202611140002_staff_dashboard.sql',
    '202611140003_missions.sql',
  ])
    await db.exec(readFileSync('supabase/migrations/' + file, 'utf8'));
  await db.exec(readFileSync('supabase/seed.sql', 'utf8'));
  for (const id of [admin, op1, op2, member, reviewer])
    await db.query('insert into auth.users values($1,$2)', [
      id,
      id + '@example.test',
    ]);
  await db.query(
    "insert into public.event_staff(event_id,auth_user_id,role) values($1,$2,'admin'),($1,$3,'facilitator')",
    [event, admin, reviewer],
  );
  await db.query(
    "insert into public.events(id,slug,title,description,capacity,status) values($1,'other','Other','Other',100,'live')",
    [otherEvent],
  );
  const teams = await db.query<{ id: string }>(
    "insert into public.teams(event_id,companion_name) values($1,'Salman Al-Farisi'),($1,'Bilal bin Rabah') returning id",
    [event],
  );
  [t1, t2] = teams.rows.map((r) => r.id);
  for (const [user, team, name] of [
    [op1, t1, 'Operator Satu'],
    [op2, t2, 'Operator Dua'],
    [member, t1, 'Anggota'],
  ] as const) {
    const { rows } = await db.query<{ id: string }>(
      "insert into public.participants(event_id,nickname,status) values($1,$2,'checked_in') returning id",
      [event, name],
    );
    const pid = rows[0].id;
    if (user === op1) p1 = pid;
    if (user === op2) p2 = pid;
    if (user === member) p3 = pid;
    await db.query('insert into public.participant_bindings values($1,$2,$3)', [
      pid,
      event,
      user,
    ]);
    await db.query(
      'insert into public.team_members(event_id,team_id,participant_id,assigned_by) values($1,$2,$3,$4)',
      [event, team, pid, admin],
    );
  }
  await cmd('prepare');
  await cmd('operator', {
    teamId: t1,
    participantId: p1,
    note: 'Operator awal',
  });
  await cmd('operator', {
    teamId: t2,
    participantId: p2,
    note: 'Operator awal',
  });
  await cmd('reviewer', {
    teamId: t1,
    userId: reviewer,
    note: 'Petugas kelompok',
  });
}, 30000);
afterAll(async () => {
  await db.close();
});
it('prepares five missions, freezes 190/team and a 70% cooperative target', async () => {
  expect((await snapshot()).missions.map((m) => m.maxPoints)).toEqual([
    30, 50, 40, 40, 30,
  ]);
  await cmd('launch');
  const s = await snapshot();
  expect(s.target).toBe(266);
  expect(s.assignments).toHaveLength(10);
  expect(s.assignments.every((a) => a.state === 'locked')).toBe(true);
  await expect(cmd('launch')).rejects.toThrow('GAME_ALREADY_STARTED');
  await expect(
    db.query(
      "insert into public.teams(event_id,companion_name,label) values($1,'Salman Al-Farisi','New')",
      [event],
    ),
  ).rejects.toThrow('GAME_ROSTER_LOCKED');
});
it('isolates snapshots and denies raw table mutations, outsider reviews and nonoperators', async () => {
  const mine = await snapshot(op1, false);
  expect(mine.teams).toHaveLength(1);
  expect(mine.assignments.every((a) => a.teamId === t1)).toBe(true);
  expect(mine.teams[0].canSubmit).toBe(true);
  const scoped = await snapshot(reviewer, true);
  expect(scoped.teams).toHaveLength(1);
  expect(scoped.teams[0].id).toBe(t1);
  await expect(snapshot(op1, true)).rejects.toThrow('FORBIDDEN');
  await expect(snapshot(admin, true, otherEvent)).rejects.toThrow('FORBIDDEN');
  const a = await assignment(1);
  await expect(cmd('start', { assignmentId: a.id }, member)).rejects.toThrow(
    'OPERATOR_REQUIRED',
  );
  await expect(cmd('start', { assignmentId: a.id }, op2)).rejects.toThrow(
    'OPERATOR_REQUIRED',
  );
  await as(op1, async () => {
    await expect(
      db.query('select * from public.score_transactions'),
    ).rejects.toThrow('permission denied');
    await expect(
      db.query('delete from public.mission_submissions'),
    ).rejects.toThrow('permission denied');
  });
});
it('runs mission 1 with three similarities, scoped participants and no score before validation', async () => {
  const locked = await assignment(1);
  await expect(cmd('start', { assignmentId: locked.id }, op1)).rejects.toThrow(
    'MISSION_NOT_OPEN',
  );
  await open(1);
  await expect(
    submit(1, { similarities: ['A', 'B', 'C'], members: [p2] }),
  ).rejects.toThrow('VALIDATION_ERROR');
  await expect(
    submit(1, { similarities: ['Sama', 'Sama', 'sama'], members: [p1] }),
  ).rejects.toThrow('VALIDATION_ERROR');
  const before = await assignment(1),
    request = crypto.randomUUID(),
    payload = {
      assignmentId: before.id,
      answer: {
        similarities: ['Suka membaca', 'Suka olahraga', 'Belajar memasak'],
        members: [p1, p3],
      },
    };
  await cmd('submit', payload, op1, before.version, request);
  await cmd('submit', payload, op1, before.version, request);
  expect((await assignment(1)).submissions).toHaveLength(1);
  expect((await snapshot()).total).toBe(0);
  await approve(1);
  expect((await snapshot()).total).toBe(30);
});
it('deduplicates approvals and rejects a second reviewer/stale revision without duplicate Lentera', async () => {
  await open(2);
  const a = await submit(2, { text: 'A B C D E' });
  const payload = {
    assignmentId: a.id,
    submissionId: a.submissions.at(-1)!.id,
    decision: 'approve',
    observed: true,
    scores: {},
    note: '',
  };
  const request = crypto.randomUUID();
  await cmd('review', payload, admin, a.version, request);
  await cmd('review', payload, admin, a.version, request);
  expect((await snapshot()).total).toBe(80);
  await expect(cmd('review', payload, reviewer, a.version)).rejects.toThrow(
    'VERSION_CONFLICT',
  );
  await expect(
    cmd('review', { ...payload, note: 'Berbeda' }, admin, a.version, request),
  ).rejects.toThrow('IDEMPOTENCY_CONFLICT');
});
it('requires exact integer rubric fields and observed activity; revision adds no score', async () => {
  await open(3);
  let a = await submit(3, {
    text: 'Ajak berbicara tanpa memaksa, dengarkan kebutuhan teman, lalu sepakati peran yang nyaman.',
  });
  const base = {
    assignmentId: a.id,
    submissionId: a.submissions.at(-1)!.id,
    decision: 'approve',
    observed: true,
    scores: { action: 15, empathy: 15, inclusion: 10 },
  };
  for (const scores of [
    { action: 16, empathy: 15, inclusion: 10 },
    { action: 1.5, empathy: 1, inclusion: 1 },
    { action: 15 },
    { action: 15, empathy: 15, inclusion: 10, extra: 1 },
  ])
    await expect(cmd('review', { ...base, scores })).rejects.toThrow(
      'INVALID_SCORE',
    );
  await expect(cmd('review', { ...base, observed: false })).rejects.toThrow(
    'OBSERVATION_REQUIRED',
  );
  await cmd(
    'review',
    {
      ...base,
      decision: 'revise',
      scores: {},
      note: 'Jelaskan cara memberi ruang teman untuk memilih.',
    },
    reviewer,
  );
  expect((await snapshot()).total).toBe(80);
  await cmd('start', { assignmentId: a.id }, op1);
  a = await submit(3, {
    text: 'Tawarkan pilihan ikut bersama atau ditemani tanpa memaksa. Dengarkan dulu sebelum membagi peran.',
  });
  await expect(cmd('review', { ...base, assignmentId: a.id })).rejects.toThrow(
    'VERSION_CONFLICT',
  );
  await approve(3, { action: 15, empathy: 15, inclusion: 10 });
  expect((await snapshot()).total).toBe(120);
});
it('preserves rubric scoring for the physical bridge mission', async () => {
  await open(4);
  await submit(4, {
    text: 'Setiap anggota berbagi peran merancang, merakit, menguji, dan menjelaskan strategi.',
  });
  await approve(4, { function: 20, roles: 10, strategy: 10 });
  expect((await snapshot()).total).toBe(160);
});
it('claims care tasks exclusively and finishes all five missions for 190 Lentera', async () => {
  await cmd('care_task', { description: 'Menata perlengkapan sesi pagi' });
  await open(5);
  await open(5, t2);
  const a = await assignment(5),
    b = await assignment(5, t2),
    task = (await snapshot()).tasks[0];
  await cmd('claim', { assignmentId: a.id, taskId: task.id }, op1);
  await expect(
    cmd('claim', { assignmentId: b.id, taskId: task.id }, op2),
  ).rejects.toThrow('TASK_TAKEN');
  await expect(
    submit(5, { text: 'Selesai', taskId: crypto.randomUUID() }),
  ).rejects.toThrow('TASK_REQUIRED');
  await submit(5, {
    text: 'Perlengkapan sudah ditata dan diperiksa.',
    taskId: task.id,
  });
  await approve(5);
  expect((await snapshot()).total).toBe(190);
  await cmd('close', { assignmentId: b.id, note: 'Pindah ke misi perkenalan' });
});
it('records score corrections as deltas and preserves ledger/completion equality', async () => {
  const a = await assignment(3);
  const size = (await snapshot()).ledger.length;
  await cmd('correct', {
    assignmentId: a.id,
    score: 30,
    note: 'Koreksi rubrik diskusi inklusif',
  });
  const s = await snapshot();
  expect(s.total).toBe(180);
  expect(s.ledger.length).toBe(size + 1);
  expect(s.ledger.some((l) => l.delta === -10)).toBe(true);
  const mismatch = await db.query(
    'select c.assignment_id from public.mission_completions c where c.effective_score<>(select sum(delta) from public.score_transactions st where st.assignment_id=c.assignment_id)',
  );
  expect(mismatch.rows).toHaveLength(0);
  await expect(
    cmd('correct', {
      assignmentId: a.id,
      score: 41,
      note: 'Koreksi di luar batas',
    }),
  ).rejects.toThrow('INVALID_SCORE');
});
it('rejects late answers, preserves timely submissions for later review, and permits reasoned reopening', async () => {
  let a = await open(1, t2);
  await db.query(
    "update public.mission_assignments set opens_at=clock_timestamp()-interval '20 minutes',closes_at=clock_timestamp()-interval '5 minutes' where id=$1",
    [a.id],
  );
  await expect(
    submit(1, { similarities: ['A', 'B', 'C'], members: [p2] }, op2, t2),
  ).rejects.toThrow('MISSION_EXPIRED');
  expect((await assignment(1, t2)).state).toBe('expired');
  await cmd('reopen', {
    assignmentId: a.id,
    minutes: 15,
    note: 'Penyesuaian jadwal pos',
  });
  await submit(1, { similarities: ['A', 'B', 'C'], members: [p2] }, op2, t2);
  await db.query(
    "update public.mission_assignments set closes_at=clock_timestamp()-interval '1 second',opens_at=clock_timestamp()-interval '20 minutes' where id=$1",
    [a.id],
  );
  await approve(1, {}, t2);
  expect((await assignment(1, t2)).score).toBe(30);
});
it('pauses/resumes server deadlines, rejects input while quiet, and hides participant scores', async () => {
  let a = await open(2, t2);
  const before = new Date(a.closesAt!).getTime();
  await cmd('mode', { mode: 'quiet', note: 'Bersiap salat' });
  a = await assignment(2, t2);
  expect(a.pausedAt).toBeTruthy();
  await expect(submit(2, { text: 'A B C D E' }, op2, t2)).rejects.toThrow(
    'GAME_PAUSED',
  );
  const quiet = await snapshot(op2, false);
  expect(quiet.total).toBeNull();
  expect(quiet.ledger).toHaveLength(0);
  expect(quiet.teams[0].score).toBeNull();
  await db.query(
    "update public.mission_assignments set paused_at=paused_at-interval '1 minute' where id=$1",
    [a.id],
  );
  await cmd('mode', { mode: 'active', note: 'Sesi dilanjutkan' });
  a = await assignment(2, t2);
  expect(new Date(a.closesAt!).getTime()).toBeGreaterThan(before + 59000);
  expect(a.pausedAt).toBeNull();
  const deadline = a.closesAt;
  await cmd('mode', { mode: 'active', note: 'Tetap aktif' });
  expect((await assignment(2, t2)).closesAt).toBe(deadline);
});
it('limits puzzle attempts to three and allows assisted completion without a fourth answer', async () => {
  for (let i = 0; i < 3; i++) {
    if (i > 0)
      await cmd('start', { assignmentId: (await assignment(2, t2)).id }, op2);
    const a = await submit(2, { text: 'Percobaan ' + i }, op2, t2);
    await cmd('review', {
      assignmentId: a.id,
      submissionId: a.submissions.at(-1)!.id,
      decision: 'revise',
      scores: {},
      note: 'Mari bahas petunjuk bersama.',
    });
  }
  let a = await assignment(2, t2);
  await expect(cmd('start', { assignmentId: a.id }, op2)).rejects.toThrow(
    'ASSISTANCE_REQUIRED',
  );
  await cmd('review', {
    assignmentId: a.id,
    submissionId: a.submissions.at(-1)!.id,
    decision: 'approve',
    scores: {},
    observed: true,
    assisted: true,
    note: 'Diselesaikan dengan pendampingan petugas.',
  });
  expect((await assignment(2, t2)).score).toBe(50);
});
it('checks current operator membership and binding on every write, including retries', async () => {
  const a = await assignment(3, t2);
  await cmd('open', { assignmentId: a.id, minutes: 15, note: 'Sesi baru' });
  const now = await assignment(3, t2),
    request = crypto.randomUUID();
  await cmd('start', { assignmentId: a.id }, op2, now.version, request);
  await db.query(
    'delete from public.participant_bindings where participant_id=$1',
    [p2],
  );
  await expect(
    cmd('start', { assignmentId: a.id }, op2, now.version, request),
  ).rejects.toThrow('OPERATOR_REQUIRED');
  await expect(snapshot(op2, false)).rejects.toThrow(
    'CHECK_IN_AND_TEAM_REQUIRED',
  );
});
it('revoked reviewer roles cannot read or review; completed data remains readable after event closes', async () => {
  await db.query(
    'update public.event_staff set active=false where auth_user_id=$1',
    [reviewer],
  );
  await expect(snapshot(reviewer, true)).rejects.toThrow('FORBIDDEN');
  await db.query("update public.events set status='finished' where id=$1", [
    event,
  ]);
  expect((await snapshot()).total).toBe(260);
  await expect(
    cmd('correct', {
      assignmentId: (await assignment(1)).id,
      score: 0,
      note: 'Tidak boleh saat selesai',
    }),
  ).rejects.toThrow('EVENT_CLOSED');
});
