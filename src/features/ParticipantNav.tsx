import { Link, NavLink } from 'react-router-dom';
import { useEventClosed } from './EventBoundary';
import './participant-nav.css';

const activities = [
  ['ticket', 'Tiketmu'],
  ['game', 'Misi kelompok'],
  ['quiz', 'Kuis pribadi'],
  ['required-quiz', 'Kuis wajib'],
  ['friends', 'Tantangan Kenalan'],
] as const;
const keepsakes = [
  ['memories', 'Buku Kenangan'],
  ['capsule', 'Pesan & Kartu Kenangan'],
] as const;

export default function ParticipantNav({
  slug,
  ticketHome = false,
  currentActivity,
  hasTeam = true,
}: {
  slug: string;
  ticketHome?: boolean;
  currentActivity?: string;
  hasTeam?: boolean;
}) {
  const closed = useEventClosed();
  return (
    <nav
      className="participant-nav"
      aria-label={closed ? 'Kenangan mabit' : 'Menu peserta'}
    >
      {(closed ? keepsakes : activities)
        .filter(
          ([path]) => path !== currentActivity && (path !== 'game' || hasTeam),
        )
        .map(([path, label]) =>
          ticketHome && path === 'ticket' ? (
            <Link key={path} to={`/e/${slug}/ticket`} aria-current="page">
              {label}
            </Link>
          ) : (
            <NavLink end key={path} to={`/e/${slug}/${path}`}>
              {label}
            </NavLink>
          ),
        )}
    </nav>
  );
}
