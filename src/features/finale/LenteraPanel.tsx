import { Flame, Sparkles, Target } from 'lucide-react';
import type { DisplaySnapshot } from './api';
import './projection-progress.css';
export default function LenteraPanel({
  data,
}: {
  data: Pick<DisplaySnapshot, 'total' | 'target'>;
}) {
  const total = data.total ?? 0,
    percent = data.target
      ? Math.min(100, Math.round((total / data.target) * 100))
      : 0,
    remaining = Math.max(0, (data.target ?? 0) - total),
    reached = !!data.target && total >= data.target;
  return (
    <section
      className={`projection-energy lentera-panel ${reached ? 'goal-reached' : ''}`}
      aria-label="Lentera Kebersamaan"
    >
      <div className="lentera-total">
        <span className="lentera-flame" aria-hidden="true">
          <Flame size={38} />
        </span>
        <div>
          <span className="lentera-eyebrow">LENTERA KEBERSAMAAN</span>
          <div className="lentera-value">
            <strong key={total} className="score-change">
              {total}
            </strong>
            <span>/ {data.target ?? '—'}</span>
          </div>
          <p>Langkah kecil kita, cahaya untuk bersama.</p>
        </div>
      </div>
      <div className="lentera-goal">
        <div className="goal-heading">
          <span>
            <Target size={19} />
            TARGET BERSAMA
          </span>
          <b>
            {percent}
            <small>%</small>
          </b>
        </div>
        <div className="goal-meter">
          <progress
            aria-label="Progres target Lentera"
            value={total}
            max={data.target || 1}
          />
          <div aria-hidden="true" className="goal-track">
            <span style={{ width: `${percent}%` }} />
          </div>
        </div>
        <div className="goal-message">
          <Sparkles size={19} />
          <span>
            {data.target === null ? (
              'Kita mulai setelah arahan panitia.'
            ) : reached ? (
              'Target tercapai. Ini hasil kerja bareng kita!'
            ) : (
              <>
                <b>{remaining} Lentera lagi</b> menuju tujuan bersama
              </>
            )}
          </span>
        </div>
      </div>
    </section>
  );
}
