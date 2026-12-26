import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { beforeAll, afterAll, it, expect } from 'vitest';
let db: PGlite;
const event = 'd1c96752-6abe-45bb-8702-8d754ee3e815',
  admin = crypto.randomUUID(),
  staff = crypto.randomUUID(),
  u1 = crypto.randomUUID(),
  u2 = crypto.randomUUID(),
  u3 = crypto.randomUUID();
let p1: string, p2: string, p3: string, t1: string, t2: string;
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
const game = () => rpc(admin, 'get_game_snapshot', [event, true]);
async function cmd(
  action: string,
  payload: Record<string, unknown> = {},
  user = admin,
  request = crypto.randomUUID(),
) {
  const data = await game(),
    a = data.assignments.find((x: any) => x.id === payload.assignmentId);
  return rpc(user, 'game_command', [
    event,
    action,
    request,
    a ? a.version : data.gameVersion,
    JSON.stringify(payload),
  ]);
}
const quiz = (user = u1) => rpc(user, 'get_quiz_snapshot', [event, false]);
const friends = (user = u1, staff = false) =>
  rpc(user, 'get_friend_snapshot', [event, staff]);
const memory = (user = u1, staff = false) =>
  rpc(user, 'get_memory_snapshot', [event, staff]);
const photo = 'data:image/jpeg;base64,/9j/AA==';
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
  for (const user of [admin, staff, u1, u2, u3])
    await db.query(
      'insert into auth.users(id,email,is_anonymous) values($1,$2,$3)',
      [user, user + '@example.test', [u1, u2, u3].includes(user)],
    );
  await db.query(
    "insert into public.event_staff(event_id,auth_user_id,role) values($1,$2,'admin')",
    [event, admin],
  );
  const teams = (
    await db.query<{ id: string }>(
      "insert into public.teams(event_id,companion_name) values($1,'Salman Al-Farisi'),($1,'Bilal bin Rabah') returning id",
      [event],
    )
  ).rows;
  [t1, t2] = teams.map((t) => t.id);
  for (const [user, nickname, team] of [
    [u1, 'Ahmad', t1],
    [u2, 'Budi', t2],
    [u3, 'Cahya', t1],
  ]) {
    const id = (
      await db.query<{ id: string }>(
        "insert into public.participants(event_id,nickname,status,checked_in_at) values($1,$2,'checked_in',now()) returning id",
        [event, nickname],
      )
    ).rows[0].id;
    if (user === u1) p1 = id;
    else if (user === u2) p2 = id;
    else p3 = id;
    await db.query('insert into public.participant_bindings values($1,$2,$3)', [
      id,
      event,
      user,
    ]);
    await db.query(
      'insert into public.team_members(event_id,team_id,participant_id,assigned_by) values($1,$2,$3,$4)',
      [event, team, id, admin],
    );
  }
  await cmd('prepare');
  await rpc(admin, 'save_mabit_trail', [
    event,
    0,
    JSON.stringify(
      Array.from({ length: 5 }, (_, index) => ({
        latitude: -7.77,
        longitude: 110.39 + index * 0.001,
        name: `Titik ${index + 1}`,
        hint: '',
        radius: 25,
      })),
    ),
    '[]',
  ]);
  await cmd('operator', {
    teamId: t1,
    participantId: p1,
    note: 'Pengirim kelompok satu',
  });
  await cmd('operator', {
    teamId: t2,
    participantId: p2,
    note: 'Pengirim kelompok dua',
  });
  await cmd('launch');
}, 45000);
afterAll(async () => {
  await db.close();
});
it('lets only event admins manage permanent staff accounts and protects the last active admin', async () => {
  await expect(rpc(u1, 'get_event_staff', [event])).rejects.toThrow(
    'FORBIDDEN',
  );
  await expect(
    rpc(admin, 'manage_event_staff', [event, admin, 'admin', false, 0]),
  ).rejects.toThrow('LAST_ADMIN');
  await expect(
    rpc(admin, 'manage_event_staff', [event, u1, 'admin', true, 0]),
  ).rejects.toThrow('PERMANENT_ACCOUNT_REQUIRED');
  await rpc(admin, 'manage_event_staff', [
    event,
    staff,
    'facilitator',
    true,
    0,
  ]);
  const data = await rpc(admin, 'get_event_staff', [event]);
  expect(data.members).toHaveLength(2);
  expect(data.version).toBe(1);
  await expect(
    rpc(staff, 'manage_event_staff', [event, staff, 'admin', true, 1]),
  ).rejects.toThrow('FORBIDDEN');
  await expect(
    rpc(admin, 'manage_event_staff', [event, staff, 'display', true, 0]),
  ).rejects.toThrow('VERSION_CONFLICT');
  await expect(
    rpc(u1, 'find_staff_auth_user', ['some@example.test']),
  ).rejects.toThrow('permission denied');
});
it('keeps quizzes open before an actual timed mission and rejects skipping ahead', async () => {
  expect((await quiz()).canPlay).toBe(true);
  const g = await game(),
    m2 = g.missions.find((m: any) => m.code === 2),
    a2 = g.assignments.find(
      (a: any) => a.teamId === t1 && a.missionId === m2.id,
    );
  await expect(
    cmd('open', { assignmentId: a2.id, minutes: 15, note: 'Lewati misi satu' }),
  ).rejects.toThrow('PREVIOUS_SESSION_REQUIRED');
  await expect(
    rpc(admin, 'game_command_before_sequence', [
      event,
      'prepare',
      crypto.randomUUID(),
      g.gameVersion,
      '{}',
    ]),
  ).rejects.toThrow('permission denied');
  const m1 = g.missions.find((m: any) => m.code === 1);
  await cmd('open_session', {
    missionId: m1.id,
    minutes: 15,
    location: 'Pos satu',
    note: 'Sesi pertama',
  });
  expect((await quiz()).blockReason).toBe('missions');
  expect((await quiz(u2)).blockReason).toBe('missions');
});
it('opens quizzes for every member of a completed group while another group still works and the session clock has time left', async () => {
  let g = await game();
  const m = g.missions.find((m: any) => m.code === 1),
    a = g.assignments.find((a: any) => a.missionId === m.id && a.teamId === t1);
  await cmd('start', { assignmentId: a.id }, u1);
  await cmd(
    'submit',
    {
      assignmentId: a.id,
      answer: {
        similarities: ['Suka membaca', 'Suka berbagi', 'Ingin belajar'],
        members: [p1, p3],
      },
    },
    u1,
  );
  expect((await quiz()).canPlay).toBe(false);
  g = await game();
  const updated = g.assignments.find((x: any) => x.id === a.id);
  await cmd('review', {
    assignmentId: a.id,
    submissionId: updated.submissions.at(-1).id,
    decision: 'approve',
    scores: {},
    observed: true,
    assisted: false,
    note: '',
  });
  expect((await quiz()).canPlay).toBe(true);
  expect((await quiz(u3)).canPlay).toBe(true);
  expect((await quiz(u2)).canPlay).toBe(false);
  const row = (
    await db.query<{ closes_at: string; state: string }>(
      'select closes_at,state from public.mission_assignments where id=$1',
      [a.id],
    )
  ).rows[0];
  expect(row.state).toBe('completed');
  expect(Date.parse(row.closes_at)).toBeGreaterThan(Date.now());
  const next = g.missions.find((m: any) => m.code === 2);
  await expect(
    cmd('open_session', {
      missionId: next.id,
      minutes: 15,
      note: 'Tidak boleh melompati rundown',
    }),
  ).rejects.toThrow('PREVIOUS_SESSION_REQUIRED');
  await expect(
    cmd('finish_session', {
      missionId: m.id,
      teamId: t1,
      note: 'Coba akhir sebagian',
    }),
  ).rejects.toThrow('GLOBAL_SESSION_REQUIRED');
});
it('ends a session without inventing a completed mission or adding scores, and opens only ready groups in the next mission', async () => {
  let g = await game();
  const m1 = g.missions.find((m: any) => m.code === 1),
    m2 = g.missions.find((m: any) => m.code === 2);
  const before = g.total;
  await cmd('finish_session', { missionId: m1.id, note: 'Sesi satu selesai' });
  expect((await quiz(u2)).canPlay).toBe(true);
  g = await game();
  expect(g.total).toBe(before);
  expect(
    g.assignments
      .filter((a: any) => a.missionId === m1.id)
      .every((a: any) => !!a.sessionEndedAt),
  ).toBe(true);
  expect(
    g.assignments
      .filter((a: any) => a.missionId === m2.id)
      .every((a: any) => a.state === 'locked' && a.opensAt === null),
  ).toBe(true);
  expect(
    g.assignments.find((a: any) => a.teamId === t2 && a.missionId === m1.id)
      .state,
  ).not.toBe('completed');
  await cmd('open_session', {
    missionId: m2.id,
    minutes: 15,
    note: 'Sesi kedua',
  });
  g = await game();
  expect(
    g.assignments.find((a: any) => a.teamId === t1 && a.missionId === m2.id)
      .state,
  ).toBe('available');
  expect(
    g.assignments.find((a: any) => a.teamId === t2 && a.missionId === m2.id)
      .state,
  ).toBe('available');
  expect((await quiz()).canPlay).toBe(false);
  expect((await quiz(u2)).canPlay).toBe(false);
  await cmd('finish_session', { missionId: m2.id, note: 'Sesi dua ditutup' });
  for (const code of [3, 4, 5]) {
    g = await game();
    const mission = g.missions.find((m: any) => m.code === code);
    expect(
      g.assignments
        .filter((a: any) => a.missionId === mission.id)
        .every((a: any) => a.state === 'locked'),
    ).toBe(true);
    await cmd('open_session', {
      missionId: mission.id,
      minutes: 15,
      note: 'Mulai manual sesi ' + code,
    });
    expect((await quiz(u2)).canPlay).toBe(false);
    await cmd('finish_session', {
      missionId: mission.id,
      note: 'Akhiri sesi ' + code,
    });
    expect((await game()).total).toBe(before);
    expect((await quiz(u2)).canPlay).toBe(true);
  }
});
it('records unique acquaintances with hobbies, likes and dislikes, while keeping personal notes out of admin rankings', async () => {
  const other = await friends(u2),
    mine = await friends();
  expect(mine.code).not.toBe(other.code);
  const payload = {
    code: 'K-' + other.code,
    nickname: 'Budi',
    origin: 'Bekasi',
    hobby: 'Bersepeda',
    likes: 'Buku',
    dislikes: 'Keramaian',
    met: true,
  };
  await rpc(u1, 'add_acquaintance', [event, JSON.stringify(payload)]);
  await rpc(u1, 'add_acquaintance', [event, JSON.stringify(payload)]);
  const data = await friends();
  expect(data.count).toBe(1);
  expect(data.entries[0].hobby).toBe('Bersepeda');
  expect(data.leaderboard[0].nickname).toBe('Ahmad');
  await expect(
    rpc(u1, 'add_acquaintance', [
      event,
      JSON.stringify({ ...payload, code: mine.code, nickname: 'Ahmad' }),
    ]),
  ).rejects.toThrow('SELF_FRIEND');
  const roster = await friends(admin, true);
  expect(roster.entries).toEqual([]);
  expect(JSON.stringify(roster.leaderboard)).not.toMatch(
    /dislikes|hobby|origin/,
  );
  await expect(
    as(u2, () => db.query('select * from public.acquaintances')),
  ).rejects.toThrow('permission denied');
});
it('stores only authorized private photos and withholds the book and ranks until both final announcements are ready', async () => {
  await rpc(u1, 'manage_memory', [
    event,
    'photo',
    JSON.stringify({ kind: 'portrait', image: photo, caption: 'Foto Ahmad' }),
  ]);
  await expect(
    rpc(u3, 'manage_memory', [
      event,
      'photo',
      JSON.stringify({ kind: 'group', teamId: t1, image: photo, caption: '' }),
    ]),
  ).rejects.toThrow('OPERATOR_REQUIRED');
  await expect(
    rpc(u1, 'manage_memory', [
      event,
      'photo',
      JSON.stringify({
        kind: 'portrait',
        participantId: p2,
        image: photo,
        caption: '',
      }),
    ]),
  ).rejects.toThrow('FORBIDDEN');
  await rpc(admin, 'manage_memory', [
    event,
    'photo',
    JSON.stringify({
      kind: 'group',
      teamId: t1,
      image: photo,
      caption: 'Kelompok satu',
    }),
  ]);
  await rpc(admin, 'manage_memory', [
    event,
    'photo',
    JSON.stringify({
      kind: 'activity',
      image: photo,
      caption: 'Kegiatan bersama',
    }),
  ]);
  const mine = await memory();
  expect(mine.unlocked).toBe(false);
  expect(mine.identity).toBeNull();
  expect(mine.photos).toHaveLength(2);
  expect((await memory(u2)).photos).toHaveLength(0);
  await rpc(admin, 'manage_memory', [
    event,
    'settings',
    JSON.stringify({
      version: 0,
      intro: 'Makasih sudah datang.',
      activities: 'Kita melakukan lima misi bareng.',
      meaning: 'Saling mendengar dan peduli.',
    }),
  ]);
  await expect(rpc(u1, 'get_memory_snapshot', [event, true])).rejects.toThrow(
    'FORBIDDEN',
  );
});
it('lets the group operator replace the shared photo and serves the new photo to late arrivals', async () => {
  const nextPhoto = 'data:image/jpeg;base64,/9j/AQ==';
  const payload = JSON.stringify({
    kind: 'group',
    teamId: t1,
    image: nextPhoto,
    caption: 'Semua anggota termasuk yang datang belakangan',
  });
  await expect(
    rpc(u3, 'manage_memory', [event, 'photo', payload]),
  ).rejects.toThrow('OPERATOR_REQUIRED');
  await expect(
    rpc(u1, 'manage_memory', [
      event,
      'photo',
      JSON.stringify({ kind: 'group', teamId: t2, image: nextPhoto }),
    ]),
  ).rejects.toThrow('OPERATOR_REQUIRED');
  await rpc(u1, 'manage_memory', [event, 'photo', payload]);
  expect(
    (await memory(u3)).photos.find((p: any) => p.kind === 'group').image,
  ).toBe(nextPhoto);
  const lateUser = crypto.randomUUID();
  await db.query('insert into auth.users(id,is_anonymous) values($1,true)', [
    lateUser,
  ]);
  const late = (
    await db.query<{ id: string }>(
      "insert into public.participants(event_id,nickname,status,checked_in_at) values($1,'Peserta terlambat','checked_in',now()) returning id",
      [event],
    )
  ).rows[0].id;
  await db.query('insert into public.participant_bindings values($1,$2,$3)', [
    late,
    event,
    lateUser,
  ]);
  await db.query(
    'insert into public.team_members(event_id,team_id,participant_id,assigned_by) values($1,$2,$3,$4)',
    [event, t1, late, admin],
  );
  await rpc(lateUser, 'manage_memory', [
    event,
    'photo',
    JSON.stringify({
      kind: 'portrait',
      image: photo,
      caption: 'Foto peserta terlambat',
    }),
  ]);
  const book = await memory(lateUser);
  expect(
    book.photos.some((p: any) => p.caption === 'Foto peserta terlambat'),
  ).toBe(true);
  expect(book.photos.find((p: any) => p.kind === 'group').image).toBe(
    nextPhoto,
  );
});
it('shows a friend portrait only to participants who recorded that friend', async () => {
  await rpc(u2, 'manage_memory', [
    event,
    'photo',
    JSON.stringify({ kind: 'portrait', image: photo, caption: 'Profil Budi' }),
  ]);
  expect((await friends()).entries[0].portrait).toBe(photo);
  expect((await friends(u3)).entries).toEqual([]);
  expect((await friends(admin, true)).entries).toEqual([]);
  expect(
    (await memory()).photos.some((p: any) => p.caption === 'Profil Budi'),
  ).toBe(false);
});
it('seeds only the five existing trivia themes and enforces source and theme review for publishing', async () => {
  const rows = (
    await db.query<{ source: string; seed_code: string; starter_code: string }>(
      `select q.source,t.seed_code,q.starter_code from public.quiz_questions q join public.quiz_themes t on t.id=q.theme_id where q.event_id=$1 and q.published`,
      [event],
    )
  ).rows;
  expect(rows).toHaveLength(100);
  expect(new Set(rows.map((r) => r.seed_code)).size).toBe(5);
  expect(
    rows.every((r) => r.source.includes('https://') && r.starter_code),
  ).toBe(true);
  await db.query('select public.seed_event_quiz($1)', [event]);
  expect(
    (
      await db.query(
        'select 1 from public.quiz_questions where event_id=$1 and published',
        [event],
      )
    ).rows,
  ).toHaveLength(100);
  const t = (
    await db.query<{ id: string; title: string }>(
      'select id,title from public.quiz_themes where event_id=$1 limit 1',
      [event],
    )
  ).rows[0];
  await expect(
    rpc(admin, 'manage_quiz', [
      event,
      'theme',
      null,
      0,
      JSON.stringify({
        title: 'Tema di luar acara',
        description: '',
        published: true,
      }),
    ]),
  ).rejects.toThrow('THEME_FIXED');
  const payload = {
    themeId: t.id,
    prompt: 'Trivia yang sudah dicek panitia?',
    options: ['Satu', 'Dua', 'Tiga', 'Empat'],
    correctIndex: 0,
    explanation: 'Penjelasan yang sesuai rujukan.',
    source: '',
    published: true,
  };
  await expect(
    rpc(admin, 'manage_quiz', [
      event,
      'question',
      null,
      0,
      JSON.stringify(payload),
    ]),
  ).rejects.toThrow('SOURCE_REQUIRED');
  payload.source = 'Sahih al-Bukhari 481 — https://sunnah.com/bukhari:481';
  await expect(
    rpc(admin, 'manage_quiz', [
      event,
      'question',
      null,
      0,
      JSON.stringify(payload),
    ]),
  ).rejects.toThrow('CONTENT_REVIEW_REQUIRED');
  await rpc(admin, 'manage_quiz', [
    event,
    'question',
    null,
    0,
    JSON.stringify({ ...payload, published: false }),
  ]);
});
it('freezes final ranks and opens a private, photo-complete memory book without leaking another participant book', async () => {
  const q = await quiz();
  await rpc(admin, 'set_quiz_ranking', [event, 'hide', q.rankingVersion]);
  expect((await friends()).leaderboard).toEqual([]);
  await rpc(admin, 'set_quiz_ranking', [event, 'reveal', q.rankingVersion + 1]);
  expect((await memory()).unlocked).toBe(false);
  const f = await rpc(admin, 'get_finale_snapshot', [event, true]);
  await rpc(admin, 'finale_command', [
    event,
    'unlock',
    crypto.randomUUID(),
    f.version,
    JSON.stringify({ note: 'Penutupan pengujian buku kenangan' }),
  ]);
  const book = await memory();
  expect(book.unlocked).toBe(true);
  expect(book.identity.name).toBe('Ahmad');
  expect(book.identity.friendRank).toBe(1);
  expect(book.identity.friendCount).toBe(1);
  expect(book.identity.teamRank).toBe(1);
  expect(book.identity.teamScore).toBe(30);
  expect(book.photos).toHaveLength(3);
  expect(book.friends[0].likes).toBe('Buku');
  const other = await memory(u2);
  expect(other.photos.some((p: any) => p.caption === 'Foto Ahmad')).toBe(false);
  expect(other.friends).toEqual([]);
  await expect(
    as(u2, () => db.query('select * from public.memory_photos')),
  ).rejects.toThrow('permission denied');
  await expect(
    rpc(u1, 'add_acquaintance', [event, JSON.stringify({})]),
  ).rejects.toThrow('QUIZ_BLOCKED_FINAL');
});
it('deletes the complete event graph at retention expiry, including scoring, photos, and frozen rankings', async () => {
  await db.query(
    "update public.events set status='finished',ends_at=now()-interval '91 days' where id=$1",
    [event],
  );
  await db.query('select public.purge_expired_event($1)', [event]);
  for (const table of [
    'participants',
    'mission_submissions',
    'mission_reviews',
    'mission_assignments',
    'memory_photos',
    'quiz_final_rankings',
    'friend_final_rankings',
    'capsule_awards',
    'game_sessions',
  ]) {
    expect(
      (
        await db.query(`select * from public.${table} where event_id=$1`, [
          event,
        ])
      ).rows,
    ).toHaveLength(0);
  }
});
