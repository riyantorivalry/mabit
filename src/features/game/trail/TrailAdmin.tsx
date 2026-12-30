import { lazy, Suspense, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { staffClient } from '../../staff/api';
import CenteredDialog from '../../CenteredDialog';
import type { GameSnapshot } from '../api';
import {
  recordTrailVisit,
  trailKey,
  trailRpc,
  useTrail,
  type Coordinate,
  type TrailRoute,
} from './api';
import './trail.css';

const TrailMap = lazy(() => import('./TrailMap'));
const defaults = ['Pos 1', 'Pos 2', 'Pos 3', 'Pos 4', 'Majlis'];
const emptyPoint = (name: string) => ({
  name,
  hint: '',
  latitude: '',
  longitude: '',
  radius: 30,
});
type DraftPoint = ReturnType<typeof emptyPoint>;

export default function TrailAdmin({
  eventId,
  userId,
  teams,
  mode,
}: {
  eventId: string;
  userId: string;
  teams?: GameSnapshot['teams'];
  mode: 'settings' | 'progress';
}) {
  const query = useTrail(staffClient!, eventId, userId, true);
  const cache = useQueryClient();
  const [help, setHelp] = useState<{ team: string; position: number } | null>(
    null,
  );
  const [reason, setReason] = useState('');
  const bypass = useMutation({
    mutationFn: (target: NonNullable<typeof help>) =>
      recordTrailVisit(staffClient!, eventId, target.position, null, {
        team: target.team,
        note: reason,
      }),
    onSuccess: async (snapshot) => {
      const key = trailKey(eventId, userId, true);
      await cache.cancelQueries({ queryKey: key, exact: true });
      cache.setQueryData(key, snapshot);
      setHelp(null);
    },
  });
  if (query.isPending) return <p role="status">Memuat rute jelajah…</p>;
  if (!query.data)
    return (
      <>
        <p role="alert">{query.error?.message}</p>
        <button className="secondary" onClick={() => void query.refetch()}>
          Coba lagi
        </button>
      </>
    );
  const { locked, groups } = query.data;
  if (mode === 'settings')
    return (
      <TrailSettings eventId={eventId} userId={userId} data={query.data} />
    );

  return (
    <>
      {groups.length === 0 && (
        <p className="muted">
          Progres muncul setelah kelompok dibentuk dan permainan dimulai.
        </p>
      )}
      {groups.length > 0 && (
        <section
          className="trail-progress"
          aria-label="Progres jelajah kelompok"
        >
          <h3>Progres kelompok</h3>
          <ul role="list">
            {groups.map((group) => {
              const name =
                teams?.find((team) => team.id === group.teamId)?.name ??
                'Kelompok';
              return (
                <li key={group.teamId}>
                  <div>
                    <strong>{name}</strong>
                    <p>
                      {group.visited}/4 pesan ·{' '}
                      {group.complete
                        ? 'Selesai'
                        : group.returned
                          ? 'Kembali ke majlis'
                          : group.visited === 4
                            ? 'Menuju majlis'
                            : `Pos ${group.visited + 1} berikutnya`}
                    </p>
                  </div>
                  {locked && !group.returned && !group.complete && (
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => {
                        setReason('');
                        bypass.reset();
                        setHelp({
                          team: group.teamId,
                          position: group.visited + 1,
                        });
                      }}
                    >
                      Bantu validasi pos
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {help && (
        <CenteredDialog
          title={
            help.position === 5
              ? 'Konfirmasi kembali ke majlis'
              : `Konfirmasi Pos ${help.position}`
          }
          onClose={() => setHelp(null)}
          busy={bypass.isPending}
        >
          <form
            onSubmit={(event) => {
              event.preventDefault();
              bypass.mutate(help);
            }}
          >
            <p>
              Cek kedatangan{' '}
              {teams?.find((team) => team.id === help.team)?.name ?? 'kelompok'}{' '}
              sebelum mencatat pos secara manual.
            </p>
            <label className="field">
              Alasan bantuan
              <input
                required
                minLength={5}
                maxLength={300}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
            </label>
            {bypass.error && <p role="alert">{bypass.error.message}</p>}
            <button className="primary" disabled={bypass.isPending}>
              Catat kedatangan
            </button>
          </form>
        </CenteredDialog>
      )}
    </>
  );
}

function TrailSettings({
  eventId,
  userId,
  data,
}: {
  eventId: string;
  userId: string;
  data: NonNullable<ReturnType<typeof useTrail>['data']>;
}) {
  const [selected, setSelected] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const cache = useQueryClient();
  const team = data.routeTeams.find(({ id }) => id === selected);
  const route = team ? data.teamRoutes[team.id] : data.route;
  const reset = useMutation({
    mutationFn: () =>
      trailRpc(staffClient!, 'reset_mabit_team_trail', {
        p_event: eventId,
        p_team: team?.id,
        p_version: route?.version,
      }),
    onSuccess: async () => {
      await cache.invalidateQueries({
        queryKey: trailKey(eventId, userId, true),
      });
      setConfirmReset(false);
    },
  });

  return (
    <section className="game-panel" aria-label="Pengaturan pos Misi 5">
      <h2>Pos Misi 5</h2>
      <p className="muted">
        Siapkan empat pos dan titik finis untuk semua kelompok. Pilih kelompok
        untuk menentukan titik khusus. Pengaturan dikunci saat Misi 5 dibuka.
      </p>
      <label className="field">
        Atur pos untuk
        <select
          value={team?.id ?? ''}
          onChange={(event) => setSelected(event.target.value)}
        >
          <option value="">Semua kelompok · Pos utama</option>
          {data.routeTeams.map(({ id, name }) => (
            <option key={id} value={id}>
              {name} · {data.teamRoutes[id] ? 'Pos khusus' : 'Ikut pos utama'}
            </option>
          ))}
        </select>
      </label>
      {data.locked ? (
        <p className="notice">
          Misi 5 sudah dibuka.{' '}
          {route || data.route
            ? 'Pos dan finis sudah ditetapkan.'
            : 'Titik pos belum tersedia.'}
        </p>
      ) : (
        <>
          {team && !route && data.route && (
            <p className="muted">
              Form ini memakai pos utama. Ubah titik yang diperlukan, lalu
              simpan sebagai pos khusus.
            </p>
          )}
          <TrailRouteForm
            key={`${team?.id ?? 'main'}:${route?.version ?? 0}:${team && !route ? (data.route?.version ?? 0) : 0}`}
            route={route ?? null}
            startingRoute={route ?? data.route}
            teamId={team?.id ?? null}
            eventId={eventId}
            userId={userId}
          />
          {team && route && (
            <button
              type="button"
              className="secondary"
              onClick={() => {
                reset.reset();
                setConfirmReset(true);
              }}
            >
              Pakai kembali pos utama
            </button>
          )}
        </>
      )}
      {confirmReset && (
        <CenteredDialog
          title="Pakai pos utama?"
          busy={reset.isPending}
          onClose={() => setConfirmReset(false)}
        >
          <p>
            Pos khusus untuk {team?.name} akan dihapus. Kelompok ini akan
            mendapat pos utama.
          </p>
          {reset.error && <p role="alert">{reset.error.message}</p>}
          <button
            type="button"
            className="primary"
            disabled={reset.isPending}
            onClick={() => reset.mutate()}
          >
            Pakai pos utama
          </button>
        </CenteredDialog>
      )}
    </section>
  );
}

function TrailRouteForm({
  route,
  startingRoute,
  teamId,
  eventId,
  userId,
}: {
  route: TrailRoute | null;
  startingRoute: TrailRoute | null;
  teamId: string | null;
  eventId: string;
  userId: string;
}) {
  const [points, setPoints] = useState<DraftPoint[]>(
    () =>
      startingRoute?.waypoints.map((point) => ({
        ...point,
        latitude: String(point.latitude),
        longitude: String(point.longitude),
      })) ?? defaults.map(emptyPoint),
  );
  const [selected, setSelected] = useState(4);
  const [locationError, setLocationError] = useState('');
  const cache = useQueryClient();
  const save = useMutation({
    mutationFn: async () => {
      if (points.some((p) => !p.latitude.trim() || !p.longitude.trim()))
        throw Error('Tentukan koordinat keempat pos dan majlis dulu, ya.');
      await trailRpc(staffClient!, 'save_mabit_team_trail', {
        p_event: eventId,
        p_team: teamId,
        p_version: route?.version ?? 0,
        p_waypoints: points.map((p) => ({
          ...p,
          latitude: Number(p.latitude),
          longitude: Number(p.longitude),
        })),
        p_path: route?.path ?? [],
      });
    },
    onSuccess: () =>
      cache.invalidateQueries({ queryKey: trailKey(eventId, userId, true) }),
  });
  const update = (value: Partial<DraftPoint>, target = selected) =>
    setPoints((all) =>
      all.map((p, index) => (index === target ? { ...p, ...value } : p)),
    );
  const place = ({ latitude, longitude }: Coordinate, target = selected) =>
    update(
      { latitude: latitude.toFixed(6), longitude: longitude.toFixed(6) },
      target,
    );
  const markers = points.flatMap((p, index) =>
    p.latitude.trim() &&
    p.longitude.trim() &&
    Math.abs(Number(p.latitude)) <= 85 &&
    Math.abs(Number(p.longitude)) <= 180
      ? [
          {
            latitude: Number(p.latitude),
            longitude: Number(p.longitude),
            number: index + 1,
            name: p.name,
          },
        ]
      : [],
  );
  const point = points[selected];

  return (
    <form
      className="trail-editor"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <div className="fields-grid">
        <label className="field">
          Titik yang diatur
          <select
            value={selected}
            onChange={(event) => setSelected(Number(event.target.value))}
          >
            {defaults.map((name, index) => (
              <option key={name} value={index}>
                {index === 4 ? 'Titik finis (majlis)' : name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Nama titik
          <input
            required
            maxLength={80}
            value={point.name}
            onChange={(e) => update({ name: e.target.value })}
          />
        </label>
        <label className="field">
          Lintang
          <input
            type="number"
            min={-85}
            max={85}
            step="any"
            value={point.latitude}
            onChange={(e) => update({ latitude: e.target.value })}
          />
        </label>
        <label className="field">
          Bujur
          <input
            type="number"
            min={-180}
            max={180}
            step="any"
            value={point.longitude}
            onChange={(e) => update({ longitude: e.target.value })}
          />
        </label>
        <label className="field">
          Radius (meter)
          <input
            type="number"
            min={15}
            max={60}
            required
            value={point.radius || ''}
            onChange={(e) => update({ radius: Number(e.target.value) })}
          />
        </label>
        <label className="field">
          Petunjuk jalan atau penanda
          <input
            maxLength={240}
            value={point.hint}
            onChange={(e) => update({ hint: e.target.value })}
          />
        </label>
      </div>
      <p className="muted">
        Ketuk peta untuk menempatkan{' '}
        {selected === 4 ? 'titik finis' : defaults[selected]}, atau isi lintang
        dan bujur di atas.
      </p>
      <Suspense fallback={<p role="status">Memuat peta…</p>}>
        <TrailMap points={markers} active={selected + 1} onPick={place} />
      </Suspense>
      <div className="trail-toolbar">
        <button
          type="button"
          className="secondary"
          onClick={() => {
            setLocationError('');
            if (!navigator.geolocation) {
              setLocationError(
                'Lokasi HP belum tersedia. Masukkan koordinat manual.',
              );
              return;
            }
            navigator.geolocation.getCurrentPosition(
              ({ coords }) => place(coords),
              () =>
                setLocationError(
                  'Posisi belum bisa dibaca. Ketuk peta atau masukkan koordinat.',
                ),
              { enableHighAccuracy: true, timeout: 10000 },
            );
          }}
        >
          Gunakan posisi saya
        </button>
        <button className="primary" disabled={save.isPending}>
          {save.isPending
            ? 'Menyimpan…'
            : teamId
              ? 'Simpan pos kelompok'
              : 'Simpan pos utama'}
        </button>
      </div>
      {locationError && <p role="alert">{locationError}</p>}
      {save.error && <p role="alert">{save.error.message}</p>}
      {route && (
        <p role="status" className="muted">
          Pos tersimpan. Keempat pos dan titik finis sudah siap dipakai.
        </p>
      )}
    </form>
  );
}
