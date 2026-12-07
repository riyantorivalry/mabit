import { CheckInPanel } from './CheckInPanel';
export { CheckInPanel } from './CheckInPanel';
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Session } from '@supabase/supabase-js';
import {
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  LogOut,
  MoonStar,
  Plus,
  RefreshCw,
  ScanLine,
  Search,
  Shuffle,
  Users,
  X,
} from 'lucide-react';
import { loadEvent } from '../registration/api';
import {
  companionNames,
  loadDashboard,
  manageTeams,
  staffClient,
  teamName,
  type Participant,
} from './api';

import StaffGamePanel from '../game/StaffGamePanel';
import QuizAdmin from '../quiz/QuizAdmin';
import RequiredQuizAdmin from '../quiz/RequiredQuizAdmin';
import StaffManager from './StaffManager';
import { FriendsPanel } from '../friends/FriendsPage';
import MemoryAdmin from '../memory/MemoryAdmin';
import EventConsole from './EventConsole';
import './staff.css';

export default function StaffDashboard({
  gameOnly = false,
}: {
  gameOnly?: boolean;
}) {
  const { slug = import.meta.env.VITE_EVENT_SLUG || 'jejak-sahabat' } =
    useParams();
  const cache = useQueryClient();
  const [session, setSession] = useState<Session | null>(null),
    [ready, setReady] = useState(false);
  useEffect(() => {
    if (!staffClient) {
      setReady(true);
      return;
    }
    let live = true;
    void staffClient.auth.getSession().then(({ data }) => {
      if (live) {
        setSession(data.session);
        setReady(true);
      }
    });
    const {
      data: { subscription },
    } = staffClient.auth.onAuthStateChange((_event, value) => {
      if (live) {
        setSession(value);
        cache.removeQueries({ queryKey: ['staff-dashboard'] });
        cache.removeQueries({ queryKey: ['game', 'staff'] });
        cache.removeQueries({ queryKey: ['finale', 'staff'] });
        cache.removeQueries({ queryKey: ['staff-management'] });
        cache.removeQueries({ queryKey: ['quiz', 'admin'] });
        cache.removeQueries({ queryKey: ['required-quiz', 'staff'] });
        cache.removeQueries({ queryKey: ['friends', 'staff'] });
        cache.removeQueries({ queryKey: ['memory', 'staff'] });
      }
    });
    return () => {
      live = false;
      subscription.unsubscribe();
    };
  }, [cache]);
  const event = useQuery({
    queryKey: ['staff-event', session?.user.id, slug],
    queryFn: () => loadEvent(slug, staffClient),
    enabled: !!session,
  });
  return (
    <div className="staff-shell">
      <header className="staff-header">
        <Link className="brand" to={`/e/${slug}`}>
          <span className="brand-icon">
            <MoonStar size={23} />
          </span>
          <span>
            jejak<span className="brand-light">sahabat</span>
            <small>RUANG PANITIA</small>
          </span>
        </Link>
        <div className="staff-header-right">
          <span>{event.data?.title || 'Jejak Sahabat'}</span>
          {session && (
            <button
              className="secondary"
              onClick={async () => {
                await staffClient?.auth.signOut();
                cache.removeQueries({ queryKey: ['staff-dashboard'] });
                cache.removeQueries({ queryKey: ['game', 'staff'] });
                cache.removeQueries({ queryKey: ['finale', 'staff'] });
                cache.removeQueries({ queryKey: ['staff-management'] });
                cache.removeQueries({ queryKey: ['quiz', 'admin'] });
                cache.removeQueries({ queryKey: ['required-quiz', 'staff'] });
                cache.removeQueries({ queryKey: ['friends', 'staff'] });
                cache.removeQueries({ queryKey: ['memory', 'staff'] });
              }}
            >
              <LogOut size={15} /> Keluar
            </button>
          )}
        </div>
      </header>
      {ready &&
        session &&
        !session.user.is_anonymous &&
        staffClient &&
        !gameOnly && (
          <div className="staff-main">
            <EventConsole
              key={`${session.user.id}:${slug}`}
              userId={session.user.id}
              activeSlug={slug}
            />
          </div>
        )}
      {!staffClient ? (
        <div className="staff-gate">
          <h1>Ruang panitia</h1>
          <p>
            Halaman panitia belum siap. Minta pengelola aplikasi
            menghubungkannya dulu, ya.
          </p>
          <Link to={`/e/${slug}`}>
            Kembali ke pendaftaran <ChevronRight size={15} />
          </Link>
        </div>
      ) : !ready ? (
        <div className="staff-gate" role="status">
          Memeriksa sesi panitia…
        </div>
      ) : !session || session.user.is_anonymous ? (
        <Login />
      ) : event.isPending ? (
        <div className="staff-gate" role="status">
          Memuat acara…
        </div>
      ) : event.isError ? (
        <div className="staff-gate">
          <p role="alert">{event.error.message}</p>
          <button className="primary" onClick={() => void event.refetch()}>
            Coba lagi
          </button>
        </div>
      ) : !event.data ? (
        <div className="staff-gate">
          <h2>Acara tidak tersedia.</h2>
          <p>Cek lagi link acara dari undanganmu.</p>
        </div>
      ) : gameOnly ? (
        <main className="staff-main">
          <StaffGamePanel
            key={`${session.user.id}:${event.data.id}`}
            eventId={event.data.id}
            userId={session.user.id}
          />
        </main>
      ) : (
        <Dashboard
          key={`${session.user.id}:${event.data.id}`}
          eventId={event.data.id}
          userId={session.user.id}
          title={event.data.title}
        />
      )}
    </div>
  );
}
function Login() {
  const [email, setEmail] = useState(''),
    [password, setPassword] = useState('');
  const login = useMutation({
    mutationFn: async () => {
      const { error } = await staffClient!.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error)
        throw new Error(
          'Belum bisa masuk. Cek lagi email dan kata sandi panitia, ya.',
        );
    },
    onSuccess: () => setPassword(''),
  });
  return (
    <section className="staff-gate login-card">
      <div className="section-label">AKSES TERBATAS</div>
      <h1>
        Selamat datang,
        <br />
        <em>panitia.</em>
      </h1>
      <p className="muted">Masuk pakai akun panitia untuk acara ini.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          login.mutate();
        }}
      >
        <label className="field">
          Email panitia
          <input
            type="email"
            required
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className="field">
          Kata sandi
          <input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {login.error && (
          <p role="alert" className="alert">
            {login.error.message}
          </p>
        )}
        <button className="primary wide" disabled={login.isPending}>
          {login.isPending ? 'Memeriksa akun…' : 'Masuk ke halaman panitia'}
          <ChevronRight size={17} />
        </button>
      </form>
      <p className="muted">
        Belum punya akses? Tanya penanggung jawab acara, ya.
      </p>
    </section>
  );
}
export function Dashboard({
  eventId,
  userId,
  title,
}: {
  eventId: string;
  userId: string;
  title: string;
}) {
  const cache = useQueryClient();
  const queryKey = ['staff-dashboard', userId, eventId];
  const [tab, setTab] = useState<
    | 'participants'
    | 'scan'
    | 'teams'
    | 'missions'
    | 'quiz'
    | 'required-quiz'
    | 'staff'
    | 'friends'
    | 'memory'
  >('participants');
  const [search, setSearch] = useState(''),
    [filter, setFilter] = useState('all'),
    [teamFilter, setTeamFilter] = useState('all'),
    [page, setPage] = useState(0);
  const query = useQuery({
    queryKey: [...queryKey, page, search, filter, teamFilter, tab === 'teams'],
    queryFn: () =>
      loadDashboard(eventId, {
        page,
        search,
        status: filter,
        team: teamFilter,
        members: tab === 'teams',
      }),
    refetchInterval: 30000,
    refetchOnWindowFocus: true,
    retry: false,
  });
  const [detail, setDetail] = useState<Participant | null>(null),
    [target, setTarget] = useState(''),
    [reason, setReason] = useState('');
  const [action, setAction] = useState<'initialize' | 'auto' | 'create' | null>(
      null,
    ),
    [companion, setCompanion] = useState<string>(companionNames[0]),
    [label, setLabel] = useState(''),
    [capacity, setCapacity] = useState(8);
  const [notice, setNotice] = useState('');
  const [editVersion, setEditVersion] = useState(0);
  const manage = useMutation({
    mutationFn: ({
      action,
      payload,
    }: {
      action: 'initialize' | 'auto' | 'create' | 'assign';
      payload: Record<string, unknown>;
    }) => manageTeams(eventId, editVersion, action, payload),
    onSuccess: async () => {
      setAction(null);
      setDetail(null);
      setReason('');
      setNotice('Perubahan kelompok sudah disimpan.');
      await cache.invalidateQueries({ queryKey });
    },
    onError: () => void cache.invalidateQueries({ queryKey }),
  });
  useEffect(() => {
    setPage(0);
  }, [search, filter, teamFilter]);
  if (query.isPending)
    return (
      <div className="staff-gate" role="status">
        Memuat data peserta…
      </div>
    );
  // Never leave a stale roster visible after access is revoked or a request fails.
  if (query.isError || !query.data)
    return (
      <div className="staff-gate">
        <h2>Halaman panitia belum bisa dibuka.</h2>
        <p role="alert">{query.error?.message || 'Data belum tersedia.'}</p>
        <button className="primary" onClick={() => void query.refetch()}>
          Coba buka lagi
        </button>
      </div>
    );
  const data = query.data,
    teams = data.teams;
  const checked =
    data.stats?.checked ??
    data.participants.filter((p) => p.status === 'checked_in').length;
  const unassigned =
    data.stats?.unassigned ??
    data.participants.filter((p) => p.status !== 'inactive' && !p.teamId)
      .length;
  const list = data.participants.filter(
    (p) =>
      (filter === 'all' || p.status === filter) &&
      (teamFilter === 'all' ||
        (teamFilter === 'none' ? !p.teamId : p.teamId === teamFilter)) &&
      [p.fullName, p.nickname, p.phone, p.origin].some((v) =>
        v.toLocaleLowerCase().includes(search.toLocaleLowerCase()),
      ),
  );
  const pageCount = Math.max(
      1,
      Math.ceil((data.filteredTotal ?? list.length) / 20),
    ),
    currentPage = Math.min(page, pageCount - 1);
  const resolveTeam = (id: string | null) => {
    const t = teams.find((t) => t.id === id);
    return t ? teamName(t) : 'Belum dibagi';
  };
  const openDetail = (p: Participant) => {
    setEditVersion(data.rosterVersion);
    setDetail(p);
    setTarget(p.teamId || '');
    setReason('');
    manage.reset();
  };
  const openAction = (a: 'initialize' | 'auto' | 'create') => {
    setEditVersion(data.rosterVersion);
    setAction(a);
    setReason('');
    manage.reset();
    setLabel('');
    setCapacity(8);
  };
  return (
    <main className="staff-main">
      <div className="dashboard-title">
        <div>
          <div className="section-label">
            PANTAU ACARA · {title.toUpperCase()}
          </div>
          <h1>Sedang mengelola: {title}</h1>
          <p className="muted">
            Lihat siapa yang sudah datang dan bantu peserta masuk kelompoknya.
          </p>
        </div>
        <button
          className="secondary"
          disabled={query.isFetching}
          onClick={() => void query.refetch()}
        >
          <RefreshCw size={16} /> Muat ulang
        </button>
      </div>
      <div className="staff-stats">
        {[
          [
            Users,
            'Peserta terdaftar',
            data.stats?.total ?? data.participants.length,
          ],
          [CheckCircle2, 'Sudah check-in', checked],
          [ClipboardList, 'Belum dapat kelompok', unassigned],
          [MoonStar, 'Kelompok sahabat', teams.length],
        ].map(([Icon, text, value]) => {
          const I = Icon as typeof Users;
          return (
            <div className="stat-card" key={String(text)}>
              <I size={20} />
              <span>{String(text)}</span>
              <strong>{String(value)}</strong>
            </div>
          );
        })}
      </div>
      <nav className="staff-tabs" aria-label="Menu panitia">
        {(
          [
            ['participants', Users, 'Daftar peserta'],
            ['scan', ScanLine, 'Check-in QR'],
            ['teams', MoonStar, 'Kelompok sahabat'],
            ['missions', ClipboardList, 'Misi & Lentera'],
            ['quiz', ClipboardList, 'Kuis pribadi'],
            ['required-quiz', ClipboardList, 'Kuis wajib'],
            ['staff', Users, 'Kelola Panitia'],
            ['friends', Users, 'Tantangan Kenalan'],
            ['memory', ClipboardList, 'Buku Kenangan'],
          ] as const
        ).map(([key, Icon, text]) => (
          <button
            key={key}
            aria-current={tab === key ? 'page' : undefined}
            className={tab === key ? 'active' : ''}
            onClick={() => setTab(key)}
          >
            <Icon size={17} />
            {text}
          </button>
        ))}
      </nav>
      {notice && (
        <div className="staff-success" role="status">
          <Check size={17} />
          {notice}
          <button
            aria-label="Tutup pemberitahuan"
            onClick={() => setNotice('')}
          >
            <X size={14} />
          </button>
        </div>
      )}
      {tab === 'required-quiz' ? (
        <RequiredQuizAdmin eventId={eventId} userId={userId} />
      ) : tab === 'friends' ? (
        <FriendsPanel eventId={eventId} userId={userId} staff />
      ) : tab === 'memory' ? (
        <MemoryAdmin eventId={eventId} userId={userId} />
      ) : tab === 'staff' ? (
        <StaffManager eventId={eventId} userId={userId} />
      ) : tab === 'quiz' ? (
        <QuizAdmin
          key={`${eventId}:${userId}`}
          eventId={eventId}
          userId={userId}
        />
      ) : tab === 'missions' ? (
        <StaffGamePanel eventId={eventId} userId={userId} />
      ) : tab === 'scan' ? (
        <CheckInPanel
          key={eventId}
          eventId={eventId}
          onChecked={() => void cache.invalidateQueries({ queryKey })}
        />
      ) : tab === 'teams' ? (
        <>
          <div className="section-toolbar">
            <div>
              <h2>Bagi kelompok, yuk.</h2>
              <p className="muted">
                Yang dibagi otomatis hanya peserta aktif yang belum punya
                kelompok.
              </p>
            </div>
            <div className="toolbar-actions">
              {teams.length === 0 ? (
                <button
                  className="secondary"
                  onClick={() => openAction('initialize')}
                >
                  <Plus size={15} /> Buat 6 kelompok awal
                </button>
              ) : (
                <button
                  className="secondary"
                  onClick={() => openAction('create')}
                >
                  <Plus size={15} /> Tambah kelompok
                </button>
              )}
              <button
                className="primary"
                disabled={!teams.length || !unassigned}
                onClick={() => openAction('auto')}
              >
                <Shuffle size={16} /> Bagi otomatis ({unassigned})
              </button>
            </div>
          </div>
          <div className="team-grid">
            {teams.map((t) => (
              <article className="team-card" key={t.id}>
                <div className="team-card-icon">
                  <MoonStar size={23} />
                </div>
                <span className="section-label">KELOMPOK SAHABAT</span>
                <h3>{teamName(t)}</h3>
                <div className="capacity-line">
                  <span>
                    {t.count} / {t.capacity} peserta
                  </span>
                  <span>
                    {t.count >= t.capacity
                      ? 'Penuh'
                      : `${t.capacity - t.count} tempat tersisa`}
                  </span>
                </div>
                <progress value={t.count} max={t.capacity} />
                <ul>
                  {data.participants
                    .filter((p) => p.teamId === t.id)
                    .map((p) => (
                      <li key={p.id}>
                        <button onClick={() => openDetail(p)}>
                          {p.fullName}
                          <span>
                            {p.status === 'checked_in' ? 'Hadir' : 'Terdaftar'}
                          </span>
                        </button>
                      </li>
                    ))}
                </ul>
                {t.count === 0 && <p className="muted">Belum ada anggota.</p>}
              </article>
            ))}
          </div>
          {teams.length === 0 && (
            <div className="empty-state">
              Buat kelompok dulu, lalu bagi pesertanya.
            </div>
          )}
        </>
      ) : (
        <section className="roster-panel">
          <div className="roster-toolbar">
            <label className="search-input">
              <Search size={17} />
              <input
                aria-label="Cari peserta"
                placeholder="Cari nama, nomor HP, atau asal…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <select
              aria-label="Filter kehadiran"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="all">Semua status kehadiran</option>
              <option value="registered">Belum check-in</option>
              <option value="checked_in">Sudah check-in</option>
              <option value="inactive">Tidak aktif</option>
            </select>
            <select
              aria-label="Filter kelompok"
              value={teamFilter}
              onChange={(e) => setTeamFilter(e.target.value)}
            >
              <option value="all">Semua kelompok</option>
              <option value="none">Belum dapat kelompok</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {teamName(t)}
                </option>
              ))}
            </select>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Peserta</th>
                  <th>Kontak & asal</th>
                  <th>Kehadiran</th>
                  <th>Kelompok</th>
                  <th>
                    <span className="sr-only">Aksi</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {list
                  .slice(
                    data.stats ? 0 : currentPage * 20,
                    data.stats ? 20 : currentPage * 20 + 20,
                  )
                  .map((p) => (
                    <tr key={p.id}>
                      <td>
                        <strong>{p.fullName}</strong>
                        <small>{p.nickname}</small>
                      </td>
                      <td>
                        <span>{p.phone}</span>
                        <small>{p.origin}</small>
                      </td>
                      <td>
                        <span
                          className={`status-pill ${p.status === 'checked_in' ? 'present' : ''}`}
                        >
                          {p.status === 'checked_in'
                            ? 'Sudah hadir'
                            : p.status === 'inactive'
                              ? 'Tidak aktif'
                              : 'Belum check-in'}
                        </span>
                      </td>
                      <td className="team-cell">{resolveTeam(p.teamId)}</td>
                      <td>
                        <button
                          className="row-action"
                          onClick={() => openDetail(p)}
                        >
                          Detail <ChevronRight size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          {list.length === 0 && (
            <div className="empty-state">
              {data.participants.length
                ? 'Belum ada yang cocok. Coba ubah pencarian atau pilihannya.'
                : 'Belum ada peserta terdaftar.'}
            </div>
          )}
          <div className="pagination">
            <span>
              {data.filteredTotal ?? list.length} peserta · Halaman{' '}
              {currentPage + 1} dari {pageCount}
            </span>
            <div>
              <button
                className="secondary"
                disabled={currentPage === 0}
                onClick={() => setPage(currentPage - 1)}
              >
                Sebelumnya
              </button>
              <button
                className="secondary"
                disabled={currentPage >= pageCount - 1}
                onClick={() => setPage(currentPage + 1)}
              >
                Berikutnya
              </button>
            </div>
          </div>
        </section>
      )}
      {detail && (
        <Modal
          title="Detail peserta"
          onClose={() => {
            if (!manage.isPending) setDetail(null);
          }}
        >
          <div className="section-label">
            {detail.status === 'checked_in'
              ? 'SUDAH CHECK-IN'
              : 'PESERTA TERDAFTAR'}
          </div>
          <h2>{detail.fullName}</h2>
          <dl className="review-list">
            {[
              ['Panggilan', detail.nickname],
              ['No. HP', detail.phone],
              ['Asal', detail.origin],
              [
                'Kuliah',
                detail.isStudying
                  ? `${detail.studyMajor} · ${detail.institution}`
                  : 'Tidak',
              ],
              [
                'Pekerjaan',
                detail.isWorking ? detail.occupation : 'Tidak bekerja',
              ],
              [
                'Check-in',
                detail.checkedInAt
                  ? new Date(detail.checkedInAt).toLocaleString('id-ID')
                  : 'Belum hadir',
              ],
            ].map(([key, value]) => (
              <div key={key}>
                <dt>{key}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              manage.mutate({
                action: 'assign',
                payload: {
                  participantId: detail.id,
                  teamId: target || null,
                  reason,
                },
              });
            }}
          >
            <label className="field">
              Kelompok sahabat
              <select
                disabled={detail.status === 'inactive' || manage.isPending}
                value={target}
                onChange={(e) => setTarget(e.target.value)}
              >
                <option value="">Belum dapat kelompok</option>
                {teams.map((t) => (
                  <option
                    key={t.id}
                    value={t.id}
                    disabled={t.count >= t.capacity && detail.teamId !== t.id}
                  >
                    {teamName(t)} ({t.count}/{t.capacity})
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Kenapa masuk atau pindah kelompok ini?
              <input
                value={reason}
                required
                minLength={3}
                maxLength={300}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Contoh: Biar jumlah anggota lebih rata"
              />
            </label>
            {manage.error && (
              <p className="alert" role="alert">
                {manage.error.message}
              </p>
            )}
            <button
              className="primary wide"
              disabled={
                manage.isPending ||
                detail.status === 'inactive' ||
                target === (detail.teamId || '')
              }
            >
              {manage.isPending ? 'Menyimpan…' : 'Simpan kelompok'}
            </button>
          </form>
          <p className="muted">
            Untuk check-in, scan QR atau ketik kode peserta di menu Check-in QR.
          </p>
        </Modal>
      )}
      {action && (
        <Modal
          title={
            action === 'initialize'
              ? 'Buat kelompok awal'
              : action === 'auto'
                ? 'Bagi kelompok otomatis'
                : 'Tambah kelompok sahabat'
          }
          onClose={() => {
            if (!manage.isPending) setAction(null);
          }}
        >
          <p className="muted">
            {action === 'auto'
              ? `${unassigned} peserta yang belum punya kelompok akan dibagi rata sesuai tempat yang tersedia. Peserta yang sudah punya kelompok tetap di kelompoknya.`
              : action === 'initialize'
                ? 'Kita akan buat 6 kelompok, masing-masing untuk 8 orang. Kalau masih kurang, kamu bisa tambah kelompok lagi.'
                : 'Kalau nama sahabatnya sudah dipakai, tambahkan penanda, misalnya “2”.'}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              manage.mutate({
                action,
                payload: { reason, companionName: companion, label, capacity },
              });
            }}
          >
            {action === 'create' && (
              <>
                <label className="field">
                  Nama sahabat
                  <select
                    value={companion}
                    onChange={(e) => setCompanion(e.target.value)}
                  >
                    {companionNames.map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  Penanda kelompok (boleh kosong)
                  <input
                    value={label}
                    maxLength={40}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder="Contoh: 2"
                  />
                </label>
                <label className="field">
                  Maksimal anggota
                  <input
                    type="number"
                    required
                    min={5}
                    max={20}
                    value={capacity}
                    onChange={(e) => setCapacity(Number(e.target.value))}
                  />
                </label>
              </>
            )}
            <label className="field">
              Alasan perubahan
              <input
                value={reason}
                required
                minLength={3}
                maxLength={300}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Contoh: Pembagian awal peserta"
              />
            </label>
            {manage.error && (
              <p className="alert" role="alert">
                {manage.error.message}
              </p>
            )}
            <button className="primary wide" disabled={manage.isPending}>
              {manage.isPending ? 'Memproses…' : 'Simpan perubahan'}
            </button>
          </form>
        </Modal>
      )}
    </main>
  );
}
function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current;
    const previous = document.activeElement as HTMLElement | null;
    node?.showModal();
    return () => {
      node?.close();
      previous?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="staff-modal"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="modal-header">
        <h3>{title}</h3>
        <button autoFocus aria-label="Tutup dialog" onClick={onClose}>
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
