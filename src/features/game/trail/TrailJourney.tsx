import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../../lib/supabase';
import type { Assignment } from '../api';
import {
  distanceInMeters,
  recordTrailVisit,
  trailKey,
  trailRpc,
  useTrail,
  type TrailFix,
  type TrailLocation,
  type TrailSnapshot,
  type TrailWaypoint,
} from './api';
import './trail.css';

const TrailMap = lazy(() => import('./TrailMap'));

export default function TrailJourney({
  eventId,
  userId,
  assignment,
  operator,
  quiet,
  preview = false,
}: {
  eventId: string;
  userId: string;
  assignment: Assignment;
  operator: boolean;
  quiet: boolean;
  preview?: boolean;
}) {
  const client = supabase!;
  const cache = useQueryClient();
  const key = trailKey(eventId, userId, false);
  const query = useTrail(client, eventId, userId, false);
  const [tracking, setTracking] = useState(false);
  const next = (query.data?.visits.length ?? 0) + 1;
  const route = query.data?.route;
  const target = route?.waypoints[next - 1];
  const ended =
    Boolean(assignment.sessionEndedAt) || assignment.state === 'expired';
  const inProgress =
    operator && assignment.state === 'in_progress' && !quiet && !ended;
  const canTrack =
    preview ||
    (!quiet &&
      !ended &&
      ['available', 'in_progress'].includes(assignment.state));
  const visit = useMutation({
    mutationFn: (input: { position: number; fixes: TrailFix[] }) =>
      recordTrailVisit(client, eventId, input.position, input.fixes),
    onSuccess: async (snapshot) => {
      await cache.cancelQueries({ queryKey: key, exact: true });
      cache.setQueryData(key, snapshot);
    },
    onError: () => void query.refetch(),
  });
  const { position, gpsMessage } = useTrailGps(
    tracking && canTrack,
    next,
    inProgress ? target : undefined,
    visit.mutateAsync,
    tracking && inProgress,
  );
  const latestPosition = useRef(position);
  useEffect(() => {
    latestPosition.current = position;
  }, [position]);
  useEffect(() => {
    if (!tracking || !inProgress) return;
    let sent = 0;
    let sending = false;
    const timer = window.setInterval(() => {
      const fix = latestPosition.current;
      if (
        sending ||
        !fix ||
        fix.timestamp <= sent ||
        Date.now() - fix.timestamp > 30_000 ||
        fix.accuracy <= 0 ||
        fix.accuracy > 100
      )
        return;
      const { latitude, longitude, timestamp, accuracy } = fix;
      sent = timestamp;
      sending = true;
      void trailRpc(client, 'publish_mabit_trail_location', {
        p_event: eventId,
        p_fix: { latitude, longitude, timestamp, accuracy },
      })
        .catch(() => {
          sent = 0;
        })
        .finally(() => {
          sending = false;
        });
    }, 5000);
    return () => window.clearInterval(timer);
  }, [client, eventId, tracking, inProgress]);
  const points = useMemo(
    () =>
      (route?.waypoints ?? []).map((point, index) => ({
        ...point,
        number: index + 1,
      })),
    [route],
  );
  const visited = useMemo(
    () => query.data?.visits.map((v) => v.position) ?? [],
    [query.data],
  );
  const returned = visited.includes(5);
  const complete = useMutation({
    mutationFn: (order: number[]) =>
      trailRpc(client, 'complete_mabit_trail', {
        p_event: eventId,
        p_order: order,
      }),
    onSuccess: async () => {
      setTracking(false);
      await Promise.all(
        ['game', 'quiz'].map((name) =>
          cache.invalidateQueries({ queryKey: [name] }),
        ),
      );
    },
  });

  if (query.isPending) return <p role="status">Memuat petunjuk jelajah…</p>;
  if (!query.data || !route)
    return (
      <p className="notice" role={query.error ? 'alert' : 'status'}>
        {query.error?.message ?? 'Titik pos sedang disiapkan panitia.'}
      </p>
    );
  const latest = query.data.visits.at(-1);
  return (
    <section className="trail-journey" aria-label="Peta dan pesan jelajah">
      <div className="trail-route-status">
        {!preview && (
          <div>
            <strong>
              {returned
                ? 'Sudah kembali ke majlis'
                : `${Math.min(visited.length, 4)}/4 pesan ditemukan`}
            </strong>
            {target && (
              <p>
                {next === 5 ? 'Kembali ke' : `Pos ${next} ·`} {target.name}
              </p>
            )}
          </div>
        )}
        {canTrack && (
          <button
            type="button"
            className={tracking ? 'secondary' : 'primary'}
            onClick={() => setTracking(!tracking)}
          >
            {tracking ? 'Jeda GPS' : 'Aktifkan GPS'}
          </button>
        )}
      </div>
      {inProgress && (
        <p className="muted">
          Saat GPS aktif dan halaman ini terbuka, panitia bisa melihat posisi HP
          kelompok.
        </p>
      )}
      {!preview && target?.hint && <p className="notice">{target.hint}</p>}
      {tracking && canTrack && (
        <p role="status" className="muted">
          {gpsMessage ||
            (visit.isPending
              ? 'Mengecek kedatangan…'
              : position
                ? target && !preview
                  ? `Sekitar ${Math.round(distanceInMeters(position, target))} m ke titik aktif. ${inProgress ? 'Pesan terbuka otomatis saat tiba.' : ''}`.trim()
                  : 'Lokasi HP ditampilkan di peta.'
                : 'Mencari posisi HP…')}
        </p>
      )}
      {visit.error && !returned && <p role="status">{visit.error.message}</p>}
      <Suspense fallback={<p role="status">Menyiapkan peta…</p>}>
        <TrailMap
          points={points}
          visited={visited}
          active={preview || returned ? undefined : next}
          position={tracking && canTrack ? position : undefined}
          tracking={canTrack ? tracking : undefined}
          onTrack={() => setTracking(true)}
        />
      </Suspense>
      {preview ? null : (
        <>
          <ol className="trail-stop-list" aria-label="Urutan pos">
            {route.waypoints.map((point, index) => (
              <li
                key={index}
                className={next === index + 1 ? 'trail-stop-active' : ''}
              >
                <strong>
                  {index === 4 ? 'Finis' : `Pos ${index + 1}`} · {point.name}
                </strong>
                <span>
                  {visited.includes(index + 1)
                    ? 'Sudah tiba'
                    : next === index + 1
                      ? 'Tujuan sekarang'
                      : 'Berikutnya'}
                </span>
              </li>
            ))}
          </ol>
          <div aria-live="polite">
            {latest?.clue && (
              <div className="trail-message">
                <h3>Pesan baru · {latest.clue.name}</h3>
                <p>{latest.clue.message}</p>
              </div>
            )}
            {returned && (
              <p className="notice">
                Kalian sudah tiba di majlis. Puzzle kelompok terbuka.
              </p>
            )}
          </div>
          {query.data.visits.some((entry) => entry.clue) && (
            <details>
              <summary>Lihat semua pesan yang ditemukan</summary>
              <ul>
                {query.data.visits.map(
                  (entry) =>
                    entry.clue && (
                      <li key={entry.position}>
                        <strong>{entry.clue.name}</strong> ·{' '}
                        {entry.clue.message}
                      </li>
                    ),
                )}
              </ul>
            </details>
          )}
          {returned && inProgress && (
            <TrailPuzzle
              visits={query.data.visits}
              pending={complete.isPending}
              error={complete.error?.message}
              submit={complete.mutate}
            />
          )}
          {assignment.state === 'completed' && (
            <p className="game-success" role="status">
              Misi selesai · {assignment.score ?? 0} Lentera.
            </p>
          )}
        </>
      )}
    </section>
  );
}

function TrailPuzzle({
  visits,
  pending,
  error,
  submit,
}: {
  visits: TrailSnapshot['visits'];
  pending: boolean;
  error?: string;
  submit: (order: number[]) => void;
}) {
  const cards = visits.filter((visit) => visit.clue);
  const [order, setOrder] = useState(() => cards.map((card) => card.position));
  const move = (index: number, change: number) =>
    setOrder((current) => {
      const swapped = [...current];
      [swapped[index], swapped[index + change]] = [
        swapped[index + change],
        swapped[index],
      ];
      return swapped;
    });
  return (
    <form
      className="trail-puzzle"
      onSubmit={(event) => {
        event.preventDefault();
        if (!pending) submit(order);
      }}
    >
      <h3>Susun pesan kalian</h3>
      <p>Atur kartu dari langkah pertama sampai terakhir.</p>
      <ol>
        {order.map((card, index) => {
          const name = cards.find((entry) => entry.position === card)?.clue
            ?.name;
          return (
            <li key={card}>
              <strong>
                {index + 1}. {name}
              </strong>
              <div className="trail-toolbar">
                <button
                  type="button"
                  className="secondary"
                  aria-label={`Naikkan ${name}`}
                  disabled={pending || index === 0}
                  onClick={() => move(index, -1)}
                >
                  Naik
                </button>
                <button
                  type="button"
                  className="secondary"
                  aria-label={`Turunkan ${name}`}
                  disabled={pending || index === order.length - 1}
                  onClick={() => move(index, 1)}
                >
                  Turun
                </button>
              </div>
            </li>
          );
        })}
      </ol>
      {error && <p role="alert">{error}</p>}
      <button className="primary" disabled={pending}>
        {pending ? 'Mengecek pesan…' : 'Selesaikan misi'}
      </button>
    </form>
  );
}

function useTrailGps(
  active: boolean,
  next: number,
  target: TrailWaypoint | undefined,
  submit: (input: { position: number; fixes: TrailFix[] }) => Promise<unknown>,
  shareLocation: boolean,
) {
  const [position, setPosition] = useState<TrailLocation>();
  const [gpsMessage, setGpsMessage] = useState('');
  useEffect(() => {
    if (!active) {
      setPosition(undefined);
      return;
    }
    setGpsMessage('');
    if (!navigator.geolocation) {
      setGpsMessage('GPS belum tersedia. Buka halaman ini di browser HP.');
      return;
    }

    let first: TrailFix | undefined;
    let checking = false;
    let requesting = false;
    let lastRequest = 0;
    let disposed = false;
    const options = { enableHighAccuracy: true, maximumAge: 0, timeout: 12000 };
    const received = ({ coords, timestamp }: GeolocationPosition) => {
      if (disposed) return;
      const fix = {
        latitude: coords.latitude,
        longitude: coords.longitude,
        accuracy: coords.accuracy,
        timestamp,
      };
      setPosition({
        ...fix,
        heading:
          coords.heading != null && Number.isFinite(coords.heading)
            ? coords.heading
            : undefined,
      });
      setGpsMessage('');
      if (!target) return;
      if (fix.accuracy > Math.min(30, target.radius) || fix.accuracy <= 0) {
        first = undefined;
        setGpsMessage(
          'GPS belum cukup akurat. Berhenti sebentar di tempat terbuka.',
        );
        return;
      }
      if (distanceInMeters(fix, target) > target.radius) {
        first = undefined;
        return;
      }
      if (checking) return;
      if (!first || fix.timestamp - first.timestamp > 20000) {
        first = fix;
        return;
      }
      if (fix.timestamp - first.timestamp < 1000) return;
      checking = true;
      void submit({ position: next, fixes: [first, fix] }).catch(() => {
        if (!disposed) {
          checking = false;
          first = undefined;
        }
      });
    };
    const onError = (error: GeolocationPositionError) => {
      if (disposed) return;
      setGpsMessage(
        error.code === 1
          ? 'Izin lokasi belum aktif. Izinkan lokasi di pengaturan browser, lalu aktifkan GPS lagi.'
          : 'HP masih mencari GPS. Tunggu sebentar di area terbuka.',
      );
    };
    const watch = navigator.geolocation.watchPosition(
      received,
      onError,
      options,
    );
    // A stationary device may not emit a second watch update on its own.
    const repeat = window.setInterval(() => {
      const checkArrival = !!first && !checking;
      if (
        requesting ||
        (!checkArrival && (!shareLocation || Date.now() - lastRequest < 6000))
      )
        return;
      requesting = true;
      lastRequest = Date.now();
      navigator.geolocation.getCurrentPosition(
        (sample) => {
          requesting = false;
          received(sample);
        },
        (error) => {
          requesting = false;
          onError(error);
        },
        options,
      );
    }, 2000);
    return () => {
      disposed = true;
      navigator.geolocation.clearWatch(watch);
      window.clearInterval(repeat);
    };
  }, [active, next, target, submit, shareLocation]);
  return { position, gpsMessage };
}
