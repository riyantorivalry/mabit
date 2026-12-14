import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { staffClient } from '../staff/api';
import { loadMemory, saveMemory, type Book } from './api';
import { PhotoUpload } from './PhotoUpload';
import './memory.css';
export default function MemoryAdmin({
  eventId,
  userId,
}: {
  eventId: string;
  userId: string;
}) {
  const query = useQuery({
    queryKey: ['memory', 'staff', userId, eventId],
    queryFn: () => loadMemory(staffClient!, eventId, true),
    retry: false,
  });
  if (query.isPending) return <p role="status">Menyiapkan buku acara…</p>;
  if (query.error || !query.data)
    return <p role="alert">{query.error?.message}</p>;
  return (
    <section>
      <h2>Buku Kenangan peserta</h2>
      <p className="muted">
        Buku dibuka setelah Pesan &amp; Kartu Kenangan dan peringkat akhir
        diumumkan. Foto kelompok tampil di buku semua anggotanya. Foto kegiatan
        bersama tampil di buku seluruh peserta.
      </p>
      <BookSettings
        key={query.data.settings.version}
        eventId={eventId}
        settings={query.data.settings}
      />
      <PhotoUpload eventId={eventId} userId={userId} data={query.data} staff />
    </section>
  );
}
function BookSettings({
  eventId,
  settings,
}: {
  eventId: string;
  settings: Book['settings'];
}) {
  const cache = useQueryClient(),
    [intro, setIntro] = useState(settings.intro),
    [activities, setActivities] = useState(settings.activities),
    [meaning, setMeaning] = useState(settings.meaning),
    [notice, setNotice] = useState('');
  const mutation = useMutation({
    mutationFn: () =>
      saveMemory(staffClient!, eventId, 'settings', {
        version: settings.version,
        intro,
        activities,
        meaning,
      }),
    onSuccess: async () => {
      setNotice('Cerita acara sudah disimpan.');
      await cache.invalidateQueries({ queryKey: ['memory'] });
    },
  });
  return (
    <form
      className="game-panel memory-editor"
      onSubmit={(e) => {
        e.preventDefault();
        mutation.mutate();
      }}
    >
      <label className="field">
        Pesan pembuka
        <textarea
          required
          minLength={3}
          maxLength={3000}
          rows={3}
          value={intro}
          onChange={(e) => setIntro(e.target.value)}
        />
      </label>
      <label className="field">
        Uraian kegiatan
        <textarea
          required
          minLength={3}
          maxLength={5000}
          rows={5}
          value={activities}
          onChange={(e) => setActivities(e.target.value)}
        />
      </label>
      <label className="field">
        Makna yang ingin dibawa pulang
        <textarea
          required
          minLength={3}
          maxLength={5000}
          rows={5}
          value={meaning}
          onChange={(e) => setMeaning(e.target.value)}
        />
      </label>
      <button className="primary" disabled={mutation.isPending}>
        Simpan cerita acara
      </button>
      {notice && <p role="status">{notice}</p>}
      {mutation.error && (
        <p className="alert" role="alert">
          {mutation.error.message}
        </p>
      )}
    </form>
  );
}
