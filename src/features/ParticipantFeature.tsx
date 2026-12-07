import { useParticipantSession } from './useParticipantSession';
import type { ReactNode } from 'react';

import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { MoonStar } from 'lucide-react';

import { loadEvent } from './registration/api';
import './game/game.css';
import './quiz/quiz.css';
import ProfilePhoto from './memory/ProfilePhoto';
import RequiredQuizNotice from './quiz/RequiredQuizNotice';
import PushSettings from './PushSettings';
import CheckInGate from './CheckInGate';
export default function ParticipantFeature({
  title,
  children,
}: {
  title: string;
  children: (eventId: string, userId: string) => ReactNode;
}) {
  const { slug = import.meta.env.VITE_EVENT_SLUG || 'jejak-sahabat' } =
    useParams();
  const { session, ready } = useParticipantSession();
  const event = useQuery({
    queryKey: ['event', slug],
    queryFn: () => loadEvent(slug),
  });
  return (
    <div className="game-shell feature-shell">
      <header className="game-header">
        <Link className="brand" to={`/e/${slug}`}>
          <span className="brand-icon">
            <MoonStar size={23} />
          </span>
          <span>
            jejak<span className="brand-light">sahabat</span>
            <small>{title.toUpperCase()}</small>
          </span>
        </Link>
        <nav className="quiz-nav">
          <Link to={`/e/${slug}/required-quiz`}>Kuis wajib</Link>
          <Link to={`/e/${slug}/ticket`}>Tiketmu</Link>
          <Link to={`/e/${slug}/game`}>Misi</Link>
          <Link to={`/e/${slug}/quiz`}>Kuis</Link>
        </nav>
      </header>
      <main className="game-main">
        {!ready || event.isPending ? (
          <p role="status">Menyiapkan halaman…</p>
        ) : event.error && !event.data ? (
          <p role="alert">{event.error.message}</p>
        ) : !session || !event.data ? (
          <section className="game-panel">
            <h1>{title}</h1>
            <p>Daftar atau buka tiket pakai kode peserta dulu, ya.</p>
            <Link className="primary" to={`/e/${slug}`}>
              Daftar atau buka tiket
            </Link>
          </section>
        ) : (
          <CheckInGate
            key={`${event.data.id}:${session.user.id}`}
            eventId={event.data.id}
            userId={session.user.id}
            allowPastAttendance={title === 'Buku Kenangan'}
          >
            <ProfilePhoto eventId={event.data.id} userId={session.user.id} />
            {title !== 'Kuis wajib' && (
              <RequiredQuizNotice
                eventId={event.data.id}
                userId={session.user.id}
              />
            )}{' '}
            <PushSettings eventId={event.data.id} />
            {children(event.data.id, session.user.id)}
          </CheckInGate>
        )}
      </main>
    </div>
  );
}
