import webpush from 'web-push';
import { createClient } from '@supabase/supabase-js';
import { existsSync } from 'node:fs';
if (existsSync('.env.push')) process.loadEnvFile('.env.push');
const local = process.argv.includes('--local');
const runtime = local
  ? (await import('./local-runtime.mjs')).localRuntime()
  : null;
const client =
  runtime?.admin ??
  createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false } },
  );
const configuredResolveUrl = process.env.PUSH_RESOLVE_URL;
const resolveUrl =
  runtime &&
  (!configuredResolveUrl ||
    configuredResolveUrl === 'http://127.0.0.1:54321/functions/v1/push-message')
    ? new URL('/functions/v1/push-message', runtime.url).href
    : configuredResolveUrl;
if (
  !resolveUrl ||
  !process.env.PUSH_PRIVATE_KEY ||
  !process.env.PUSH_PUBLIC_KEY ||
  !process.env.PUSH_SUBJECT
)
  throw Error('Lengkapi konfigurasi .env.push / environment worker.');
webpush.setVapidDetails(
  process.env.PUSH_SUBJECT,
  process.env.PUSH_PUBLIC_KEY,
  process.env.PUSH_PRIVATE_KEY,
);
async function tick() {
  const closing = await client.rpc('finish_due_events');
  if (closing.error) throw Error('Status akhir acara belum bisa diperbarui.');
  const { data, error } = await client.rpc('claim_push_deliveries');
  if (error) throw Error('Antrean push belum bisa dibaca.');
  for (const d of data) {
    const { data: message, error: resolveError } = await client.rpc(
      'resolve_push',
      { p_delivery: d.id, p_token: d.token },
    );
    if (resolveError) continue;
    if (!message) {
      await client
        .from('push_deliveries')
        .update({ sent: true })
        .eq('id', d.id);
      continue;
    }
    try {
      await webpush.sendNotification(
        d.subscription,
        JSON.stringify({ resolveUrl, id: d.id, token: d.token }),
        { TTL: 60, timeout: 10000, urgency: 'high' },
      );
      await client
        .from('push_deliveries')
        .update({ sent: true })
        .eq('id', d.id);
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) {
        await client
          .from('push_subscriptions')
          .update({ active: false })
          .eq('id', d.subscriptionId);
        await client
          .from('push_deliveries')
          .update({ sent: true })
          .eq('id', d.id);
      }
    }
  }
}
do {
  try {
    await tick();
  } catch {
    console.error('Worker push gagal membaca antrean; akan dicoba lagi.');
    if (process.argv.includes('--once')) process.exitCode = 1;
  }
  if (process.argv.includes('--once')) break;
  await new Promise((r) => setTimeout(r, 3000));
} while (true);
