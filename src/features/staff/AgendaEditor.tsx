import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Plus, Upload } from 'lucide-react';
import { z } from 'zod';
import {
  agendaItems,
  proposalAgenda,
  readAgendaCsv,
  usesDepokProposal,
  type AgendaItem,
} from '../registration/agendaData';
import type { MabitEvent } from '../registration/api';
import { staffClient } from './api';

const savedAgenda = z.object({ version: z.number(), items: agendaItems });
const blank = { day: 1, start: '', end: '', activity: '', lead: '' };
type AgendaEvent = Pick<
  MabitEvent,
  'id' | 'slug' | 'title' | 'starts_at' | 'ends_at'
>;

export default function AgendaEditor({ event }: { event: AgendaEvent }) {
  const query = useQuery({
    queryKey: ['agenda-editor', event.id],
    queryFn: async () => {
      const { data, error } = await staffClient!.rpc('get_event_agenda', {
        p_event: event.id,
      });
      if (error) throw Error('Susunan acara belum bisa dimuat.');
      return savedAgenda.parse(data);
    },
  });
  if (query.isPending) return <p role="status">Memuat susunan acara…</p>;
  if (!query.data || query.error)
    return (
      <div className="game-panel">
        <p role="alert">{query.error?.message}</p>
        <button
          type="button"
          className="secondary"
          onClick={() => void query.refetch()}
        >
          Coba lagi
        </button>
      </div>
    );
  return (
    <AgendaDraft key={query.data.version} event={event} saved={query.data} />
  );
}

function AgendaDraft({
  event,
  saved,
}: {
  event: AgendaEvent;
  saved: z.infer<typeof savedAgenda>;
}) {
  const cache = useQueryClient();
  const rowKey = useRef(0);
  const [rows, setRows] = useState(() =>
    (saved.items.length
      ? saved.items
      : usesDepokProposal(event)
        ? proposalAgenda
        : [blank]
    ).map((item) => ({ ...item, key: rowKey.current++ })),
  );
  const [notice, setNotice] = useState('');
  const [problem, setProblem] = useState('');
  const [importing, setImporting] = useState(false);
  const save = useMutation({
    mutationFn: async () => {
      const parsed = agendaItems.safeParse(rows);
      if (!parsed.success || !rows.length)
        throw Error('Isi kegiatan dan jam mulai serta selesai yang berbeda.');
      const { error } = await staffClient!.rpc('save_event_agenda', {
        p_event: event.id,
        p_version: saved.version,
        p_items: parsed.data.map((item) => ({
          ...item,
          lead: item.lead ?? '',
        })),
      });
      if (error) {
        if (error.message.includes('VERSION_CONFLICT'))
          throw Error(
            'Panitia lain sudah menyimpan jadwal. Buka ulang menu sebelum menyimpan lagi.',
          );
        if (error.message.includes('FORBIDDEN'))
          throw Error('Hanya admin acara yang bisa menyimpan susunan acara.');
        throw Error(
          'Susunan acara belum bisa disimpan. Cek isian dan coba lagi.',
        );
      }
    },
    onSuccess: async () => {
      cache.setQueryData(['agenda-editor', event.id], {
        version: saved.version + 1,
        items: rows.map(({ key: _key, ...item }) => item),
      });
      await Promise.all([
        cache.invalidateQueries({ queryKey: ['event', event.slug] }),
        cache.invalidateQueries({ queryKey: ['staff-event'] }),
      ]);
    },
  });
  const update = (key: number, change: Partial<AgendaItem>) => {
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, ...change } : row)),
    );
  };
  return (
    <section className="game-panel staff-agenda">
      <h2>Susunan acara</h2>
      <p className="muted">
        Atur jadwal untuk {event.title}. Hari 1 mengikuti tanggal mulai acara.
        Semua jam dalam WIB.
      </p>
      <div className="toolbar-actions">
        <label className="secondary agenda-upload">
          <Upload size={16} aria-hidden="true" />
          Impor CSV
          <input
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            disabled={save.isPending || importing}
            onChange={async (change) => {
              const input = change.currentTarget;
              const file = input.files?.[0];
              input.value = '';
              if (!file) return;
              setProblem('');
              setImporting(true);
              try {
                if (file.size > 100000)
                  throw Error('Ukuran file maksimal 100 KB.');
                const items = readAgendaCsv(await file.text());
                setRows(
                  items.map((item) => ({ ...item, key: rowKey.current++ })),
                );
                setNotice(
                  `${items.length} kegiatan dimuat ke formulir. Cek jadwal lalu simpan.`,
                );
              } catch (error) {
                setProblem(
                  error instanceof Error
                    ? error.message
                    : 'File belum bisa dibaca.',
                );
              } finally {
                setImporting(false);
              }
            }}
          />
        </label>
        <a
          className="secondary"
          href="/templates/susunan-acara-mabit-depok.csv"
          download
        >
          <Download size={16} aria-hidden="true" /> Unduh contoh CSV
        </a>
      </div>
      {notice && <p role="status">{notice}</p>}
      {(problem || save.error) && (
        <p role="alert" className="alert">
          {problem || save.error?.message}
        </p>
      )}
      {!!saved.version && !notice && (
        <p role="status" className="muted">
          Jadwal tersimpan · {saved.items.length} kegiatan.
        </p>
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!importing && !save.isPending) save.mutate();
        }}
      >
        <fieldset
          className="staff-agenda-fields"
          disabled={save.isPending || importing}
        >
          {rows.map((row, index) => (
            <fieldset key={row.key} className="staff-agenda-row">
              <legend>Kegiatan {index + 1}</legend>
              <label className="field">
                Hari
                <input
                  required
                  type="number"
                  min={1}
                  max={31}
                  value={row.day || ''}
                  onChange={(e) =>
                    update(row.key, { day: Number(e.target.value) })
                  }
                />
              </label>
              <label className="field">
                Mulai
                <input
                  required
                  type="time"
                  value={row.start}
                  onChange={(e) => update(row.key, { start: e.target.value })}
                />
              </label>
              <label className="field">
                Selesai
                <input
                  required
                  type="time"
                  value={row.end}
                  onChange={(e) => update(row.key, { end: e.target.value })}
                />
              </label>
              <label className="field staff-agenda-name">
                Nama kegiatan
                <input
                  required
                  maxLength={300}
                  value={row.activity}
                  onChange={(e) =>
                    update(row.key, { activity: e.target.value })
                  }
                />
              </label>
              <label className="field">
                Penanggung jawab
                <input
                  maxLength={120}
                  value={row.lead ?? ''}
                  onChange={(e) => update(row.key, { lead: e.target.value })}
                />
              </label>
              <button
                type="button"
                className="secondary"
                disabled={rows.length === 1}
                onClick={() =>
                  setRows((current) =>
                    current.filter((item) => item.key !== row.key),
                  )
                }
              >
                Hapus baris
              </button>
            </fieldset>
          ))}
          <div className="toolbar-actions staff-agenda-actions">
            <button
              type="button"
              className="secondary"
              disabled={rows.length >= 100}
              onClick={() =>
                setRows((current) => [
                  ...current,
                  {
                    ...blank,
                    day: current.at(-1)?.day || 1,
                    key: rowKey.current++,
                  },
                ])
              }
            >
              <Plus size={16} aria-hidden="true" /> Tambah kegiatan
            </button>
            <button type="submit" className="primary">
              {save.isPending ? 'Menyimpan…' : 'Simpan susunan acara'}
            </button>
          </div>
        </fieldset>
      </form>
    </section>
  );
}
