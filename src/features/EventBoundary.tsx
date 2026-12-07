import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { loadEvent } from './registration/api';
const EventClosedContext = createContext(false);
export const useEventClosed = () => useContext(EventClosedContext);

export default function EventBoundary({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const match = pathname.match(/^\/e\/([^/]+)(?:\/(.*))?$/);
  const slug = match?.[1] || import.meta.env.VITE_EVENT_SLUG || 'jejak-sahabat';
  const section = match?.[2] || '';
  const participantRoute =
    pathname === '/' ||
    (!!match && !['staff', 'reviews', 'display'].includes(section));
  const event = useQuery({
    queryKey: ['event', slug],
    queryFn: () => loadEvent(slug),
    enabled: participantRoute,
    refetchInterval: 15000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: 'always',
  });
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const data = event.data;
  if (participantRoute && event.isPending)
    return <p role="status">Mengecek jadwal acara...</p>;
  if (participantRoute && event.error && !event.data)
    return (
      <section className="game-panel">
        <p role="alert">Jadwal acara belum bisa dicek. Coba lagi dulu, ya.</p>
        <button onClick={() => void event.refetch()}>Coba lagi</button>
      </section>
    );
  const closed =
    participantRoute &&
    !!data &&
    (data.status === 'finished' ||
      data.status === 'archived' ||
      (!!data.ends_at &&
        Date.parse(data.ends_at) <= now + (data.clockOffset || 0)));
  if (!closed)
    return (
      <>
        {event.error && (
          <p role="status">
            Koneksi terputus. Halaman terakhir masih ditampilkan. Hubungkan lagi
            sebelum mengirim.
          </p>
        )}
        {children}
      </>
    );
  const keepsake = ['memories', 'capsule', 'ticket'].includes(section);
  return (
    <EventClosedContext.Provider value={true}>
      <section
        className="game-panel"
        role="status"
        aria-live="polite"
        style={{ margin: '24px auto', maxWidth: 680, padding: 24 }}
      >
        <h1>Acara sudah usai</h1>
        <p>
          Terima kasih sudah ikut mabit! Pendaftaran, check-in, kuis, foto, dan
          tantangan sudah ditutup.
        </p>
        <p>
          Kenangan yang sudah dibuka panitia tetap bisa kamu lihat dan unduh.
        </p>
        <nav className="quiz-nav">
          <Link to={`/e/${slug}/memories`}>Buku Kenangan</Link>
          <Link to={`/e/${slug}/capsule`}>Kapsul Fajar</Link>
          <Link to={`/e/${slug}/ticket`}>Buka akses dengan kode peserta</Link>
        </nav>
      </section>
      {keepsake && children}
    </EventClosedContext.Provider>
  );
}
