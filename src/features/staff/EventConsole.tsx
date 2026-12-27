import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDownToLine,
  ArrowRight,
  Check,
  Link2,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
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
const scheduleFormat = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
function eventSchedule({ startsAt, endsAt }: EventRow) {
  if (startsAt && endsAt) {
    return `${scheduleFormat.formatRange(new Date(startsAt), new Date(endsAt))} WIB`;
  }
  if (startsAt) return `Mulai ${scheduleFormat.format(new Date(startsAt))} WIB`;
  if (endsAt) return `Selesai ${scheduleFormat.format(new Date(endsAt))} WIB`;
  return 'Jadwal belum diatur';
}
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
    [deleting, setDeleting] = useState<EventRow>(),
    [notice, setNotice] = useState(''),
    [copiedSlug, setCopiedSlug] = useState<string>(),
    [manualLink, setManualLink] = useState<string>();
  const currentRow = useRef<HTMLLIElement>(null);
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
  const { canCreate, events } = query.data;
  const hasCurrentEvent = events.some((event) => event.slug === activeSlug);
  const copyRegistrationLink = async (slug: string) => {
    const link = `${window.location.origin}/e/${slug}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopiedSlug(slug);
    } catch {
      setManualLink(link);
    }
  };
  return (
    <details className="game-panel event-console">
      <summary>
        Acara & jadwal{' '}
        <span className="event-count">{events.length} acara</span>
      </summary>
      <div className="event-list-tools">
        {hasCurrentEvent && (
          <button
            type="button"
            className="secondary"
            onClick={() => {
              currentRow.current?.focus({ preventScroll: true });
              currentRow.current?.scrollIntoView({ block: 'center' });
            }}
          >
            <ArrowDownToLine size={16} aria-hidden="true" />
            Ke acara saat ini
          </button>
        )}
        {canCreate && (
          <button
            type="button"
            className="primary"
            onClick={() => setEdit(null)}
          >
            <Plus size={16} aria-hidden="true" />
            Buat acara baru
          </button>
        )}
      </div>
      {notice && <p role="status">{notice}</p>}
      <span className="sr-only" role="status">
        {copiedSlug &&
          `Link pendaftaran ${events.find((event) => event.slug === copiedSlug)?.title ?? ''} sudah disalin.`}
      </span>
      {events.length === 0 ? (
        <p className="muted">Belum ada acara yang bisa kamu kelola.</p>
      ) : (
        <ul className="event-list" role="list" aria-label="Daftar acara">
          {events.map((event) => {
            const current = event.slug === activeSlug;
            const copied = event.slug === copiedSlug;
            const status =
              event.status === 'finished'
                ? 'Selesai'
                : event.status === 'archived'
                  ? 'Diarsipkan'
                  : event.startsAt && Date.parse(event.startsAt) > Date.now()
                    ? 'Terjadwal'
                    : 'Berlangsung';
            return (
              <li
                key={event.id}
                ref={current ? currentRow : undefined}
                tabIndex={current ? -1 : undefined}
                aria-current={current ? 'true' : undefined}
                aria-labelledby={`managed-event-${event.id}`}
              >
                <div className="event-row-info">
                  <h3 id={`managed-event-${event.id}`}>{event.title}</h3>
                  <div className="event-row-meta">
                    <span>{status}</span>
                    <span>{eventSchedule(event)}</span>
                    {current && <strong>Dibuka di dashboard ini</strong>}
                  </div>
                </div>
                <div className="event-row-actions">
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => void copyRegistrationLink(event.slug)}
                  >
                    {copied ? (
                      <Check size={16} aria-hidden="true" />
                    ) : (
                      <Link2 size={16} aria-hidden="true" />
                    )}
                    {copied ? 'Link tersalin' : 'Salin link'}
                  </button>
                  {event.canEdit &&
                    event.status !== 'finished' &&
                    event.status !== 'archived' && (
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => setEdit(event)}
                      >
                        <Pencil size={15} aria-hidden="true" />
                        Ubah jadwal
                      </button>
                    )}
                  {!current && (
                    <Link
                      className="secondary event-manage-link"
                      to={`/e/${event.slug}/staff`}
                    >
                      Kelola acara <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                  )}
                  {event.canEdit && (
                    <button
                      type="button"
                      className="secondary event-delete-link"
                      onClick={() => setDeleting(event)}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                      Hapus acara
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {manualLink && (
        <CenteredDialog
          title="Salin link pendaftaran"
          onClose={() => setManualLink(undefined)}
        >
          <p>Salin otomatis belum bisa. Pilih link ini untuk menyalinnya.</p>
          <label className="field">
            Link pendaftaran
            <input
              readOnly
              value={manualLink}
              onFocus={(event) => event.target.select()}
            />
          </label>
        </CenteredDialog>
      )}
      {edit !== undefined && (
        <EventForm
          key={edit?.id ?? 'new'}
          event={edit}
          close={() => setEdit(undefined)}
          saved={async (slug, title) => {
            setNotice(
              `${title} sudah disimpan. Link pendaftaran: ${window.location.origin}/e/${slug}`,
            );
            setEdit(undefined);
            await cache.invalidateQueries({ queryKey: ['managed-events'] });
            await cache.invalidateQueries({ queryKey: ['event'] });
            await cache.invalidateQueries({ queryKey: ['staff-event'] });
          }}
        />
      )}
      {deleting && (
        <DeleteEventDialog
          event={deleting}
          close={() => setDeleting(undefined)}
          deleted={async () => {
            const keys = [
              ['managed-events', userId],
              ['staff-event', userId, deleting.slug],
              ['event', deleting.slug],
            ];
            await Promise.all(
              keys.map((queryKey) => cache.cancelQueries({ queryKey })),
            );
            cache.setQueryData<typeof query.data>(
              keys[0],
              (data) =>
                data && {
                  ...data,
                  events: data.events.filter(
                    (event) => event.id !== deleting.id,
                  ),
                },
            );
            for (const queryKey of keys.slice(1))
              cache.setQueryData(queryKey, null);
            setNotice(`${deleting.title} sudah dihapus permanen.`);
            setDeleting(undefined);
            void cache.invalidateQueries({ queryKey: keys[0] });
          }}
        />
      )}
    </details>
  );
}
function DeleteEventDialog({
  event,
  close,
  deleted,
}: {
  event: EventRow;
  close: () => void;
  deleted: () => Promise<void>;
}) {
  const [confirmation, setConfirmation] = useState('');
  const remove = useMutation({
    mutationFn: async () => {
      const { error } = await staffClient!.rpc('delete_event', {
        p_event: event.id,
        p_confirm_slug: confirmation.trim(),
      });
      if (error) {
        if (error.message.includes('FORBIDDEN'))
          throw Error(
            'Acara sudah tidak tersedia atau akses adminmu sudah berubah.',
          );
        if (error.message.includes('CONFIRMATION_MISMATCH'))
          throw Error('Ketik alamat acara sesuai dengan yang tertera.');
        throw Error(
          'Penghapusan belum bisa dikonfirmasi. Muat ulang daftar acara dan coba lagi jika masih muncul.',
        );
      }
    },
    onSuccess: deleted,
  });
  const confirmed = confirmation.trim() === event.slug;
  return (
    <CenteredDialog
      title="Hapus acara permanen?"
      onClose={close}
      busy={remove.isPending}
    >
      <p>
        <strong>{event.title}</strong> beserta data peserta, jadwal, misi, kuis,
        foto, dan masukan akan dihapus permanen. Tindakan ini tidak bisa
        dibatalkan.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (confirmed && !remove.isPending) remove.mutate();
        }}
      >
        <label className="field">
          Ketik <strong className="event-delete-slug">{event.slug}</strong>{' '}
          untuk konfirmasi
          <input
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            disabled={remove.isPending}
          />
        </label>
        {remove.error && <p role="alert">{remove.error.message}</p>}
        <div className="event-form-actions">
          <button
            type="button"
            className="secondary"
            onClick={close}
            disabled={remove.isPending}
          >
            Batal
          </button>
          <button
            type="submit"
            className="primary event-delete-confirm"
            disabled={!confirmed || remove.isPending}
          >
            {remove.isPending ? 'Menghapus...' : 'Hapus permanen'}
          </button>
        </div>
      </form>
    </CenteredDialog>
  );
}
function EventForm({
  event,
  close,
  saved,
}: {
  event: EventRow | null;
  close: () => void;
  saved: (slug: string, title: string) => Promise<void>;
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
    onSuccess: (data) => saved(data.slug, title),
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
