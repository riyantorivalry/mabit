import { ReviewForm, CorrectionForm } from './ReviewForms';
export { ReviewForm, CorrectionForm } from './ReviewForms';
import { useEffect, useId, useRef, useState } from 'react';
import { RefreshCw, Settings2, X } from 'lucide-react';
import { staffClient } from '../staff/api';
import { useGame } from './useGame';
import {
  missionActivity,
  type Assignment,
  type GameSnapshot,
  type Command,
  type Mission,
  type GameTeam,
} from './api';
import { Energy, Ledger, GameError, AnswerView } from './GameShared';
import './game.css';
import CenteredDialog from '../CenteredDialog';
import { missionInstructions } from './copy';
import MissionTabs, { missionUnlocked, missionStatus } from './MissionTabs';
import MissionGuide from './MissionGuide';
import TrailAdmin from './trail/TrailAdmin';
import {
  missionScoring,
  MissionScoreSummary,
  PendingMissionReviews,
} from './MissionScoring';
export default function StaffGamePanel({
  eventId,
  userId,
  reviewOnly = false,
}: {
  eventId: string;
  userId: string;
  reviewOnly?: boolean;
}) {
  const { query, mutation, notice, setNotice } = useGame(
    staffClient!,
    eventId,
    userId,
    true,
  );
  const [selected, setSelected] = useState<Assignment | null>(null),
    [controlEpoch, setControlEpoch] = useState(0),
    [controlSnapshot, setControlSnapshot] = useState<GameSnapshot | null>(null),
    [teamFilter, setTeamFilter] = useState('all'),
    [queueOnly, setQueueOnly] = useState(false);
  const [activeMission, setActiveMission] = useState<string | null>(null);
  const [trailPanelOpen, setTrailPanelOpen] = useState(false);
  const [refreshingControls, setRefreshingControls] = useState(false);
  const pending = mutation.isPending || refreshingControls;
  const tabsId = useId();
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const queueHeading = useRef<HTMLHeadingElement>(null);
  const reviewing = useRef(false);
  useEffect(() => {
    if (selected) {
      reviewing.current = true;
      detailHeading.current?.focus();
    } else if (reviewOnly && reviewing.current) {
      reviewing.current = false;
      queueHeading.current?.focus();
    }
  }, [reviewOnly, selected?.id]);
  if (query.isPending) return <p role="status">Memuat misi dan jawaban…</p>;
  if (!query.data || query.error)
    return (
      <GameError
        message={query.error?.message || 'Data belum tersedia.'}
        onRetry={() => void query.refetch()}
      />
    );
  const data = query.data;
  const missions = [...data.missions].sort((a, b) => a.code - b.code);
  const visibleTeams = data.teams.filter(
    (t) => teamFilter === 'all' || t.id === teamFilter,
  );
  const available = (m: Mission) =>
    visibleTeams.some((t) => missionUnlocked(m, t.id, data));
  const tab =
    missions.find((m) => m.id === activeMission && available(m)) ??
    missions.find(
      (m) =>
        available(m) &&
        data.assignments.some(
          (a) =>
            a.missionId === m.id &&
            visibleTeams.some((t) => t.id === a.teamId) &&
            a.state !== 'completed' &&
            !a.sessionEndedAt,
        ),
    ) ??
    missions.filter(available).at(-1);
  const send = async (input: Command) => {
    if (pending) return;
    setRefreshingControls(true);
    try {
      // A filter/tab change may reset the mutation observer. Await the command
      // itself so that reset cannot detach the control-refresh completion.
      await mutation.mutateAsync(input);
      const fresh = await query.refetch();
      if (fresh.data) setControlSnapshot(fresh.data);
      setSelected(null);
      setControlEpoch((n) => n + 1);
    } catch {
      // useGame exposes command errors and retains the request ID for retry.
    } finally {
      setRefreshingControls(false);
    }
  };
  const mission = data.missions.find((m) => m.id === selected?.missionId);
  const openReview = (assignment: Assignment) => {
    setTeamFilter('all');
    setActiveMission(assignment.missionId);
    setSelected(assignment);
    mutation.reset();
  };
  const queue = data.assignments.filter((a) => a.state === 'submitted');
  return (
    <div className="staff-game">
      <div className="section-toolbar">
        <div>
          <h2 tabIndex={-1} ref={queueHeading}>
            {reviewOnly ? 'Penilaian misi' : 'Misi & Lentera'}
          </h2>
        </div>
        <button
          className="secondary"
          disabled={query.isFetching || pending}
          onClick={async () => {
            setSelected(null);
            mutation.reset();
            const fresh = await query.refetch();
            if (fresh.data) setControlSnapshot(fresh.data);
            setControlEpoch((n) => n + 1);
          }}
        >
          <RefreshCw size={16} /> Muat ulang
        </button>
      </div>
      {!reviewOnly && <Energy data={data} />}
      {reviewOnly && !selected && (
        <PendingMissionReviews data={data} onReview={openReview} />
      )}
      {notice && (
        <p role="status" className="game-success">
          {notice}
          <button onClick={() => setNotice('')}>Tutup</button>
        </p>
      )}
      {mutation.error && (
        <p className="alert" role="alert">
          {mutation.error.message}
        </p>
      )}
      {!reviewOnly && (
        <>
          {data.isAdmin && (
            <details className="game-panel" open={!data.startedAt}>
              <summary>Pengaturan acara, pengirim jawaban & kelompok</summary>
              <AdminControls
                key={controlEpoch}
                data={controlSnapshot ?? data}
                send={send}
                pending={pending}
              />
            </details>
          )}
          {data.isAdmin &&
            missions.some((mission) => mission.activity === 'trail') && (
              <details
                className="game-panel"
                onToggle={(event) =>
                  setTrailPanelOpen(event.currentTarget.open)
                }
              >
                <summary>Progres Jejak Pesan Terpisah</summary>
                {trailPanelOpen && (
                  <TrailAdmin
                    eventId={eventId}
                    userId={userId}
                    teams={data.teams}
                    mode="progress"
                  />
                )}
              </details>
            )}
          <div className="game-filters">
            <label className="field">
              Kelompok
              <select
                value={teamFilter}
                onChange={(e) => {
                  setTeamFilter(e.target.value);
                  setSelected(null);
                  setActiveMission(null);
                  mutation.reset();
                }}
              >
                <option value="all">Semua kelompok yang kamu dampingi</option>
                {data.teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="consent">
              <input
                type="checkbox"
                checked={queueOnly}
                onChange={(e) => setQueueOnly(e.target.checked)}
              />{' '}
              Hanya yang perlu dicek
            </label>
          </div>
          <p className="notice">
            Pilih sesi lewat tab. Urutan berlaku untuk seluruh acara: sesi
            berikutnya terbuka setelah panitia mengakhiri sesi sebelumnya untuk
            semua kelompok. Mengakhiri sesi membuka waktu kuis, tanpa memberi
            nilai otomatis.
          </p>
          <MissionTabs
            id={tabsId}
            missions={missions}
            selected={tab?.id}
            available={available}
            onSelect={(id) => {
              setActiveMission(id);
              setSelected(null);
              mutation.reset();
            }}
            caption={(m) => {
              if (!available(m)) return 'Selesaikan misi sebelumnya';
              const all = data.assignments.filter(
                (a) =>
                  a.missionId === m.id &&
                  visibleTeams.some((t) => t.id === a.teamId),
              );
              const approved = all.filter(
                (a) => a.state === 'completed',
              ).length;
              const ended =
                !!data.sessions?.find((s) => s.missionId === m.id)?.endedAt ||
                (all.length > 0 && all.every((a) => a.sessionEndedAt));
              return `${ended ? 'Sesi selesai · ' : ''}${approved}/${all.length} kelompok sudah dinilai`;
            }}
          />
          {tab && (
            <div
              role="tabpanel"
              id={`${tabsId}-panel`}
              aria-labelledby={`${tabsId}-tab-${tab.id}`}
            >
              <div className="game-panel">
                <MissionScoreSummary
                  data={data}
                  missionId={tab.id}
                  onReview={openReview}
                />
                <h2>
                  Misi {tab.code}: {tab.title}
                </h2>
                <p>{missionInstructions(tab.instructions)}</p>
                <details>
                  <summary>Panduan mandiri yang dilihat peserta</summary>
                  <MissionGuide mission={tab} />
                </details>
                {data.isAdmin && (
                  <MissionSession
                    key={`${tab.id}:${controlEpoch}`}
                    mission={tab}
                    data={data}
                    send={send}
                    pending={pending}
                  />
                )}
                <p className="muted">
                  Klik kelompok di bawah untuk membuka sesi, memeriksa jawaban,
                  atau menyelesaikan penilaiannya.
                </p>
              </div>
              <div className="game-assignment-list">
                {data.assignments
                  .filter(
                    (a) =>
                      a.missionId === tab.id &&
                      (teamFilter === 'all' || a.teamId === teamFilter) &&
                      (!queueOnly || queue.some((q) => q.id === a.id)),
                  )
                  .map((a) => {
                    const m = data.missions.find((m) => m.id === a.missionId)!;
                    return (
                      <button
                        key={a.id}
                        className="assignment-row"
                        disabled={!missionUnlocked(m, a.teamId, data)}
                        onClick={() => {
                          setSelected(a);
                          mutation.reset();
                        }}
                      >
                        <span>
                          <small>
                            {data.teams.find((t) => t.id === a.teamId)?.name}
                          </small>
                          <strong>
                            {m.code}. {m.title}
                          </strong>
                          <small>
                            {missionUnlocked(m, a.teamId, data)
                              ? missionStatus(a)
                              : 'Selesaikan misi sebelumnya dulu'}{' '}
                            · {a.location || 'Lokasi belum diatur'}
                          </small>
                        </span>
                        <span>
                          {a.score ?? '—'} / {m.maxPoints}
                          <Settings2 size={17} />
                        </span>
                      </button>
                    );
                  })}
              </div>
            </div>
          )}
          {data.assignments.length === 0 && (
            <p className="notice">
              Siapkan misi, pilih pengirim jawaban tiap kelompok, lalu mulai
              permainan. Tiap kelompok yang punya anggota aktif akan mendapat
              lima misi.
            </p>
          )}
        </>
      )}
      {selected && mission && (
        <section
          className="game-panel game-detail"
          key={`${selected.id}:${selected.version}`}
        >
          <div className="game-title">
            <div>
              <div className="section-label">
                {data.teams.find((t) => t.id === selected.teamId)?.name} ·{' '}
                {missionStatus(selected)} · Penilaian:{' '}
                {selected.state === 'completed'
                  ? 'Disetujui'
                  : selected.state === 'submitted'
                    ? 'Menunggu dicek'
                    : 'Belum disetujui'}
              </div>
              <h2 ref={detailHeading} tabIndex={-1}>
                Sesi {mission.code} · {mission.title}
              </h2>
            </div>
            <button className="secondary" onClick={() => setSelected(null)}>
              <X size={16} /> {reviewOnly ? 'Kembali ke antrean' : 'Tutup'}
            </button>
          </div>
          <p className="instructions">
            {missionInstructions(mission.instructions)}
          </p>
          <p className="muted">
            Batas waktu:{' '}
            {selected.closesAt
              ? new Date(selected.closesAt).toLocaleString('id-ID')
              : 'Belum dibuka'}{' '}
            · Percobaan {selected.attempts}
          </p>
          {missionActivity(mission) === 'care' && (
            <p className="notice">
              Tugas kelompok:{' '}
              {data.tasks.find((t) => t.assignmentId === selected.id)
                ?.description || 'Belum diambil'}
            </p>
          )}
          {selected.submissions.map((s) => (
            <AnswerView
              key={s.id}
              submission={s}
              members={
                data.teams.find((t) => t.id === selected.teamId)?.members
              }
            />
          ))}
          {data.isAdmin &&
            !selected.sessionEndedAt &&
            [
              'locked',
              'available',
              'in_progress',
              'revision_requested',
              'expired',
            ].includes(selected.state) && (
              <SessionForm
                assignment={selected}
                send={send}
                pending={pending}
                quiet={data.mode === 'quiet'}
              />
            )}
          {selected.state === 'submitted' && (
            <ReviewForm
              assignment={selected}
              mission={mission}
              send={send}
              pending={pending}
            />
          )}
          {data.isAdmin && selected.state === 'completed' && (
            <CorrectionForm
              assignment={selected}
              mission={mission}
              send={send}
              pending={pending}
            />
          )}
        </section>
      )}
      {!reviewOnly && (
        <details className="game-panel">
          <summary>Riwayat Lentera</summary>
          <Ledger data={data} />
        </details>
      )}
    </div>
  );
}
function MissionSession({
  mission,
  data,
  send,
  pending,
}: {
  mission: Mission;
  data: GameSnapshot;
  send: (command: Command) => void;
  pending: boolean;
}) {
  const [resumeReason, setResumeReason] = useState('');
  const [finishReview, setFinishReview] = useState<
    (ReturnType<typeof missionScoring> & { version: number }) | null
  >(null);
  const [minutes, setMinutes] = useState(
      mission.activity === 'trail' ? 30 : 15,
    ),
    [location, setLocation] = useState('');
  const assignments = data.assignments.filter(
    (a) => a.missionId === mission.id,
  );
  const ended =
    !!data.sessions?.find((s) => s.missionId === mission.id)?.endedAt ||
    (assignments.length > 0 && assignments.every((a) => !!a.sessionEndedAt));
  const scoring = missionScoring(data, mission.id);
  const readyGroups = assignments.filter(
    (a) =>
      !a.sessionEndedAt &&
      a.state !== 'completed' &&
      a.state !== 'submitted' &&
      (!a.closesAt || Date.parse(a.closesAt) <= Date.parse(data.serverTime)) &&
      data.assignments.filter(
        (previous) =>
          previous.teamId === a.teamId &&
          (previous.state === 'completed' || previous.sessionEndedAt) &&
          data.missions.some(
            (item) =>
              item.id === previous.missionId && item.code < mission.code,
          ),
      ).length ===
        mission.code - 1,
  ).length;
  const laterStarted = !!data.sessions?.some(
    (s) =>
      s.openedAt &&
      data.missions.some((m) => m.id === s.missionId && m.code > mission.code),
  );
  return (
    <div className="mission-session">
      <h3>Kontrol sesi seluruh acara</h3>
      <p className="notice">
        Filter hanya mengubah daftar kelompok. Pembukaan berlaku untuk kelompok
        siap. Pengakhiran berlaku untuk semua {scoring.groups} kelompok di{' '}
        {data.eventTitle || 'acara ini'}.
      </p>
      <label className="field">
        Waktu sesi (menit)
        <input
          type="number"
          min={1}
          max={120}
          value={minutes}
          disabled={pending}
          onChange={(e) => setMinutes(Number(e.target.value))}
        />
      </label>
      <label className="field">
        Lokasi (boleh kosong)
        <input
          maxLength={120}
          value={location}
          disabled={pending}
          onChange={(e) => setLocation(e.target.value)}
        />
      </label>
      <div className="toolbar-actions">
        <button
          className="primary"
          disabled={
            pending ||
            ended ||
            data.mode === 'quiet' ||
            !data.startedAt ||
            minutes < 1 ||
            minutes > 120
          }
          onClick={() =>
            send({
              action: 'open_session',
              version: data.gameVersion,
              payload: {
                missionId: mission.id,
                teamId: null,
                minutes,
                location,
                note: `Mulai sesi Misi ${mission.code}`,
              },
            })
          }
        >
          Buka Sesi {mission.code} untuk {readyGroups} kelompok siap
        </button>
        <button
          className="secondary"
          disabled={pending || !data.startedAt || ended}
          onClick={() =>
            setFinishReview({ ...scoring, version: data.gameVersion })
          }
        >
          {ended
            ? `Sesi ${mission.code} selesai`
            : `Akhiri Sesi ${mission.code} untuk semua kelompok`}
        </button>
      </div>
      {finishReview && (
        <CenteredDialog
          title={`Akhiri Sesi ${mission.code}`}
          onClose={() => setFinishReview(null)}
        >
          <p>
            Pengiriman ditutup untuk semua {finishReview.groups} kelompok di{' '}
            {data.eventTitle || 'acara ini'}.
          </p>
          {mission.activity === 'trail' ? (
            <p>
              {finishReview.missing} kelompok belum menyelesaikan puzzle. Setiap
              kartu yang sudah ditemukan tetap dihitung 10 Lentera.
            </p>
          ) : (
            <p>
              {finishReview.missing} kelompok belum mengirim jawaban.{' '}
              {finishReview.pending} kiriman masih bisa dinilai.
            </p>
          )}
          <div className="toolbar-actions">
            <button
              type="button"
              className="secondary"
              onClick={() => setFinishReview(null)}
            >
              Batal
            </button>
            <button
              type="button"
              className="primary"
              disabled={pending || ended}
              onClick={() => {
                send({
                  action: 'finish_session',
                  version: finishReview.version,
                  payload: {
                    missionId: mission.id,
                    teamId: null,
                    note: `Sesi ${mission.code} diakhiri panitia`,
                  },
                });
                setFinishReview(null);
              }}
            >
              Akhiri sesi untuk semua kelompok
            </button>
          </div>
        </CenteredDialog>
      )}
      {ended && scoring.approved < scoring.groups && !laterStarted && (
        <section className="notice">
          <p>
            Terlanjur ditutup sebelum jawaban masuk? Buka kembali sesi ini agar
            pengirim kelompok dapat mengirim lewat aplikasi. Nilai dan foto yang
            sudah ada tetap tersimpan. Sesi berikutnya akan terkunci sampai sesi
            ini diakhiri lagi.
          </p>
          <label className="field">
            Alasan membuka kembali sesi
            <input
              minLength={10}
              maxLength={300}
              value={resumeReason}
              disabled={pending}
              onChange={(e) => setResumeReason(e.target.value)}
              placeholder="Contoh: memberi waktu mengirim tiga kesamaan"
            />
          </label>
          <button
            className="secondary"
            disabled={
              pending ||
              data.mode === 'quiet' ||
              resumeReason.trim().length < 10 ||
              minutes < 1 ||
              minutes > 120
            }
            onClick={() =>
              send({
                action: 'resume_session',
                version: data.gameVersion,
                payload: {
                  missionId: mission.id,
                  minutes,
                  note: resumeReason.trim(),
                },
              })
            }
          >
            Buka kembali Sesi {mission.code} untuk kirim jawaban
          </button>
        </section>
      )}
      <p className="muted">
        Mulai sesi membuka kelompok yang sudah siap saja. Kelompok yang sudah
        disetujui bisa langsung kuis tanpa menunggu waktu habis. Akhiri sesi
        untuk menutup sesi dan membuka tab berikutnya. Sesi berikutnya dimulai
        manual. Jawaban yang sudah masuk tetap bisa dinilai.
      </p>
    </div>
  );
}
function AdminControls({
  data: liveData,
  send,
  pending,
}: {
  data: GameSnapshot;
  send: (input: Command) => void;
  pending: boolean;
}) {
  // Keep the reviewed snapshot while editing; polling must not discard drafts
  // or silently advance the version a staff member is about to overwrite.
  const [data] = useState(liveData);
  const [confirmLaunch, setConfirmLaunch] = useState(false);
  const [reason, setReason] = useState(''),
    [description, setDescription] = useState('');
  return (
    <>
      <section className="game-panel">
        <div className="section-label">KONTROL PANITIA</div>
        <h2>
          {data.startedAt ? 'Permainan sudah dimulai' : 'Siapkan permainan'}
        </h2>
        {!data.missions.length ? (
          <button
            className="primary"
            disabled={pending}
            onClick={() =>
              send({
                action: 'prepare',
                version: data.gameVersion,
                payload: {},
              })
            }
          >
            Siapkan lima misi utama
          </button>
        ) : !data.startedAt ? (
          <>
            <p className="muted">
              Saat mulai, target ditetapkan sebesar 70% dari 190 Lentera dikali
              jumlah kelompok yang punya anggota aktif. Setelah itu, anggota
              masih bisa dipindah, tapi kelompok baru belum bisa ditambah.
            </p>
            <button
              className="primary"
              disabled={pending}
              onClick={() => setConfirmLaunch(true)}
            >
              Mulai permainan
            </button>
          </>
        ) : null}
        {confirmLaunch && (
          <CenteredDialog
            title="Mulai permainan"
            onClose={() => setConfirmLaunch(false)}
          >
            <p>
              Target Lentera ditetapkan untuk {data.eventTitle || 'acara ini'}{' '}
              berdasarkan kelompok yang punya anggota aktif. Anggota masih bisa
              dipindah. Penambahan kelompok ditutup setelah permainan dimulai.
            </p>
            <div className="toolbar-actions">
              <button
                type="button"
                className="secondary"
                onClick={() => setConfirmLaunch(false)}
              >
                Batal
              </button>
              <button
                type="button"
                className="primary"
                disabled={pending}
                onClick={() => {
                  send({
                    action: 'launch',
                    version: data.gameVersion,
                    payload: {},
                  });
                  setConfirmLaunch(false);
                }}
              >
                Mulai dan tetapkan target
              </button>
            </div>
          </CenteredDialog>
        )}
        <form
          className="game-control-form"
          onSubmit={(e) => {
            e.preventDefault();
            send({
              action: 'mode',
              version: data.gameVersion,
              payload: {
                mode: data.mode === 'active' ? 'quiet' : 'active',
                note: reason,
              },
            });
          }}
        >
          <label className="field">
            Alasan {data.mode === 'active' ? 'jeda' : 'melanjutkan'} permainan
            <input
              required
              minLength={3}
              maxLength={300}
              value={reason}
              disabled={pending}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Contoh: Bersiap salat berjamaah"
            />
          </label>
          <button className="secondary" disabled={pending}>
            {data.mode === 'active' ? 'Jeda permainan' : 'Lanjutkan permainan'}
          </button>
        </form>
        <p className="muted">
          Saat dijeda, waktu misi ikut berhenti. Jawaban yang sudah masuk tetap
          bisa dicek panitia.
        </p>
      </section>
      <details className="game-panel">
        <summary>Pengirim jawaban & pendamping kelompok</summary>
        <p className="muted">
          Pilih pengirim jawaban dari anggota yang sudah check-in dan bisa
          membuka tiketnya di aplikasi. Pendamping hanya bisa melihat kelompok
          yang jadi tanggung jawabnya. Admin bisa melihat semua kelompok.
        </p>
        <div className="game-team-settings">
          {data.teams.map((t) => (
            <TeamSetup
              key={t.id}
              team={t}
              data={data}
              pending={pending}
              send={send}
            />
          ))}
        </div>
      </details>
      <details className="game-panel">
        <summary>Tugas Misi 5 — Kepedulian</summary>
        <p className="muted">
          Buat tugas yang aman dan sama-sama bisa dikerjakan. Satu tugas hanya
          bisa diambil satu kelompok.
        </p>
        <form
          className="game-control-form"
          onSubmit={(e) => {
            e.preventDefault();
            send({
              action: 'care_task',
              version: data.gameVersion,
              payload: { description },
            });
          }}
        >
          <label className="field">
            Tugas baru
            <input
              required
              minLength={3}
              maxLength={300}
              value={description}
              disabled={pending}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Contoh: Menata perlengkapan sesi pagi"
            />
          </label>
          <button className="secondary" disabled={pending}>
            Tambah tugas
          </button>
        </form>
        <ul className="task-list">
          {data.tasks.map((t) => (
            <li key={t.id}>
              {t.description}
              <span>{t.assignmentId ? 'Sudah diambil' : 'Tersedia'}</span>
            </li>
          ))}
        </ul>
      </details>
    </>
  );
}
function TeamSetup({
  team,
  data,
  pending,
  send,
}: {
  team: GameTeam;
  data: GameSnapshot;
  pending: boolean;
  send: (input: Command) => void;
}) {
  const [operator, setOperator] = useState(team.operatorId || ''),
    [reviewer, setReviewer] = useState(team.reviewerId || ''),
    [reason, setReason] = useState('');
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const submitter = (e.nativeEvent as SubmitEvent)
          .submitter as HTMLButtonElement;
        const action = submitter.value;
        if (action !== 'operator' && action !== 'reviewer') return;
        send({
          action,
          version: data.gameVersion,
          payload: {
            teamId: team.id,
            ...(action === 'operator'
              ? { participantId: operator || null }
              : { userId: reviewer || null }),
            note: reason,
          },
        });
      }}
    >
      <h3>{team.name}</h3>
      <label className="field">
        Pengirim jawaban
        <select value={operator} onChange={(e) => setOperator(e.target.value)}>
          <option value="">Belum dipilih</option>
          {team.members
            .filter((p) => p.checkedIn && p.hasAccount)
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.nickname}
              </option>
            ))}
        </select>
      </label>
      <label className="field">
        Panitia yang cek jawaban
        <select value={reviewer} onChange={(e) => setReviewer(e.target.value)}>
          <option value="">Cukup admin acara</option>
          {data.reviewers.map((r) => (
            <option key={r.id} value={r.id}>
              {r.email || r.id}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        Alasan memilih petugas
        <input
          required
          minLength={3}
          maxLength={300}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </label>
      <div className="toolbar-actions">
        <button
          className="secondary"
          name="action"
          value="operator"
          disabled={pending}
        >
          Simpan pengirim jawaban
        </button>
        <button
          className="secondary"
          name="action"
          value="reviewer"
          disabled={pending}
        >
          Simpan petugas
        </button>
      </div>
    </form>
  );
}
function SessionForm({
  assignment: a,
  send,
  pending,
  quiet,
}: {
  assignment: Assignment;
  send: (input: Command) => void;
  pending: boolean;
  quiet: boolean;
}) {
  const [minutes, setMinutes] = useState(15),
    [location, setLocation] = useState(a.location),
    [note, setNote] = useState('');
  return (
    <form
      className="session-form"
      onSubmit={(e) => {
        e.preventDefault();
        const submitter = (e.nativeEvent as SubmitEvent)
          .submitter as HTMLButtonElement;
        const action = submitter.value;
        if (action !== 'open' && action !== 'reopen' && action !== 'close')
          return;
        send({
          action,
          version: a.version,
          payload: { assignmentId: a.id, minutes, location, note },
        });
      }}
    >
      <h3>Atur sesi kelompok</h3>
      <div className="fields-grid">
        <label className="field">
          Durasi (menit)
          <input
            required
            type="number"
            min={1}
            max={120}
            value={minutes}
            onChange={(e) => setMinutes(Number(e.target.value))}
          />
        </label>
        <label className="field">
          Lokasi atau meja pos
          <input
            maxLength={120}
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />
        </label>
      </div>
      <label className="field">
        Alasan membuka atau mengubah sesi
        <input
          required
          minLength={3}
          maxLength={300}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>
      <div className="toolbar-actions">
        <button
          className="primary"
          value={a.state === 'locked' ? 'open' : 'reopen'}
          disabled={pending || quiet}
        >
          {a.state === 'locked'
            ? 'Buka misi sekarang'
            : 'Buka ulang / perpanjang'}
        </button>
        {['available', 'in_progress', 'revision_requested'].includes(
          a.state,
        ) && (
          <button className="secondary" value="close" disabled={pending}>
            Hentikan waktu pengerjaan
          </button>
        )}
      </div>
      <p className="muted">
        Menghentikan waktu hanya menutup kiriman kelompok ini. Sesi berikutnya
        tetap terkunci. Gunakan Akhiri sesi pada panel sesi acara untuk
        melanjutkan rundown bersama.
      </p>
    </form>
  );
}
