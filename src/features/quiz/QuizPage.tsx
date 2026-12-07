import { useParticipantSession } from '../useParticipantSession';

import { Link, useParams } from 'react-router-dom';

import { useQuery } from '@tanstack/react-query';
import { MoonStar } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { loadEvent } from '../registration/api';
import { GameError } from '../game/GameShared';
import { QuizContent } from './QuizContent';
import CheckInGate from '../CheckInGate';
export { QuizContent, QuizQuestionCard } from './QuizContent';
import '../game/game.css';
import './quiz.css';

export default function QuizPage() {
  const { slug = import.meta.env.VITE_EVENT_SLUG || 'jejak-sahabat' } =
    useParams();
  const { session, ready } = useParticipantSession();
  const event = useQuery({
    queryKey: ['event', slug],
    queryFn: () => loadEvent(slug),
  });
  return (
    <div className="game-shell quiz-shell">
      <header className="game-header">
        <Link className="brand" to={`/e/${slug}`}>
          <span className="brand-icon">
            <MoonStar size={23} />
          </span>
          <span>
            jejak<span className="brand-light">sahabat</span>
            <small>KUIS PRIBADI</small>
          </span>
        </Link>
        <nav className="quiz-nav">
          <Link to={`/e/${slug}/required-quiz`}>Kuis wajib</Link>
          <Link to={`/e/${slug}/ticket`}>Tiketmu</Link>
          <Link to={`/e/${slug}/game`}>Misi kelompok</Link>
        </nav>
      </header>
      <main className="game-main">
        {!ready || event.isPending ? (
          <p role="status">Menyiapkan kuis…</p>
        ) : event.error && !event.data ? (
          <GameError
            message={event.error.message}
            onRetry={() => void event.refetch()}
          />
        ) : !supabase || !session || !event.data ? (
          <section className="game-panel">
            <h1>Yuk, ikut kuis pribadi!</h1>
            <p>
              Daftar atau buka tiket pakai kode peserta, lalu check-in ke
              panitia dulu, ya.
            </p>
            <Link className="primary" to={`/e/${slug}`}>
              Daftar atau buka tiket
            </Link>
          </section>
        ) : (
          <CheckInGate
            key={`${event.data.id}:${session.user.id}`}
            eventId={event.data.id}
            userId={session.user.id}
          >
            <QuizContent
              key={`${event.data.id}:${session.user.id}`}
              eventId={event.data.id}
              userId={session.user.id}
            />
          </CheckInGate>
        )}
      </main>
    </div>
  );
}
