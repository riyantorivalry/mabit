import { Flame, RefreshCw } from 'lucide-react';
import type { GameSnapshot, Submission } from './api';
export function Energy({ data }: { data: GameSnapshot }) {
  if (data.mode === 'quiet' && !data.isAdmin)
    return (
      <div className="game-hush">
        <strong>Waktunya hening.</strong>
        <p>
          Mainnya jeda dulu, ya. Ikuti arahan panitia untuk ibadah, renungan,
          atau istirahat.
        </p>
      </div>
    );
  return (
    <section className="energy-card">
      <div>
        <span className="section-label">LENTERA KEBERSAMAAN</span>
        <h2>
          <Flame size={26} />
          {data.total ?? 0}
          <small>/ {data.target ?? '—'} Lentera</small>
        </h2>
        <p>
          Lentera dari semua kelompok dikumpulkan bareng menuju Fajar Ukhuwah.
        </p>
      </div>
      <div>
        <progress value={data.total ?? 0} max={data.target || 1} />
        <span>
          {data.startedAt
            ? data.total! >= data.target!
              ? 'Target bersama tercapai'
              : 'Sedikit demi sedikit, bareng-bareng!'
            : 'Target ditetapkan saat permainan dimulai'}
        </span>
      </div>
    </section>
  );
}
export function AnswerView({
  submission,
  members = [],
}: {
  submission: Submission;
  members?: GameSnapshot['teams'][number]['members'];
}) {
  const answer = submission.answer;
  return (
    <div className="answer-view">
      <span className="section-label">KIRIMAN #{submission.revision}</span>
      {Array.isArray(answer.similarities) ? (
        <ol>
          {answer.similarities.map((v, i) => (
            <li key={i}>{String(v)}</li>
          ))}
        </ol>
      ) : (
        <p>{String(answer.text ?? '')}</p>
      )}
      {Array.isArray(answer.members) && (
        <p>
          Yang ikut:{' '}
          {answer.members
            .map(
              (id) =>
                members.find((p) => p.id === id)?.nickname ||
                'Anggota sebelumnya',
            )
            .join(', ')}
        </p>
      )}
      <small>{new Date(submission.submittedAt).toLocaleString('id-ID')}</small>
      {submission.reviews.map((r, i) => (
        <div className="review-note" key={i}>
          <strong>
            {r.decision === 'approve' ? 'Disetujui' : 'Perlu diperbaiki'}
            {r.assisted ? ' · Dibantu panitia' : ''}
          </strong>
          <p>{r.note || 'Panitia sudah cek hasilnya.'}</p>
        </div>
      ))}
    </div>
  );
}
export function GameError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="game-panel">
      <h2>Halaman ini belum bisa dibuka.</h2>
      <p className="alert" role="alert">
        {message}
      </p>
      <button className="primary" onClick={onRetry}>
        <RefreshCw size={16} /> Coba lagi
      </button>
    </div>
  );
}
export function Ledger({ data }: { data: GameSnapshot }) {
  if (data.mode === 'quiet' && !data.isAdmin) return null;
  return (
    <section className="game-panel">
      <h2>Jejak Lentera</h2>
      <p className="muted">
        Di sini kamu bisa lihat Lentera yang masuk dan perubahan nilainya. Yang
        tampil 200 catatan terbaru, tapi totalnya tetap menghitung semua
        catatan.
      </p>
      {data.ledger.length ? (
        <div className="ledger-list">
          {data.ledger.map((l) => (
            <div key={l.id}>
              <span>
                <strong>
                  {l.reason === 'Validasi misi' ? 'Misi selesai' : l.reason}
                </strong>
                <small>
                  {data.teams.find((t) => t.id === l.teamId)?.name} ·{' '}
                  {new Date(l.createdAt).toLocaleString('id-ID')}
                </small>
              </span>
              <b>
                {l.delta >= 0 ? '+' : ''}
                {l.delta}
              </b>
            </div>
          ))}
        </div>
      ) : (
        <p className="muted">
          Belum ada Lentera yang masuk. Yuk, mulai misinya!
        </p>
      )}
    </section>
  );
}
