import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { randomUUID, randomInt } from 'node:crypto';
import { localRuntime, checked, accounts, signIn } from './local-runtime.mjs';

async function invoke(client, name, body) {
  const result = await client.functions.invoke(name, { body });
  if (result.error) {
    let code = '';
    try {
      code = (await result.error.context?.json())?.code || '';
    } catch {}
    throw new Error(`${name}: ${code || result.error.message}`);
  }
  return result.data;
}
async function main() {
  const runtime = localRuntime(),
    credentials = accounts(),
    staff = await signIn(runtime.client(), credentials.admin),
    display = await signIn(runtime.client(), credentials.display);
  if (existsSync('.local/e2e-latest.json')) {
    const legacy = JSON.parse(readFileSync('.local/e2e-latest.json', 'utf8')),
      person = legacy.participants?.find((p) =>
        /^[a-f0-9]{64}$/.test(p.recoveryCode),
      );
    if (person) {
      const old = await invoke(staff, 'check-in', {
        eventId: legacy.eventId,
        ticket: person.recoveryCode,
        confirm: false,
      });
      assert.equal(old.participantId, person.participantId);
      console.log(
        'PASS: kode pemulihan panjang versi lama diterima pada check-in.',
      );
    }
  }
  const stamp = Date.now(),
    slug = `e2e-${stamp}`;
  const event = checked(
    await runtime.admin
      .from('events')
      .insert({
        slug,
        title: 'Simulasi E2E Jejak Sahabat',
        description: 'Data sintetis pengujian; acara manual tetap terpisah.',
        location: 'Simulasi lokal',
        capacity: 20,
        registration_open: true,
        status: 'live',
        starts_at: new Date().toISOString(),
        ends_at: new Date(stamp + 86400000).toISOString(),
      })
      .select('id')
      .single(),
    'Acara E2E',
  );
  const eventId = event.id;
  for (const [role, account] of Object.entries(credentials))
    checked(
      await runtime.admin.from('event_staff').insert({
        event_id: eventId,
        auth_user_id: account.userId,
        role,
        active: true,
      }),
      'Akses E2E',
    );
  const people = [];
  for (let i = 0; i < 2; i++) {
    const client = runtime.client();
    checked(await client.auth.signInAnonymously(), 'Sesi peserta tanpa OTP');
    const requestId = randomUUID(),
      body = {
        operation: 'register',
        eventId,
        requestId,
        privacyNoticeVersion: '2026-11-14',
        form: {
          fullName: `Peserta Uji ${i + 1}`,
          nickname: `Sahabat ${i + 1}`,
          phone: `+62812${randomInt(10000000, 99999999)}`,
          origin: 'Data Uji Lokal',
          isStudying: i === 0,
          studyMajor: i === 0 ? 'Informatika' : null,
          institution: i === 0 ? 'Kampus Simulasi' : null,
          isWorking: true,
          occupation: 'Pekerjaan Simulasi',
          privacyAccepted: true,
          photoConsent: false,
        },
      };
    const receipt = await invoke(client, 'registration', body);
    assert(
      receipt.participantId && receipt.ticketToken && receipt.recoveryCode,
    );
    assert.match(receipt.recoveryCode, /^[A-HJ-NP-Z2-9]{8}$/);
    people.push({ client, ...receipt });
    const preview = await invoke(staff, 'check-in', {
      eventId,
      ticket: `JS-TICKET:${receipt.ticketToken}`,
      confirm: false,
    });
    assert.equal(preview.status, 'registered');
    const manualCode =
      receipt.recoveryCode.slice(0, 4).toLowerCase() +
      '-' +
      receipt.recoveryCode.slice(4).toLowerCase();
    const arrived = await invoke(staff, 'check-in', {
      eventId,
      ticket: manualCode,
      confirm: true,
    });
    assert.equal(arrived.status, 'checked_in');
    const repeat = await invoke(staff, 'check-in', {
      eventId,
      ticket: receipt.ticketToken,
      confirm: true,
    });
    assert.equal(repeat.alreadyCheckedIn, true);
  }
  console.log(
    'PASS: registrasi anonim tanpa OTP, tiket, preview, dan check-in berulang.',
  );
  const roster = async () =>
    checked(
      await staff.rpc('get_staff_dashboard', { p_event: eventId }),
      'Roster',
    );
  async function grouping(action, payload = {}) {
    const state = await roster();
    checked(
      await staff.rpc('manage_teams', {
        p_event: eventId,
        p_action: action,
        p_version: state.rosterVersion,
        p_payload: { reason: 'Simulasi end-to-end lokal', ...payload },
      }),
      'Pembagian kelompok',
    );
  }
  await grouping('initialize');
  await grouping('auto');
  const assigned = await roster();
  const game = async (client = staff, asStaff = true) =>
    checked(
      await client.rpc('get_game_snapshot', {
        p_event: eventId,
        p_staff: asStaff,
      }),
      'Snapshot game',
    );
  async function command(
    action,
    payload = {},
    client = staff,
    requestId = randomUUID(),
    version,
  ) {
    const s = await game();
    const a = s.assignments.find((a) => a.id === payload.assignmentId);
    checked(
      await client.rpc('game_command', {
        p_event: eventId,
        p_action: action,
        p_request: requestId,
        p_version: version ?? (a ? a.version : s.gameVersion),
        p_payload: payload,
      }),
      'Game ' + action,
    );
  }
  await command('prepare');
  for (const person of people) {
    person.teamId = assigned.participants.find(
      (p) => p.id === person.participantId,
    ).teamId;
    assert(person.teamId);
    await command('operator', {
      teamId: person.teamId,
      participantId: person.participantId,
      note: 'Operator akun uji',
    });
    await command('care_task', {
      description: `Tugas kepedulian untuk ${person.participantId.slice(0, 8)}`,
    });
  }
  await command('launch');
  const started = await game();
  assert.equal(started.target, 266);
  for (let code = 1; code <= 5; code++) {
    const mission = (await game()).missions.find((m) => m.code === code);
    await command('open_session', {
      missionId: mission.id,
      minutes: 15,
      location: 'Pos Simulasi',
      note: 'Mulai sesi simulasi',
    });
    for (const person of people) {
      let snapshot = await game(),
        a = snapshot.assignments.find(
          (a) => a.teamId === person.teamId && a.missionId === mission.id,
        );
      await command('start', { assignmentId: a.id }, person.client);
      let answer =
        code === 1
          ? {
              similarities: [
                'Suka membaca',
                'Suka berbagi cerita',
                'Ingin belajar bersama',
              ],
              members: [person.participantId],
            }
          : {
              text: `Jawaban kelompok untuk misi ${code}, telah didiskusikan bersama.`,
            };
      if (code === 5) {
        snapshot = await game();
        const task = snapshot.tasks.find((t) => !t.assignmentId);
        await command(
          'claim',
          { assignmentId: a.id, taskId: task.id },
          person.client,
        );
        answer = {
          text: 'Tugas selesai dan telah diperiksa.',
          taskId: task.id,
        };
      }
      await command('submit', { assignmentId: a.id, answer }, person.client);
      snapshot = await game();
      a = snapshot.assignments.find((v) => v.id === a.id);
      const review = {
        assignmentId: a.id,
        submissionId: a.submissions.at(-1).id,
        decision: 'approve',
        observed: true,
        scores: Object.fromEntries(mission.rubric.map((r) => [r.key, r.max])),
        note: 'Aktivitas simulasi telah diperiksa.',
      };
      const request = randomUUID(),
        version = a.version;
      await command('review', review, staff, request, version);
      await command('review', review, staff, request, version);
    }
    await command('finish_session', {
      missionId: mission.id,
      note: 'Akhiri sesi simulasi',
    });
  }
  const scored = await game();
  assert.equal(scored.total, 380);
  assert.equal(scored.ledger.length, 10);
  assert(
    scored.teams
      .filter((t) => people.some((p) => p.teamId === t.id))
      .every((t) => t.score === 190),
  );
  console.log(
    'PASS: lima misi, dua kelompok, review berulang, total 380 Lentera tanpa duplikasi.',
  );
  await command('mode', { mode: 'quiet', note: 'Uji mode hening' });
  const quiet = checked(
    await display.rpc('get_display_snapshot', { p_event: eventId }),
    'Proyektor hening',
  );
  assert.equal(quiet.total, null);
  assert.deepEqual(quiet.teams, []);
  await command('mode', { mode: 'active', note: 'Simulasi dilanjutkan' });
  const finale = async () =>
    checked(
      await staff.rpc('get_finale_snapshot', {
        p_event: eventId,
        p_staff: true,
      }),
      'Finale',
    );
  async function close(
    action,
    payload = {},
    client = staff,
    version,
    requestId = randomUUID(),
  ) {
    const state = await finale();
    checked(
      await client.rpc('finale_command', {
        p_event: eventId,
        p_action: action,
        p_request: requestId,
        p_version: version ?? state.version,
        p_payload: payload,
      }),
      'Penutup ' + action,
    );
  }
  await close('start_puzzle');
  for (const person of people)
    await close('issue', { teamId: person.teamId }, person.client);
  const puzzle = await finale();
  await close('order', {
    fragmentIds: [...puzzle.fragments]
      .sort((a, b) => a.sequence - b.sequence)
      .map((f) => f.id),
  });
  await close('complete_puzzle');
  assert.equal((await finale()).phase, 'ready');
  const locked = checked(
    await people[0].client.rpc('get_capsule_snapshot', { p_event: eventId }),
    'Kapsul terkunci',
  );
  assert.equal(locked.unlocked, false);
  await close('message', {
    message:
      'Terima kasih sudah menjalani simulasi dari awal hingga Sesi Penutup.',
  });
  const before = await finale(),
    request = randomUUID();
  await close('unlock', {}, staff, before.version, request);
  await close('unlock', {}, staff, before.version, request);
  const capsule = checked(
    await people[0].client.rpc('get_capsule_snapshot', { p_event: eventId }),
    'Kapsul peserta',
  );
  assert.equal(capsule.unlocked, true);
  assert.equal(capsule.award.completedMissions, 5);
  assert.equal(capsule.survey, null);
  await close(
    'survey',
    {
      madeFriend: true,
      favorite: 'Lima misi dan puzzle penutup',
      improvement: 'Data uji otomatis',
    },
    people[0].client,
    0,
  );
  const projected = checked(
    await display.rpc('get_display_snapshot', { p_event: eventId }),
    'Proyektor',
  );
  assert.equal(projected.phase, 'unlocked');
  assert(!JSON.stringify(projected).includes('Data uji otomatis'));
  assert(!Object.keys(projected).includes('participants'));
  const denied = await people[0].client.rpc('get_staff_dashboard', {
    p_event: eventId,
  });
  assert(denied.error);
  const recovered = runtime.client();
  checked(await recovered.auth.signInAnonymously(), 'Sesi pemulihan');
  const enteredCode =
    people[0].recoveryCode.slice(0, 4) + ' ' + people[0].recoveryCode.slice(4);
  const replacement = await invoke(recovered, 'registration', {
    operation: 'recover',
    eventId,
    recoveryCode: enteredCode,
  });
  assert.equal(replacement.participantId, people[0].participantId);
  assert.match(replacement.recoveryCode, /^[A-HJ-NP-Z2-9]{8}$/);
  assert(
    (await people[0].client.rpc('get_capsule_snapshot', { p_event: eventId }))
      .error,
  );
  assert(
    checked(
      await recovered.rpc('get_capsule_snapshot', { p_event: eventId }),
      'Kapsul setelah pemulihan',
    ).award,
  );
  mkdirSync('.local', { recursive: true });
  writeFileSync(
    '.local/e2e-latest.json',
    JSON.stringify(
      {
        eventId,
        slug,
        total: scored.total,
        checks: 'passed',
        participants: [
          {
            participantId: people[0].participantId,
            recoveryCode: replacement.recoveryCode,
          },
          ...people.slice(1).map((p) => ({
            participantId: p.participantId,
            recoveryCode: p.recoveryCode,
          })),
        ],
      },
      null,
      2,
    ) + '\n',
  );
  console.log(
    'PASS: mode hening, puzzle, Pesan & Kartu Kenangan, survei privat, dan pemulihan binding.',
  );
  console.log(
    `Acara pengujian lengkap: ${slug}. Acara manual jejak-sahabat tidak diubah.`,
  );
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
