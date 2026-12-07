import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createClient } from '@supabase/supabase-js';

export function localRuntime() {
  const cli = resolve('node_modules/supabase/dist/supabase.js');
  const raw = execFileSync(process.execPath, [cli, 'status', '-o', 'json'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  const data = JSON.parse(
    raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1),
  );
  const url = data.API_URL;
  if (
    !url ||
    !['127.0.0.1', 'localhost', '::1'].includes(new URL(url).hostname)
  )
    throw new Error('Setup ini hanya boleh digunakan pada Supabase lokal.');
  const anonKey = data.ANON_KEY || data.PUBLISHABLE_KEY,
    secretKey = data.SERVICE_ROLE_KEY || data.SECRET_KEY;
  if (!anonKey || !secretKey)
    throw new Error(
      'Kunci Supabase lokal belum tersedia. Jalankan Supabase terlebih dahulu.',
    );
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  return {
    url,
    anonKey,
    admin: createClient(url, secretKey, options),
    client: () => createClient(url, anonKey, options),
  };
}
export function checked(result, label) {
  if (result.error)
    throw new Error(
      `${label}: ${result.error.code || ''} ${result.error.message}`,
    );
  return result.data;
}
export function accounts() {
  return JSON.parse(readFileSync('.local/demo-accounts.json', 'utf8'));
}
export async function signIn(client, account) {
  checked(
    await client.auth.signInWithPassword({
      email: account.email,
      password: account.password,
    }),
    'Login akun lokal',
  );
  return client;
}
