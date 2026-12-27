import { useState } from 'react';

import {
  missionActivity,
  type Assignment,
  type Mission,
  type Command,
} from './api';
import { scoreLabel } from './copy';
export function ReviewForm({
  assignment: a,
  mission: m,
  send,
  pending,
}: {
  assignment: Assignment;
  mission: Mission;
  send: (input: Command) => void;
  pending: boolean;
}) {
  const latest = a.submissions.at(-1)!;
  const [decision, setDecision] = useState<'approve' | 'revise'>('approve'),
    [scores, setScores] = useState<Record<string, number>>(() =>
      Object.fromEntries(m.rubric.map((r) => [r.key, 0])),
    ),
    [note, setNote] = useState(''),
    [observed, setObserved] = useState(false),
    [assisted, setAssisted] = useState(false);
  const points = m.rubric.length
    ? Object.values(scores).reduce((sum, value) => sum + value, 0)
    : m.maxPoints;
  return (
    <form
      className="review-form"
      onSubmit={(e) => {
        e.preventDefault();
        send({
          action: 'review',
          version: a.version,
          payload: {
            assignmentId: a.id,
            submissionId: latest.id,
            decision,
            scores: decision === 'approve' ? scores : {},
            note,
            observed,
            assisted,
          },
        });
      }}
    >
      <h3>Cek jawaban #{latest.revision}</h3>
      {a.sessionEndedAt && (
        <p className="notice">
          Sesi sudah ditutup. Setujui kiriman ini untuk mencatat Lentera; sesi
          berikutnya tetap mengikuti rundown acara.
        </p>
      )}
      <label className="field">
        Keputusan
        <select
          value={decision}
          onChange={(e) => {
            if (e.target.value === 'approve' || e.target.value === 'revise')
              setDecision(e.target.value);
          }}
        >
          <option value="approve">Misi selesai</option>
          <option value="revise" disabled={!!a.sessionEndedAt}>
            Minta perbaikan
          </option>
        </select>
      </label>
      {decision === 'approve' && (
        <>
          {m.rubric.length ? (
            <div className="rubric-grid">
              {m.rubric.map((r) => (
                <label className="field" key={r.key}>
                  {scoreLabel(r.label)} (0–{r.max})
                  <input
                    type="number"
                    required
                    min={0}
                    max={r.max}
                    step={1}
                    value={scores[r.key]}
                    onChange={(e) =>
                      setScores({ ...scores, [r.key]: Number(e.target.value) })
                    }
                  />
                </label>
              ))}
            </div>
          ) : (
            <p className="notice">
              Kalau kegiatannya sudah sesuai, kelompok mendapat {m.maxPoints}{' '}
              Lentera setelah jawaban ini disetujui.
              {!a.sessionEndedAt &&
                ' Kalau masih ada yang kurang, minta kelompok memperbaikinya.'}
            </p>
          )}
          <label className="consent">
            <input
              type="checkbox"
              required
              checked={observed}
              onChange={(e) => setObserved(e.target.checked)}
            />{' '}
            Saya sudah cek kiriman di aplikasi, hasil yang dilaporkan, dan
            anggota yang ikut.
          </label>
        </>
      )}
      {missionActivity(m) === 'legacy_message' && (
        <label className="consent">
          <input
            type="checkbox"
            checked={assisted}
            onChange={(e) => setAssisted(e.target.checked)}
          />{' '}
          Panitia membantu kelompok menyelesaikan misi (opsional).
        </label>
      )}
      <label className="field">
        Catatan petugas
        {decision === 'revise' || assisted ? ' (wajib)' : ' (opsional)'}
        <textarea
          rows={3}
          required={decision === 'revise' || assisted}
          minLength={decision === 'revise' || assisted ? 3 : undefined}
          maxLength={1000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>
      <p className="muted">
        {decision === 'approve'
          ? `Nilai kiriman ini ${points} dari ${m.maxPoints} Lentera.`
          : 'Catatan akan tampil pada jawaban kelompok agar pengirim bisa memperbaikinya.'}
      </p>
      <button className="primary wide" disabled={pending}>
        {pending
          ? 'Menyimpan penilaian…'
          : decision === 'approve'
            ? `Selesaikan misi & tambah ${points} Lentera`
            : 'Kirim catatan perbaikan'}
      </button>
      {decision === 'approve' && points === 0 && (
        <p role="status">
          Nilai masih 0. Isi bagian penilaian sesuai hasil kelompok. Menyetujui
          nilai 0 tidak menambah Lentera.
        </p>
      )}
    </form>
  );
}
export function CorrectionForm({
  assignment: a,
  mission: m,
  send,
  pending,
}: {
  assignment: Assignment;
  mission: Mission;
  send: (input: Command) => void;
  pending: boolean;
}) {
  const [score, setScore] = useState(a.score ?? 0),
    [note, setNote] = useState('');
  return (
    <form
      className="review-form"
      onSubmit={(e) => {
        e.preventDefault();
        send({
          action: 'correct',
          version: a.version,
          payload: { assignmentId: a.id, score, note },
        });
      }}
    >
      <h3>Ubah nilai (admin)</h3>
      <p className="muted">
        Perubahan nilai akan masuk ke riwayat Lentera. Nilai sebelumnya tetap
        tercatat.
      </p>
      <label className="field">
        Nilai baru (0–{m.maxPoints})
        <input
          type="number"
          required
          min={0}
          max={m.maxPoints}
          step={1}
          value={score}
          onChange={(e) => setScore(Number(e.target.value))}
        />
      </label>
      <label className="field">
        Alasan mengubah nilai
        <input
          required
          minLength={3}
          maxLength={300}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>
      <button className="primary wide" disabled={pending}>
        Simpan nilai baru
      </button>
    </form>
  );
}
