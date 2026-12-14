import { ArrowUpRight, CheckCircle2 } from 'lucide-react';
import './session-banner.css';
export default function SessionBanner({
  title,
  session,
  compact = false,
}: {
  title: string;
  session: { code: number; title: string; ended: boolean };
  compact?: boolean;
}) {
  const next =
    session.code < 5
      ? `Bersiap untuk Sesi ${session.code + 1}`
      : 'Selanjutnya, penutup bersama';
  return (
    <header
      className={`projection-session ${session.ended ? 'is-ended' : 'is-live'} ${compact ? 'is-compact' : ''}`}
      key={`${session.code}:${session.ended}`}
      aria-label={`Sesi ${session.code} dari 5 · ${session.title}`}
    >
      <div className="session-identity">
        <span>{title}</span>
      </div>
      <div className="session-hero">
        <strong className="session-index">Sesi {session.code} dari 5</strong>
        <div className="session-heading">
          <span className="session-status">
            {session.ended ? (
              <CheckCircle2 size={18} />
            ) : (
              <i aria-hidden="true" />
            )}
            {session.ended ? 'Sesi selesai' : 'Sedang berlangsung'}
          </span>
          <h1>{session.title}</h1>
          {session.ended && (
            <p>
              <span>{next}</span>
              <ArrowUpRight size={22} aria-hidden="true" />
            </p>
          )}
        </div>
        <div className="session-journey">
          <ol aria-label="Progres lima sesi">
            {[1, 2, 3, 4, 5].map((code) => (
              <li
                key={code}
                aria-current={code === session.code ? 'step' : undefined}
                className={
                  code < session.code ||
                  (code === session.code && session.ended)
                    ? 'is-done'
                    : code === session.code
                      ? 'is-current'
                      : ''
                }
              >
                <span>
                  {code < session.code ||
                  (code === session.code && session.ended) ? (
                    <CheckCircle2
                      size={22}
                      aria-label={`Sesi ${code} sudah ditutup`}
                    />
                  ) : (
                    String(code).padStart(2, '0')
                  )}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </header>
  );
}
