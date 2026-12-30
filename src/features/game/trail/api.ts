import type { SupabaseClient } from '@supabase/supabase-js';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';

export const coordinate = z.object({
  latitude: z.number(),
  longitude: z.number(),
});
const waypoint = coordinate.extend({
  name: z.string(),
  hint: z.string(),
  radius: z.number(),
});
const route = z.object({
  version: z.number(),
  waypoints: z.array(waypoint).length(5),
  path: z.array(coordinate).default([]),
});
const trail = z.object({
  route: route.nullable(),
  teamRoutes: z.record(z.uuid(), route).default({}),
  routeTeams: z.array(z.object({ id: z.uuid(), name: z.string() })).default([]),
  locked: z.boolean(),
  visits: z.array(
    z.object({
      position: z.number(),
      clue: z.object({ name: z.string(), message: z.string() }).nullable(),
    }),
  ),
  groups: z.array(
    z.object({
      teamId: z.uuid(),
      complete: z.boolean(),
      returned: z.boolean(),
      visited: z.number(),
    }),
  ),
});
export type Coordinate = z.infer<typeof coordinate>;
export type TrailWaypoint = z.infer<typeof waypoint>;
export type TrailRoute = z.infer<typeof route>;
export type TrailSnapshot = z.infer<typeof trail>;
export type TrailFix = Coordinate & { accuracy: number; timestamp: number };
export type TrailLocation = TrailFix & { heading?: number };
const trailLocations = z.object({
  serverTime: z.iso.datetime({ offset: true }),
  locations: z.record(
    z.uuid(),
    coordinate.extend({ updatedAt: z.iso.datetime({ offset: true }) }),
  ),
});

export function useTrailLocations(
  client: SupabaseClient,
  eventId: string,
  userId: string,
  enabled: boolean,
) {
  return useQuery({
    queryKey: ['mabit-trail-locations', eventId, userId],
    queryFn: async () =>
      trailLocations.parse(
        await trailRpc(client, 'get_mabit_trail_locations', {
          p_event: eventId,
        }),
      ),
    enabled,
    retry: false,
    refetchInterval: 5000,
  });
}

export const trailKey = (eventId: string, userId: string, staff: boolean) =>
  ['mabit-trail', eventId, userId, staff] as const;

const errors: Record<string, string> = {
  FORBIDDEN: 'Akses rute belum tersedia untuk akun ini.',
  TRAIL_INVALID_ROUTE:
    'Lengkapi empat pos dan titik majlis. Radius tiap titik 15–60 meter.',
  TRAIL_POINTS_OVERLAP:
    'Radius dua titik berurutan bertumpuk. Geser titik atau perkecil radiusnya.',
  TRAIL_ROUTE_REQUIRED: 'Simpan rute Jejak Pesan Terpisah dulu, ya.',
  TRAIL_ROUTE_LOCKED: 'Rute sudah dikunci karena sesi telah dibuka.',
  VERSION_CONFLICT:
    'Rute berubah di perangkat lain. Muat ulang sebelum menyimpan.',
  GAME_PAUSED: 'Jelajah sedang dijeda. Ikuti arahan panitia, ya.',
  MISSION_EXPIRED: 'Waktu jelajah sudah habis.',
  MISSION_NOT_OPEN: 'Kelompok belum memulai sesi jelajah.',
  TRAIL_GPS_ACCURACY:
    'Posisi belum cukup akurat. Berhenti sebentar di tempat terbuka.',
  TRAIL_GPS_DISTANCE:
    'Kamu belum masuk radius pos. Dekati titik aktif di peta, ya.',
  TRAIL_WRONG_POINT: 'Kelompokmu sudah berganti pos. Cek petunjuk terbaru, ya.',
  TRAIL_WRONG_ORDER:
    'Urutannya belum cocok. Baca lagi hubungan antarpesan, lalu coba ulang.',
  TRAIL_RETURN_REQUIRED:
    'Kumpulkan empat pesan dan kembali ke majlis untuk membuka puzzle.',
  TRAIL_REASON: 'Isi alasan bantuan minimal 5 karakter.',
};

export async function trailRpc(
  client: SupabaseClient,
  name: string,
  args: Record<string, unknown>,
) {
  const { data, error } = await client.rpc(name, args);
  if (error)
    throw Error(
      errors[error.message] ?? 'Jelajah belum bisa diperbarui. Coba lagi, ya.',
    );
  return data;
}

export function useTrail(
  client: SupabaseClient,
  eventId: string,
  userId: string,
  staff: boolean,
) {
  return useQuery({
    queryKey: trailKey(eventId, userId, staff),
    queryFn: async () =>
      trail.parse(
        await trailRpc(client, 'get_mabit_trail', {
          p_event: eventId,
          p_staff: staff,
        }),
      ),
    retry: false,
    refetchInterval: 5000,
  });
}

export async function recordTrailVisit(
  client: SupabaseClient,
  eventId: string,
  position: number,
  fixes: TrailFix[] | null,
  assistance?: { team: string; note: string },
) {
  const args = { p_event: eventId, p_position: position, p_fixes: fixes };
  return trail.parse(
    await trailRpc(
      client,
      'record_mabit_trail_visit',
      assistance
        ? { ...args, p_team: assistance.team, p_note: assistance.note }
        : args,
    ),
  );
}

export function distanceInMeters(from: Coordinate, to: Coordinate) {
  const radians = Math.PI / 180;
  const halfLat = ((to.latitude - from.latitude) * radians) / 2;
  const halfLng = ((to.longitude - from.longitude) * radians) / 2;
  const square =
    Math.sin(halfLat) ** 2 +
    Math.cos(from.latitude * radians) *
      Math.cos(to.latitude * radians) *
      Math.sin(halfLng) ** 2;
  return 12742000 * Math.asin(Math.min(1, Math.sqrt(square)));
}
