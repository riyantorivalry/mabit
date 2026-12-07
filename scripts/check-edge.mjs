import { execFileSync } from 'node:child_process';
import { readdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
const localDeno = resolve('.local/deno/node_modules/@deno/win32-x64/deno.exe');
const deno =
  process.env.DENO_BIN || (existsSync(localDeno) ? localDeno : 'deno');
try {
  for (const dir of readdirSync('supabase/functions', {
    withFileTypes: true,
  }).filter((d) => d.isDirectory())) {
    execFileSync(
      deno,
      [
        'check',
        '--config',
        resolve('supabase/functions', dir.name, 'deno.json'),
        resolve('supabase/functions', dir.name, 'index.ts'),
      ],
      { stdio: 'inherit', windowsHide: true },
    );
  }
} catch (error) {
  console.error(
    error.code === 'ENOENT'
      ? 'Deno belum tersedia. Pasang Deno atau isi DENO_BIN dengan path executable Deno.'
      : 'Type-check Edge Functions gagal.',
  );
  process.exitCode = 1;
}
