import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { beforeAll, afterAll, it, expect } from 'vitest';
let db: PGlite;
const event = 'd1c96752-6abe-45bb-8702-8d754ee3e815',
  admin = crypto.randomUUID(),
  user = crypto.randomUUID();
let participant: string,
  team: string,
  total = 0;
const waypoints = Array.from({ length: 5 }, (_, index) => ({
  name: index === 4 ? 'Majlis' : `Pos ${index + 1}`,
  hint: '',
  latitude: -7.77,
  longitude: 110.39 + index * 0.001,
  radius: 25,
}));
async function rpc(actor: string, name: string, args: unknown[]) {
  await db.exec(
    `set role authenticated;set "request.jwt.claim.sub"='${actor}'`,
  );
  try {
    return (
      await db.query<{ data: any }>(
        `select public.${name}(${args.map((_, i) => '$' + (i + 1)).join(',')}) data`,
        args,
      )
    ).rows[0].data;
  } finally {
    await db.exec('reset role');
  }
}
const game = () => rpc(admin, 'get_game_snapshot', [event, true]);
async function command(
  action: string,
  payload: Record<string, any> = {},
  actor = admin,
) {
  const g = await game(),
    a = g.assignments.find((a: any) => a.id === payload.assignmentId);
  const args = [
    event,
    action,
    crypto.randomUUID(),
    a?.version ?? g.gameVersion,
    JSON.stringify(payload),
  ];
  await rpc(actor, 'game_command', args);
  return args;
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
  await db.query(
    'insert into auth.users(id,is_anonymous) values($1,false),($2,true)',
    [admin, user],
  );
  await db.query(
    "insert into public.event_staff(event_id,auth_user_id,role) values($1,$2,'admin')",
    [event, admin],
  );
  participant = (
    await db.query<{ id: string }>(
      "insert into public.participants(event_id,nickname,status,checked_in_at) values($1,'Peserta Uji Skor','checked_in',now()) returning id",
      [event],
    )
  ).rows[0].id;
  await db.query('insert into public.participant_bindings values($1,$2,$3)', [
    participant,
    event,
    user,
  ]);
  team = (
    await db.query<{ id: string }>(
      "insert into public.teams(event_id,companion_name) values($1,'Salman Al-Farisi') returning id",
      [event],
    )
  ).rows[0].id;
  await db.query(
    'insert into public.team_members(event_id,team_id,participant_id,assigned_by) values($1,$2,$3,$4)',
    [event, team, participant, admin],
  );
  await rpc(admin, 'save_mabit_trail', [
    event,
    0,
    JSON.stringify(waypoints),
    '[]',
  ]);
  await command('prepare');
  await command('operator', {
    teamId: team,
    participantId: participant,
    note: 'Pengirim uji skor',
  });
  await command('launch');
}, 45000);
afterAll(async () => {
  await db.close();
});
it.each([
  [1, 30],
  [2, 40],
  [3, 40],
  [4, 30],
])(
  'session %i records %i Lentera only after approval, including approval after closure',
  async (code, points) => {
    let g = await game();
    const mission = g.missions.find((m: any) => m.code === code),
      a = g.assignments.find((a: any) => a.missionId === mission.id);
    await command('open_session', {
      missionId: mission.id,
      minutes: 15,
      note: 'Mulai sesi uji ' + code,
    });
    if (code > 1) {
      const previous = g.missions.find((m: any) => m.code === code - 1);
      await expect(
        command('resume_session', {
          missionId: previous.id,
          minutes: 15,
          note: 'Tidak boleh mundur setelah tahap lanjut',
        }),
      ).rejects.toThrow('LATER_SESSION_STARTED');
    }
    await command('finish_session', {
      missionId: mission.id,
      note: 'Terlanjur diakhiri tanpa kiriman',
    });
    await expect(
      command('start', { assignmentId: a.id }, user),
    ).rejects.toThrow('SESSION_ENDED');
    await expect(
      command(
        'resume_session',
        {
          missionId: mission.id,
          minutes: 15,
          note: 'Permintaan peserta tidak diizinkan',
        },
        user,
      ),
    ).rejects.toThrow('FORBIDDEN');
    await expect(
      command('resume_session', {
        missionId: mission.id,
        minutes: 15,
        note: 'abc',
      }),
    ).rejects.toThrow('REASON_REQUIRED');
    const resumeArgs = await command('resume_session', {
      missionId: mission.id,
      minutes: 15,
      note: 'Buka kembali supaya jawaban dikirim di aplikasi',
    });
    await rpc(admin, 'game_command', resumeArgs);
    expect((await game()).total).toBe(total);
    if (code < 5) {
      const next = g.missions.find((m: any) => m.code === code + 1);
      await expect(
        command('open_session', {
          missionId: next.id,
          minutes: 15,
          note: 'Harus menunggu sesi ini berakhir lagi',
        }),
      ).rejects.toThrow('PREVIOUS_SESSION_REQUIRED');
    }
    await command('start', { assignmentId: a.id }, user);
    let answer: Record<string, unknown>;
    if (code === 1)
      answer = {
        similarities: ['Suka membaca', 'Ingin belajar', 'Senang berdiskusi'],
        members: [participant],
      };
    else if (code === 4) {
      const task = (await game()).tasks.find((t: any) => !t.assignmentId);
      await command('claim', { assignmentId: a.id, taskId: task.id }, user);
      answer = {
        taskId: task.id,
        text: 'Kami membagi peran, membersihkan area dengan aman, dan memeriksa kondisi sebelum serta sesudahnya.',
      };
    } else
      answer = {
        text:
          code === 2
            ? Array.from(
                { length: 7 },
                (_, i) =>
                  `${i + 1}. Poin penting materi yang dicatat kelompok dari kajian.`,
              ).join('\n')
            : 'Dua kertas, satu alas dan satu zigzag. Semua berbagi peran, lalu uji koin di tengah selama 10 detik.',
      };
    await command('submit', { assignmentId: a.id, answer }, user);
    expect((await game()).total).toBe(total);
    const endArgs = await command('finish_session', {
      missionId: mission.id,
      note: 'Akhiri sebelum penilaian',
    });
    await rpc(admin, 'game_command', endArgs);
    g = await game();
    expect(g.total).toBe(total);
    expect(g.assignments.find((x: any) => x.id === a.id).state).toBe(
      'submitted',
    );
    const pending = g.assignments.find((x: any) => x.id === a.id);
    const approveArgs = await command('review', {
      assignmentId: a.id,
      submissionId: pending.submissions.at(-1).id,
      decision: 'approve',
      scores: Object.fromEntries(
        mission.rubric.map((r: any) => [r.key, r.max]),
      ),
      note: 'Hasil kelompok sudah diperiksa',
      observed: true,
      assisted: false,
    });
    total += points;
    await rpc(admin, 'game_command', approveArgs);
    g = await game();
    expect(g.total).toBe(total);
    expect(g.assignments.find((x: any) => x.id === a.id)).toMatchObject({
      state: 'completed',
      score: points,
    });
    expect(g.teams.find((t: any) => t.id === team).score).toBe(total);
    expect(
      g.ledger.filter((entry: any) => entry.assignmentId === a.id),
    ).toHaveLength(1);
    expect((await rpc(user, 'get_quiz_snapshot', [event, false])).canPlay).toBe(
      true,
    );
  },
);
it('opens the trail in order, reveals from fresh GPS fixes, and records 50 Lentera once after returning', async () => {
  const g = await game();
  const mission = g.missions.find((m: any) => m.code === 5);
  expect(mission.activity).toBe('trail');
  const assignment = g.assignments.find((a: any) => a.missionId === mission.id);
  const position = {
    latitude: -7.77,
    longitude: 110.395,
    accuracy: 8,
    timestamp: Date.now(),
  };
  const publish = (actor: string, fix = position) =>
    rpc(actor, 'publish_mabit_trail_location', [event, JSON.stringify(fix)]);
  const live = () => rpc(admin, 'get_mabit_trail_locations', [event]);
  await expect(publish(user)).rejects.toThrow('FORBIDDEN');
  const custom = waypoints.map((point) => ({ ...point, latitude: -7.78 }));
  const customRoute = JSON.stringify(custom);
  await expect(
    rpc(user, 'save_mabit_team_trail', [event, team, 0, customRoute, '[]']),
  ).rejects.toThrow('FORBIDDEN');
  const teamVersion = await rpc(admin, 'save_mabit_team_trail', [
    event,
    team,
    0,
    customRoute,
    '[]',
  ]);
  expect(
    (await rpc(admin, 'get_mabit_trail', [event, true])).teamRoutes[team]
      .waypoints,
  ).toEqual(custom);
  await rpc(admin, 'reset_mabit_team_trail', [event, team, teamVersion]);
  expect(
    (await rpc(user, 'get_mabit_trail', [event, false])).route.waypoints,
  ).toEqual(waypoints);
  const version = await rpc(admin, 'save_mabit_team_trail', [
    event,
    team,
    0,
    customRoute,
    '[]',
  ]);
  const updated = await rpc(admin, 'save_mabit_team_trail', [
    event,
    team,
    version,
    customRoute,
    '[]',
  ]);
  await expect(
    rpc(admin, 'reset_mabit_team_trail', [event, team, version]),
  ).rejects.toThrow('VERSION_CONFLICT');
  const playerRoute = await rpc(user, 'get_mabit_trail', [event, false]);
  expect(playerRoute.route.waypoints).toEqual(custom);
  expect(playerRoute.teamRoutes).toEqual({});
  await command('open_session', {
    missionId: mission.id,
    minutes: 30,
    note: 'Mulai jelajah pagi',
  });
  await command('start', { assignmentId: assignment.id }, user);
  await expect(publish(admin)).rejects.toThrow('FORBIDDEN');
  await expect(rpc(user, 'get_mabit_trail_locations', [event])).rejects.toThrow(
    'FORBIDDEN',
  );
  await publish(user);
  expect((await live()).locations[team]).toMatchObject({
    latitude: position.latitude,
    longitude: position.longitude,
    updatedAt: expect.any(String),
  });
  expect(
    (await rpc(user, 'get_mabit_trail', [event, false])).visits,
  ).toHaveLength(0);
  await db.query(
    "update public.trail_live_locations set received_at=received_at-interval '5 seconds' where assignment_id=$1",
    [assignment.id],
  );
  const moved = {
    ...position,
    longitude: position.longitude + 0.001,
    timestamp: position.timestamp + 1000,
  };
  await publish(user, moved);
  await publish(user, position);
  expect((await live()).locations[team].longitude).toBe(moved.longitude);
  await expect(
    rpc(admin, 'reset_mabit_team_trail', [event, team, updated]),
  ).rejects.toThrow('TRAIL_ROUTE_LOCKED');
  await expect(
    rpc(user, 'complete_mabit_trail', [event, '[3,1,4,2]']),
  ).rejects.toThrow('TRAIL_RETURN_REQUIRED');
  await expect(
    rpc(user, 'record_mabit_trail_visit', [event, 2, '[]']),
  ).rejects.toThrow('TRAIL_WRONG_POINT');
  const fixes = (point: (typeof waypoints)[number], accuracy: number) =>
    JSON.stringify([
      { ...point, accuracy, timestamp: Date.now() - 2000 },
      { ...point, accuracy, timestamp: Date.now() },
    ]);
  await expect(
    rpc(user, 'record_mabit_trail_visit', [event, 1, fixes(custom[0], 60)]),
  ).rejects.toThrow('TRAIL_GPS_ACCURACY');
  await expect(
    rpc(user, 'record_mabit_trail_visit', [event, 1, fixes(waypoints[0], 8)]),
  ).rejects.toThrow('TRAIL_GPS_DISTANCE');
  for (const [index, point] of custom.entries()) {
    const args = [event, index + 1, fixes(point, 8)];
    const visit = await rpc(user, 'record_mabit_trail_visit', args);
    expect(visit.visits).toHaveLength(index + 1);
    expect(
      (await rpc(user, 'record_mabit_trail_visit', args)).visits,
    ).toHaveLength(index + 1);
  }
  expect((await game()).total).toBe(total);
  await expect(
    rpc(user, 'complete_mabit_trail', [event, '[1,2,3,4]']),
  ).rejects.toThrow('TRAIL_WRONG_ORDER');
  await rpc(user, 'complete_mabit_trail', [event, '[3,1,4,2]']);
  await rpc(user, 'complete_mabit_trail', [event, '[3,1,4,2]']);
  expect((await live()).locations).toEqual({});
  await expect(publish(user)).rejects.toThrow('FORBIDDEN');
  total += 50;
  expect((await game()).total).toBe(total);
  expect((await rpc(user, 'get_quiz_snapshot', [event, false])).canPlay).toBe(
    true,
  );
  await command('finish_session', {
    missionId: mission.id,
    note: 'Jelajah selesai',
  });
  expect(
    (await game()).ledger.filter(
      (entry: any) => entry.assignmentId === assignment.id,
    ),
  ).toHaveLength(1);
});
it('reconciles the complete 190 Lentera and applies corrections once', async () => {
  let g = await game();
  expect(g.total).toBe(190);
  expect(
    g.assignments.every(
      (a: any) => a.state === 'completed' && a.sessionEndedAt,
    ),
  ).toBe(true);
  const m = g.missions.find((m: any) => m.code === 3),
    a = g.assignments.find((a: any) => a.missionId === m.id);
  const args = await command('correct', {
    assignmentId: a.id,
    score: 35,
    note: 'Koreksi rubrik berdasarkan hasil pemeriksaan',
  });
  await rpc(admin, 'game_command', args);
  g = await game();
  expect(g.total).toBe(185);
  expect(
    g.ledger
      .filter((entry: any) => entry.assignmentId === a.id)
      .reduce((sum: number, entry: any) => sum + entry.delta, 0),
  ).toBe(35);
  await db.query(
    'insert into public.event_finales(event_id,puzzle_started_at) values($1,now()) on conflict(event_id) do update set puzzle_started_at=now()',
    [event],
  );
  const last = g.missions.find((m: any) => m.code === 5);
  await expect(
    command('resume_session', {
      missionId: last.id,
      minutes: 15,
      note: 'Tidak boleh membuka lagi setelah penutup',
    }),
  ).rejects.toThrow('SESSION_RECOVERY_CLOSED');
});
