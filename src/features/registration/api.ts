import { z } from 'zod';
import {
  NOTICE_VERSION,
  type RegistrationData,
} from '../../../shared/registration';
import { requireSession, supabase } from '../../lib/supabase';
import type { SupabaseClient } from '@supabase/supabase-js';
import { agendaItems } from './agendaData';

const eventSchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  title: z.string(),
  description: z.string(),
  location: z.string(),
  starts_at: z.string().nullable(),
  ends_at: z.string().nullable(),
  capacity: z.number(),
  registration_open: z.boolean(),
  status: z.enum(['draft', 'live', 'finished', 'archived']).optional(),
  clockOffset: z.number().optional(),
  agenda: agendaItems.nullish(),
});
export type MabitEvent = z.infer<typeof eventSchema>;
const resultSchema = z.object({
  participantId: z.uuid(),
  ticketToken: z.string().optional(),
  recoveryCode: z.string().optional(),
  tokensRequireReissue: z.boolean().optional(),
});
export type RegistrationResult = z.infer<typeof resultSchema>;
const messages: Record<string, string> = {
  CAPACITY_FULL:
    'Wah, tempatnya sudah penuh. Tanya panitia kalau mau info lebih lanjut, ya.',
  REGISTRATION_UNAVAILABLE:
    'Pendaftaran di acara ini belum berhasil. Kalau sudah pernah daftar di acara yang sama, buka tiket pakai kode peserta. Riwayat di acara lain tidak menghalangi pendaftaran.',
  RATE_LIMITED:
    'Terlalu banyak percobaan. Coba lagi nanti atau hubungi panitia.',
  RECOVERY_FAILED:
    'Kode ini tidak cocok atau sudah diganti. Cek lagi kode di tiket terbarumu. Kode panjang yang lama juga bisa kalau belum diganti. Masih kesulitan? Tanya panitia, ya.',
  FORBIDDEN:
    'Tiketmu belum bisa dibuka di sini. Masukkan kode peserta atau minta bantuan panitia.',
  UNAUTHORIZED: 'Kamu perlu masuk lagi. Muat ulang dulu, ya.',
  IDEMPOTENCY_CONFLICT:
    'Datanya sudah berubah. Muat ulang halaman, lalu coba lagi.',
};
export async function loadEvent(slug: string, staff?: SupabaseClient | null) {
  const client = staff || supabase;
  if (!client) return null;
  const { data, error } = await client.rpc(
    staff ? 'get_staff_event' : 'get_public_event',
    {
      p_slug: slug,
    },
  );
  if (error) throw new Error('Info acara belum bisa dimuat. Coba lagi, ya.');
  return data
    ? eventSchema.parse({
        ...data,
        clockOffset: Date.parse(data.server_time) - Date.now(),
      })
    : null;
}
export async function loadHomeEventSlug() {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('get_home_event_slug');
  if (error) throw new Error('Info acara belum bisa dimuat. Coba lagi, ya.');
  return z.string().nullable().parse(data);
}
async function invoke(body: Record<string, unknown>) {
  const client = await requireSession();
  const { data, error } = await client.functions.invoke('registration', {
    body,
  });
  if (error) {
    let code = '';
    try {
      code = (await error.context?.json())?.code;
    } catch {
      /* network or non-JSON response */
    }
    if (code === 'REGISTRATION_UNAVAILABLE' && body.operation === 'register') {
      const { data: event } = await client
        .from('events')
        .select('status,registration_open,ends_at')
        .eq('id', body.eventId)
        .maybeSingle();
      if (
        event?.status === 'finished' ||
        event?.status === 'archived' ||
        (event?.ends_at && Date.parse(event.ends_at) <= Date.now())
      )
        throw new Error('Acara sudah usai. Pendaftaran sudah ditutup.');
      if (event && !event.registration_open)
        throw new Error('Pendaftaran acara ini sedang ditutup panitia.');
      // Only recover the participant bound to this session in this event.
      // A matching phone in another browser never grants access to a ticket.
      if (event?.status === 'live' && event.registration_open) {
        const own = await myParticipant(String(body.eventId));
        if (own)
          return resultSchema.parse({
            participantId: own.id,
            tokensRequireReissue: true,
          });
      }
    }
    throw new Error(
      messages[code] ??
        'Pendaftaran belum berhasil. Cek internetmu, lalu coba lagi. Tunggu pesan berhasil untuk memastikan datamu tersimpan.',
    );
  }
  return resultSchema.parse(data);
}
export async function register(
  eventId: string,
  requestId: string,
  form: RegistrationData,
) {
  const result = await invoke({
    operation: 'register',
    eventId,
    requestId,
    form,
    privacyNoticeVersion: NOTICE_VERSION,
  });
  return result.tokensRequireReissue ? reissue(result.participantId) : result;
}
export const reissue = (participantId: string) =>
  invoke({ operation: 'reissue', participantId });
export const recover = (recoveryCode: string, eventId: string) =>
  invoke({ operation: 'recover', recoveryCode: recoveryCode.trim(), eventId });
export async function myParticipant(eventId: string) {
  if (!supabase) return null;
  const { data: session } = await supabase.auth.getSession();
  if (!session.session) return null;
  const { data, error } = await supabase
    .from('participants')
    .select('id,nickname,status,checked_in_at')
    .eq('event_id', eventId)
    .maybeSingle();
  if (error) throw new Error('Tiket belum bisa dimuat. Coba lagi, ya.');
  if (!data) return null;
  const { data: team, error: teamError } = await supabase.rpc('get_my_team', {
    p_event: eventId,
  });
  if (teamError) throw new Error('Kelompok belum bisa dimuat. Coba lagi, ya.');
  return {
    ...data,
    authUserId: session.session.user.id,
    team: team as { companionName: string; label: string } | null,
  } as {
    id: string;
    nickname: string;
    status: string;
    checked_in_at?: string | null;
    authUserId?: string;
    team: { companionName: string; label: string } | null;
  };
}
