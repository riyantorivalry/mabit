import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';
import { quizError, quizQuestionSchema } from './api';
const schema = z.object({
  serverTime: z.string(),
  reviewOpen: z.boolean(),
  blockReason: z.string().nullable(),
  quizzes: z.array(
    z.object({
      id: z.uuid(),
      title: z.string(),
      note: z.string(),
      themeId: z.uuid(),
      state: z.enum(['draft', 'open', 'closed']),
      version: z.number(),
      openedAt: z.string().nullable(),
      questionCount: z.number(),
      completed: z.number(),
      score: z.number(),
      canPlay: z.boolean(),
      questions: z.array(quizQuestionSchema),
      results: z.array(
        z.object({
          participantId: z.uuid(),
          nickname: z.string(),
          completed: z.number(),
          answered: z.number(),
          score: z.number(),
        }),
      ),
    }),
  ),
});
export type RequiredData = z.infer<typeof schema> & { clockOffset: number };
export type RequiredSession = RequiredData['quizzes'][number];
const messages: Record<string, string> = {
  ASSESSMENT_CLOSED:
    'Sesi kuis wajib ini belum dibuka atau sudah ditutup panitia.',
  INSUFFICIENT_QUESTIONS:
    'Jumlah soal melebihi bank soal yang ditampilkan pada tema ini. Kurangi jumlahnya atau tambah soal dulu.',
};
function failure(message: string) {
  const key = Object.keys(messages).find((k) => message.includes(k));
  return key ? Error(messages[key]) : quizError(message);
}
function parse(data: unknown, began: number): RequiredData {
  const value = schema.parse(data);
  return {
    ...value,
    clockOffset:
      Date.parse(value.serverTime) +
      (performance.now() - began) / 2 -
      Date.now(),
  };
}
export async function loadRequired(
  client: SupabaseClient,
  eventId: string,
  staff = false,
) {
  const began = performance.now();
  const { data, error } = await client.rpc('get_required_quiz_snapshot', {
    p_event: eventId,
    p_staff: staff,
  });
  if (error) throw failure(error.message);
  return parse(data, began);
}
export async function playRequired(
  client: SupabaseClient,
  eventId: string,
  quizId: string,
  itemId: string,
  action: 'start' | 'answer',
  selected: number | null = null,
) {
  const began = performance.now();
  const { data, error } = await client.rpc('play_required_quiz', {
    p_event: eventId,
    p_quiz: quizId,
    p_item: itemId,
    p_action: action,
    p_selected: selected,
  });
  if (error) throw failure(error.message);
  return parse(data, began);
}
export async function manageRequired(
  client: SupabaseClient,
  eventId: string,
  action: 'create' | 'open' | 'close',
  id: string | null,
  version: number,
  payload: Record<string, unknown> = {},
) {
  const { error } = await client.rpc('manage_required_quiz', {
    p_event: eventId,
    p_action: action,
    p_id: id,
    p_version: version,
    p_payload: payload,
  });
  if (error) throw failure(error.message);
}
