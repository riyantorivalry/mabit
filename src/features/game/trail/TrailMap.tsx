import { useEffect, useRef, useState } from 'react';
import { LocateFixed, Route } from 'lucide-react';
import {
  LngLatBounds,
  Map,
  Marker,
  NavigationControl,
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

function showRoute(instance: Map, points: MapPoint[], path: Coordinate[]) {
  if (!points.length) return;
  const box = new LngLatBounds();
  for (const point of [...points, ...path]) box.extend(coordinates(point));
  instance.fitBounds(box, { padding: 46, maxZoom: 17, duration: 0 });
}

export default function TrailMap({
  points,
  path,
  active,
  visited = [],
  position,
  tracking,
  onTrack,
  onPick,
}: {
  points: MapPoint[];
  path: Coordinate[];
  active?: number;
  visited?: number[];
  position?: TrailLocation;
  tracking?: boolean;
  onTrack?: () => void;
  onPick?: (coordinate: Coordinate) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<Map | null>(null);
  const marker = useRef<Marker | null>(null);
  const fit = useRef(false);
  const [ready, setReady] = useState(false);
  const [impaired, setImpaired] = useState(false);
  const [following, setFollowing] = useState(true);
  const centered = useRef(false);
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
        !instance.getSource('trail-path') &&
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
      instance.addSource('trail-path', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
      instance.addLayer({
        id: 'trail-outline',
        type: 'line',
        source: 'trail-path',
        paint: { 'line-color': '#fcf9f0', 'line-width': 8 },
        layout: { 'line-cap': 'round', 'line-join': 'round' },
      });
      instance.addLayer({
        id: 'trail-line',
        type: 'line',
        source: 'trail-path',
        paint: { 'line-color': '#167052', 'line-width': 5 },
        layout: { 'line-cap': 'round', 'line-join': 'round' },
      });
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
      instance.remove();
      map.current = null;
      marker.current = null;
    };
  }, []);

  useEffect(() => {
    const instance = map.current;
    if (!instance || !ready) return;
    instance
      .getSource<import('maplibre-gl').GeoJSONSource>('trail-path')
      ?.setData({
        type: 'FeatureCollection',
        features:
          path.length < 2
            ? []
            : [
                {
                  type: 'Feature',
                  properties: {},
                  geometry: {
                    type: 'LineString',
                    coordinates: path.map(coordinates),
                  },
                },
              ],
      });
    if (!fit.current && points.length > 0) {
      showRoute(instance, points, path);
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
  }, [ready, points, path, active, visited]);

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
          aria-label="Peta jalur Jejak Pesan Terpisah"
        />
        {ready && tracking !== undefined && (
          <div className="trail-map-actions">
            <button
              type="button"
              aria-label="Lihat seluruh rute"
              title="Lihat seluruh rute"
              onClick={() => {
                setFollowing(false);
                if (map.current) showRoute(map.current, points, path);
              }}
            >
              <Route size={20} aria-hidden="true" />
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
          Peta dasar belum lengkap. Ikuti daftar petunjuk pos di halaman ini.
        </p>
      )}
    </div>
  );
}
