import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';

const theme = z.object({
  id: z.uuid(),
  title: z.string(),
  description: z.string(),
  published: z.boolean(),
  version: z.number(),
});
const question = z.object({
  id: z.uuid(),
  themeId: z.uuid(),
  prompt: z.string(),
  options: z
    .array(z.string())
    .refine((value) => value.length === 0 || value.length === 4),
  published: z.boolean(),
  version: z.number(),
  hasAnswers: z.boolean().nullable(),
  correctIndex: z.number().int().min(0).max(3).nullable(),
  explanation: z.string().nullable(),
  source: z.string().nullable(),
  answer: z
    .object({
      selectedIndex: z.number(),
      correct: z.boolean().nullable(),
      points: z.number().nullable(),
    })
    .nullable(),
  attempt: z
    .object({
      startedAt: z.string(),
      expiresAt: z.string(),
      expired: z.boolean(),
    })
    .nullable()
    .default(null),
});
export const quizSchema = z.object({
  canPlay: z.boolean(),
  blockReason: z.string().nullable().default(null),
  serverTime: z.string(),
  clockOffset: z.number().default(0),
  rankingState: z.enum(['live', 'hidden', 'revealed']),
  rankingVersion: z.number(),
  score: z.number(),
  reviewOpen: z.boolean().default(false),
  themes: z.array(theme),
  questions: z.array(question),
});
export const leaderboardSchema = z
  .array(
    z.object({
      rank: z.number(),
      nickname: z.string(),
      score: z.number(),
      correct: z.number(),
    }),
  )
  .max(10);
export type QuizSnapshot = z.infer<typeof quizSchema>;
export type QuizTheme = z.infer<typeof theme>;
export type QuizQuestion = z.infer<typeof question>;
export const quizQuestionSchema = question;
export type QuizEdit = {
  action: 'theme' | 'question';
  id: string | null;
  version: number;
  payload: Record<string, unknown>;
};

const errors: Record<string, string> = {
  RATE_LIMITED: 'Batas percobaan sementara tercapai. Coba lagi nanti, ya.',
  EVENT_CLOSED:
    'Acara sudah usai. Kuis, foto, dan tantangan sudah ditutup. Terima kasih sudah ikut mabit!',
  CHECK_IN_REQUIRED:
    'Check-in dulu ke panitia, ya. Setelah itu, kuis, foto, dan tantangan bisa dibuka.',
  THEME_FIXED:
    'Pakai salah satu dari lima tema acara yang sudah ada. Nama tema tetap, ya.',
  SOURCE_REQUIRED:
    'Tambahkan rujukan ayat, hadis sahih, atau sirah beserta link sumbernya sebelum soal ditampilkan.',
  CONTENT_REVIEW_REQUIRED:
    'Cek kesesuaian tema dan rujukannya, lalu centang kedua konfirmasi sebelum menerbitkan soal.',
  FORBIDDEN:
    'Akunmu belum bisa mengelola kuis ini. Minta bantuan admin acara, ya.',
  REGISTRATION_REQUIRED:
    'Daftar atau buka tiketmu dulu supaya bisa ikut kuis, ya.',
  QUIZ_CLOSED:
    'Acara sudah selesai atau belum dibuka. Jawaban baru belum bisa dikirim.',
  QUESTION_UNAVAILABLE:
    'Soal ini sudah disembunyikan atau belum dibuka. Muat ulang untuk pilih soal lain, ya.',
  ALREADY_ANSWERED:
    'Jawaban pertamamu sudah tersimpan dan tidak bisa diganti. Muat ulang untuk lihat hasilnya.',
  QUESTION_FROZEN:
    'Soal ini sudah dibuka atau dijawab peserta. Kamu bisa menyembunyikannya, lalu buat soal baru kalau perlu perbaikan.',
  VERSION_CONFLICT:
    'Soalnya sudah diubah panitia lain. Muat ulang, lalu buka lagi sebelum menyimpan.',
  VALIDATION_ERROR:
    'Cek isi soalnya, ya. Isi empat pilihan yang berbeda, satu jawaban benar, dan pembahasannya.',
  QUIZ_BLOCKED_MISSIONS:
    'Kelompokmu masih menjalankan misi. Tunggu panitia menyetujui hasilnya atau mengakhiri sesi.',
  QUIZ_BLOCKED_QUIET:
    'Lagi jeda dulu. Kuis bisa dilanjutkan setelah panitia membuka permainan lagi.',
  QUIZ_BLOCKED_CLOSED:
    'Acara sudah selesai atau belum dibuka. Kuis belum bisa dikerjakan.',
  QUIZ_BLOCKED_FINAL: 'Kuis sudah selesai. Peringkat akhir sudah diumumkan.',
  QUIZ_FINAL: 'Peringkat akhir sudah diumumkan dan skornya sudah dikunci.',
  QUIZ_ATTEMPT_ACTIVE:
    'Masih ada satu soal yang berjalan. Selesaikan soal itu dulu, ya.',
  QUIZ_START_REQUIRED:
    'Tekan Mulai soal dulu. Waktu 10 detik dimulai saat soal dibuka.',
  QUIZ_TIME_UP:
    'Waktu 10 detik sudah habis. Soal ini mendapat 0 poin dan tidak bisa diulang.',
};
export function quizError(message: string) {
  const key = Object.keys(errors).find((k) => message.includes(k));
  return new Error(
    key
      ? errors[key]
      : 'Kuis belum bisa dimuat. Cek internetmu, lalu coba lagi, ya.',
  );
}
export async function loadQuiz(
  client: SupabaseClient,
  eventId: string,
  staff = false,
) {
  const began = performance.now();
  const { data, error } = await client.rpc('get_quiz_snapshot', {
    p_event: eventId,
    p_staff: staff,
  });
  if (error) throw quizError(error.message);
  const result = quizSchema.parse(data);
  return {
    ...result,
    clockOffset:
      Date.parse(result.serverTime) +
      (performance.now() - began) / 2 -
      Date.now(),
  };
}
export async function startQuiz(
  client: SupabaseClient,
  eventId: string,
  questionId: string,
) {
  const began = performance.now();
  const { data, error } = await client.rpc('start_quiz_question', {
    p_event: eventId,
    p_question: questionId,
  });
  if (error) throw quizError(error.message);
  const result = quizSchema.parse(data);
  return {
    ...result,
    clockOffset:
      Date.parse(result.serverTime) +
      (performance.now() - began) / 2 -
      Date.now(),
  };
}
export async function setQuizRanking(
  client: SupabaseClient,
  eventId: string,
  action: 'hide' | 'reveal',
  version: number,
) {
  const { error } = await client.rpc('set_quiz_ranking', {
    p_event: eventId,
    p_action: action,
    p_version: version,
  });
  if (error) throw quizError(error.message);
}
export async function answerQuiz(
  client: SupabaseClient,
  eventId: string,
  questionId: string,
  selected: number,
) {
  const { error } = await client.rpc('answer_quiz', {
    p_event: eventId,
    p_question: questionId,
    p_selected: selected,
  });
  if (error) throw quizError(error.message);
}
export async function manageQuiz(
  client: SupabaseClient,
  eventId: string,
  edit: QuizEdit,
) {
  const { error } = await client.rpc('manage_quiz', {
    p_event: eventId,
    p_action: edit.action,
    p_id: edit.id,
    p_version: edit.version,
    p_payload: edit.payload,
  });
  if (error) throw quizError(error.message);
}
