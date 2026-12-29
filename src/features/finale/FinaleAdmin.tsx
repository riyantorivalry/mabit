import { useState } from 'react';
import CenteredDialog from '../CenteredDialog';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  RefreshCw,
  Sunrise,
} from 'lucide-react';
import { staffClient } from '../staff/api';
import { GameError } from '../game/GameShared';
import { useFinale } from './useFinale';
import type { FinaleSnapshot, FinaleCommand } from './api';
import './finale.css';
export default function FinaleAdmin({
  eventId,
  userId,
}: {
  eventId: string;
  userId: string;
}) {
  const { slug = import.meta.env.VITE_EVENT_SLUG || 'jejak-sahabat' } =
    useParams();
  const { query, mutation, notice } = useFinale(
    staffClient!,
    eventId,
    userId,
    true,
  );
  const [epoch, setEpoch] = useState(0);
  const [refreshingControls, setRefreshingControls] = useState(false);
  const [controlSnapshot, setControlSnapshot] = useState<FinaleSnapshot | null>(
    null,
  );
  if (query.isPending) return <p role="status">Memuat penutup…</p>;
  if (query.error || !query.data)
    return (
      <GameError
        message={query.error?.message || 'Penutup belum tersedia.'}
        onRetry={() => void query.refetch()}
      />
    );
  return (
    <section className="game-panel finale-admin">
      <div className="game-title">
        <div>
          <div className="section-label">PENUTUP PERJALANAN</div>
          <h2>
            <Sunrise size={24} /> Sesi Penutup & Kenangan
          </h2>
        </div>
        <button
          className="secondary"
          disabled={
            query.isFetching || mutation.isPending || refreshingControls
          }
          onClick={async () => {
            const fresh = await query.refetch();
            if (fresh.data) setControlSnapshot(fresh.data);
            mutation.reset();
            setEpoch((n) => n + 1);
          }}
        >
          <RefreshCw size={16} /> Muat ulang sesi penutup
        </button>
      </div>
      <p className="muted">
        Tahap saat ini:{' '}
        {query.data.phase === 'ready'
          ? 'Siap dibuka'
          : query.data.phase === 'unlocked'
            ? 'Pesan & Kartu Kenangan sudah dibuka'
            : query.data.phase === 'puzzle'
              ? 'Sedang menyusun pesan'
              : 'Potongan belum dibagikan'}
        . Gunakan Muat ulang sesi penutup untuk melihat perubahan terbaru.
      </p>
      <Link
        className="secondary"
        to={`/e/${slug}/display`}
        target="_blank"
        rel="noreferrer"
      >
        <ExternalLink size={15} /> Buka layar proyektor
      </Link>
      {notice && (
        <p className="game-success" role="status">
          {notice}
        </p>
      )}
      {mutation.error && (
        <p className="alert" role="alert">
          {mutation.error.message}
        </p>
      )}
      <FinaleControls
        key={epoch}
        liveData={controlSnapshot ?? query.data}
        pending={mutation.isPending || refreshingControls}
        send={(input) => {
          setRefreshingControls(true);
          mutation.mutate(input, {
            onSuccess: async () => {
              try {
                const fresh = await query.refetch();
                if (fresh.data) setControlSnapshot(fresh.data);
                setEpoch((n) => n + 1);
              } finally {
                setRefreshingControls(false);
              }
            },
            onError: () => setRefreshingControls(false),
          });
        }}
      />
    </section>
  );
}
export function FinaleControls({
  liveData,
  pending,
  send,
}: {
  liveData: FinaleSnapshot;
  pending: boolean;
  send: (input: FinaleCommand) => void;
}) {
  // The form is a reviewed snapshot. Polling updates the status above, never silently overwrites this draft.
  const [data] = useState(liveData),
    [message, setMessage] = useState(data.message || ''),
    [order, setOrder] = useState(data.fragments.map((f) => f.id)),
    [fallback, setFallback] = useState<Record<string, string>>({}),
    [override, setOverride] = useState(false),
    [confirmUnlock, setConfirmUnlock] = useState(false),
    [note, setNote] = useState('');
  const submit = (action: string, payload: Record<string, unknown> = {}) =>
    send({ action, version: data.version, payload });
  const move = (index: number, delta: number) => {
    const next = [...order];
    [next[index], next[index + delta]] = [next[index + delta], next[index]];
    setOrder(next);
  };
  if (data.unlockedAt)
    return (
      <div className="finale-published">
        <h3>Pesan &amp; Kartu Kenangan sudah dibuka</h3>
        <p>{data.message}</p>
        <p className="muted">
          Dibuka {new Date(data.unlockedAt).toLocaleString('id-ID')}. Pesan dan
          kartu yang sudah dibagikan tidak bisa diubah lagi.
        </p>
        {data.overrideReason && (
          <p className="notice">
            Alasan pembukaan khusus: {data.overrideReason}
          </p>
        )}
      </div>
    );
  return (
    <>
      <p className="notice">Bagikan potongan → Susun pesan → Buka kartu</p>
      <details className="finale-stage">
        <summary>Pratinjau pesan publik</summary>
        <p>{data.message || 'Pesan penutup belum disimpan.'}</p>
      </details>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit('message', { message });
        }}
      >
        <label className="field">
          Pesan panitia di Pesan & Kartu Kenangan
          <textarea
            rows={4}
            required
            minLength={3}
            maxLength={2000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </label>
        <button
          className="secondary"
          disabled={pending || message === data.message}
        >
          Simpan pesan penutup
        </button>
      </form>
      {!data.startedAt ? (
        <div className="finale-stage">
          <p className="muted">
            Mulai setelah semua sesi misi selesai. Tiap kelompok dapat satu
            potongan pesan. Kalau ada kelompok yang belum bisa ikut, admin bisa
            bagikan potongan cadangan.
          </p>
          <button
            className="primary"
            disabled={pending || data.mode === 'quiet'}
            onClick={() => submit('start_puzzle')}
          >
            Mulai Susun Pesan Bersama
          </button>
        </div>
      ) : (
        <>
          <div className="finale-stage">
            <h3>Bagikan potongan</h3>
            {data.fragments.map((f) => (
              <div className="fragment-issue" key={f.id}>
                <div>
                  <strong>{f.teamName}</strong>
                  <p>{f.body}</p>
                  <small>
                    {f.issued
                      ? 'Sudah dibagikan'
                      : f.eligible
                        ? 'Lima misi selesai, siap dibagikan'
                        : 'Minta potongan cadangan ke panitia'}
                  </small>
                </div>
                {!f.issued && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      submit('issue', {
                        teamId: f.teamId,
                        note: fallback[f.id] || '',
                      });
                    }}
                  >
                    {!f.eligible && (
                      <label className="field">
                        Alasan memakai potongan cadangan
                        <input
                          required
                          minLength={10}
                          maxLength={1000}
                          value={fallback[f.id] || ''}
                          onChange={(e) =>
                            setFallback({ ...fallback, [f.id]: e.target.value })
                          }
                          placeholder="Contoh: Kelompok berhalangan hadir di penutup"
                        />
                      </label>
                    )}
                    <button
                      className="secondary"
                      disabled={
                        pending || data.mode === 'quiet' || !!data.completedAt
                      }
                    >
                      {f.eligible
                        ? 'Bagikan dan tampilkan potongan'
                        : 'Bagikan potongan cadangan'}
                    </button>
                  </form>
                )}
              </div>
            ))}
          </div>
          {!data.completedAt ? (
            <div className="finale-stage">
              <h3>Susun bersama perwakilan kelompok</h3>
              <p className="muted">
                Susun potongannya pakai tombol naik dan turun sesuai diskusi
                bersama, lalu tampilkan di proyektor. Kalau perlu bantuan,
                panitia bisa buka kunci jawabannya.
              </p>
              <ol className="puzzle-editor">
                {order.map((id, i) => {
                  const f = data.fragments.find((f) => f.id === id)!;
                  return (
                    <li key={id}>
                      <span>
                        <small>
                          {f.teamName}
                          {f.issued ? '' : ' · Belum dibagikan'}
                        </small>
                        {f.body}
                      </span>
                      <div>
                        <button
                          type="button"
                          className="secondary"
                          aria-label={`Naikkan potongan ${f.teamName}`}
                          disabled={pending || i === 0}
                          onClick={() => move(i, -1)}
                        >
                          <ArrowUp size={15} />
                        </button>
                        <button
                          type="button"
                          className="secondary"
                          aria-label={`Turunkan potongan ${f.teamName}`}
                          disabled={pending || i === order.length - 1}
                          onClick={() => move(i, 1)}
                        >
                          <ArrowDown size={15} />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ol>
              <div className="toolbar-actions">
                <button
                  className="secondary"
                  disabled={pending || data.mode === 'quiet'}
                  onClick={() => submit('order', { fragmentIds: order })}
                >
                  Tampilkan susunan di proyektor
                </button>
                <button
                  className="primary"
                  disabled={
                    pending ||
                    data.mode === 'quiet' ||
                    data.fragments.some((f) => !f.issued) ||
                    data.fragments.some(
                      (f, index) => f.sequence !== index + 1,
                    ) ||
                    JSON.stringify(order) !==
                      JSON.stringify(data.fragments.map((f) => f.id))
                  }
                  onClick={() => submit('complete_puzzle')}
                >
                  Selesaikan susunan
                </button>
              </div>
              <details className="puzzle-solution">
                <summary>Kunci jawaban · khusus panitia</summary>
                <p>{data.solution}</p>
              </details>
            </div>
          ) : (
            <div className="finale-stage">
              <h3>Pesan sudah tersusun</h3>
              <p>{data.solution}</p>
            </div>
          )}
        </>
      )}
      <div className="finale-stage">
        <h3>Buka Pesan & Kartu Kenangan saat penutupan</h3>
        <p className="muted">
          Lentera: {data.total ?? 0} / {data.target ?? 'belum dikunci'}. Susunan
          pesan: {data.completedAt ? 'selesai' : 'belum selesai'}. Peserta bisa
          ambil kartu kenangan tanpa harus isi survei.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setConfirmUnlock(true);
          }}
        >
          <label className="consent">
            <input
              type="checkbox"
              checked={override}
              onChange={(e) => setOverride(e.target.checked)}
            />{' '}
            Buka lebih awal karena acara berubah, target belum tercapai, atau
            puzzle belum selesai.
          </label>
          {override && (
            <label className="field">
              Alasan pembukaan khusus
              <input
                required
                minLength={10}
                maxLength={1000}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
          )}
          <button
            className="primary wide"
            disabled={pending || (!override && data.phase !== 'ready')}
          >
            Buka Pesan & Kartu Kenangan untuk peserta
          </button>
        </form>
        {confirmUnlock && (
          <CenteredDialog
            title="Buka Pesan & Kartu Kenangan"
            onClose={() => setConfirmUnlock(false)}
          >
            <p>
              Pesan dan QR unduhan langsung tampil di proyektor. Pesan dan kartu
              yang sudah dibuka tidak bisa diubah lagi.
            </p>
            {override && (
              <p className="notice">Alasan pembukaan khusus · {note}</p>
            )}
            <div className="toolbar-actions">
              <button
                type="button"
                className="secondary"
                onClick={() => setConfirmUnlock(false)}
              >
                Batal
              </button>
              <button
                type="button"
                className="primary"
                disabled={pending}
                onClick={() => {
                  submit('unlock', { note: override ? note : '' });
                  setConfirmUnlock(false);
                }}
              >
                Buka dan tampilkan di proyektor
              </button>
            </div>
          </CenteredDialog>
        )}
      </div>
    </>
  );
}
