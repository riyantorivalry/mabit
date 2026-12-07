// Synthetic database only. Never connects to the event organizer's Supabase.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
const db = new PGlite(),
  event = 'd1c96752-6abe-45bb-8702-8d754ee3e815',
  admin = crypto.randomUUID(),
  user = crypto.randomUUID();
try {
  await db.exec(
    `create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key,email text,is_anonymous boolean not null default false,raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;`,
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
  await db.query(
    "insert into public.participants(event_id,nickname,status,checked_in_at) select $1,'Peserta Uji '||n,'checked_in',now() from generate_series(1,100)n",
    [event],
  );
  await db.query(
    "insert into public.participant_private select id,event_id,nickname,'+6281234567890','Depok',false,null,null,false,null,'2026-11-14' from public.participants where event_id=$1",
    [event],
  );
  const participant = (
    await db.query('select id from public.participants limit 1')
  ).rows[0].id;
  await db.query('insert into public.participant_bindings values($1,$2,$3)', [
    participant,
    event,
    user,
  ]);
  const image = 'data:image/jpeg;base64,/9j/' + 'A'.repeat(100000);
  for (let i = 0; i < 5; i++)
    await db.query(
      'insert into public.memory_photos(event_id,kind,participant_id,caption,image) values($1,$2,$3,$4,$5)',
      [
        event,
        i === 0 ? 'portrait' : 'personal_activity',
        participant,
        'Foto uji',
        image,
      ],
    );
  const results = {
    participants: 100,
    notes:
      'Synthetic PGlite SQL latency and JSON bytes; not an HTTP or Wi-Fi capacity test.',
    measurements: [],
  };
  async function measure(actor, name, args) {
    await db.exec(
      `set role authenticated;set "request.jwt.claim.sub"='${actor}'`,
    );
    const times = [];
    let value;
    for (let i = 0; i < 10; i++) {
      const start = performance.now();
      value = (
        await db.query(
          `select public.${name}(${args.map((_, i) => '$' + (i + 1)).join(',')}) value`,
          args,
        )
      ).rows[0].value;
      times.push(performance.now() - start);
    }
    await db.exec('reset role');
    times.sort((a, b) => a - b);
    results.measurements.push({
      name,
      bytes: Buffer.byteLength(JSON.stringify(value)),
      medianMs: Number(times[5].toFixed(2)),
    });
  }
  await measure(admin, 'get_staff_dashboard', [event]);
  await measure(admin, 'get_staff_dashboard_page', [
    event,
    0,
    '',
    'all',
    'all',
    false,
  ]);
  await measure(user, 'get_memory_snapshot', [event, false]);
  await measure(user, 'get_my_portrait', [event]);
  mkdirSync('.local', { recursive: true });
  writeFileSync(
    '.local/review-performance.json',
    JSON.stringify(results, null, 2) + '\n',
  );
  console.log(JSON.stringify(results, null, 2));
} finally {
  await db.close();
}
