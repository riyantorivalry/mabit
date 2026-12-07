import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { localRuntime, checked } from './local-runtime.mjs';

async function main() {
  const { url, anonKey, admin } = localRuntime();
  mkdirSync('.local', { recursive: true });
  if (existsSync('.env.local')) {
    const existing = readFileSync('.env.local', 'utf8')
      .match(/^VITE_SUPABASE_URL=(.+)$/m)?.[1]
      ?.trim();
    if (
      existing &&
      !['127.0.0.1', 'localhost'].includes(new URL(existing).hostname)
    )
      throw new Error(
        '.env.local menunjuk project nonlokal. Setup tidak menimpanya.',
      );
  }
  const source = existsSync('.env.local')
    ? readFileSync('.env.local', 'utf8')
    : '';
  const updates = {
    VITE_SUPABASE_URL: url,
    VITE_SUPABASE_PUBLISHABLE_KEY: anonKey,
    VITE_EVENT_SLUG: 'jejak-sahabat',
  };
  const lines = source
    .split(/\r?\n/)
    .filter(
      (l) => l && !Object.keys(updates).some((k) => l.startsWith(k + '=')),
    );
  writeFileSync(
    '.env.local',
    [
      ...lines,
      ...Object.entries(updates).map(([k, v]) => `${k}=${v}`),
      '',
    ].join('\n'),
  );
  let backend = existsSync('supabase/.env.local')
    ? readFileSync('supabase/.env.local', 'utf8')
    : '';
  if (!/^REGISTRATION_HMAC_SECRET=\S{32,}$/m.test(backend))
    backend += `\nREGISTRATION_HMAC_SECRET=${randomBytes(32).toString('hex')}\n`;
  if (!/^ALLOWED_ORIGINS=/m.test(backend))
    backend +=
      'ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174\n';
  writeFileSync('supabase/.env.local', backend.trim() + '\n');
  const previous = existsSync('.local/demo-accounts.json')
    ? JSON.parse(readFileSync('.local/demo-accounts.json', 'utf8'))
    : {};
  const users = checked(
    await admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    'Daftar akun uji',
  ).users;
  const result = {};
  for (const [role, email] of [
    ['admin', 'panitia@mabit.test'],
    ['display', 'layar@mabit.test'],
    ['facilitator', 'fasilitator@mabit.test'],
  ]) {
    const saved = previous[role],
      password =
        saved?.password || `Mabit-${randomBytes(15).toString('base64url')}!`;
    let user = users.find((u) => u.email === email);
    if (!user)
      user = checked(
        await admin.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
        }),
        'Buat akun uji',
      ).user;
    else if (!saved || saved.userId !== user.id)
      checked(
        await admin.auth.admin.updateUserById(user.id, {
          password,
          email_confirm: true,
        }),
        'Aktifkan akun uji',
      );
    result[role] = { email, password, userId: user.id };
  }
  let event = checked(
    await admin
      .from('events')
      .select('id,starts_at')
      .eq('slug', 'jejak-sahabat')
      .maybeSingle(),
    'Acara uji',
  );
  if (!event)
    event = checked(
      await admin
        .from('events')
        .insert({
          slug: 'jejak-sahabat',
          title: 'Mabit Pemuda MTA Cabang Depok, DIY',
          description: 'Semalam menjalin ukhuwah. Selangkah membawa perubahan.',
          location: 'Ruang simulasi lokal',
          capacity: 100,
          registration_open: true,
          status: 'live',
        })
        .select('id,starts_at')
        .single(),
      'Buat acara uji',
    );
  if (!event.starts_at) {
    const now = new Date(),
      end = new Date(now.getTime() + 86400000);
    checked(
      await admin
        .from('events')
        .update({
          title: 'Mabit Pemuda MTA Cabang Depok, DIY',
          location: 'Ruang simulasi lokal',
          starts_at: now.toISOString(),
          ends_at: end.toISOString(),
        })
        .eq('id', event.id),
      'Jadwal simulasi',
    );
  }
  for (const [role, account] of Object.entries(result))
    checked(
      await admin.from('event_staff').upsert(
        {
          event_id: event.id,
          auth_user_id: account.userId,
          role,
          active: true,
        },
        { onConflict: 'event_id,auth_user_id,role' },
      ),
      'Akses akun uji',
    );
  writeFileSync(
    '.local/demo-accounts.json',
    JSON.stringify(result, null, 2) + '\n',
  );
  console.log('Environment frontend/backend lokal siap. OTP tidak dipakai.');
  console.log(
    'Acara manual: jejak-sahabat (progres yang sudah ada dipertahankan).',
  );
  console.log(
    'Akun panitia, layar, dan fasilitator: .local/demo-accounts.json',
  );
  console.log('Simpan berkas ini secara privat; tidak dimasukkan ke Git.');
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
