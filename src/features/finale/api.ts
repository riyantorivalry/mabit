import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { leaderboardSchema } from '../quiz/api';
const fragment = z.object({
  id: z.uuid(),
  teamId: z.uuid(),
  teamName: z.string(),
  body: z.string().nullable(),
  issued: z.boolean(),
  sequence: z.number().nullable(),
  fallbackReason: z.string().nullable(),
  eligible: z.boolean(),
});
const finaleSchema = z.object({
  version: z.number(),
  phase: z.enum(['waiting', 'puzzle', 'ready', 'unlocked']),
  mode: z.enum(['active', 'quiet']),
  startedAt: z.string().nullable(),
  completedAt: z.string().nullable(),
  unlockedAt: z.string().nullable(),
  total: z.number().nullable(),
  target: z.number().nullable(),
  message: z.string().nullable(),
  solution: z.string().nullable(),
  overrideReason: z.string().nullable(),
  fragments: z.array(fragment),
});
export const displaySchema = z.object({
  rundown: z
    .object({ code: z.number(), title: z.string(), ended: z.boolean() })
    .nullable()
    .optional(),
  quizRankingState: z.enum(['live', 'hidden', 'revealed']).default('live'),
  quizLeaderboard: leaderboardSchema.default([]),
  friendLeaderboard: z
    .array(
      z.object({ rank: z.number(), nickname: z.string(), count: z.number() }),
    )
    .optional(),
  title: z.string(),
  mode: z.enum(['active', 'quiet']),
  phase: z.enum(['progress', 'puzzle', 'ready', 'unlocked', 'quiet']),
  serverTime: z.string(),
  total: z.number().nullable(),
  target: z.number().nullable(),
  teams: z.array(
    z.object({ name: z.string(), completed: z.number(), score: z.number() }),
  ),
  fragments: z.array(
    z.object({
      id: z.uuid(),
      teamName: z.string(),
      body: z.string().nullable(),
      issued: z.boolean(),
    }),
  ),
  solution: z.string().nullable(),
  message: z.string().nullable(),
});
const award = z.object({
  nickname: z.string(),
  teamName: z.string(),
  eventTitle: z.string(),
  completedMissions: z.number(),
  badge: z.string(),
  issuedAt: z.string(),
});
const survey = z.object({
  madeFriend: z.boolean(),
  favorite: z.string(),
  improvement: z.string(),
});
const capsuleSchema = z.object({
  unlocked: z.boolean(),
  message: z.string().nullable(),
  expiresAt: z.string().nullable(),
  award: award.nullable(),
  survey: survey.nullable(),
});
export type FinaleSnapshot = z.infer<typeof finaleSchema>;
export type DisplaySnapshot = z.infer<typeof displaySchema>;
export type CapsuleSnapshot = z.infer<typeof capsuleSchema>;
export type CapsuleAward = z.infer<typeof award>;
export type FinaleCommand = {
  action: string;
  version: number;
  payload: Record<string, unknown>;
};
const errors: Record<string, string> = {
  FORBIDDEN:
    'Akunmu belum punya akses ke acara atau layar ini. Tanya panitia, ya.',
  CHECK_IN_REQUIRED:
    'Check-in dulu ke panitia supaya kenanganmu bisa dibuka, ya.',
  CHECK_IN_AND_TEAM_REQUIRED:
    'Check-in dan masuk kelompok dulu untuk dapat potongan pesan, ya.',
  VERSION_CONFLICT:
    'Ada data baru di sesi penutup. Muat ulang, lalu cek lagi sebelum menyimpan.',
  IDEMPOTENCY_CONFLICT:
    'Datanya sudah berubah. Buka lagi formulirnya, lalu coba lagi.',
  EVENT_CLOSED: 'Acara belum aktif atau sudah selesai disimpan oleh panitia.',
  GAME_PAUSED:
    'Lagi jeda dulu. Kita susun puzzlenya setelah permainan dilanjutkan, ya.',
  GAME_NOT_STARTED: 'Permainan belum mulai, jadi target Lentera belum ada.',
  PUZZLE_ALREADY_STARTED: 'Puzzle penutup sudah dimulai.',
  INVALID_PUZZLE:
    'Jumlah kelompok belum cocok dengan puzzlenya. Minta pengelola aplikasi mengeceknya, ya.',
  INVALID_PUZZLE_ORDER:
    'Masukkan semua potongan pesan, masing-masing satu kali, ya.',
  PUZZLE_NOT_SOLVED:
    'Urutannya belum pas. Coba diskusikan lagi bareng perwakilan kelompok, yuk.',
  FRAGMENTS_MISSING:
    'Masih ada potongan yang belum dibagikan. Kalau kelompoknya belum bisa ikut, panitia bisa pakai potongan cadangan.',
  FALLBACK_REASON_REQUIRED:
    'Kelompok belum selesai lima misi. Admin perlu tulis alasan memakai potongan cadangan, minimal 10 karakter.',
  UNLOCK_REASON_REQUIRED:
    'Puzzle belum selesai atau target Lentera belum tercapai. Kalau mau buka sekarang, tulis alasannya minimal 10 karakter.',
  SCORE_RECONCILIATION_REQUIRED:
    'Total Lentera belum cocok dengan nilai misi. Minta pengelola aplikasi mengecek riwayat nilainya sebelum membuka kapsul, ya.',
  FINALE_FINISHED:
    'Kapsul sudah dibuka, jadi pesan dan kartu yang sudah dibagikan tidak bisa diubah lagi.',
  CAPSULE_LOCKED: 'Pesan & Kartu Kenangan belum dibuka oleh panitia.',
  CAPSULE_EXPIRED: 'Waktu untuk membuka Pesan & Kartu Kenangan sudah habis.',
  VALIDATION_ERROR:
    'Cek lagi isianmu. Pastikan lengkap dan tidak terlalu panjang, ya.',
  INVALID_STATE: 'Tahap puzzlenya sudah berubah. Muat ulang dulu, ya.',
};
export function finaleError(message: string) {
  const code = Object.keys(errors).find((k) => message.includes(k));
  return new Error(
    code
      ? errors[code]
      : 'Sesi penutup belum bisa dimuat. Cek internetmu, lalu coba lagi.',
  );
}
export async function loadFinale(
  client: SupabaseClient,
  eventId: string,
  staff: boolean,
) {
  const { data, error } = await client.rpc('get_finale_snapshot', {
    p_event: eventId,
    p_staff: staff,
  });
  if (error) throw finaleError(error.message);
  return finaleSchema.parse(data);
}
export async function loadDisplay(client: SupabaseClient, eventId: string) {
  const { data, error } = await client.rpc('get_display_snapshot', {
    p_event: eventId,
  });
  if (error) throw finaleError(error.message);
  return displaySchema.parse(data);
}
export async function loadCapsule(client: SupabaseClient, eventId: string) {
  const { data, error } = await client.rpc('get_capsule_snapshot', {
    p_event: eventId,
  });
  if (error) throw finaleError(error.message);
  return capsuleSchema.parse(data);
}
export async function finaleCommand(
  client: SupabaseClient,
  eventId: string,
  input: FinaleCommand,
  requestId: string,
) {
  const { error } = await client.rpc('finale_command', {
    p_event: eventId,
    p_action: input.action,
    p_request: requestId,
    p_version: input.version,
    p_payload: input.payload,
  });
  if (error) throw finaleError(error.message);
}
