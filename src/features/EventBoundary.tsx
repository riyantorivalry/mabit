import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { ArrowUpRight, BookOpen, KeyRound, Sunrise } from 'lucide-react';
import './event-closed.css';
import { useQuery } from '@tanstack/react-query';
import { loadEvent } from './registration/api';
const EventClosedContext = createContext(false);
export const useEventClosed = () => useContext(EventClosedContext);

export default function EventBoundary({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const match = pathname.match(/^\/e\/([^/]+)(?:\/(.*))?$/);
  const slug = match?.[1] || import.meta.env.VITE_EVENT_SLUG || 'jejak-sahabat';
  const section = match?.[2]?.replace(/\/+$/, '') || '';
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
  if (keepsake)
    return (
      <EventClosedContext.Provider value={true}>
        {children}
      </EventClosedContext.Provider>
    );
  return (
    <EventClosedContext.Provider value={true}>
      <section className="closed-event" aria-labelledby="closed-event-title">
        <header>
          <p className="closed-event-name">{data.title}</p>
          <h1 id="closed-event-title">Acara sudah usai</h1>
          <p>
            Terima kasih sudah ikut mabit! Kenangan yang sudah dibuka panitia
            bisa kamu lihat dan unduh di sini.
          </p>
        </header>
        <nav className="closed-keepsakes" aria-label="Kenangan acara">
          <NavLink to={`/e/${slug}/memories`} end>
            <BookOpen aria-hidden="true" />
            <span>
              <strong>Buku Kenangan</strong>
              <small>Lihat foto dan rangkuman perjalananmu selama mabit.</small>
            </span>
            <ArrowUpRight aria-hidden="true" />
          </NavLink>
          <NavLink to={`/e/${slug}/capsule`} end>
            <Sunrise aria-hidden="true" />
            <span>
              <strong>Pesan & Kartu Kenangan</strong>
              <small>Baca pesan penutup dan simpan kartu kenanganmu.</small>
            </span>
            <ArrowUpRight aria-hidden="true" />
          </NavLink>
        </nav>
        <p>
          <NavLink to={`/e/${slug}/ticket`}>
            Buka tiket untuk memberi kritik dan saran
          </NavLink>
        </p>
        <div className="closed-access">
          <KeyRound aria-hidden="true" />
          <p>
            <strong>Pindah HP atau browser?</strong>
            <br />
            Pakai kode peserta dari tiket untuk membuka kembali akses kenangan.
          </p>
          <NavLink to={`/e/${slug}/ticket`}>Masukkan kode peserta</NavLink>
        </div>
      </section>
    </EventClosedContext.Provider>
  );
}
