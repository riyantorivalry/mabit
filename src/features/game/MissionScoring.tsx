import type { Assignment, GameSnapshot } from './api';
const reviewTime = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});
export function missionScoring(
  data: Pick<GameSnapshot, 'assignments'>,
  missionId: string,
) {
  const groups = data.assignments.filter((a) => a.missionId === missionId);
  return {
    groups: groups.length,
    approved: groups.filter((a) => a.state === 'completed').length,
    pending: groups.filter((a) => a.state === 'submitted').length,
    missing: groups.filter(
      (a) => !a.submissions.length && a.state !== 'completed',
    ).length,
    score: groups.reduce((n, a) => n + (a.score ?? 0), 0),
  };
}
export function MissionScoreSummary({
  data,
  missionId,
  onReview,
}: {
  data: GameSnapshot;
  missionId: string;
  onReview: (assignment: Assignment) => void;
}) {
  const summary = missionScoring(data, missionId);
  return (
    <section className="notice" aria-label="Penilaian Lentera sesi">
      <strong>
        {summary.score} Lentera tercatat · {summary.approved}/{summary.groups}{' '}
        kelompok sudah dinilai
      </strong>
      <p>
        Akhiri sesi hanya menutup waktu pengerjaan. Lentera ditambahkan setelah
        panitia mengecek dan menyetujui jawaban kelompok.
      </p>
      {!!summary.missing && (
        <p>
          {summary.missing} kelompok belum mengirim jawaban. Kelompok tanpa
          kiriman belum mendapat Lentera.
        </p>
      )}
      {data.assignments
        .filter((a) => a.missionId === missionId && a.state === 'submitted')
        .map((a) => (
          <button key={a.id} className="secondary" onClick={() => onReview(a)}>
            Nilai jawaban {data.teams.find((t) => t.id === a.teamId)?.name}
          </button>
        ))}
    </section>
  );
}
export function PendingMissionReviews({
  data,
  onReview,
}: {
  data: GameSnapshot;
  onReview: (assignment: Assignment) => void;
}) {
  const pending = data.assignments
    .filter((a) => a.state === 'submitted')
    .sort((a, b) =>
      (a.submissions.at(-1)?.submittedAt ?? '').localeCompare(
        b.submissions.at(-1)?.submittedAt ?? '',
      ),
    );
  const missing = data.missions
    .map((m) => ({
      code: m.code,
      count: data.assignments.filter(
        (a) =>
          a.missionId === m.id &&
          a.sessionEndedAt &&
          !a.submissions.length &&
          a.state !== 'completed',
      ).length,
    }))
    .filter((m) => m.count > 0);
  return (
    <section className="game-panel" aria-label="Antrean penilaian misi">
      <h3>{pending.length} kiriman menunggu</h3>
      {!pending.length && (
        <p className="muted">
          Jawaban kelompok akan muncul di sini setelah dikirim.
        </p>
      )}
      {!!pending.length && (
        <ul className="mission-review-queue" role="list">
          {pending.map((a) => {
            const session = data.missions.find((m) => m.id === a.missionId);
            const team =
              data.teams.find((t) => t.id === a.teamId)?.name ?? 'Kelompok';
            const submission = a.submissions.at(-1);
            const sessionLabel = session ? `Sesi ${session.code}` : 'Misi';
            return (
              <li key={a.id}>
                <div>
                  <strong>{team}</strong>
                  <span>
                    {sessionLabel}
                    {session && ` · ${session.title}`}
                  </span>
                  <small>
                    {submission && (
                      <time dateTime={submission.submittedAt}>
                        {reviewTime.format(new Date(submission.submittedAt))}{' '}
                        WIB
                      </time>
                    )}
                    {submission &&
                      submission.revision > 1 &&
                      ` · Kiriman ke-${submission.revision}`}
                    {a.sessionEndedAt &&
                      (submission ? ' · Sesi selesai' : 'Sesi selesai')}
                  </small>
                </div>
                <button
                  type="button"
                  className="secondary"
                  aria-label={`Nilai ${sessionLabel} · ${team}`}
                  onClick={() => onReview(a)}
                >
                  Nilai jawaban
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {!!missing.length && (
        <details className="review-missing">
          <summary>Kelompok tanpa kiriman di sesi selesai</summary>
          {missing.map((m) => (
            <p key={m.code}>
              Sesi {m.code} · {m.count} kelompok belum mengirim.
            </p>
          ))}
        </details>
      )}
    </section>
  );
}
