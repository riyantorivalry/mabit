import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { staffClient } from './api';
import { z } from 'zod';
import CenteredDialog from '../CenteredDialog';
const managedEventsSchema = z.object({
  canCreate: z.boolean(),
  events: z.array(
    z.object({
      id: z.uuid(),
      slug: z.string(),
      title: z.string(),
      description: z.string(),
      location: z.string(),
      startsAt: z.string().nullable(),
      endsAt: z.string().nullable(),
      status: z.enum(['draft', 'live', 'finished', 'archived']),
      registrationOpen: z.boolean(),
      capacity: z.number(),
      version: z.number(),
      canEdit: z.boolean(),
    }),
  ),
});
type EventRow = {
  id: string;
  slug: string;
  title: string;
  description: string;
  location: string;
  startsAt: string | null;
  endsAt: string | null;
  status: string;
  registrationOpen: boolean;
  capacity: number;
  version: number;
  canEdit: boolean;
};
const localDate = (value: string | null) =>
  value
    ? new Date(Date.parse(value) + 7 * 3600000).toISOString().slice(0, 16)
    : '';
const errors: Record<string, string> = {
  FORBIDDEN: 'Hanya admin acara yang bisa membuat dan mengubah acara.',
  EVENT_FINISHED:
    'Acara sudah selesai. Buat acara baru untuk jadwal berikutnya.',
  VERSION_CONFLICT: 'Jadwal sudah berubah. Muat ulang sebelum menyimpan.',
  EVENT_SLUG_TAKEN:
    'Alamat ini sudah dipakai acara lain. Pilih alamat berbeda.',
  EVENT_SLUG_FIXED:
    'Alamat pendaftaran acara yang sudah dibuat tidak bisa diganti.',
  CAPACITY_TOO_SMALL:
    'Kapasitas tidak boleh lebih kecil dari peserta yang sudah terdaftar.',
  VALIDATION_ERROR:
    'Lengkapi data dan pastikan waktu selesai setelah waktu mulai serta belum lewat.',
};
export default function EventConsole({
  userId,
  activeSlug,
}: {
  userId: string;
  activeSlug?: string;
}) {
  const cache = useQueryClient(),
    query = useQuery({
      queryKey: ['managed-events', userId],
      queryFn: async () => {
        const { data, error } = await staffClient!.rpc('get_managed_events');
        if (error) throw Error('Daftar acara belum bisa dimuat.');
        const parsed = managedEventsSchema.safeParse(data);
        if (!parsed.success)
          throw Error('Data acara belum bisa dibaca. Muat ulang dulu, ya.');
        return parsed.data;
      },
      retry: false,
      refetchInterval: 5000,
    });
  const [edit, setEdit] = useState<EventRow | null | undefined>(undefined),
    [notice, setNotice] = useState('');
  if (query.isPending) return <p role="status">Memuat daftar acara...</p>;
  if (query.error || !query.data)
    return (
      <p role="alert">
        {query.error?.message}{' '}
        <button className="secondary" onClick={() => void query.refetch()}>
          Coba lagi
        </button>
      </p>
    );
  return (
    <details className="game-panel event-console">
      <summary>Acara & jadwal</summary>
      <p>
        Kelola beberapa acara dan ambil link pendaftarannya di sini. Semua jam
        memakai WIB (Depok, DIY). Acara otomatis selesai setelah batas waktunya.
      </p>
      {query.data.canCreate && (
        <button className="primary" onClick={() => setEdit(null)}>
          Buat acara baru
        </button>
      )}
      {notice && <p role="status">{notice}</p>}
      <div className="event-list">
        {query.data.events.map((e) => (
          <article key={e.id}>
            <h3>{e.title}</h3>
            {e.slug === activeSlug && (
              <strong aria-current="true">Sedang dikelola</strong>
            )}
            <p>
              {e.status === 'finished'
                ? 'Selesai'
                : e.status === 'archived'
                  ? 'Diarsipkan'
                  : e.startsAt && Date.parse(e.startsAt) > Date.now()
                    ? 'Terjadwal'
                    : 'Berjalan'}{' '}
              ·{' '}
              {e.startsAt
                ? new Date(e.startsAt).toLocaleString('id-ID', {
                    timeZone: 'Asia/Jakarta',
                  })
                : 'Mulai belum diatur'}{' '}
              —{' '}
              {e.endsAt
                ? new Date(e.endsAt).toLocaleString('id-ID', {
                    timeZone: 'Asia/Jakarta',
                  })
                : 'Selesai belum diatur'}{' '}
              WIB
            </p>
            <label className="field">
              Link pendaftaran
              <input
                readOnly
                value={`${window.location.origin}/e/${e.slug}`}
                onFocus={(ev) => ev.target.select()}
              />
            </label>
            <div className="toolbar-actions">
              <button
                className="secondary"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(
                      `${window.location.origin}/e/${e.slug}`,
                    );
                    setNotice('Link pendaftaran sudah disalin.');
                  } catch {
                    setNotice('Pilih kolom link, lalu salin manual, ya.');
                  }
                }}
              >
                Salin link pendaftaran
              </button>
              <Link className="secondary" to={`/e/${e.slug}/staff`}>
                Kelola acara ini
              </Link>
              {e.canEdit &&
                e.status !== 'finished' &&
                e.status !== 'archived' && (
                  <button className="secondary" onClick={() => setEdit(e)}>
                    Ubah jadwal & data
                  </button>
                )}
            </div>
          </article>
        ))}
      </div>
      {edit !== undefined && (
        <EventForm
          key={edit?.id ?? 'new'}
          event={edit}
          close={() => setEdit(undefined)}
          saved={async (slug) => {
            setNotice(
              `Acara disimpan. Link pendaftaran: ${window.location.origin}/e/${slug}`,
            );
            setEdit(undefined);
            await cache.invalidateQueries({ queryKey: ['managed-events'] });
            await cache.invalidateQueries({ queryKey: ['event'] });
          }}
        />
      )}
    </details>
  );
}
function EventForm({
  event,
  close,
  saved,
}: {
  event: EventRow | null;
  close: () => void;
  saved: (slug: string) => Promise<void>;
}) {
  const [title, setTitle] = useState(event?.title ?? ''),
    [slug, setSlug] = useState(event?.slug ?? ''),
    [description, setDescription] = useState(event?.description ?? ''),
    [location, setLocation] = useState(event?.location ?? ''),
    [start, setStart] = useState(localDate(event?.startsAt ?? null)),
    [end, setEnd] = useState(localDate(event?.endsAt ?? null)),
    [capacity, setCapacity] = useState(event?.capacity ?? 100),
    [open, setOpen] = useState(event?.registrationOpen ?? true);
  const save = useMutation({
    mutationFn: async () => {
      const { data, error } = await staffClient!.rpc('manage_event', {
        p_id: event?.id ?? null,
        p_version: event?.version ?? 0,
        p_payload: {
          title,
          slug,
          description,
          location,
          startsAt: new Date(start + '+07:00').toISOString(),
          endsAt: new Date(end + '+07:00').toISOString(),
          capacity,
          registrationOpen: open,
        },
      });
      if (error) {
        const key = Object.keys(errors).find((k) => error.message.includes(k));
        throw Error(
          key ? errors[key] : 'Acara belum bisa disimpan. Coba lagi.',
        );
      }
      return data as { slug: string };
    },
    onSuccess: (data) => saved(data.slug),
  });
  return (
    <CenteredDialog
      title={event ? 'Ubah acara' : 'Buat acara baru'}
      onClose={close}
      busy={save.isPending}
    >
      <form
        className="event-form"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <fieldset disabled={save.isPending}>
          <div className="fields-grid">
            <label className="field">
              Nama acara
              <input
                required
                minLength={3}
                maxLength={120}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (!event)
                    setSlug(
                      e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, '-')
                        .replace(/^-|-$/g, '')
                        .slice(0, 80),
                    );
                }}
              />
            </label>
            <label className="field">
              Alamat link acara
              <input
                required
                readOnly={!!event}
                pattern="[a-z0-9][a-z0-9-]{2,79}"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
              />
              <small>
                Huruf kecil, angka, dan tanda hubung. Alamat tetap setelah
                dibuat.
              </small>
            </label>
            <label className="field">
              Mulai (WIB)
              <input
                type="datetime-local"
                required
                value={start}
                onChange={(e) => setStart(e.target.value)}
              />
            </label>
            <label className="field">
              Selesai (WIB)
              <input
                type="datetime-local"
                required
                min={start || undefined}
                value={end}
                onChange={(e) => setEnd(e.target.value)}
              />
            </label>
            <label className="field">
              Lokasi
              <input
                required
                minLength={2}
                maxLength={200}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </label>
            <label className="field">
              Kapasitas peserta
              <input
                type="number"
                required
                min={1}
                max={2000}
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
              />
            </label>
          </div>
          <label className="field">
            Cerita singkat acara
            <textarea
              required
              minLength={3}
              maxLength={3000}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>
          <label className="consent">
            <input
              type="checkbox"
              checked={open}
              onChange={(e) => setOpen(e.target.checked)}
            />
            Buka pendaftaran
          </label>
          <p className="muted">
            Pendaftaran boleh dibuka sebelum acara mulai. Setelah waktu selesai
            lewat, pendaftaran dan permainan ditutup otomatis; riwayat tetap
            tersimpan.
          </p>
          <div className="event-form-actions">
            <button className="secondary" type="button" onClick={close}>
              Batal
            </button>
            <button className="primary" type="submit">
              {save.isPending ? 'Menyimpan...' : 'Simpan acara'}
            </button>
          </div>
        </fieldset>
        {save.error && <p role="alert">{save.error.message}</p>}
      </form>
    </CenteredDialog>
  );
}
