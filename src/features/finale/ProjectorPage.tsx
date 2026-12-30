import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createClient, type Session } from '@supabase/supabase-js';
import { Expand, Flame, LogOut, MoonStar, RefreshCw } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { loadEvent } from '../registration/api';
import { loadDisplay, type DisplaySnapshot } from './api';
import './finale.css';
import SessionBanner from './SessionBanner';
import LenteraPanel from './LenteraPanel';
import '../quiz/quiz.css';
import StaffLoginForm from '../staff/StaffLoginForm';
const url = import.meta.env.VITE_SUPABASE_URL,
  key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const displayClient =
  url && key
    ? createClient(url, key, {
        auth: { storageKey: 'jejak-sahabat-display-auth' },
      })
    : null;
type Screen = 'event' | 'quiz' | 'friends';
const automaticScreens: Screen[] = ['event', 'quiz', 'friends'];

export default function ProjectorPage() {
  const { slug = import.meta.env.VITE_EVENT_SLUG || 'jejak-sahabat' } =
      useParams(),
    cache = useQueryClient();
  const [session, setSession] = useState<Session | null>(null),
    [ready, setReady] = useState(false),
    [fullscreenError, setFullscreenError] = useState('');
  const [screen, setScreen] = useState<Screen>('event');
  const [automatic, setAutomatic] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  useEffect(() => {
    const update = () => setFullscreen(Boolean(document.fullscreenElement));
    update();
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);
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
  const signedIn = !!session && !session.user.is_anonymous;
  const event = useQuery({
    queryKey: ['display-event', session?.user.id, slug],
    queryFn: async () => {
      // A staff lookup also returns null when the account lacks access to an existing event.
      const staffEvent = signedIn ? await loadEvent(slug, displayClient) : null;
      return staffEvent ?? loadEvent(slug);
    },
    enabled: ready && !!displayClient,
  });
  const snapshot = useQuery({
    queryKey: ['display', session?.user.id, event.data?.id],
    queryFn: () => loadDisplay(displayClient!, event.data!.id),
    enabled: !!event.data && signedIn,
    retry: false,
    refetchInterval: 5000,
    refetchOnWindowFocus: true,
  });
  useEffect(() => {
    setAutomatic(true);
    setScreen('event');
  }, [snapshot.data?.phase, snapshot.data?.quizRankingState]);
  const canRotate =
    snapshot.data?.mode === 'active' &&
    snapshot.data.quizRankingState !== 'hidden';
  useEffect(() => {
    if (!automatic || !canRotate) return;
    const timer = window.setInterval(() => {
      setScreen(
        (value) =>
          automaticScreens[
            (automaticScreens.indexOf(value) + 1) % automaticScreens.length
          ],
      );
    }, 20000);
    return () => window.clearInterval(timer);
  }, [automatic, canRotate]);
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
      <header className="projector-toolbar" data-fullscreen={fullscreen}>
        <Link to={`/e/${slug}`}>
          <MoonStar size={23} /> JEJAK SAHABAT
        </Link>
        <div>
          {snapshot.data?.mode === 'active' && (
            <>
              <div
                className="projector-control-group"
                role="group"
                aria-label="Mode tampilan"
              >
                <button
                  aria-pressed={automatic}
                  onClick={() => {
                    setAutomatic(true);
                    setScreen('event');
                  }}
                >
                  Otomatis
                </button>
                <button
                  aria-pressed={!automatic}
                  onClick={() => setAutomatic(false)}
                >
                  Manual
                </button>
              </div>
              {!automatic && (
                <div
                  className="projector-control-group"
                  role="group"
                  aria-label="Konten manual"
                >
                  <button
                    aria-pressed={!automatic && screen === 'event'}
                    onClick={() => {
                      setScreen('event');
                      setAutomatic(false);
                    }}
                  >
                    Lentera &amp; pesan
                  </button>
                  <button
                    aria-pressed={!automatic && screen === 'quiz'}
                    onClick={() => {
                      setScreen('quiz');
                      setAutomatic(false);
                    }}
                  >
                    10 besar kuis
                  </button>
                  <button
                    aria-pressed={screen === 'friends'}
                    onClick={() => setScreen('friends')}
                  >
                    10 besar kenalan
                  </button>
                </div>
              )}
            </>
          )}
          <button onClick={() => void fullScreen()}>
            <Expand size={16} />{' '}
            {fullscreen ? 'Keluar dari layar penuh' : 'Layar penuh'}
          </button>
          {session && (
            <button
              onClick={async () => {
                await displayClient?.auth.signOut();
                cache.removeQueries({ queryKey: ['display'] });
              }}
            >
              <LogOut size={16} /> Keluar dari akun
            </button>
          )}
        </div>
      </header>
      {fullscreenError && (
        <p className="projector-notice" role="alert">
          {fullscreenError}
        </p>
      )}
      {gate ? (
        <div className="projection-gate">
          <h1>Proyektor</h1>
          <p role="status">{gate}</p>
          <button onClick={() => void event.refetch()}>
            <RefreshCw size={16} /> Coba lagi
          </button>
        </div>
      ) : !signedIn ? (
        <div className="projection-gate projector-login">
          <div className="section-label">{event.data?.title || slug}</div>
          <h1>Masuk ke proyektor</h1>
          <p>Masuk pakai akun proyektor atau akun admin acara ini.</p>
          <StaffLoginForm client={displayClient!} />
        </div>
      ) : snapshot.isPending ? (
        <div className="projection-gate" role="status">
          Menghubungkan Lentera…
        </div>
      ) : snapshot.error || !snapshot.data ? (
        <div className="projection-gate">
          <h1>Layar belum terhubung</h1>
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
  view?: Screen | 'all';
}) {
  const [teamPage, setTeamPage] = useState(0);
  const [largeGrid, setLargeGrid] = useState(false);
  useEffect(() => {
    if (!window.matchMedia) return;
    const query = window.matchMedia(
      '(min-width: 1200px) and (min-height: 700px)',
    );
    const update = () => setLargeGrid(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  const dense =
    largeGrid &&
    data.teams.length > 6 &&
    view === 'event' &&
    data.phase === 'progress';
  const pageSize = dense ? 20 : 6;
  const eventView = view === 'event' || view === 'all';
  const card = data.phase === 'unlocked' && eventView;
  const messagePages = card
    ? (data.message
        ?.trim()
        .replace(/\s+/g, ' ')
        .match(/[\s\S]{1,360}(?=\s|$)|[\s\S]{1,360}/g) ?? [])
    : [];
  const items =
    data.phase === 'puzzle' || data.phase === 'ready'
      ? data.fragments.length
      : data.teams.length;
  const pages = card
    ? Math.max(1, messagePages.length)
    : Math.max(1, Math.ceil(items / pageSize));
  useEffect(() => {
    setTeamPage(0);
    if (pages === 1) return;
    const timer = setInterval(
      () => setTeamPage((p) => (p + 1) % pages),
      card ? 18000 : 12000,
    );
    return () => clearInterval(timer);
  }, [pages, card, view, data.phase]);
  if (data.mode === 'quiet')
    return (
      <main className="projection-quiet">
        <MoonStar size={70} />
        <h1>Waktunya hening</h1>
        <p>Mari ikuti arahan panitia.</p>
      </main>
    );
  const completed = data.teams.reduce((n, t) => n + t.completed, 0);
  return (
    <main
      key={`${view}:${data.phase}:${data.quizRankingState}`}
      className="projector-content"
      data-phase={data.phase}
      data-view={view}
      data-dense={dense}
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
      {data.rundown && !card && (
        <SessionBanner
          title={data.title}
          session={data.rundown}
          compact={dense || !eventView || data.phase !== 'progress'}
        />
      )}
      {eventView && !card && (!data.rundown || data.phase !== 'progress') && (
        <div className="projection-intro">
          <div className="section-label">
            {data.title.toUpperCase()} · LANGKAH KITA BERSAMA
          </div>
          <h1>
            {data.phase === 'puzzle' || data.phase === 'ready'
              ? 'Susun Pesan Bersama'
              : 'Kumpulkan Lentera bareng-bareng!'}
          </h1>
        </div>
      )}
      {eventView &&
        (data.phase === 'unlocked' ? (
          <section className="projection-celebration">
            <div className="projection-card-message">
              <div className="section-label">{data.title}</div>
              <h2>Pesan &amp; Kartu Kenangan sudah dibuka!</h2>
              {messagePages.length > 0 && (
                <p>{messagePages[teamPage % pages]?.trim()}</p>
              )}
              {pages > 1 && (
                <small>
                  Bagian {(teamPage % pages) + 1} dari {pages}
                </small>
              )}
            </div>
            <div className="projection-qr">
              <QRCodeSVG
                value={capsuleUrl}
                size={340}
                marginSize={4}
                title="QR Kartu Kenangan"
              />
              <strong>Pindai untuk menyimpan kartu kenanganmu</strong>
              <span>Bisa juga lewat Tiketmu → Kenangan mabit.</span>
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
                      {data.fragments.filter((f) => f.issued).length} dari{' '}
                      {data.fragments.length} potongan dibagikan
                      {pages > 1 &&
                        ` · Halaman ${(teamPage % pages) + 1}/${pages}`}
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
      {(view === 'quiz' || view === 'all') && (
        <section
          className="quiz-leaderboard"
          aria-label="10 besar kuis pribadi"
        >
          <h2>
            {data.quizRankingState === 'hidden'
              ? 'Peringkat disimpan dulu, ya.'
              : data.quizRankingState === 'revealed'
                ? 'Hasil akhir kuis pribadi'
                : '10 besar sementara'}
          </h2>
          {data.quizRankingState === 'hidden' ? (
            <p>
              Hasil akhirnya diumumkan saat penutupan. Nikmati dulu
              kebersamaannya!
            </p>
          ) : (
            <>
              {data.quizLeaderboard?.length ? (
                <RankingRows entries={data.quizLeaderboard} unit="poin" />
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
      {(view === 'friends' ||
        (view === 'all' && !!data.friendLeaderboard?.length)) && (
        <section
          className="quiz-leaderboard"
          aria-label="10 besar Tantangan Kenalan"
        >
          <h2>
            {data.quizRankingState === 'revealed'
              ? 'Hasil akhir Tantangan Kenalan'
              : '10 besar Tantangan Kenalan'}
          </h2>
          {data.quizRankingState === 'hidden' ? (
            <p>
              Peringkat disimpan dulu, ya. Hasilnya diumumkan saat penutupan.
            </p>
          ) : data.friendLeaderboard?.length ? (
            <RankingRows
              entries={data.friendLeaderboard.map(
                ({ rank, nickname, count }) => ({
                  rank,
                  nickname,
                  score: count,
                }),
              )}
              unit="kenalan"
            />
          ) : (
            <p>
              {data.quizRankingState === 'revealed'
                ? 'Belum ada kenalan yang tercatat.'
                : 'Belum ada kenalan yang tercatat. Yuk, kenalan dengan peserta lain!'}
            </p>
          )}
        </section>
      )}
      {eventView && data.phase === 'progress' && (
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
              .slice(
                (teamPage % pages) * pageSize,
                (teamPage % pages) * pageSize + pageSize,
              )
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

function RankingRows({
  entries,
  unit,
}: {
  entries: { rank: number; nickname: string; score: number }[];
  unit: string;
}) {
  return (
    <ol>
      {entries.map(({ rank, nickname, score }) => (
        <li key={rank}>
          <span className="quiz-rank">{rank}</span>
          <span className="quiz-nickname">{nickname}</span>
          <strong key={score} className="score-change">
            {score} <small>{unit}</small>
          </strong>
        </li>
      ))}
    </ol>
  );
}
