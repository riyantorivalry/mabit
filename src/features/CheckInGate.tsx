import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { myParticipant } from './registration/api';
import { useEventClosed } from './EventBoundary';

export default function CheckInGate({
  eventId,
  userId,
  children,
  allowPastAttendance = false,
}: {
  eventId: string;
  userId: string;
  children: ReactNode;
  allowPastAttendance?: boolean;
}) {
  const { slug = import.meta.env.VITE_EVENT_SLUG || 'jejak-sahabat' } =
    useParams();
  const closed = useEventClosed();
  const participant = useQuery({
    queryKey: ['activity-check-in', eventId, userId],
    queryFn: () => myParticipant(eventId),
    refetchInterval: 10000,
    refetchOnWindowFocus: true,
  });
  if (participant.isPending) return <p role="status">Mengecek tiketmu...</p>;
  if (participant.error && !participant.data)
    return (
      <section className="game-panel">
        <p role="alert">{participant.error.message}</p>
        <button
          className="secondary"
          onClick={() => void participant.refetch()}
        >
          Coba lagi
        </button>
      </section>
    );
  if (
    participant.data?.status !== 'checked_in' &&
    !(allowPastAttendance && participant.data?.checked_in_at)
  )
    if (closed)
      return (
        <section className="game-panel">
          <h1>Pulihkan akses Buku Kenangan</h1>
          <Link className="primary" to={`/e/${slug}/ticket?returnTo=memories`}>
            Masukkan kode peserta
          </Link>
        </section>
      );
    else
      return (
        <section className="game-panel">
          <h1>Check-in dulu, yuk!</h1>
          <p>
            Tunjukkan tiketmu ke panitia saat datang. Setelah check-in, kamu
            bisa main kuis, unggah foto, dan ikut tantangan.
          </p>
          <Link className="primary" to={`/e/${slug}/ticket`}>
            Buka tiketmu
          </Link>
          <button
            className="secondary"
            onClick={() => void participant.refetch()}
          >
            Sudah check-in? Cek lagi
          </button>
        </section>
      );
  return children;
}
