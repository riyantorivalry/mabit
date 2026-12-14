import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageSquareText } from 'lucide-react';
import { z } from 'zod';
import { supabase } from '../lib/supabase';
import CenteredDialog from './CenteredDialog';
import './feedback.css';

const feedback = z.object({
  madeFriend: z.boolean(),
  favorite: z.string(),
  improvement: z.string(),
});
type Feedback = z.infer<typeof feedback>;

export default function Feedback({
  eventId,
  userId,
}: {
  eventId: string;
  userId: string;
}) {
  const cache = useQueryClient();
  const key = ['feedback', 'participant', userId, eventId];
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const query = useQuery({
    queryKey: key,
    enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase!.rpc('get_my_feedback', {
        p_event: eventId,
      });
      if (error) throw Error('Masukan belum bisa dimuat. Coba lagi.');
      return feedback.nullable().parse(data);
    },
  });
  const save = useMutation({
    mutationFn: async (value: Feedback) => {
      const { error } = await supabase!.rpc('save_my_feedback', {
        p_event: eventId,
        p_made_friend: value.madeFriend,
        p_favorite: value.favorite,
        p_improvement: value.improvement,
      });
      if (error) throw Error('Masukan belum bisa disimpan. Coba lagi.');
    },
    onSuccess: (_result, input) => {
      cache.setQueryData(key, input);
      void cache.invalidateQueries({ queryKey: ['capsule'] });
      void cache.invalidateQueries({ queryKey: ['feedback', 'staff'] });
      setSaved(true);
      setOpen(false);
    },
  });
  return (
    <section className="feedback-card" aria-label="Kritik dan saran">
      <div>
        <h3>Kritik dan saran</h3>
        <p className="muted">
          Ceritakan yang berkesan dan apa yang bisa panitia perbaiki.
        </p>
        {saved && <p role="status">Masukanmu sudah disimpan. Terima kasih!</p>}
      </div>
      <button
        type="button"
        className="secondary"
        aria-haspopup="dialog"
        onClick={() => {
          cache.removeQueries({ queryKey: key, exact: true });
          save.reset();
          setOpen(true);
        }}
      >
        <MessageSquareText size={18} aria-hidden="true" />{' '}
        {saved || query.data ? 'Ubah masukan' : 'Tulis masukan'}
      </button>
      {open && (
        <CenteredDialog
          title="Kritik dan saran"
          busy={save.isPending}
          onClose={() => setOpen(false)}
        >
          {query.isPending ? (
            <p role="status">Memuat formulir…</p>
          ) : query.error ? (
            <>
              <p role="alert">{query.error.message}</p>
              <button
                type="button"
                className="secondary"
                onClick={() => void query.refetch()}
              >
                Coba lagi
              </button>
            </>
          ) : (
            <FeedbackForm
              initial={query.data ?? null}
              busy={save.isPending}
              error={save.error?.message}
              onCancel={() => setOpen(false)}
              onSave={(value) => save.mutate(value)}
            />
          )}
        </CenteredDialog>
      )}
    </section>
  );
}

function FeedbackForm({
  initial,
  busy,
  error,
  onCancel,
  onSave,
}: {
  initial: Feedback | null;
  busy: boolean;
  error?: string;
  onCancel: () => void;
  onSave: (value: Feedback) => void;
}) {
  const [friend, setFriend] = useState(
    initial ? String(initial.madeFriend) : '',
  );
  const [favorite, setFavorite] = useState(initial?.favorite ?? '');
  const [improvement, setImprovement] = useState(initial?.improvement ?? '');
  const [missing, setMissing] = useState(false);
  return (
    <form
      className="feedback-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!favorite.trim() && !improvement.trim()) {
          setMissing(true);
          return;
        }
        if (!busy)
          onSave({
            madeFriend: friend === 'true',
            favorite: favorite.trim(),
            improvement: improvement.trim(),
          });
      }}
    >
      <p className="muted">
        Form ini opsional. Masukan dan nama panggilanmu hanya bisa dilihat admin
        acara.
      </p>
      <label className="field">
        Dapat teman baru?
        <select
          required
          value={friend}
          onChange={(e) => setFriend(e.target.value)}
        >
          <option value="">Pilih jawaban</option>
          <option value="true">Ya</option>
          <option value="false">Belum</option>
        </select>
      </label>
      <label className="field">
        Bagian yang paling berkesan
        <textarea
          value={favorite}
          onChange={(e) => {
            setFavorite(e.target.value);
            setMissing(false);
          }}
          rows={3}
          maxLength={500}
        />
      </label>
      <label className="field">
        Kritik atau saran
        <textarea
          value={improvement}
          onChange={(e) => {
            setImprovement(e.target.value);
            setMissing(false);
          }}
          rows={3}
          maxLength={1000}
        />
      </label>
      <p className="muted">Isi minimal satu dari dua kolom cerita.</p>
      {(error || missing) && (
        <p className="alert" role="alert">
          {missing
            ? 'Tulis bagian yang berkesan atau kritik dan saranmu dulu.'
            : error}
        </p>
      )}
      <div className="toolbar-actions">
        <button
          type="button"
          className="secondary"
          disabled={busy}
          onClick={onCancel}
        >
          Batal
        </button>
        <button type="submit" className="primary" disabled={busy}>
          {busy ? 'Menyimpan…' : 'Kirim masukan'}
        </button>
      </div>
    </form>
  );
}
