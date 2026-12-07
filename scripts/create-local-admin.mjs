import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { localRuntime, checked } from './local-runtime.mjs';

async function main() {
  const { values } = parseArgs({
    options: {
      email: { type: 'string' },
      event: { type: 'string', default: 'jejak-sahabat' },
    },
  });
  const parsed = z.email().safeParse(values.email?.trim().toLowerCase());
  if (!parsed.success)
    throw new Error(
      'Usage: npm run local:admin -- --email you@example.test --event jejak-sahabat',
    );
  const email = parsed.data;
  const { admin } = localRuntime(); // Rejects hosted/non-local Supabase URLs.
  const event = checked(
    await admin.from('events').select('id').eq('slug', values.event).single(),
    'Find event',
  );
  let user;
  for (let page = 1; ; page++) {
    const users = checked(
      await admin.auth.admin.listUsers({ page, perPage: 100 }),
      'Find Auth user',
    ).users;
    user = users.find((u) => u.email?.toLowerCase() === email);
    if (user || users.length < 100) break;
  }
  mkdirSync('.local', { recursive: true });
  const file = '.local/admin-users.json';
  const stored = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : [];
  if (!user) {
    const password = `Mabit-${randomBytes(18).toString('base64url')}!`;
    user = checked(
      await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      }),
      'Create local Auth user',
    ).user;
    stored.push({ email, password, userId: user.id });
    writeFileSync(file, JSON.stringify(stored, null, 2) + '\n');
    console.log(
      'New local login created. Password saved privately to .local/admin-users.json.',
    );
  } else {
    if (user.is_anonymous)
      throw new Error(
        'Admin must use a permanent email/password Auth account.',
      );
    console.log('Existing Auth account found; its password is unchanged.');
  }
  checked(
    await admin.from('event_staff').upsert(
      {
        event_id: event.id,
        auth_user_id: user.id,
        role: 'admin',
        active: true,
      },
      { onConflict: 'event_id,auth_user_id,role' },
    ),
    'Grant event admin',
  );
  console.log(
    `Admin access active: ${email} / ${values.event}. No OTP is required.`,
  );
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
