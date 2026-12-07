import { useParticipantSession } from '../useParticipantSession';
import { useEffect, useId, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';

import { MoonStar, RefreshCw, Send } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { loadEvent } from '../registration/api';
import { useGame } from './useGame';
import {
  type Assignment,
  type Mission,
  type GameSnapshot,
  type Command,
} from './api';
import { Energy, GameError, Ledger, AnswerView } from './GameShared';
import './game.css';
import '../quiz/quiz.css';
import ParticipantFragment from '../finale/ParticipantFragment';
import MissionTabs, { missionUnlocked, missionStatus } from './MissionTabs';
import { missionInstructions } from './copy';
import MissionPhotos from '../memory/MissionPhotos';
import ProfilePhoto from '../memory/ProfilePhoto';
import RequiredQuizNotice from '../quiz/RequiredQuizNotice';
import MissionGuide from './MissionGuide';
import { readMissionDraft } from './drafts';
export default function ParticipantGame() {
  const { slug = import.meta.env.VITE_EVENT_SLUG || 'jejak-sahabat' } =
    useParams();
  const { session, ready } = useParticipantSession();
  const event = useQuery({
    queryKey: ['event', slug],
    queryFn: () => loadEvent(slug),
  });
  return (
    <div className="game-shell">
      <header className="game-header">
        <Link className="brand" to={`/e/${slug}`}>
          <span className="brand-icon">
            <MoonStar size={23} />
          </span>
          <span>
            jejak<span className="brand-light">sahabat</span>
            <small>MISI KELOMPOK</small>
          </span>
        </Link>
        <nav className="quiz-nav">
          <Link to={`/e/${slug}/required-quiz`}>Kuis wajib</Link>
          <Link to={`/e/${slug}/friends`}>Kenalan</Link>
          <Link to={`/e/${slug}/quiz`}>Kuis pribadi</Link>
          <Link to={`/e/${slug}/ticket`}>Tiket & check-in</Link>
        </nav>
      </header>
      <main className="game-main">
        {!supabase ? (
          <GameError
            message="Aplikasi belum terhubung. Minta bantuan panitia, ya."
            onRetry={() => void event.refetch()}
          />
        ) : !ready || event.isPending ? (
          <p role="status">Memuat misi…</p>
        ) : event.error && !event.data ? (
          <GameError
            message={event.error.message}
            onRetry={() => void event.refetch()}
          />
        ) : !session || !event.data ? (
          <div className="game-panel">
            <h2>Buka tiketmu dulu, yuk.</h2>
            <p>
              Daftar atau buka tiket pakai kode peserta, lalu check-in ke
              panitia.
            </p>
            <Link className="primary" to={`/e/${slug}`}>
              Daftar atau buka tiket
            </Link>
          </div>
        ) : (
          <TeamJourney
            key={`${event.data.id}:${session.user.id}`}
            eventId={event.data.id}
            userId={session.user.id}
          />
        )}
      </main>
    </div>
  );
}
export function TeamJourney({
  eventId,
  userId,
}: {
  eventId: string;
  userId: string;
}) {
  const { query, mutation, notice, setNotice } = useGame(
    supabase!,
    eventId,
    userId,
    false,
  );
  const [selected, setSelected] = useState<string | null>(null);
  const tabsId = useId();
  if (query.isPending) return <p role="status">Menyiapkan misi kelompok…</p>;
  if (!query.data)
    return (
      <GameError
        message={query.error?.message || 'Data belum tersedia.'}
        onRetry={() => void query.refetch()}
      />
    );
  const data = query.data,
    team = data.teams[0];
  const missions = [...data.missions].sort((a, b) => a.code - b.code);
  const unlocked = (m: Mission) => !!team && missionUnlocked(m, team.id, data);
  const m =
    missions.find((m) => m.id === selected && unlocked(m)) ??
    missions.find(
      (m) =>
        unlocked(m) &&
        data.assignments.find((a) => a.missionId === m.id)?.state !==
          'completed' &&
        !data.assignments.find((a) => a.missionId === m.id)?.sessionEndedAt,
    ) ??
    missions.filter(unlocked).at(-1);
  const a = data.assignments.find((a) => a.missionId === m?.id);
  const next = missions.find(
    (candidate) => candidate.code === (m?.code ?? 0) + 1 && unlocked(candidate),
  );
  return (
    <>
      {query.error && (
        <p role="status">
          Koneksi terputus. Halaman terakhir dan draf tetap ditampilkan. Coba
          hubungkan lagi sebelum mengirim.
        </p>
      )}
      <div className="game-title">
        <div>
          <div className="section-label">PETUALANGAN KEBAIKAN</div>
          <ProfilePhoto eventId={eventId} userId={userId} />
          <h1>{team?.name || 'Kelompok sahabat'}</h1>
          <p className="muted">
            Pengirim jawaban:{' '}
            {team?.members.find((p) => p.id === team.operatorId)?.nickname ||
              'Belum dipilih panitia'}{' '}
            ·{' '}
            {team?.canSubmit
              ? 'Kamu yang mengirim jawaban kelompok.'
              : 'Semua anggota bisa lihat misi. Jawabannya dikirim lewat pengirim yang dipilih panitia.'}
          </p>
        </div>
        <button
          className="secondary"
          onClick={() => void query.refetch()}
          disabled={query.isFetching}
        >
          <RefreshCw size={16} /> Muat ulang
        </button>
      </div>
      <Energy data={data} />
      <RequiredQuizNotice eventId={eventId} userId={userId} />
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
      <p className="notice">
        Kerjakan misi dari kiri ke kanan. Tab berikutnya terbuka setelah panitia
        mengakhiri sesi sebelumnya untuk seluruh acara. Setelah misi selesai,
        anggota kelompok bisa memakai sisa waktu untuk kuis.
      </p>
      <MissionTabs
        id={tabsId}
        missions={missions}
        selected={m?.id}
        available={unlocked}
        onSelect={(id) => {
          setSelected(id);
          mutation.reset();
        }}
        caption={(mission) =>
          unlocked(mission)
            ? missionStatus(
                data.assignments.find((a) => a.missionId === mission.id),
              )
            : 'Selesaikan misi sebelumnya'
        }
      />
      {data.missions.length === 0 && (
        <div className="game-panel">
          Panitia lagi menyiapkan lima misi seru buat kelompokmu.
        </div>
      )}
      {a && m && (
        <section
          className="game-panel"
          role="tabpanel"
          id={tabsId + '-panel'}
          aria-labelledby={tabsId + '-tab-' + m.id}
        >
          <div className="section-label">
            SESI {m.code} DARI 5 · {missionStatus(a)}
          </div>
          <h2>{m.title}</h2>
          <section className="notice" aria-label="Kirim jawaban lewat aplikasi">
            <h3>Kirim jawaban lewat aplikasi</h3>
            <p>
              {m.code === 1
                ? 'Foto profil dan foto kegiatan disimpan untuk kenangan. Jawaban Sesi 1 adalah tiga kesamaan kelompok dan daftar anggota yang ikut; kirim dari form di halaman ini.'
                : 'Isi dan kirim hasil kegiatan dari form di halaman ini. Panitia menilainya melalui dashboard.'}
            </p>
            {!team?.canSubmit && (
              <p>
                {team?.members.find((p) => p.id === team.operatorId)
                  ?.nickname || 'Anggota yang dipilih panitia'}{' '}
                yang mengisi dan mengirim jawaban kelompok. Semua anggota tetap
                ikut berdiskusi.
              </p>
            )}
            {a.sessionEndedAt && (
              <p>
                Sesi sudah ditutup, jadi form kirim terkunci. Jika sesi
                berikutnya belum dimulai, panitia bisa memakai Buka kembali sesi
                untuk memberi waktu kirim melalui aplikasi.
              </p>
            )}
            {team?.canSubmit &&
              !a.sessionEndedAt &&
              ['available', 'revision_requested'].includes(a.state) && (
                <button
                  disabled={mutation.isPending || data.mode === 'quiet'}
                  className="primary"
                  onClick={() =>
                    mutation.mutate({
                      action: 'start',
                      version: a.version,
                      payload: { assignmentId: a.id },
                    })
                  }
                >
                  {a.state === 'revision_requested'
                    ? 'Perbaiki jawaban'
                    : 'Mulai misi'}
                </button>
              )}
            {team?.canSubmit &&
              !a.sessionEndedAt &&
              a.state === 'in_progress' && (
                <button
                  className="secondary"
                  onClick={() =>
                    document
                      .querySelector('.mission-form')
                      ?.scrollIntoView?.({ block: 'start' })
                  }
                >
                  Isi jawaban kelompok
                </button>
              )}
          </section>
          <p className="instructions">{missionInstructions(m.instructions)}</p>
          <MissionGuide mission={m} />
          {a.sessionEndedAt && (
            <p className="notice">
              Sesi ini sudah diakhiri panitia. Jawaban yang sudah dikirim tetap
              tersimpan. Buka tab berikutnya dan tunggu panitia memulai sesi
              baru.
            </p>
          )}
          {a.sessionEndedAt && next && (
            <button className="secondary" onClick={() => setSelected(next.id)}>
              Lihat Sesi {next.code}
            </button>
          )}
          {a.sessionEndedAt && m.code === 5 && (
            <p className="notice">
              Lima sesi sudah dilalui. Ikuti penutup bersama. Penilaian jawaban
              tetap diperiksa terpisah.
            </p>
          )}
          {m.code === 1 && <MissionPhotos eventId={eventId} userId={userId} />}
          {a.state === 'locked' && (
            <p className="notice">
              Misi ini sudah siap. Tunggu panitia membuka sesinya, ya.
            </p>
          )}
          {a.state === 'expired' && !a.sessionEndedAt && (
            <p className="notice">
              Waktu pengerjaan habis. Tunggu panitia mengakhiri sesi atau
              memperpanjang waktu, ya.
            </p>
          )}
          {a.state === 'submitted' && (
            <p className="notice">
              Jawaban kelompokmu sudah masuk. Panitia sedang mengecek. Sesi
              berikutnya menunggu panitia mengakhiri sesi acara.
            </p>
          )}
          {a.state === 'completed' && (
            <div className="game-success">
              <p>
                Misi selesai! Anggota kelompok bisa main kuis selama belum ada
                sesi misi baru.
              </p>
              {next && (
                <button
                  className="secondary"
                  onClick={() => setSelected(next.id)}
                >
                  Lanjut ke Misi {next.code}
                </button>
              )}
            </div>
          )}
          <p className="muted">
            {a.location || 'Lokasi mengikuti arahan panitia'}
            {a.closesAt &&
              ` · Batas kirim: ${new Date(a.closesAt).toLocaleTimeString('id-ID')}`}
            {a.pausedAt && ' · Waktu dijeda'}
          </p>
          {m.code === 2 && (
            <p className="notice">
              Sudah {a.attempts} kiriman. Baca kartu digital di panduan,
              diskusikan, dan perbaiki lewat aplikasi jika diminta. Bantuan
              panitia tersedia kalau diperlukan.
            </p>
          )}
          {a.submissions.map((s) => (
            <AnswerView submission={s} key={s.id} members={team?.members} />
          ))}
          {!a.sessionEndedAt &&
            team?.canSubmit &&
            a.state === 'in_progress' && (
              <MissionAnswer
                key={a.id}
                assignment={a}
                mission={m}
                data={data}
                draftScope={`${eventId}:${userId}:${a.id}`}
                pending={mutation.isPending}
                send={(input) => mutation.mutate(input)}
              />
            )}
        </section>
      )}
      <details className="game-panel">
        <summary>Riwayat Lentera kelompok</summary>
        <Ledger data={data} />
      </details>
      <ParticipantFragment eventId={eventId} userId={userId} />
    </>
  );
}
export function MissionAnswer({
  assignment: a,
  mission: m,
  data,
  pending,
  send,
  draftScope,
}: {
  assignment: Assignment;
  mission: Mission;
  data: GameSnapshot;
  pending: boolean;
  send: (input: Command) => void;
  draftScope?: string;
}) {
  const team = data.teams.find((t) => t.id === a.teamId)!,
    task = data.tasks.find((t) => t.assignmentId === a.id);
  const previous = a.submissions.at(-1)?.answer;
  const draft = readMissionDraft(draftScope);
  const [text, setText] = useState(String(draft?.text ?? previous?.text ?? '')),
    [similarities, setSimilarities] = useState<string[]>(
      draft?.similarities ??
        (Array.isArray(previous?.similarities)
          ? previous.similarities.map(String)
          : ['', '', '']),
    ),
    [members, setMembers] = useState<string[]>(
      draft?.members ??
        (Array.isArray(previous?.members)
          ? previous.members
              .map(String)
              .filter((id) => team.members.some((p) => p.id === id))
          : []),
    ),
    [taskId, setTaskId] = useState(draft?.taskId ?? '');
  useEffect(() => {
    if (!draftScope) return;
    try {
      sessionStorage.setItem(
        'mabit-draft:' + draftScope,
        JSON.stringify({
          text,
          similarities,
          members,
          taskId,
          expiresAt: Date.now() + 86400000,
        }),
      );
    } catch {
      /* Keep the in-page draft when device storage is unavailable. */
    }
  }, [draftScope, text, similarities, members, taskId]);
  return (
    <form
      className="mission-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (data.mode === 'quiet' || pending) return;
        const answer =
          m.code === 1
            ? { similarities: similarities.map((t) => t.trim()), members }
            : m.code === 5
              ? { text, taskId: task?.id }
              : { text };
        send({
          action: 'submit',
          version: a.version,
          payload: { assignmentId: a.id, answer },
        });
      }}
    >
      {data.mode === 'quiet' && (
        <p role="status">
          Sesi sedang dijeda. Jawabanmu tetap tersimpan di halaman ini. Kita
          lanjut setelah arahan panitia, ya.
        </p>
      )}
      <fieldset
        className="answer-fields"
        disabled={data.mode === 'quiet' || pending}
      >
        {m.code === 1 ? (
          <>
            <div className="fields-grid">
              {similarities.map((v, i) => (
                <label className="field" key={i}>
                  Kesamaan {i + 1}
                  <input
                    required
                    maxLength={200}
                    value={v}
                    onChange={(e) =>
                      setSimilarities(
                        similarities.map((s, j) =>
                          j === i ? e.target.value : s,
                        ),
                      )
                    }
                  />
                </label>
              ))}
            </div>
            <fieldset>
              <legend>Siapa saja yang ikut?</legend>
              {team.members.map((p) => (
                <label className="consent" key={p.id}>
                  <input
                    type="checkbox"
                    checked={members.includes(p.id)}
                    onChange={(e) =>
                      setMembers(
                        e.target.checked
                          ? [...members, p.id]
                          : members.filter((id) => id !== p.id),
                      )
                    }
                  />
                  {p.nickname}
                </label>
              ))}
            </fieldset>
          </>
        ) : (
          <>
            {m.code === 5 && (
              <div className="task-picker">
                {task ? (
                  <p className="notice">
                    Tugas kelompok: <strong>{task.description}</strong>
                  </p>
                ) : (
                  <>
                    <label className="field">
                      Pilih tugas yang tersedia
                      <select
                        required
                        value={taskId}
                        onChange={(e) => setTaskId(e.target.value)}
                      >
                        <option value="">Pilih tugas…</option>
                        {data.tasks
                          .filter((t) => !t.assignmentId)
                          .map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.description}
                            </option>
                          ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      className="secondary"
                      disabled={!taskId || pending}
                      onClick={() =>
                        send({
                          action: 'claim',
                          version: a.version,
                          payload: { assignmentId: a.id, taskId },
                        })
                      }
                    >
                      Ambil tugas ini
                    </button>
                    <p className="muted">
                      Ambil tugas dulu sebelum mulai. Kalau tugasnya habis,
                      minta panitia menambahkan tugas lain, ya.
                    </p>
                  </>
                )}
              </div>
            )}
            <label className="field">
              {m.code === 2
                ? 'Tulis urutan jawaban dan apa yang kalian pelajari dari saling mendengarkan'
                : m.code === 3
                  ? 'Tulis 7 poin penting materi yang disampaikan ustadz'
                  : m.code === 4
                    ? 'Laporkan alas dan zigzag, peran anggota, serta jumlah koin yang bertahan 10 detik'
                    : 'Ceritakan tugas yang sudah kalian kerjakan'}
              <textarea
                required
                maxLength={1000}
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={m.code === 3 ? 10 : 5}
                placeholder={
                  m.code === 3
                    ? '1. ...\n2. ...\n3. ...\n4. ...\n5. ...\n6. ...\n7. ...'
                    : undefined
                }
              />
            </label>
            <small className="muted">
              {text.length}/1.000 karakter · Jangan tulis data pribadi orang
              lain, ya.
            </small>
            {m.code === 3 && (
              <p className="muted">
                Tulis tepat tujuh poin berbeda, satu per baris dengan nomor 1–7.
                Gunakan bahasa sendiri sesuai ceramah; tanyakan bagian yang
                belum jelas.
              </p>
            )}
          </>
        )}
        <button
          className="primary wide"
          disabled={
            pending ||
            (m.code === 1 && !members.length) ||
            (m.code === 5 && !task)
          }
        >
          <Send size={16} />
          {pending ? 'Mengirim…' : 'Kirim jawaban'}
        </button>
        <p className="muted">
          Tunggu sampai status jawaban berubah jadi “Menunggu dicek”. Sebelum
          itu, jangan hapus catatan jawaban kelompokmu, ya.
        </p>
      </fieldset>
    </form>
  );
}
