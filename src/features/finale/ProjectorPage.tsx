import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createClient, type Session } from '@supabase/supabase-js';
import {
  Expand,
  Flame,
  LogOut,
  MoonStar,
  RefreshCw,
  Sunrise,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { loadEvent } from '../registration/api';
import { loadDisplay, type DisplaySnapshot } from './api';
import './finale.css';
import SessionBanner from './SessionBanner';
import LenteraPanel from './LenteraPanel';
import '../quiz/quiz.css';
const url = import.meta.env.VITE_SUPABASE_URL,
  key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const displayClient =
  url && key
    ? createClient(url, key, {
        auth: { storageKey: 'jejak-sahabat-display-auth' },
      })
    : null;
export default function ProjectorPage() {
  const { slug = import.meta.env.VITE_EVENT_SLUG || 'jejak-sahabat' } =
      useParams(),
    cache = useQueryClient();
  const [session, setSession] = useState<Session | null>(null),
    [ready, setReady] = useState(false),
    [fullscreenError, setFullscreenError] = useState('');
  const [email, setEmail] = useState(''),
    [password, setPassword] = useState('');
  const [screen, setScreen] = useState<'event' | 'quiz'>('event');
  const [automatic, setAutomatic] = useState(true);
  useEffect(() => {
    let live = true;
    if (!displayClient) {
      setReady(true);
      return;
    }
    void displayClient.auth.getSession().then(({ data }) => {
      if (live) {
        setSession(data.session);
        setReady(true);
      }
    });
    const {
      data: { subscription },
    } = displayClient.auth.onAuthStateChange((_e, s) => {
      if (live) {
        setSession(s);
        cache.removeQueries({ queryKey: ['display'] });
      }
    });
    return () => {
      live = false;
      subscription.unsubscribe();
    };
  }, [cache]);
  const event = useQuery({
    queryKey: ['display-event', session?.user.id, slug],
    queryFn: () => loadEvent(slug, session ? displayClient : undefined),
  });
  const login = useMutation({
    mutationFn: async () => {
      const { error } = await displayClient!.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error)
        throw new Error('Cek lagi email dan kata sandi akun proyektor, ya.');
    },
    onSuccess: () => {
      setPassword('');
      setEmail('');
    },
  });
  const snapshot = useQuery({
    queryKey: ['display', session?.user.id, event.data?.id],
    queryFn: () => loadDisplay(displayClient!, event.data!.id),
    enabled: !!event.data && !!session && !session.user.is_anonymous,
    retry: false,
    refetchInterval: 5000,
    refetchOnWindowFocus: true,
  });
  useEffect(() => {
    setAutomatic(true);
    setScreen('event');
  }, [snapshot.data?.phase, snapshot.data?.quizRankingState]);
  const hasQuizScores =
    snapshot.data?.quizRankingState !== 'hidden' &&
    !!snapshot.data?.quizLeaderboard.length;
  useEffect(() => {
    if (
      !automatic ||
      !hasQuizScores ||
      snapshot.data?.mode !== 'active' ||
      (snapshot.data?.phase !== 'progress' &&
        snapshot.data?.quizRankingState !== 'revealed')
    )
      return;
    const timer = window.setInterval(
      () => setScreen((value) => (value === 'event' ? 'quiz' : 'event')),
      20000,
    );
    return () => window.clearInterval(timer);
  }, [automatic, hasQuizScores, snapshot.data?.mode, snapshot.data?.phase]);
  const fullScreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
      setFullscreenError('');
    } catch {
      setFullscreenError(
        'Belum bisa layar penuh dari sini. Coba tombol layar penuh di browsermu.',
      );
    }
  };
  const gate = !displayClient
    ? 'Aplikasi belum terhubung. Minta bantuan panitia, ya.'
    : !ready || event.isPending
      ? 'Menyiapkan layar…'
      : event.error
        ? event.error.message
        : !event.data
          ? 'Acara belum tersedia.'
          : null;
  return (
    <div
      className={`projector ${snapshot.data?.phase === 'unlocked' ? 'projector-dawn' : ''}`}
      data-quiet={snapshot.data?.mode === 'quiet'}
    >
      <header className="projector-toolbar">
        <Link to={`/e/${slug}`}>
          <MoonStar size={23} /> JEJAK SAHABAT
        </Link>
        <div>
          {snapshot.data?.mode === 'active' && (
            <>
              <button
                aria-pressed={screen === 'event'}
                onClick={() => {
                  setScreen('event');
                  setAutomatic(false);
                }}
              >
                Lentera & puzzle
              </button>
              <button
                aria-pressed={screen === 'quiz'}
                onClick={() => {
                  setScreen('quiz');
                  setAutomatic(false);
                }}
              >
                Kuis 10 besar
              </button>
              <button
                aria-pressed={automatic}
                onClick={() => {
                  setScreen('event');
                  setAutomatic((value) => !value);
                }}
              >
                Putar otomatis
              </button>
            </>
          )}
          <button onClick={() => void fullScreen()}>
            <Expand size={16} /> Layar penuh
          </button>
          {session && (
            <button
              onClick={async () => {
                await displayClient?.auth.signOut();
                cache.removeQueries({ queryKey: ['display'] });
              }}
            >
              <LogOut size={16} /> Keluar
            </button>
          )}
        </div>
      </header>
      {!automatic && (
        <p className="projector-notice" role="status">
          Layar manual aktif. Perubahan tahap acara akan mengembalikan layar
          otomatis.{' '}
          <button
            onClick={() => {
              setAutomatic(true);
              setScreen('event');
            }}
          >
            Ikuti tahap acara
          </button>
        </p>
      )}
      {fullscreenError && (
        <p className="projector-notice" role="alert">
          {fullscreenError}
        </p>
      )}
      {gate ? (
        <div className="projection-gate">
          <h1>Sesi Penutup</h1>
          <p role="status">{gate}</p>
          <button onClick={() => void event.refetch()}>
            <RefreshCw size={16} /> Coba lagi
          </button>
        </div>
      ) : !session || session.user.is_anonymous ? (
        <div className="projection-gate projector-login">
          <div className="section-label">LAYAR PROYEKTOR · KHUSUS PANITIA</div>
          <h1>
            Satu langit.
            <br />
            Satu tujuan.
          </h1>
          <p>Masuk pakai akun proyektor atau akun admin acara ini.</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              login.mutate();
            }}
          >
            <label>
              Email akun proyektor
              <input
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label>
              Kata sandi
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            {login.error && <p role="alert">{login.error.message}</p>}
            <button disabled={login.isPending}>
              {login.isPending ? 'Memeriksa akun…' : 'Buka proyektor'}
            </button>
          </form>
        </div>
      ) : snapshot.isPending ? (
        <div className="projection-gate" role="status">
          Menghubungkan Lentera…
        </div>
      ) : snapshot.error || !snapshot.data ? (
        <div className="projection-gate">
          <h1>Tampilan dijeda.</h1>
          <p role="alert">
            {snapshot.error?.message || 'Data belum tersedia.'}
          </p>
          <button onClick={() => void snapshot.refetch()}>
            <RefreshCw size={16} /> Coba buka lagi
          </button>
        </div>
      ) : (
        <ProjectorScreen
          data={snapshot.data}
          capsuleUrl={`${location.origin}/e/${slug}/capsule`}
          view={screen}
        />
      )}
    </div>
  );
}
export function ProjectorScreen({
  data,
  capsuleUrl,
  view = 'all',
}: {
  data: DisplaySnapshot;
  capsuleUrl: string;
  view?: 'event' | 'quiz' | 'all';
}) {
  const [teamPage, setTeamPage] = useState(0);
  const pages = Math.max(1, Math.ceil(data.teams.length / 6));
  useEffect(() => {
    setTeamPage(0);
    const timer = setInterval(() => setTeamPage((p) => (p + 1) % pages), 12000);
    return () => clearInterval(timer);
  }, [pages]);
  if (data.mode === 'quiet')
    return (
      <main className="projection-quiet">
        <MoonStar size={70} />
        <div className="section-label">JEDA DULU, YUK</div>
        <h1>Waktunya hening.</h1>
        <p>
          Ikuti arahan panitia untuk ibadah, renungan, dan istirahat.
          <br />
          Nanti kita lanjut lagi bareng-bareng.
        </p>
      </main>
    );
  const completed = data.teams.reduce((n, t) => n + t.completed, 0);
  return (
    <main
      key={`${view}:${data.phase}:${data.quizRankingState}`}
      className="projector-content"
      data-phase={data.phase}
    >
      {(data.phase === 'unlocked' ||
        (view !== 'event' && data.quizRankingState === 'revealed')) && (
        <div className="celebration-particles" aria-hidden="true">
          {Array.from({ length: 12 }, (_, i) => (
            <i
              key={i}
              style={{ left: `${5 + i * 8}%`, animationDelay: `-${i * 0.47}s` }}
            />
          ))}
        </div>
      )}
      {data.rundown && (
        <SessionBanner
          title={data.title}
          session={data.rundown}
          compact={view === 'quiz' || data.phase !== 'progress'}
        />
      )}
      {(!data.rundown || view === 'quiz' || data.phase !== 'progress') && (
        <div className="projection-intro">
          <div className="section-label">
            {data.title.toUpperCase()} · LANGKAH KITA BERSAMA
          </div>
          <h1>
            {view === 'quiz'
              ? data.quizRankingState === 'hidden'
                ? 'Hasil akhirnya masih rahasia.'
                : data.quizRankingState === 'revealed'
                  ? 'Ini dia jago kuis kita!'
                  : 'Jago kuis malam ini.'
              : data.phase === 'unlocked'
                ? 'Terima kasih sudah ikut mabit!'
                : data.phase === 'puzzle' || data.phase === 'ready'
                  ? 'Susun Pesan Bersama'
                  : 'Kumpulkan Lentera bareng-bareng!'}
          </h1>
        </div>
      )}
      {view !== 'quiz' &&
        (data.phase === 'unlocked' ? (
          <section className="projection-celebration">
            <Sunrise size={82} />
            <h2>Pesan & Kartu Kenangan sudah dibuka!</h2>
            <p>{data.message}</p>
            <div className="projection-qr">
              <QRCodeSVG value={capsuleUrl} size={150} />
              <div>
                <strong>Yuk, simpan kenanganmu.</strong>
                <span>
                  Scan QR ini, lalu buka Pesan & Kartu Kenangan di HP-mu.
                  <br />
                  Kartu dan lencana bisa diambil tanpa isi survei.
                </span>
              </div>
            </div>
          </section>
        ) : (
          <>
            {data.phase === 'progress' && <LenteraPanel data={data} />}
            {(data.phase === 'puzzle' || data.phase === 'ready') && (
              <section className="projection-puzzle">
                {data.solution ? (
                  <>
                    <div className="section-label">PESANNYA SUDAH LENGKAP!</div>
                    <blockquote>{data.solution}</blockquote>
                    <p>
                      {data.phase === 'ready'
                        ? 'Puzzle selesai dan target tercapai! Tunggu panitia membuka Pesan & Kartu Kenangan, ya.'
                        : 'Puzzle sudah selesai. Yuk, lanjut kumpulkan Lentera bareng-bareng.'}
                    </p>
                  </>
                ) : (
                  <>
                    <div className="section-label">
                      SUSUN PESAN BERSAMA PERWAKILAN KELOMPOK
                    </div>
                    <div className="projection-fragments">
                      {data.fragments
                        .slice(
                          (teamPage % pages) * 6,
                          (teamPage % pages) * 6 + 6,
                        )
                        .map((f, i) => (
                          <article key={f.id}>
                            <span>
                              {String((teamPage % pages) * 6 + i + 1).padStart(
                                2,
                                '0',
                              )}
                            </span>
                            <p>{f.issued ? f.body : 'Menunggu potongan…'}</p>
                            <small>{f.teamName}</small>
                          </article>
                        ))}
                    </div>
                    <p>
                      Tiap kelompok punya satu potongan pesan. Yuk, diskusikan
                      dan susun bareng-bareng.
                    </p>
                  </>
                )}
              </section>
            )}
          </>
        ))}
      {view !== 'event' && (
        <section
          className="quiz-leaderboard"
          aria-label="10 besar kuis pribadi"
        >
          <div className="section-label">
            KUIS PRIBADI ·{' '}
            {data.quizRankingState === 'revealed'
              ? 'PERINGKAT AKHIR'
              : '10 BESAR'}
          </div>
          <h2>
            {data.quizRankingState === 'hidden'
              ? 'Peringkat disimpan dulu, ya.'
              : data.quizRankingState === 'revealed'
                ? 'Selamat buat 10 besar!'
                : 'Siapa yang sudah ikut kuis?'}
          </h2>
          {data.quizRankingState === 'hidden' ? (
            <p>
              Hasil akhirnya diumumkan saat penutupan. Nikmati dulu
              kebersamaannya!
            </p>
          ) : (
            <>
              <p>
                Skor kuis pribadi, terpisah dari Lentera kelompok. Kalau skornya
                sama, yang lebih dulu meraihnya tampil di atas.
              </p>
              {data.quizLeaderboard?.length ? (
                <ol>
                  {data.quizLeaderboard.map((entry) => (
                    <li key={`${entry.rank}:${entry.nickname}`}>
                      <span className="quiz-rank">{entry.rank}</span>
                      <span className="quiz-nickname">{entry.nickname}</span>
                      <strong key={entry.score} className="score-change">
                        {entry.score} <small>poin</small>
                      </strong>
                    </li>
                  ))}
                </ol>
              ) : (
                <p>
                  {data.quizRankingState === 'revealed'
                    ? 'Belum ada peserta yang mendapat poin kuis.'
                    : 'Belum ada skor yang masuk. Yuk, coba kuis dari halaman tiketmu!'}
                </p>
              )}
            </>
          )}
        </section>
      )}
      {view !== 'quiz' && data.phase === 'progress' && (
        <section className="projection-teams">
          <div className="section-label">
            <span className="group-grid-title">Jejak setiap kelompok</span>
            <span className="group-grid-meta">
              {completed} misi disetujui · {data.teams.length} kelompok
              {pages > 1 && ` · Halaman ${(teamPage % pages) + 1}/${pages}`}
            </span>
          </div>
          <div className="projection-group-grid">
            {data.teams
              .slice((teamPage % pages) * 6, (teamPage % pages) * 6 + 6)
              .map((t) => (
                <article
                  key={t.name}
                  className={t.score > 0 ? 'has-light' : ''}
                >
                  <div className="group-card-top">
                    <MoonStar size={20} />
                    <span>{t.completed}/5 disetujui</span>
                  </div>
                  <h3>{t.name}</h3>
                  <div className="group-card-score">
                    <Flame size={18} />
                    <b>{t.score}</b>
                    <span>Lentera</span>
                  </div>
                  <div
                    className="mission-dots"
                    aria-label={`${t.completed} dari 5 misi selesai`}
                  >
                    {Array.from({ length: 5 }, (_, i) => (
                      <i className={i < t.completed ? 'lit' : ''} key={i} />
                    ))}
                  </div>
                </article>
              ))}
          </div>
        </section>
      )}
      <footer className="projection-footer">
        Kenalan. Main. Jadi teman.
        <span>
          Diperbarui{' '}
          {new Date(data.serverTime).toLocaleTimeString('id-ID', {
            timeZone: 'Asia/Jakarta',
            hour: '2-digit',
            minute: '2-digit',
          })}{' '}
          WIB
        </span>
      </footer>
    </main>
  );
}
