import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UserPlus, UsersRound } from 'lucide-react';
import ParticipantFeature from '../ParticipantFeature';
import CenteredDialog from '../CenteredDialog';
import { supabase } from '../../lib/supabase';
import { staffClient } from '../staff/api';
import { blockMessages } from '../quiz/QuizContent';
import { quizError } from '../quiz/api';
import './friends.css';
type Entry = {
  portrait?: string | null;
  id: string;
  nickname: string;
  origin: string;
  hobby: string;
  likes: string;
  dislikes: string;
  createdAt: string;
};
type Data = {
  code: string | null;
  canSubmit: boolean;
  blockReason: string | null;
  rankingState: string;
  count: number;
  leaderboard: { rank: number; nickname: string; count: number }[];
  entries: Entry[];
};
export default function FriendsPage() {
  return (
    <ParticipantFeature title="Tantangan Kenalan">
      {(eventId, userId) => (
        <FriendsPanel
          key={`${eventId}:${userId}`}
          eventId={eventId}
          userId={userId}
        />
      )}
    </ParticipantFeature>
  );
}
export function FriendsPanel({
  eventId,
  userId,
  staff = false,
}: {
  eventId: string;
  userId: string;
  staff?: boolean;
}) {
  const client = staff ? staffClient! : supabase!,
    cache = useQueryClient(),
    queryKey = ['friends', staff ? 'staff' : 'participant', userId, eventId];
  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const { data, error } = await client.rpc('get_friend_snapshot', {
        p_event: eventId,
        p_staff: staff,
      });
      if (error) throw quizError(error.message);
      return data as Data;
    },
    retry: false,
    refetchInterval: 5000,
  });
  const [formOpen, setFormOpen] = useState(false);
  const [code, setCode] = useState(''),
    [nickname, setNickname] = useState(''),
    [origin, setOrigin] = useState(''),
    [hobby, setHobby] = useState(''),
    [likes, setLikes] = useState(''),
    [dislikes, setDislikes] = useState(''),
    [met, setMet] = useState(false),
    [notice, setNotice] = useState('');
  const add = useMutation({
    mutationFn: async () => {
      const { error } = await client.rpc('add_acquaintance', {
        p_event: eventId,
        p_payload: { code, nickname, origin, hobby, likes, dislikes, met },
      });
      if (error) {
        if (error.message.includes('FRIEND_NOT_FOUND'))
          throw Error(
            'Nama panggilan dan kode kenalan belum cocok. Tanya temanmu lagi, ya.',
          );
        if (error.message.includes('VALIDATION_ERROR'))
          throw Error(
            'Lengkapi nama, kode kenalan, asal, hobi, hal yang disukai dan tidak disukai, lalu centang persetujuan.',
          );
        if (error.message.includes('SELF_FRIEND'))
          throw Error(
            'Isi data teman yang baru kamu kenal, bukan dirimu sendiri, ya.',
          );
        throw quizError(error.message);
      }
    },
    onSuccess: async () => {
      setFormOpen(false);
      setNotice(
        'Kenalan sudah dicatat! Orang yang sama hanya dihitung sekali.',
      );
      setCode('');
      setNickname('');
      setOrigin('');
      setHobby('');
      setLikes('');
      setDislikes('');
      setMet(false);
      await cache.invalidateQueries({ queryKey });
    },
  });
  if (query.isPending) return <p role="status">Memuat teman-temanmu…</p>;
  if (query.error || !query.data)
    return (
      <div className="game-panel">
        <p role="alert">{query.error?.message}</p>
        <button className="secondary" onClick={() => void query.refetch()}>
          Coba lagi
        </button>
      </div>
    );
  const data = query.data;
  return (
    <div className="friends-panel">
      <div className={staff ? 'game-title' : 'friends-hero'}>
        <div>
          {!staff && (
            <div className="friends-kicker">
              <UsersRound size={18} aria-hidden="true" /> Tantangan Kenalan
            </div>
          )}
          <h1>{staff ? 'Rekap kenalan' : 'Tambah teman, tambah cerita'}</h1>
          <p className="muted">
            {staff
              ? 'Lihat jumlah kenalan dan peringkat peserta untuk pengumuman acara.'
              : 'Sapa satu orang baru, ngobrol sebentar, lalu catat kenalanmu.'}
          </p>
          {!staff && (
            <button
              type="button"
              className="primary"
              aria-haspopup="dialog"
              aria-disabled={!data.canSubmit || add.isPending}
              onClick={() => {
                if (!data.canSubmit || add.isPending) return;
                add.reset();
                setFormOpen(true);
              }}
            >
              <UserPlus size={18} aria-hidden="true" /> Catat kenalan
            </button>
          )}
        </div>
        {!staff && (
          <div className="friends-count">
            <strong key={data.count} className="score-change">
              {data.count}
            </strong>
            <span>teman sudah dikenal</span>
          </div>
        )}
      </div>
      {!staff && (
        <>
          <section className="game-panel friend-code">
            <h2>Kode kenalan · boleh dibagikan</h2>
            <code>K-{data.code}</code>
            <p>
              Boleh dibagikan saat kenalan. Temanmu perlu kode ini dan nama
              panggilanmu untuk mencatat perkenalan.
            </p>
            <p className="muted">
              Jaga kode tiket pribadi tetap untukmu sendiri.
            </p>
          </section>
          {!data.canSubmit && (
            <p className="notice">
              {blockMessages[data.blockReason ?? 'closed']}
            </p>
          )}
          {notice && (
            <p className="game-success" role="status">
              {notice}
            </p>
          )}
          {formOpen && (
            <CenteredDialog
              title="Siapa yang baru kamu kenal?"
              busy={add.isPending}
              onClose={() => setFormOpen(false)}
            >
              <form
                className="friend-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (data.canSubmit && !add.isPending) add.mutate();
                }}
              >
                <p className="muted">
                  Catatan ini tampil di daftar kenalanmu dan Buku Kenanganmu.
                  Peringkat menampilkan nama panggilan dan jumlah kenalan.
                </p>
                {add.error && (
                  <p role="alert" className="alert">
                    {add.error.message}
                  </p>
                )}
                <fieldset
                  className="friend-fields"
                  disabled={!data.canSubmit || add.isPending}
                >
                  <label className="field">
                    Kode kenalan teman
                    <input
                      required
                      maxLength={10}
                      placeholder="K-ABC123"
                      autoCapitalize="characters"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                    />
                  </label>
                  <label className="field">
                    Nama panggilan teman
                    <input
                      required
                      minLength={2}
                      maxLength={40}
                      value={nickname}
                      onChange={(e) => setNickname(e.target.value)}
                    />
                  </label>
                  <label className="field">
                    Asal kota / komunitas
                    <input
                      required
                      minLength={2}
                      maxLength={120}
                      value={origin}
                      onChange={(e) => setOrigin(e.target.value)}
                    />
                  </label>
                  <label className="field">
                    Hobi temanmu
                    <input
                      required
                      minLength={2}
                      maxLength={160}
                      value={hobby}
                      onChange={(e) => setHobby(e.target.value)}
                    />
                  </label>
                  <label className="field">
                    Hal yang disukai
                    <input
                      required
                      minLength={2}
                      maxLength={160}
                      value={likes}
                      onChange={(e) => setLikes(e.target.value)}
                    />
                  </label>
                  <label className="field">
                    Hal yang tidak disukai
                    <input
                      required
                      minLength={2}
                      maxLength={160}
                      value={dislikes}
                      onChange={(e) => setDislikes(e.target.value)}
                    />
                  </label>
                  <label className="consent">
                    <input
                      type="checkbox"
                      required
                      checked={met}
                      onChange={(e) => setMet(e.target.checked)}
                    />
                    Saya sudah mengobrol langsung dan teman saya setuju hal ini
                    dicatat.
                  </label>
                  <div className="friend-form-actions">
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => setFormOpen(false)}
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="primary"
                      disabled={!data.canSubmit || add.isPending}
                    >
                      {add.isPending ? 'Menyimpan…' : 'Simpan kenalan'}
                    </button>
                  </div>
                </fieldset>
              </form>
            </CenteredDialog>
          )}
        </>
      )}
      <section className="game-panel">
        <h2>{staff ? 'Peringkat kenalan' : 'Paling banyak berkenalan'}</h2>
        {data.rankingState === 'hidden' ? (
          <p>Peringkat disimpan dulu sampai pengumuman akhir, ya.</p>
        ) : data.leaderboard.length ? (
          <ol className="friend-leaderboard">
            {data.leaderboard.map((p) => (
              <li key={p.rank}>
                <span>
                  {p.rank}. {p.nickname}
                </span>
                <strong>{p.count} teman</strong>
              </li>
            ))}
          </ol>
        ) : (
          <p>Belum ada kenalan yang dicatat. Yuk, mulai menyapa!</p>
        )}
      </section>
      {!staff && (
        <section className="game-panel friend-notebook">
          <div className="friend-notebook-heading">
            <h2>Catatan kenalanmu</h2>
            <span>{data.entries.length} catatan ditampilkan</span>
          </div>
          <div className="friend-entry-grid">
            {data.entries.map((p) => (
              <article className="friend-entry" key={p.id}>
                <header>
                  {p.portrait ? (
                    <img
                      className="friend-portrait"
                      src={p.portrait}
                      alt={`Foto profil ${p.nickname}`}
                    />
                  ) : (
                    <span className="friend-initial" aria-hidden="true">
                      {p.nickname.trim().slice(0, 1).toLocaleUpperCase('id-ID')}
                    </span>
                  )}
                  <div>
                    <h3>{p.nickname}</h3>
                    <p>{p.origin}</p>
                  </div>
                </header>
                <dl>
                  <div>
                    <dt>Hobi</dt>
                    <dd>{p.hobby}</dd>
                  </div>
                  <div>
                    <dt>Suka</dt>
                    <dd>{p.likes}</dd>
                  </div>
                  <div>
                    <dt>Tidak suka</dt>
                    <dd>{p.dislikes}</dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>
          {!data.entries.length && (
            <p className="friend-notebook-empty">
              Belum ada catatan. Teman baru yang kamu catat akan muncul di sini.
            </p>
          )}
        </section>
      )}
    </div>
  );
}
