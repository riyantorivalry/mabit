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
  Search,
  Shuffle,
  Users,
  X,
} from 'lucide-react';
import { loadEvent } from '../registration/api';
import EventAgenda from '../registration/EventAgenda';
import {
  companionNames,
  deactivateParticipant,
  loadDashboard,
  manageTeams,
  reactivateParticipant,
  staffClient,
  teamName,
  type Participant,
} from './api';

import StaffGamePanel from '../game/StaffGamePanel';
import TrailAdmin from '../game/trail/TrailAdmin';
import { useGameSnapshot } from '../game/useGame';
import FinaleAdmin from '../finale/FinaleAdmin';
import QuizAdmin from '../quiz/QuizAdmin';
import RequiredQuizAdmin from '../quiz/RequiredQuizAdmin';
import StaffManager from './StaffManager';
import StaffInvitations from './StaffInvitations';
import StaffLoginForm from './StaffLoginForm';
import StaffPasswordSettings from './StaffPasswordSettings';
import AgendaEditor from './AgendaEditor';
import FeedbackAdmin from './FeedbackAdmin';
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
    let currentUserId: string | undefined;
    void staffClient.auth.getSession().then(({ data }) => {
      if (live) {
        currentUserId = data.session?.user.id;
        setSession(data.session);
        setReady(true);
      }
    });
    const {
      data: { subscription },
    } = staffClient.auth.onAuthStateChange((authEvent, value) => {
      if (live) {
        const sameUser = !!value && value.user.id === currentUserId;
        currentUserId = value?.user.id;
        setSession(value);
        if (sameUser && authEvent === 'SIGNED_IN') return;
        cache.removeQueries({ queryKey: ['staff-dashboard'] });
        cache.removeQueries({ queryKey: ['game', 'staff'] });
        cache.removeQueries({ queryKey: ['finale', 'staff'] });
        cache.removeQueries({ queryKey: ['staff-management'] });
        cache.removeQueries({ queryKey: ['staff-invitations'] });
        cache.removeQueries({ queryKey: ['quiz', 'admin'] });
        cache.removeQueries({ queryKey: ['required-quiz', 'staff'] });
        cache.removeQueries({ queryKey: ['friends', 'staff'] });
        cache.removeQueries({ queryKey: ['memory', 'staff'] });
        cache.removeQueries({ queryKey: ['feedback', 'staff'] });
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
  const loginEvent = useQuery({
    queryKey: ['event', slug],
    queryFn: () => loadEvent(slug),
    enabled: ready && (!session || session.user.is_anonymous),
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
                cache.removeQueries({ queryKey: ['staff-invitations'] });
                cache.removeQueries({ queryKey: ['quiz', 'admin'] });
                cache.removeQueries({ queryKey: ['required-quiz', 'staff'] });
                cache.removeQueries({ queryKey: ['friends', 'staff'] });
                cache.removeQueries({ queryKey: ['memory', 'staff'] });
                cache.removeQueries({ queryKey: ['feedback', 'staff'] });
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
          <div className="staff-main staff-event-console">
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
        <Login title={loginEvent.data?.title || slug} gameOnly={gameOnly} />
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
            reviewOnly
          />
        </main>
      ) : (
        <Dashboard
          key={`${session.user.id}:${event.data.id}`}
          eventId={event.data.id}
          userId={session.user.id}
          title={event.data.title}
          agendaEvent={event.data}
        />
      )}
    </div>
  );
}
function Login({ title, gameOnly }: { title: string; gameOnly: boolean }) {
  return (
    <section className="staff-gate login-card">
      <div className="section-label">{title}</div>
      <h1>{gameOnly ? 'Penilaian kelompok' : 'Ruang panitia'}</h1>
      <StaffLoginForm client={staffClient!} />
      <p className="muted">
        Belum punya akses? Tanya penanggung jawab acara, ya.
      </p>
    </section>
  );
}
const staffMenu = [
  {
    label: 'Kehadiran',
    items: [
      ['participants', 'Daftar peserta'],
      ['scan', 'Check-in'],
      ['teams', 'Kelompok peserta'],
    ],
  },
  {
    label: 'Kegiatan',
    items: [
      ['missions', 'Misi & Lentera'],
      ['reviews', 'Penilaian'],
      ['quiz', 'Kuis pribadi'],
      ['required-quiz', 'Kuis wajib'],
      ['friends', 'Rekap kenalan'],
    ],
  },
  {
    label: 'Penutup',
    items: [
      ['memory', 'Buku Kenangan'],
      ['finale', 'Sesi Penutup'],
      ['feedback', 'Kritik dan saran'],
    ],
  },
  {
    label: 'Pengaturan',
    items: [
      ['staff', 'Kelola Panitia'],
      ['invitations', 'Undangan Panitia'],
      ['agenda', 'Susunan acara'],
      ['trail-route', 'Pos Misi 5'],
      ['account', 'Akun saya'],
    ],
  },
] as const;
type StaffTab = (typeof staffMenu)[number]['items'][number][0];

export function Dashboard({
  eventId,
  userId,
  title,
  agendaEvent,
}: {
  eventId: string;
  userId: string;
  title: string;
  agendaEvent?: Parameters<typeof EventAgenda>[0]['event'];
}) {
  const cache = useQueryClient();
  const queryKey = ['staff-dashboard', userId, eventId];
  const [tab, setTab] = useState<StaffTab>('participants');
  const game = useGameSnapshot(staffClient, eventId, userId, true);
  const waiting = game.isError
    ? undefined
    : game.data?.assignments.filter((a) => a.state === 'submitted').length;
  const activeMenu =
    staffMenu.find(({ items }) => items.some(([key]) => key === tab)) ??
    staffMenu[0];
  const [search, setSearch] = useState(''),
    [filter, setFilter] = useState('all'),
    [teamFilter, setTeamFilter] = useState('all'),
    [branchFilter, setBranchFilter] = useState<string | null>(null),
    [page, setPage] = useState(0);
  const query = useQuery({
    queryKey: [
      ...queryKey,
      page,
      search,
      filter,
      teamFilter,
      branchFilter,
      tab === 'teams',
    ],
    queryFn: () =>
      loadDashboard(eventId, {
        page,
        search,
        status: filter,
        team: teamFilter,
        branch: branchFilter,
        members: tab === 'teams',
      }),
    refetchInterval: 30000,
    refetchOnWindowFocus: true,
    retry: false,
  });
  const [detail, setDetail] = useState<Participant | null>(null),
    [selectedId, setSelectedId] = useState<string | null>(null),
    [statusTarget, setStatusTarget] = useState<Participant | null>(null),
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
  const refreshRoster = () =>
    Promise.all([
      cache.invalidateQueries({ queryKey }),
      cache.invalidateQueries({ queryKey: ['game', 'staff', userId, eventId] }),
    ]);
  const changeParticipantStatus = useMutation({
    mutationFn: ({ id, status }: Participant) =>
      status === 'inactive'
        ? reactivateParticipant(eventId, id)
        : deactivateParticipant(eventId, id),
    onSuccess: async (_result, participant) => {
      await refreshRoster();
      setStatusTarget(null);
      setSelectedId(null);
      setNotice(
        participant.status === 'inactive'
          ? 'Peserta sudah aktif kembali.'
          : 'Peserta sudah dinonaktifkan.',
      );
    },
  });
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
      await refreshRoster();
    },
    onError: () => void cache.invalidateQueries({ queryKey }),
  });
  useEffect(() => {
    setPage(0);
    setSelectedId(null);
  }, [search, filter, teamFilter, branchFilter]);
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
  const branchOptions =
    data.branchOptions ??
    Array.from(
      new Set(
        data.participants.flatMap(({ branchName }) =>
          branchName?.trim() ? [branchName.trim()] : [],
        ),
      ),
    ).sort((a, b) => a.localeCompare(b, 'id'));
  const branchValues =
    branchFilter && !branchOptions.includes(branchFilter)
      ? [...branchOptions, branchFilter]
      : branchOptions;
  const list = data.stats
    ? data.participants
    : data.participants.filter(
        (p) =>
          (filter === 'all' || p.status === filter) &&
          (teamFilter === 'all' ||
            (teamFilter === 'none' ? !p.teamId : p.teamId === teamFilter)) &&
          (branchFilter === null ||
            (p.branchName?.trim() ?? '').toLowerCase() ===
              branchFilter.toLowerCase()) &&
          [p.fullName, p.nickname, p.phone, p.origin, p.branchName ?? ''].some(
            (v) => v.toLocaleLowerCase().includes(search.toLocaleLowerCase()),
          ),
      );
  const pageCount = Math.max(
      1,
      Math.ceil((data.filteredTotal ?? list.length) / 20),
    ),
    currentPage = Math.min(page, pageCount - 1);
  const visibleParticipants = data.stats
    ? list.slice(0, 20)
    : list.slice(currentPage * 20, currentPage * 20 + 20);
  const selectedParticipant = visibleParticipants.find(
    (participant) => participant.id === selectedId,
  );
  const reactivating = statusTarget?.status === 'inactive';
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
          <h1>{title}</h1>
        </div>
        <div className="dashboard-title-actions">
          {agendaEvent && <EventAgenda event={agendaEvent} staff />}
          <button
            type="button"
            className="secondary"
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
          >
            <RefreshCw size={16} aria-hidden="true" /> Muat ulang
          </button>
        </div>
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
      <nav className="staff-menu" aria-label="Menu panitia">
        <div
          className="staff-menu-groups"
          role="group"
          aria-label="Kategori menu"
        >
          {staffMenu.map(({ label, items }) => (
            <button
              type="button"
              key={label}
              aria-pressed={activeMenu.label === label}
              onClick={() => {
                if (activeMenu.label !== label) setTab(items[0][0]);
              }}
            >
              {label}
              {label === 'Kegiatan' && !!waiting && (
                <span
                  className="staff-menu-badge"
                  aria-label={`${waiting} kiriman menunggu penilaian`}
                >
                  {waiting}
                </span>
              )}
            </button>
          ))}
        </div>
        <div
          className="staff-menu-items"
          role="group"
          aria-label={activeMenu.label}
        >
          {activeMenu.items
            .filter(
              ([key]) =>
                (key !== 'finale' &&
                  key !== 'agenda' &&
                  key !== 'feedback' &&
                  key !== 'trail-route' &&
                  key !== 'account') ||
                game.data?.isAdmin ||
                key === tab,
            )
            .map(([key, label]) => (
              <button
                type="button"
                key={key}
                aria-current={tab === key ? 'page' : undefined}
                onClick={() => setTab(key)}
              >
                {label}
                {key === 'reviews' && waiting !== undefined && (
                  <span
                    className="staff-menu-badge"
                    aria-label={`${waiting} kiriman menunggu`}
                  >
                    {waiting}
                  </span>
                )}
              </button>
            ))}
        </div>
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
      ) : tab === 'feedback' ? (
        game.data?.isAdmin ? (
          <FeedbackAdmin eventId={eventId} userId={userId} />
        ) : (
          <p className="notice">
            Masukan peserta hanya tersedia untuk admin acara.
          </p>
        )
      ) : tab === 'finale' ? (
        !game.isError && game.data?.isAdmin ? (
          <FinaleAdmin eventId={eventId} userId={userId} />
        ) : (
          <p className="notice">
            Pengaturan penutup hanya tersedia untuk admin acara.
          </p>
        )
      ) : tab === 'staff' ? (
        <StaffManager eventId={eventId} userId={userId} eventTitle={title} />
      ) : tab === 'invitations' ? (
        <StaffInvitations
          eventId={eventId}
          userId={userId}
          eventTitle={title}
        />
      ) : tab === 'agenda' ? (
        agendaEvent && game.data?.isAdmin ? (
          <AgendaEditor event={{ ...agendaEvent, id: eventId, title }} />
        ) : (
          <p className="notice">
            Susunan acara hanya bisa diubah oleh admin acara.
          </p>
        )
      ) : tab === 'trail-route' ? (
        game.data?.isAdmin && (
          <TrailAdmin
            key={eventId}
            eventId={eventId}
            userId={userId}
            mode="settings"
          />
        )
      ) : tab === 'account' ? (
        game.data?.isAdmin && <StaffPasswordSettings userId={userId} />
      ) : tab === 'quiz' ? (
        <QuizAdmin
          key={`${eventId}:${userId}`}
          eventId={eventId}
          userId={userId}
        />
      ) : tab === 'missions' || tab === 'reviews' ? (
        <StaffGamePanel
          key={tab}
          eventId={eventId}
          userId={userId}
          reviewOnly={tab === 'reviews'}
        />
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
              <h2>Kelompok peserta</h2>
              <p className="muted">
                {game.data?.startedAt
                  ? 'Peserta yang baru datang bisa ditempatkan di kelompok yang masih punya tempat.'
                  : 'Yang dibagi otomatis hanya peserta aktif yang belum punya kelompok.'}
              </p>
            </div>
            <div className="toolbar-actions">
              {!game.data?.startedAt &&
                (teams.length === 0 ? (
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
                ))}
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
                    .filter((p) => p.status !== 'inactive' && p.teamId === t.id)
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
            <select
              aria-label="Filter asal cabang"
              value={branchFilter === null ? 'all' : `branch:${branchFilter}`}
              onChange={(event) => {
                const value = event.target.value;
                setBranchFilter(
                  value === 'all' ? null : value.slice('branch:'.length),
                );
                setPage(0);
                setSelectedId(null);
              }}
            >
              <option value="all">Semua asal cabang</option>
              {branchValues.map((branch) => (
                <option key={branch} value={`branch:${branch}`}>
                  {branch}
                </option>
              ))}
              <option value="branch:">Belum diisi</option>
            </select>
            {(search ||
              filter !== 'all' ||
              teamFilter !== 'all' ||
              branchFilter !== null) && (
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setSearch('');
                  setFilter('all');
                  setTeamFilter('all');
                  setBranchFilter(null);
                }}
              >
                Hapus filter
              </button>
            )}
          </div>
          {selectedParticipant && (
            <div
              className="roster-selection"
              aria-label="Aksi peserta terpilih"
            >
              <strong>{selectedParticipant.fullName}</strong>
              <button
                type="button"
                className={
                  selectedParticipant.status === 'inactive'
                    ? 'primary'
                    : 'secondary participant-deactivate'
                }
                onClick={() => {
                  changeParticipantStatus.reset();
                  setStatusTarget(selectedParticipant);
                }}
              >
                {selectedParticipant.status === 'inactive'
                  ? 'Aktifkan kembali'
                  : 'Nonaktifkan peserta'}
              </button>
            </div>
          )}
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Peserta</th>
                  <th>Kontak & asal</th>
                  <th>Asal cabang</th>
                  <th>Kehadiran</th>
                  <th>Kelompok</th>
                  <th>
                    <span className="sr-only">Aksi</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleParticipants.map((p) => (
                  <tr
                    key={p.id}
                    className={
                      p.id === selectedId ? 'roster-row-selected' : undefined
                    }
                  >
                    <td>
                      <label className="roster-participant-select">
                        <input
                          type="checkbox"
                          aria-label={`Pilih ${p.fullName}`}
                          checked={p.id === selectedId}
                          onChange={(e) =>
                            setSelectedId(e.target.checked ? p.id : null)
                          }
                        />
                        <span>
                          <strong>{p.fullName}</strong>
                          <small>{p.nickname}</small>
                        </span>
                      </label>
                    </td>
                    <td>
                      <span>{p.phone}</span>
                      <small>{p.origin}</small>
                    </td>
                    <td>{p.branchName?.trim() || 'Belum diisi'}</td>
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
              {data.filteredTotal ?? list.length} dari{' '}
              {data.stats?.total ?? data.participants.length} peserta · Halaman{' '}
              {currentPage + 1} dari {pageCount}
            </span>
            <div>
              <button
                className="secondary"
                disabled={currentPage === 0}
                onClick={() => {
                  setSelectedId(null);
                  setPage(currentPage - 1);
                }}
              >
                Sebelumnya
              </button>
              <button
                className="secondary"
                disabled={currentPage >= pageCount - 1}
                onClick={() => {
                  setSelectedId(null);
                  setPage(currentPage + 1);
                }}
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
            {detail.status === 'inactive'
              ? 'PESERTA TIDAK AKTIF'
              : detail.status === 'checked_in'
                ? 'SUDAH CHECK-IN'
                : 'PESERTA TERDAFTAR'}
          </div>
          <h2>{detail.fullName}</h2>
          <dl className="review-list">
            {[
              ['Panggilan', detail.nickname],
              ['No. HP', detail.phone],
              ['Asal', detail.origin],
              ['Asal Cabang', detail.branchName ?? 'Belum diisi'],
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
            hidden={detail.status === 'inactive'}
            onSubmit={(e) => {
              e.preventDefault();
              if (detail.status === 'inactive') return;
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
                    {teamName(t)} · {Math.max(0, t.capacity - t.count)} tempat
                    tersisa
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
              {manage.isPending
                ? 'Menyimpan…'
                : target
                  ? 'Tempatkan peserta'
                  : 'Lepas dari kelompok'}
            </button>
          </form>
          <p className="muted">
            {detail.status === 'inactive'
              ? 'Peserta ini tidak aktif dan tidak bisa masuk kelompok.'
              : 'Untuk mencatat kehadiran, buka menu Check-in.'}
          </p>
        </Modal>
      )}
      {statusTarget && (
        <Modal
          title={
            reactivating ? 'Aktifkan kembali peserta?' : 'Nonaktifkan peserta?'
          }
          onClose={() => {
            if (!changeParticipantStatus.isPending) setStatusTarget(null);
          }}
        >
          <h2>{statusTarget.fullName}</h2>
          <p>
            {reactivating
              ? 'Status kehadiran sebelumnya akan dipulihkan. Setelah itu, kamu bisa menempatkan peserta ke kelompok.'
              : 'Peserta akan dikeluarkan dari kelompoknya dan baru bisa masuk kelompok lagi setelah diaktifkan kembali.'}
          </p>
          {changeParticipantStatus.error && (
            <p role="alert">{changeParticipantStatus.error.message}</p>
          )}
          <div className="event-form-actions">
            <button
              type="button"
              className="secondary"
              disabled={changeParticipantStatus.isPending}
              onClick={() => setStatusTarget(null)}
            >
              Batal
            </button>
            <button
              type="button"
              className={
                reactivating
                  ? 'primary'
                  : 'primary participant-deactivate-confirm'
              }
              disabled={changeParticipantStatus.isPending}
              onClick={() => changeParticipantStatus.mutate(statusTarget)}
            >
              {changeParticipantStatus.isPending
                ? 'Menyimpan...'
                : reactivating
                  ? 'Ya, aktifkan'
                  : 'Ya, nonaktifkan'}
            </button>
          </div>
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
