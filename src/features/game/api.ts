import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
const member = z.object({
  id: z.uuid(),
  nickname: z.string(),
  checkedIn: z.boolean(),
  hasAccount: z.boolean(),
});
const review = z.object({
  decision: z.enum(['approve', 'revise']),
  scores: z.record(z.string(), z.number()),
  note: z.string(),
  assisted: z.boolean(),
  createdAt: z.string(),
});
const submission = z.object({
  id: z.uuid(),
  revision: z.number(),
  answer: z.record(z.string(), z.unknown()),
  submittedAt: z.string(),
  reviews: z.array(review),
});
const assignment = z.object({
  id: z.uuid(),
  missionId: z.uuid(),
  teamId: z.uuid(),
  version: z.number(),
  attempts: z.number(),
  state: z.enum([
    'locked',
    'available',
    'in_progress',
    'submitted',
    'revision_requested',
    'completed',
    'expired',
  ]),
  opensAt: z.string().nullable(),
  closesAt: z.string().nullable(),
  pausedAt: z.string().nullable(),
  sessionEndedAt: z.string().nullable().optional(),
  location: z.string(),
  score: z.number().nullable(),
  submissions: z.array(submission),
});
const mission = z.object({
  id: z.uuid(),
  code: z.number(),
  activity: z.enum(['knowledge', 'bridge', 'care', 'trail']).nullish(),
  title: z.string(),
  instructions: z.string(),
  maxPoints: z.number(),
  rubric: z.array(
    z.object({ key: z.string(), label: z.string(), max: z.number() }),
  ),
});
const snapshot = z.object({
  eventTitle: z.string().optional(),
  sessions: z
    .array(
      z.object({
        missionId: z.uuid(),
        openedAt: z.string().nullable(),
        endedAt: z.string().nullable(),
      }),
    )
    .optional(),
  isAdmin: z.boolean(),
  serverTime: z.string(),
  gameVersion: z.number(),
  startedAt: z.string().nullable(),
  mode: z.enum(['active', 'quiet']),
  target: z.number().nullable(),
  total: z.number().nullable(),
  missions: z.array(mission),
  teams: z.array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      operatorId: z.uuid().nullable(),
      reviewerId: z.uuid().nullable(),
      canSubmit: z.boolean(),
      score: z.number().nullable(),
      members: z.array(member),
    }),
  ),
  assignments: z.array(assignment),
  tasks: z.array(
    z.object({
      id: z.uuid(),
      description: z.string(),
      assignmentId: z.uuid().nullable(),
    }),
  ),
  reviewers: z.array(z.object({ id: z.uuid(), email: z.string().nullable() })),
  ledger: z.array(
    z.object({
      id: z.uuid(),
      teamId: z.uuid(),
      assignmentId: z.uuid(),
      delta: z.number(),
      reason: z.string(),
      createdAt: z.string(),
    }),
  ),
});
export type GameSnapshot = z.infer<typeof snapshot>;
export type Assignment = z.infer<typeof assignment>;
export type Mission = z.infer<typeof mission>;
const legacyActivities = [
  'intro',
  'legacy_message',
  'knowledge',
  'bridge',
  'care',
] as const;
export const missionActivity = (mission: Mission) =>
  mission.activity ?? legacyActivities[mission.code - 1];
export type GameTeam = GameSnapshot['teams'][number];
export type Submission = z.infer<typeof submission>;
export const states: Record<Assignment['state'], string> = {
  locked: 'Terkunci',
  available: 'Siap dimulai',
  in_progress: 'Sedang dikerjakan',
  submitted: 'Menunggu dicek',
  revision_requested: 'Perlu diperbaiki',
  completed: 'Selesai',
  expired: 'Waktunya habis',
};
const errors: Record<string, string> = {
  SESSION_RECOVERY_CLOSED:
    'Penutup atau pengumuman hasil akhir sudah dimulai. Sesi tidak bisa dibuka kembali.',
  SESSION_NOT_ENDED:
    'Sesi ini belum diakhiri. Gunakan pengaturan waktu sesi yang sedang berjalan.',
  LATER_SESSION_STARTED:
    'Sesi berikutnya sudah dimulai. Sesi lama tidak bisa dibuka kembali agar urutan acara tetap aman.',
  PREVIOUS_SESSION_REQUIRED:
    'Akhiri sesi sebelumnya untuk seluruh acara terlebih dahulu. Kelompok yang selesai lebih cepat bisa bermain kuis.',
  GLOBAL_SESSION_REQUIRED:
    'Sesi berlaku untuk seluruh kelompok di acara ini. Gunakan Akhiri sesi di panel sesi acara.',
  TRAIL_ROUTE_REQUIRED:
    'Simpan pos utama di Pengaturan → Pos Misi 5 sebelum membuka sesi.',
  TRAIL_RETURN_REQUIRED:
    'Kumpulkan empat pesan dan kembali ke majlis untuk membuka puzzle.',
  SESSION_REVIEW_CLOSED:
    'Sesi sudah diakhiri. Jawaban masih bisa disetujui, tetapi revisi tidak bisa diminta lagi.',
  SESSION_ENDED:
    'Sesi ini sudah diakhiri. Pilih tab misi berikutnya untuk memulai sesi baru.',
  PREVIOUS_MISSION_REQUIRED:
    'Selesaikan dan setujui misi sebelumnya untuk kelompok ini dulu, ya.',
  NO_READY_GROUPS:
    'Belum ada kelompok yang siap dibuka. Cek misi sebelumnya atau sesi yang masih berjalan.',
  TEAM_BUSY:
    'Kelompok ini masih punya sesi lain yang berjalan. Akhiri sesi itu dulu.',
  FORBIDDEN: 'Akunmu belum bisa membuka misi acara ini. Tanya panitia, ya.',
  OPERATOR_REQUIRED:
    'Jawaban hanya bisa dikirim anggota yang dipilih panitia. Minta panitia pilih pengirim jawaban kelompokmu, ya.',
  CHECK_IN_AND_TEAM_REQUIRED:
    'Check-in dan masuk kelompok dulu, ya. Panitia bisa bantu.',
  VERSION_CONFLICT:
    'Ada data baru. Muat ulang, buka lagi formulirnya, lalu cek sebelum menyimpan.',
  IDEMPOTENCY_CONFLICT:
    'Datanya sudah berubah. Tutup dan buka lagi formulirnya, lalu coba lagi.',
  EVENT_CLOSED: 'Acara sedang tidak aktif, jadi datanya belum bisa diubah.',
  GAME_PAUSED: 'Permainan lagi dijeda. Tunggu panitia melanjutkan, ya.',
  MISSION_NOT_OPEN: 'Misi belum dibuka oleh panitia.',
  MISSION_EXPIRED:
    'Waktu misi sudah habis, jadi jawaban belum masuk. Minta bantuan panitia, ya.',
  INVALID_STATE: 'Status misi sudah berubah. Muat ulang dulu, ya.',
  INVALID_SCORE:
    'Isi semua bagian penilaian dengan angka bulat, sesuai batas yang tertulis.',
  OBSERVATION_REQUIRED:
    'Centang bahwa kamu sudah cek kegiatannya sebelum menyetujui.',
  REASON_REQUIRED: 'Tulis catatan atau alasan, minimal 3 karakter.',
  VALIDATION_ERROR:
    'Cek lagi jawabannya. Pastikan sudah lengkap dan tidak terlalu panjang.',
  ASSISTANCE_REQUIRED:
    'Sudah tiga kali mencoba. Sekarang minta bantuan panitia, ya. Poinmu tidak dikurangi.',
  TASK_TAKEN:
    'Tugas sudah diambil kelompok lain. Muat ulang dan pilih tugas lain.',
  TASK_REQUIRED: 'Pilih dan ambil tugas dulu sebelum kirim hasilnya.',
  TASK_ALREADY_CLAIMED: 'Kelompokmu sudah mengambil tugas di misi ini.',
  OPERATOR_NOT_ELIGIBLE:
    'Pilih pengirim jawaban dari anggota yang sudah check-in dan bisa membuka tiketnya di aplikasi.',
  PREPARE_REQUIRED: 'Siapkan lima misi, lalu mulai permainannya dulu, ya.',
  NO_ACTIVE_TEAMS: 'Belum ada kelompok yang punya anggota aktif.',
  GAME_ALREADY_STARTED: 'Permainan sudah mulai. Targetnya sudah ditetapkan.',
  GAME_ROSTER_LOCKED:
    'Permainan sudah mulai, jadi kelompok baru belum bisa ditambahkan.',
};
export async function loadGame(
  client: SupabaseClient,
  eventId: string,
  staff: boolean,
) {
  const { data, error } = await client.rpc('get_game_snapshot', {
    p_event: eventId,
    p_staff: staff,
  });
  if (error) throw gameError(error.message);
  return snapshot.parse(data);
}
export function gameError(message: string) {
  const code = Object.keys(errors).find((k) => message.includes(k));
  return new Error(
    code
      ? errors[code]
      : 'Misi belum bisa dimuat. Cek internetmu, lalu coba lagi.',
  );
}
type GameAction<A extends string, P> = {
  action: A;
  version: number;
  payload: P;
};
export type Command =
  | GameAction<'prepare' | 'launch', Record<string, never>>
  | GameAction<'mode', { mode: 'active' | 'quiet'; note: string }>
  | GameAction<'care_task', { description: string }>
  | GameAction<
      'operator' | 'reviewer',
      {
        teamId: string;
        participantId?: string | null;
        userId?: string | null;
        note: string;
      }
    >
  | GameAction<
      'open_session' | 'resume_session',
      {
        missionId: string;
        teamId?: null;
        minutes: number;
        location?: string;
        note: string;
      }
    >
  | GameAction<
      'finish_session',
      { missionId: string; teamId?: null; note: string }
    >
  | GameAction<
      'open' | 'reopen' | 'close',
      { assignmentId: string; minutes: number; location: string; note: string }
    >
  | GameAction<'start', { assignmentId: string }>
  | GameAction<'claim', { assignmentId: string; taskId: string }>
  | GameAction<
      'submit',
      { assignmentId: string; answer: Record<string, unknown> }
    >
  | GameAction<
      'review',
      {
        assignmentId: string;
        submissionId: string;
        decision: 'approve' | 'revise';
        scores: Record<string, number>;
        note: string;
        observed: boolean;
        assisted: boolean;
      }
    >
  | GameAction<
      'correct',
      { assignmentId: string; score: number; note: string }
    >;
export async function command(
  client: SupabaseClient,
  eventId: string,
  input: Command,
  requestId: string,
) {
  const { error } = await client.rpc('game_command', {
    p_event: eventId,
    p_action: input.action,
    p_request: requestId,
    p_version: input.version,
    p_payload: input.payload,
  });
  if (error) throw gameError(error.message);
}
