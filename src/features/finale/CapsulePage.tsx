import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Session } from '@supabase/supabase-js';
import { Download, LockKeyhole, MoonStar, Sunrise } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { loadEvent } from '../registration/api';
import { GameError } from '../game/GameShared';
import { loadCapsule, type CapsuleSnapshot, type FinaleCommand } from './api';
import { useFinaleMutation } from './useFinale';
import { capsuleSvg, downloadCapsuleCard } from './card';
import './finale.css';
import '../game/game.css';
export default function CapsulePage() {
  const { slug = import.meta.env.VITE_EVENT_SLUG || 'jejak-sahabat' } =
      useParams(),
    cache = useQueryClient();
  const [session, setSession] = useState<Session | null>(null),
    [ready, setReady] = useState(false);
  useEffect(() => {
    let active = true;
    if (!supabase) {
      setReady(true);
      return;
    }
    void supabase.auth.getSession().then(({ data }) => {
      if (active) {
        setSession(data.session);
        setReady(true);
      }
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_e, s) => {
      if (active) {
        setSession(s);
        cache.removeQueries({ queryKey: ['capsule'] });
        cache.removeQueries({ queryKey: ['finale', 'participant'] });
      }
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [cache]);
  const event = useQuery({
    queryKey: ['event', slug],
    queryFn: () => loadEvent(slug),
  });
  return (
    <div className="game-shell capsule-shell">
      <header className="game-header">
        <Link className="brand" to={`/e/${slug}`}>
          <span className="brand-icon">
            <MoonStar size={23} />
          </span>
          <span>
            jejak<span className="brand-light">sahabat</span>
            <small>KENANGAN PERJALANAN</small>
          </span>
        </Link>
        <nav className="quiz-nav">
          <Link to={`/e/${slug}/memories`}>Buku Kenangan</Link>
          <Link to={`/e/${slug}/game`}>Misi kelompok</Link>
        </nav>
      </header>
      <main className="game-main">
        {!supabase ? (
          <GameError
            message="Aplikasi belum terhubung. Minta bantuan panitia, ya."
            onRetry={() => void event.refetch()}
          />
        ) : !ready || event.isPending ? (
          <p role="status">Menyiapkan kenangan…</p>
        ) : event.error ? (
          <GameError
            message={event.error.message}
            onRetry={() => void event.refetch()}
          />
        ) : !event.data || !session ? (
          <section className="game-panel">
            <h2>Buka tiketmu dulu, yuk.</h2>
            <p>
              Kartu ini buat peserta yang sudah check-in. Buka tiketmu dulu
              supaya bisa ambil kartunya.
            </p>
            <Link className="primary" to={`/e/${slug}/ticket`}>
              Buka tiket pakai kode peserta
            </Link>
          </section>
        ) : (
          <CapsuleContent
            key={`${session.user.id}:${event.data.id}`}
            userId={session.user.id}
            eventId={event.data.id}
          />
        )}
      </main>
    </div>
  );
}
function CapsuleContent({
  eventId,
  userId,
}: {
  eventId: string;
  userId: string;
}) {
  const { mutation, notice } = useFinaleMutation(supabase!, eventId);
  const query = useQuery({
    queryKey: ['capsule', userId, eventId],
    queryFn: () => loadCapsule(supabase!, eventId),
    retry: false,
    refetchInterval: 10000,
    refetchOnWindowFocus: true,
  });
  if (query.isPending) return <p role="status">Membuka Pesan & Kartu Kenangan…</p>;
  if (query.error || !query.data)
    return (
      <GameError
        message={query.error?.message || 'Kenangan belum tersedia.'}
        onRetry={() => void query.refetch()}
      />
    );
  return (
    <>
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
      <CapsuleView
        data={query.data}
        pending={mutation.isPending}
        send={(input) => mutation.mutate(input)}
      />
    </>
  );
}
export function CapsuleView({
  data,
  pending,
  send,
}: {
  data: CapsuleSnapshot;
  pending: boolean;
  send: (input: FinaleCommand) => void;
}) {
  const download = useMutation({
    mutationFn: async () => {
      if (data.award) await downloadCapsuleCard(data.award);
    },
  });
  if (!data.unlocked)
    return (
      <section className="capsule-locked">
        <LockKeyhole size={38} />
        <div className="section-label">KENANGANMU LAGI DISIAPKAN</div>
        <h1>Pesan & Kartu Kenangan belum dibuka.</h1>
        <p>
          Panitia akan membuka Pesan & Kartu Kenangan pada sesi penutup.
          <br />
          Sambil menunggu, nikmati acaranya bareng teman-temanmu, ya.
        </p>
      </section>
    );
  return (
    <>
      <section className="capsule-welcome">
        <Sunrise size={50} />
        <div className="section-label">KARTU KENANGAN</div>
        <h1>Simpan cerita serunya, yuk.</h1>
        <p>{data.message}</p>
      </section>
      {data.award ? (
        <section className="capsule-card-section">
          <img
            className="capsule-card-image"
            alt={`Kartu kenangan ${data.award.nickname}, kelompok ${data.award.teamName}`}
            src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(capsuleSvg(data.award))}`}
          />
          <button
            className="primary"
            disabled={download.isPending}
            onClick={() => download.mutate()}
          >
            <Download size={17} />
            {download.isPending ? 'Menyiapkan kartu…' : 'Simpan kartu kenangan'}
          </button>
          {download.error && (
            <p className="alert" role="alert">
              {download.error.message}
            </p>
          )}
          <p className="muted">
            Lencana kamu: {data.award.badge}. Kamu bisa simpan kartu ini tanpa
            harus isi survei.
          </p>
        </section>
      ) : (
        <section className="game-panel">
          <h2>Ambil kartu kenanganmu.</h2>
          <p>
            Baru check-in setelah Pesan & Kartu Kenangan dibuka? Kamu tetap bisa ambil
            kartu di sini.
          </p>
          <button
            className="primary"
            disabled={pending}
            onClick={() =>
              send({ action: 'claim_capsule', version: 0, payload: {} })
            }
          >
            Buat kartu saya
          </button>
        </section>
      )}
      <SurveyForm
        key={data.survey ? JSON.stringify(data.survey) : 'new'}
        initial={data.survey}
        pending={pending}
        send={send}
      />
      <p className="capsule-expiry">
        Kamu bisa buka kenangan ini sampai{' '}
        {data.expiresAt
          ? new Date(data.expiresAt).toLocaleDateString('id-ID', {
              timeZone: 'Asia/Jakarta',
            })
          : 'waktu yang ditentukan panitia'}
        . Jangan lupa simpan kartunya di HP atau komputermu, ya.
      </p>
    </>
  );
}
function SurveyForm({
  initial,
  pending,
  send,
}: {
  initial: CapsuleSnapshot['survey'];
  pending: boolean;
  send: (input: FinaleCommand) => void;
}) {
  const [friend, setFriend] = useState(
      initial ? String(initial.madeFriend) : '',
    ),
    [favorite, setFavorite] = useState(initial?.favorite || ''),
    [improvement, setImprovement] = useState(initial?.improvement || '');
  return (
    <details className="game-panel capsule-survey">
      <summary>
        {initial
          ? 'Masukanmu sudah disimpan. Mau ubah? Boleh!'
          : 'Bantu acara berikutnya lebih seru, yuk (boleh dilewati)'}
      </summary>
      <p className="muted">
        Masukanmu membantu panitia bikin acara berikutnya lebih baik. Cuma
        panitia yang bisa lihat, bukan peserta lain atau layar proyektor.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send({
            action: 'survey',
            version: 0,
            payload: { madeFriend: friend === 'true', favorite, improvement },
          });
        }}
      >
        <label className="field">
          Dapat teman baru, nggak?
          <select
            required
            value={friend}
            onChange={(e) => setFriend(e.target.value)}
          >
            <option value="">Pilih jawaban…</option>
            <option value="true">Ya</option>
            <option value="false">Belum</option>
          </select>
        </label>
        <label className="field">
          Bagian mana yang paling seru buatmu?
          <textarea
            required
            maxLength={500}
            rows={3}
            value={favorite}
            onChange={(e) => setFavorite(e.target.value)}
          />
        </label>
        <label className="field">
          Ada saran buat acara berikutnya? (boleh kosong)
          <textarea
            maxLength={1000}
            rows={3}
            value={improvement}
            onChange={(e) => setImprovement(e.target.value)}
          />
        </label>
        <button className="secondary" disabled={pending}>
          {pending ? 'Menyimpan masukan…' : 'Kirim masukan'}
        </button>
      </form>
    </details>
  );
}
