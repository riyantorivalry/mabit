import { createClient } from '@supabase/supabase-js';
import { existsSync } from 'node:fs';
if (existsSync('.env.push')) process.loadEnvFile('.env.push');
const client = process.argv.includes('--local')
  ? (await import('./local-runtime.mjs')).localRuntime().admin
  : createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY,
      { auth: { persistSession: false } },
    );
let lastPurge = 0;
do {
  const { error } = await client.rpc('finish_due_events');
  if (error) {
    console.error('Penutupan otomatis belum bisa diproses.');
    if (process.argv.includes('--once')) process.exitCode = 1;
  }
  if (Date.now() - lastPurge > 3600000) {
    const purge = await client.rpc('purge_due_events');
    if (purge.error) {
      console.error('Retensi data belum berhasil; akan dicoba lagi.');
      if (process.argv.includes('--once')) process.exitCode = 1;
    } else lastPurge = Date.now();
  }
  if (process.argv.includes('--once')) break;
  await new Promise((r) => setTimeout(r, 5000));
} while (true);
