import { localRuntime, checked } from './local-runtime.mjs';
const args = process.argv.slice(2),
  apply = args.includes('--apply');
if (args.some((a) => a !== '--apply'))
  throw Error(
    'Gunakan local:retention untuk pratinjau atau local:retention -- --apply untuk menghapus data yang jatuh tempo.',
  );
const { admin } = localRuntime();
const cutoff = new Date(Date.now() - 90 * 86400000).toISOString();
const rows = checked(
  await admin
    .from('events')
    .select('id,slug,ends_at')
    .in('status', ['finished', 'archived'])
    .lte('ends_at', cutoff),
  'Daftar retensi',
);
const done = checked(
  await admin.from('retention_runs').select('event_id'),
  'Riwayat retensi',
);
const due = rows.filter((e) => !done.some((r) => r.event_id === e.id));
console.log(
  `${due.length} acara melewati 90 hari. ${apply ? 'Penghapusan dijalankan.' : 'Pratinjau; belum ada data yang dihapus.'}`,
);
for (const e of due) {
  if (apply)
    checked(
      await admin.rpc('purge_expired_event', { p_event: e.id }),
      'Penghapusan acara',
    );
  console.log(`${e.slug}: ${apply ? 'selesai' : 'jatuh tempo'}`);
}
