import assert from 'node:assert/strict';
import { randomUUID, randomInt, randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { localRuntime, accounts, checked, signIn } from './local-runtime.mjs';
const runtime = localRuntime(),
  credentials = accounts(),
  admin = await signIn(runtime.client(), credentials.admin),
  stamp = Date.now();
const event = checked(
  await runtime.admin
    .from('events')
    .insert({
      slug: `event-flow-${stamp}`,
      title: 'Simulasi Alur Lengkap',
      description: 'Data sintetis',
      status: 'live',
      registration_open: true,
      capacity: 30,
    })
    .select('id')
    .single(),
  'Acara simulasi',
);
checked(
  await runtime.admin.from('event_staff').insert({
    event_id: event.id,
    auth_user_id: credentials.admin.userId,
    role: 'admin',
    active: true,
  }),
  'Admin simulasi',
);
const rpc = async (client, name, params) =>
  checked(await client.rpc(name, params), name);
async function invoke(client, name, body) {
  const result = await client.functions.invoke(name, { body });
  if (result.error) {
    let code = '';
    try {
      code = (await result.error.context?.json())?.code;
    } catch {}
    throw Error(`${name}: ${code || result.error.message}`);
  }
  return result.data;
}
const password = 'Mabit-' + randomBytes(16).toString('hex') + '!',
  email = `staff-${stamp}@mabit.test`;
let roster = await rpc(admin, 'get_event_staff', { p_event: event.id });
await invoke(admin, 'staff-admin', {
  eventId: event.id,
  version: roster.version,
  operation: 'create',
  name: 'Panitia Simulasi',
  email,
  password,
  role: 'admin',
});
const newStaff = await signIn(runtime.client(), { email, password });
await rpc(newStaff, 'get_staff_dashboard', { p_event: event.id });
roster = await rpc(admin, 'get_event_staff', { p_event: event.id });
assert(roster.members.some((m) => m.email === email && m.role === 'admin'));
await invoke(admin, 'staff-admin', {
  eventId: event.id,
  version: roster.version,
  operation: 'grant',
  name: '',
  email,
  role: 'facilitator',
});
console.log(
  'PASS: admin membuat akun panitia tanpa OTP; akun baru bisa login; akun lama diberi akses tanpa mengganti password.',
);
const people = [];
for (let i = 0; i < 3; i++) {
  const client = runtime.client();
  checked(await client.auth.signInAnonymously(), 'Peserta tanpa OTP');
  const result = await invoke(client, 'registration', {
    operation: 'register',
    eventId: event.id,
    requestId: randomUUID(),
    privacyNoticeVersion: '2026-11-14',
    form: {
      fullName: 'Peserta Simulasi ' + i,
      nickname: ['Ahmad Uji', 'Budi Uji', 'Cahya Uji'][i],
      phone: `0812${randomInt(10000000, 99999999)}`,
      origin: 'Bekasi',
      isStudying: false,
      isWorking: false,
      studyMajor: null,
      institution: null,
      occupation: null,
      privacyAccepted: true,
      photoConsent: false,
    },
  });
  await invoke(admin, 'check-in', {
    eventId: event.id,
    ticket: result.recoveryCode,
    confirm: true,
  });
  people.push({ client, id: result.participantId });
}
async function group(action, payload) {
  const data = await rpc(admin, 'get_staff_dashboard', { p_event: event.id });
  await rpc(admin, 'manage_teams', {
    p_event: event.id,
    p_action: action,
    p_version: data.rosterVersion,
    p_payload: { reason: 'Pembagian simulasi', ...payload },
  });
}
await group('create', {
  companionName: 'Salman Al-Farisi',
  label: '',
  capacity: 8,
});
await group('create', {
  companionName: 'Bilal bin Rabah',
  label: '',
  capacity: 8,
});
const teams = (await rpc(admin, 'get_staff_dashboard', { p_event: event.id }))
    .teams,
  t1 = teams[0].id,
  t2 = teams[1].id;
for (const [i, p] of people.entries())
  await group('assign', { participantId: p.id, teamId: i === 1 ? t2 : t1 });
const game = () =>
  rpc(admin, 'get_game_snapshot', { p_event: event.id, p_staff: true });
async function cmd(action, payload = {}, client = admin) {
  const data = await game(),
    a = data.assignments.find((a) => a.id === payload.assignmentId);
  return rpc(client, 'game_command', {
    p_event: event.id,
    p_action: action,
    p_request: randomUUID(),
    p_version: a ? a.version : data.gameVersion,
    p_payload: payload,
  });
}
await cmd('prepare');
await cmd('operator', {
  teamId: t1,
  participantId: people[0].id,
  note: 'Pengirim satu',
});
await cmd('operator', {
  teamId: t2,
  participantId: people[1].id,
  note: 'Pengirim dua',
});
await cmd('launch');
const quiz = (client) =>
  rpc(client, 'get_quiz_snapshot', { p_event: event.id, p_staff: false });
assert((await quiz(people[0].client)).canPlay);
let data = await game(),
  m1 = data.missions.find((m) => m.code === 1),
  m2 = data.missions.find((m) => m.code === 2);
const blocked = await admin.rpc('game_command', {
  p_event: event.id,
  p_action: 'open',
  p_request: randomUUID(),
  p_version: 0,
  p_payload: {
    assignmentId: data.assignments.find(
      (a) => a.teamId === t1 && a.missionId === m2.id,
    ).id,
    minutes: 15,
    note: 'Tidak boleh melompati',
  },
});
assert(blocked.error?.message.includes('PREVIOUS_SESSION_REQUIRED'));
await cmd('open_session', {
  missionId: m1.id,
  minutes: 15,
  note: 'Mulai sesi pertama',
});
assert(!(await quiz(people[0].client)).canPlay);
data = await game();
const a = data.assignments.find(
  (a) => a.teamId === t1 && a.missionId === m1.id,
);
await cmd('start', { assignmentId: a.id }, people[0].client);
await cmd(
  'submit',
  {
    assignmentId: a.id,
    answer: {
      similarities: ['Suka membaca', 'Suka berbagi', 'Ingin belajar'],
      members: [people[0].id, people[2].id],
    },
  },
  people[0].client,
);
data = await game();
await cmd('review', {
  assignmentId: a.id,
  submissionId: data.assignments.find((x) => x.id === a.id).submissions.at(-1)
    .id,
  decision: 'approve',
  scores: {},
  observed: true,
  assisted: false,
  note: '',
});
assert((await quiz(people[0].client)).canPlay);
assert((await quiz(people[2].client)).canPlay);
assert(!(await quiz(people[1].client)).canPlay);
await cmd('finish_session', { missionId: m1.id, note: 'Akhiri sesi pertama' });
assert((await quiz(people[1].client)).canPlay);
assert.equal((await game()).total, 30);
console.log(
  'PASS: misi berurutan, sesi bisa diakhiri tanpa poin otomatis, anggota kelompok selesai bisa kuis dengan sisa waktu.',
);
const friend = (client) =>
  rpc(client, 'get_friend_snapshot', { p_event: event.id, p_staff: false });
const target = await friend(people[1].client),
  payload = {
    code: target.code,
    nickname: 'Budi Uji',
    origin: 'Bekasi',
    hobby: 'Bersepeda',
    likes: 'Buku',
    dislikes: 'Keramaian',
    met: true,
  };
await rpc(people[0].client, 'add_acquaintance', {
  p_event: event.id,
  p_payload: payload,
});
await rpc(people[0].client, 'add_acquaintance', {
  p_event: event.id,
  p_payload: payload,
});
assert.equal((await friend(people[0].client)).count, 1);
const photo = 'data:image/jpeg;base64,/9j/AA=='; // Permission/metadata fixture; browser test supplies a real canvas JPEG.
await rpc(people[0].client, 'manage_memory', {
  p_event: event.id,
  p_action: 'photo',
  p_payload: { kind: 'portrait', image: photo, caption: 'Foto simulasi' },
});
await rpc(admin, 'manage_memory', {
  p_event: event.id,
  p_action: 'photo',
  p_payload: {
    kind: 'group',
    teamId: t1,
    image: photo,
    caption: 'Kelompok simulasi',
  },
});
await rpc(admin, 'manage_memory', {
  p_event: event.id,
  p_action: 'settings',
  p_payload: {
    version: 0,
    intro: 'Makasih sudah ikut.',
    activities: 'Kita saling kenal dan mengerjakan misi bersama.',
    meaning: 'Belajar mendengar, berbagi, dan menjaga amanah.',
  },
});
let state = await quiz(people[0].client);
await rpc(admin, 'set_quiz_ranking', {
  p_event: event.id,
  p_action: 'hide',
  p_version: state.rankingVersion,
});
assert.deepEqual((await friend(people[0].client)).leaderboard, []);
state = await quiz(people[0].client);
await rpc(admin, 'set_quiz_ranking', {
  p_event: event.id,
  p_action: 'reveal',
  p_version: state.rankingVersion,
});
const finale = await rpc(admin, 'get_finale_snapshot', {
  p_event: event.id,
  p_staff: true,
});
await rpc(admin, 'finale_command', {
  p_event: event.id,
  p_action: 'unlock',
  p_request: randomUUID(),
  p_version: finale.version,
  p_payload: { note: 'Penutupan simulasi buku kenangan' },
});
const book = await rpc(people[0].client, 'get_memory_snapshot', {
    p_event: event.id,
    p_staff: false,
  }),
  other = await rpc(people[1].client, 'get_memory_snapshot', {
    p_event: event.id,
    p_staff: false,
  });
assert(book.unlocked);
assert.equal(book.identity.friendCount, 1);
assert.equal(book.identity.teamRank, 1);
assert.equal(book.photos.length, 2);
assert.equal(other.photos.length, 0);
assert.equal(book.friends[0].dislikes, 'Keramaian');
mkdirSync('.local', { recursive: true });
writeFileSync(
  '.local/event-flow-latest.json',
  JSON.stringify(
    {
      slug: `event-flow-${stamp}`,
      eventId: event.id,
      checks: 'passed',
      participants: people.map((p) => p.id),
      completedAt: new Date().toISOString(),
    },
    null,
    2,
  ) + '\n',
);
writeFileSync(
  '.local/event-flow-session.json',
  JSON.stringify({
    session: (await people[0].client.auth.getSession()).data.session,
    friendCode: target.code,
    friendNickname: 'Budi Uji',
  }),
);
console.log(
  'PASS: kenalan unik, hobi/suka/tidak suka privat, peringkat akhir, dan buku berfoto dengan data tiap peserta terpisah.',
);
