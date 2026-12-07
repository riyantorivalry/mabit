import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { localRuntime, accounts, signIn, checked } from './local-runtime.mjs';
const runtime = localRuntime(),
  admin = await signIn(runtime.client(), accounts().admin),
  stamp = Date.now();
const form = (slug, start, end) => ({
  slug,
  title: 'Mabit simulasi jadwal ' + stamp,
  description: 'Simulasi terpisah untuk jadwal otomatis.',
  location: 'Depok DIY',
  startsAt: new Date(start).toISOString(),
  endsAt: new Date(end).toISOString(),
  capacity: 30,
  registrationOpen: true,
});
const rpc = async (name, args) => checked(await admin.rpc(name, args), name);
const future = await rpc('manage_event', {
  p_id: null,
  p_version: 0,
  p_payload: form('schedule-' + stamp, stamp + 3600000, stamp + 7200000),
});
const due = await rpc('manage_event', {
  p_id: null,
  p_version: 0,
  p_payload: form('expiry-' + stamp, stamp - 60000, Date.now() + 8000),
});
const list = await rpc('get_managed_events', {});
assert(list.events.some((e) => e.id === future.id && e.canEdit));
assert.equal(
  checked(
    await admin.rpc('get_quiz_snapshot', { p_event: future.id, p_staff: true }),
    'Bank acara baru',
  ).questions.length,
  100,
);
// Observe the persisted status directly, without a dashboard call that could close due events.
const start = Date.now();
let closed = false;
while (Date.now() - start < 25000) {
  const row = checked(
    await runtime.admin
      .from('events')
      .select('status,registration_open,auto_finished_at')
      .eq('id', due.id)
      .single(),
    'Jadwal otomatis',
  );
  if (row.status === 'finished') {
    assert.equal(row.registration_open, false);
    assert(row.auto_finished_at);
    closed = true;
    break;
  }
  await new Promise((resolve) => setTimeout(resolve, 1000));
}
assert(closed, 'event-clock harus berjalan untuk menutup acara otomatis');
assert.equal(
  checked(
    await runtime.admin
      .from('events')
      .select('status')
      .eq('id', future.id)
      .single(),
    'Acara lain',
  ).status,
  'live',
);
writeFileSync(
  '.local/events-latest.json',
  JSON.stringify(
    { future, due, checks: 'passed', completedAt: new Date().toISOString() },
    null,
    2,
  ),
);
console.log(
  'PASS: beberapa acara, link unik, akses admin per acara, bank soal terpisah, serta penutupan otomatis oleh worker tanpa dashboard terbuka.',
);
