import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { staffClient } from './api';
import '../feedback.css';

const pageSize = 20;
const result = z.object({
  total: z.number(),
  pending: z.number(),
  items: z.array(
    z.object({
      id: z.uuid(),
      nickname: z.string(),
      madeFriend: z.boolean(),
      favorite: z.string(),
      improvement: z.string(),
      updatedAt: z.string(),
      reviewed: z.boolean(),
    }),
  ),
});
const date = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export default function FeedbackAdmin({
  eventId,
  userId,
}: {
  eventId: string;
  userId: string;
}) {
  const [pendingOnly, setPendingOnly] = useState(false);
  const [page, setPage] = useState(0);
  const cache = useQueryClient();
  const key = ['feedback', 'staff', userId, eventId];
  const query = useQuery({
    queryKey: [...key, page, pendingOnly],
    queryFn: async () => {
      const { data, error } = await staffClient!.rpc('get_event_feedback', {
        p_event: eventId,
        p_offset: page * pageSize,
        p_pending: pendingOnly,
      });
      if (error)
        throw Error('Masukan belum bisa dimuat. Pastikan akunmu admin acara.');
      return result.parse(data);
    },
    retry: false,
    refetchInterval: 20000,
  });
  const mark = useMutation({
    mutationFn: async (entry: z.infer<typeof result>['items'][number]) => {
      const { error } = await staffClient!.rpc('mark_event_feedback_reviewed', {
        p_event: eventId,
        p_participant: entry.id,
        p_updated_at: entry.updatedAt,
      });
      if (error)
        throw Error(
          'Masukan berubah atau belum bisa ditandai. Cek kembali isi terbarunya.',
        );
    },
    onSuccess: () => {
      if (pendingOnly && query.data?.items.length === 1 && page > 0)
        setPage(page - 1);
    },
    onSettled: () => cache.invalidateQueries({ queryKey: key }),
  });
  return (
    <section className="game-panel feedback-admin">
      <h2>Kritik dan saran peserta</h2>
      {query.data && !query.isError && (
        <p className="muted">
          {query.data.total} masukan · {query.data.pending} belum dibaca
        </p>
      )}
      <div className="toolbar-actions">
        <label className="consent">
          <input
            type="checkbox"
            checked={pendingOnly}
            onChange={(e) => {
              setPendingOnly(e.target.checked);
              setPage(0);
            }}
          />{' '}
          Hanya yang belum dibaca
        </label>
        <button
          type="button"
          className="secondary"
          disabled={query.isFetching}
          onClick={() => void query.refetch()}
        >
          Muat ulang
        </button>
      </div>
      {query.isPending && <p role="status">Memuat masukan…</p>}
      {(query.error || mark.error) && (
        <p role="alert" className="alert">
          {query.error?.message ?? mark.error?.message}
        </p>
      )}
      {query.data && !query.isError && (
        <>
          {query.data.items.length === 0 && (
            <p className="muted">
              {pendingOnly
                ? 'Tidak ada masukan yang belum dibaca.'
                : 'Belum ada masukan dari peserta.'}
            </p>
          )}
          <div className="feedback-list">
            {query.data.items.map((entry) => (
              <article key={entry.id}>
                <header>
                  <h3>{entry.nickname}</h3>
                  <span
                    className="feedback-state"
                    data-reviewed={entry.reviewed}
                  >
                    {entry.reviewed ? 'Sudah dibaca' : 'Belum dibaca'}
                  </span>
                </header>
                <p className="muted">
                  {date.format(new Date(entry.updatedAt))} WIB · Teman baru{' '}
                  {entry.madeFriend ? 'ya' : 'belum'}
                </p>
                <dl>
                  {entry.favorite && (
                    <>
                      <dt>Bagian yang berkesan</dt>
                      <dd>{entry.favorite}</dd>
                    </>
                  )}
                  {entry.improvement && (
                    <>
                      <dt>Kritik atau saran</dt>
                      <dd>{entry.improvement}</dd>
                    </>
                  )}
                </dl>
                {!entry.reviewed && (
                  <button
                    type="button"
                    className="secondary"
                    disabled={mark.isPending}
                    onClick={() => mark.mutate(entry)}
                  >
                    Tandai sudah dibaca
                  </button>
                )}
              </article>
            ))}
          </div>
          {(page > 0 ||
            (pendingOnly ? query.data.pending : query.data.total) >
              pageSize) && (
            <div className="toolbar-actions">
              <button
                type="button"
                className="secondary"
                disabled={page === 0}
                onClick={() => setPage(page - 1)}
              >
                Sebelumnya
              </button>
              <button
                type="button"
                className="secondary"
                disabled={
                  (page + 1) * pageSize >=
                  (pendingOnly ? query.data.pending : query.data.total)
                }
                onClick={() => setPage(page + 1)}
              >
                Berikutnya
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
