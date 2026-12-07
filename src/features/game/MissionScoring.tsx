import type { Assignment, GameSnapshot } from './api';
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
  const pending = data.assignments.filter((a) => a.state === 'submitted');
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
  if (!pending.length && !missing.length) return null;
  return (
    <section className="game-panel" aria-label="Jawaban menunggu Lentera">
      <h3>Penilaian Lentera · {pending.length} jawaban belum dinilai</h3>
      {missing.map((m) => (
        <p key={m.code} role="status">
          Sesi {m.code} sudah ditutup: {m.count} kelompok tidak memiliki kiriman
          untuk dinilai, sehingga belum mendapat Lentera sesi ini.
        </p>
      ))}
      {!!pending.length && (
        <p>
          Kiriman sesi sebelumnya tetap bisa dinilai setelah sesi diakhiri.
          Pilih kiriman di bawah untuk mencatat Lenteranya.
        </p>
      )}
      {pending.map((a) => (
        <button key={a.id} className="secondary" onClick={() => onReview(a)}>
          Nilai Sesi {data.missions.find((m) => m.id === a.missionId)?.code} ·{' '}
          {data.teams.find((t) => t.id === a.teamId)?.name}
        </button>
      ))}
    </section>
  );
}
