import { useEffect, useRef, useState } from 'react';
import { LocateFixed, MapPinned } from 'lucide-react';
import {
  LngLatBounds,
  Map,
  Marker,
  NavigationControl,
  Popup,
  setWorkerUrl,
} from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { Coordinate, TrailLocation } from './api';

setWorkerUrl(workerUrl);
const styleUrl = 'https://tiles.openfreemap.org/styles/liberty';
const coordinates = ({ latitude, longitude }: Coordinate): [number, number] => [
  longitude,
  latitude,
];
type MapPoint = Coordinate & { number: number; name: string };
export type LiveTeamPoint = Coordinate & {
  teamId: string;
  number: number;
  name: string;
  target: string;
  lastUpdate: string;
  stale: boolean;
};

function accuracyRing({ latitude, longitude, accuracy }: TrailLocation) {
  const radians = Math.PI / 180;
  const lat = latitude * radians;
  const radius = accuracy / 6371000;
  return Array.from({ length: 49 }, (_, index) => {
    const angle = ((index % 48) * 2 * Math.PI) / 48;
    const edge = Math.asin(
      Math.sin(lat) * Math.cos(radius) +
        Math.cos(lat) * Math.sin(radius) * Math.cos(angle),
    );
    return [
      longitude +
        Math.atan2(
          Math.sin(angle) * Math.sin(radius) * Math.cos(lat),
          Math.cos(radius) - Math.sin(lat) * Math.sin(edge),
        ) /
          radians,
      edge / radians,
    ];
  });
}

function showPoints(instance: Map, points: Coordinate[]) {
  if (!points.length) return;
  const box = new LngLatBounds();
  for (const point of points) box.extend(coordinates(point));
  instance.fitBounds(box, { padding: 46, maxZoom: 17, duration: 0 });
}

export default function TrailMap({
  points,
  active,
  visited = [],
  position,
  tracking,
  onTrack,
  onPick,
  liveTeams,
}: {
  points: MapPoint[];
  active?: number;
  visited?: number[];
  position?: TrailLocation;
  tracking?: boolean;
  onTrack?: () => void;
  onPick?: (coordinate: Coordinate) => void;
  liveTeams?: LiveTeamPoint[];
}) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<Map | null>(null);
  const marker = useRef<Marker | null>(null);
  const teamMarkers = useRef(new globalThis.Map<string, Marker>());
  const fit = useRef(false);
  const [ready, setReady] = useState(false);
  const [impaired, setImpaired] = useState(false);
  const [following, setFollowing] = useState(true);
  const centered = useRef(false);
  const fitLive = useRef(false);
  const picker = useRef(onPick);

  useEffect(() => {
    picker.current = onPick;
  }, [onPick]);
  useEffect(() => {
    if (!container.current) return;
    let instance: Map;
    try {
      instance = new Map({
        container: container.current,
        style: styleUrl,
        center: [110.39, -7.78],
        zoom: 13,
        maxZoom: 19,
        dragRotate: false,
        pitchWithRotate: false,
      });
    } catch {
      setImpaired(true);
      return;
    }
    map.current = instance;
    instance.touchZoomRotate.disableRotation();
    instance.on('dragstart', () => setFollowing(false));
    instance.addControl(new NavigationControl({ showCompass: false }));
    let fallback = false;
    instance.on('error', () => {
      setImpaired(true);
      if (
        !fallback &&
        !instance.getSource('trail-accuracy') &&
        !instance.isStyleLoaded()
      ) {
        fallback = true;
        instance.setStyle({
          version: 8,
          sources: {},
          layers: [
            {
              id: 'paper',
              type: 'background',
              paint: { 'background-color': '#e9eee3' },
            },
          ],
        });
      }
    });
    instance.on('style.load', () => {
      instance.addSource('trail-accuracy', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
      instance.addLayer({
        id: 'trail-accuracy',
        type: 'fill',
        source: 'trail-accuracy',
        paint: {
          'fill-color': '#397bf2',
          'fill-opacity': 0.17,
          'fill-outline-color': '#397bf2',
        },
      });
      setReady(true);
    });
    instance.on('click', ({ lngLat }) =>
      picker.current?.({ latitude: lngLat.lat, longitude: lngLat.wrap().lng }),
    );
    return () => {
      for (const pin of teamMarkers.current.values()) pin.remove();
      teamMarkers.current.clear();
      instance.remove();
      map.current = null;
      marker.current = null;
    };
  }, []);

  useEffect(() => {
    const instance = map.current;
    if (!instance || !ready) return;
    if (!fit.current && points.length > 0) {
      showPoints(instance, points);
      fit.current = true;
    }
    const markers = points.map((point) => {
      const badge = document.createElement('div');
      badge.className = `trail-marker${point.number === active ? ' trail-marker-active' : ''}${visited.includes(point.number) ? ' trail-marker-visited' : ''}`;
      badge.textContent = point.number === 5 ? 'M' : String(point.number);
      badge.title = point.name;
      return new Marker({ element: badge })
        .setLngLat(coordinates(point))
        .addTo(instance);
    });
    return () => markers.forEach((pin) => pin.remove());
  }, [ready, points, active, visited]);

  useEffect(() => {
    const instance = map.current;
    if (!instance || !ready || !liveTeams) return;
    const pins = teamMarkers.current;
    const visible = new Set(liveTeams.map(({ teamId }) => teamId));
    for (const [id, pin] of pins) {
      if (!visible.has(id)) {
        pin.remove();
        pins.delete(id);
      }
    }
    for (const team of liveTeams) {
      let pin = pins.get(team.teamId);
      if (!pin) {
        const button = document.createElement('button');
        button.type = 'button';
        pin = new Marker({ element: button })
          .setLngLat(coordinates(team))
          .setPopup(new Popup({ offset: 20, focusAfterOpen: false }))
          .addTo(instance);
        pins.set(team.teamId, pin);
      } else {
        pin.setLngLat(coordinates(team));
      }
      const button = pin.getElement();
      button.classList.add('trail-group-marker');
      button.classList.toggle('trail-group-stale', team.stale);
      button.textContent = String(team.number);
      const label = `${team.name} · ${team.target} · ${team.lastUpdate}`;
      button.title = label;
      button.setAttribute('aria-label', label);
      const popup = pin.getPopup();
      if (popup.getElement()?.textContent !== label) popup.setText(label);
    }
    if (liveTeams.length > 0 && !fitLive.current) {
      showPoints(instance, liveTeams);
      fitLive.current = true;
    }
  }, [ready, liveTeams]);

  useEffect(() => {
    const instance = map.current;
    if (!instance || !ready) return;
    instance
      .getSource<import('maplibre-gl').GeoJSONSource>('trail-accuracy')
      ?.setData({
        type: 'FeatureCollection',
        features:
          position &&
          position.accuracy > 0 &&
          Number.isFinite(position.accuracy)
            ? [
                {
                  type: 'Feature',
                  properties: {},
                  geometry: {
                    type: 'Polygon',
                    coordinates: [accuracyRing(position)],
                  },
                },
              ]
            : [],
      });
    if (!position) {
      marker.current?.remove();
      marker.current = null;
      return;
    }
    if (!marker.current) {
      const dot = document.createElement('div');
      dot.className = 'trail-you-marker';
      marker.current = new Marker({ element: dot })
        .setLngLat(coordinates(position))
        .addTo(instance);
    } else marker.current.setLngLat(coordinates(position));
    const dot = marker.current.getElement();
    dot.title = `Posisi kamu · akurasi ±${Math.round(position.accuracy)} m`;
    dot.classList.toggle('trail-heading', position.heading !== undefined);
    dot.style.setProperty('--trail-heading', `${position.heading ?? 0}deg`);
  }, [ready, position]);

  useEffect(() => {
    const instance = map.current;
    if (!following || !tracking || !position || !ready || !instance) {
      centered.current = false;
      return;
    }
    instance.easeTo({
      center: coordinates(position),
      zoom: centered.current
        ? instance.getZoom()
        : Math.max(17, instance.getZoom()),
      duration: 300,
    });
    centered.current = true;
  }, [ready, following, tracking, position]);

  return (
    <div>
      <div className="trail-map-shell">
        <div
          ref={container}
          className="trail-map"
          aria-label={
            liveTeams ? 'Peta posisi kelompok' : 'Peta pos Jejak Pesan Terpisah'
          }
        />
        {ready && !!liveTeams?.length && (
          <div className="trail-map-actions">
            <button
              type="button"
              aria-label="Lihat semua kelompok"
              title="Lihat semua kelompok"
              onClick={() => {
                if (map.current) showPoints(map.current, liveTeams);
              }}
            >
              <MapPinned size={20} aria-hidden="true" />
            </button>
          </div>
        )}
        {ready && tracking !== undefined && (
          <div className="trail-map-actions">
            <button
              type="button"
              aria-label="Lihat semua pos"
              title="Lihat semua pos"
              onClick={() => {
                setFollowing(false);
                if (map.current) showPoints(map.current, points);
              }}
            >
              <MapPinned size={20} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Posisi saya"
              title="Posisi saya"
              aria-pressed={tracking && following}
              onClick={() => {
                setFollowing(true);
                onTrack?.();
                if (map.current && position && following)
                  map.current.easeTo({
                    center: coordinates(position),
                    duration: 300,
                  });
              }}
            >
              <LocateFixed size={21} aria-hidden="true" />
              <span>Posisi saya</span>
            </button>
          </div>
        )}
      </div>
      {tracking && position && (
        <p className="trail-map-caption muted">
          {following
            ? 'Peta mengikuti posisi kamu'
            : 'Ketuk Posisi saya untuk mengikuti lagi'}{' '}
          · Akurasi ±{Math.round(position.accuracy)} m
        </p>
      )}
      {impaired && (
        <p role="status" className="muted">
          {liveTeams
            ? 'Peta dasar belum lengkap. Cek status di daftar kelompok.'
            : 'Peta dasar belum lengkap. Ikuti daftar petunjuk pos di halaman ini.'}
        </p>
      )}
    </div>
  );
}
