import webpush from 'web-push';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
if (!existsSync('.env.push')) {
  const keys = webpush.generateVAPIDKeys();
  writeFileSync(
    '.env.push',
    `PUSH_PUBLIC_KEY=${keys.publicKey}\nPUSH_PRIVATE_KEY=${keys.privateKey}\nPUSH_SUBJECT=https://example.com\nPUSH_RESOLVE_URL=http://127.0.0.1:54321/functions/v1/push-message\n`,
  );
}
const publicKey = readFileSync('.env.push', 'utf8').match(
  /^PUSH_PUBLIC_KEY=(.+)$/m,
)?.[1];
if (!publicKey) throw Error('PUSH_PUBLIC_KEY belum ada.');
const target = existsSync('.env.local') ? '.env.local' : '.env';
const env = existsSync(target) ? readFileSync(target, 'utf8') : '';
writeFileSync(
  target,
  env.replace(/^VITE_PUSH_PUBLIC_KEY=.*\r?\n?/m, '').trimEnd() +
    `\nVITE_PUSH_PUBLIC_KEY=${publicKey}\n`,
);
console.log(
  'Kunci lokal siap di berkas environment yang diabaikan Git. Tidak ada kunci privat di frontend.',
);
