import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
const url = import.meta.env.VITE_SUPABASE_URL,
  key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
// Keep committee sign-in independent of anonymous participant credentials.
export const staffClient =
  url && key
    ? createClient(url, key, {
        auth: { storageKey: 'jejak-sahabat-staff-auth' },
      })
    : null;

export async function changeStaffPassword(
  userId: string,
  currentPassword: string,
  password: string,
) {
  if (!staffClient || !url || !key) throw Error('Aplikasi belum terhubung.');
  const {
    data: { session },
  } = await staffClient.auth.getSession();
  const user = session?.user;
  if (!user || user.id !== userId || user.is_anonymous)
    throw Error('Masuk kembali ke akun panitia, ya.');
  const identifier = user.email
    ? { email: user.email }
    : user.phone
      ? { phone: user.phone }
      : null;
  if (!identifier) throw Error('Akun ini belum punya email atau nomor HP.');

  // Update only the short-lived session verified with the current password.
  const verifier = createClient(url, key, {
    auth: {
      storageKey: 'jejak-sahabat-password-verification',
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  let adopted = false;
  try {
    const { data, error } = await verifier.auth.signInWithPassword({
      ...identifier,
      password: currentPassword,
    });
    if (error?.code === 'invalid_credentials')
      throw Error('Kata sandi saat ini belum cocok.');
    if (error || !data.session || data.user?.id !== userId)
      throw Error('Kata sandi saat ini belum bisa diperiksa. Coba lagi, ya.');
    const update = await verifier.auth.updateUser({
      current_password: currentPassword,
      password,
    });
    if (update.error?.code === 'weak_password')
      throw Error('Pilih kata sandi baru yang lebih kuat, ya.');
    if (update.error?.code === 'same_password')
      throw Error('Pilih kata sandi yang berbeda dari kata sandi saat ini.');
    if (update.error)
      throw Error('Kata sandi belum bisa diubah. Coba lagi, ya.');

    try {
      const active = await staffClient.auth.getSession();
      if (active.data.session?.user.id === userId) {
        const renewed = await staffClient.auth.setSession({
          access_token: data.session.access_token,
          refresh_token: data.session.refresh_token,
        });
        adopted = !renewed.error;
      }
    } catch {
      // The password changed successfully even if this tab cannot renew its session.
    }
    return adopted;
  } finally {
    if (!adopted)
      await verifier.auth.signOut({ scope: 'local' }).catch(() => {});
  }
}
export const companionNames = [
  'Abu Bakar Ash-Shiddiq',
  'Umar bin Khattab',
  'Utsman bin Affan',
  'Ali bin Abi Thalib',
  'Bilal bin Rabah',
  'Salman Al-Farisi',
] as const;
const participantSchema = z.object({
  id: z.uuid(),
  fullName: z.string(),
  nickname: z.string(),
  phone: z.string(),
  origin: z.string(),
  branchName: z.string().nullish(),
  status: z.enum(['registered', 'checked_in', 'inactive']),
  checkedInAt: z.string().nullable(),
  createdAt: z.string(),
  isStudying: z.boolean(),
  studyMajor: z.string().nullable(),
  institution: z.string().nullable(),
  isWorking: z.boolean(),
  occupation: z.string().nullable(),
  teamId: z.uuid().nullable(),
});
const teamSchema = z.object({
  id: z.uuid(),
  companionName: z.string(),
  label: z.string(),
  capacity: z.number(),
  count: z.number(),
});
const dashboardSchema = z.object({
  stats: z
    .object({ total: z.number(), checked: z.number(), unassigned: z.number() })
    .optional(),
  filteredTotal: z.number().optional(),
  branchOptions: z.array(z.string()).optional(),
  rosterVersion: z.number(),
  participants: z.array(participantSchema),
  teams: z.array(teamSchema),
});
const checkInSchema = z.object({
  participantId: z.uuid(),
  fullName: z.string(),
  nickname: z.string(),
  status: z.string(),
  checkedInAt: z.string().nullable(),
  teamName: z.string().nullable(),
  alreadyCheckedIn: z.boolean(),
});
export type Participant = z.infer<typeof participantSchema>;
export type Team = z.infer<typeof teamSchema>;
export type Dashboard = z.infer<typeof dashboardSchema>;
export type CheckInResult = z.infer<typeof checkInSchema>;
export const teamName = (t: Pick<Team, 'companionName' | 'label'>) =>
  t.companionName + (t.label ? ` · ${t.label}` : '');
const messages: Record<string, string> = {
  FORBIDDEN:
    'Akunmu belum punya akses panitia di acara ini. Hubungi penanggung jawab acara, ya.',
  UNAUTHORIZED: 'Kamu perlu masuk lagi ke akun panitia.',
  EVENT_CLOSED: 'Acara sedang tidak aktif, jadi datanya belum bisa diubah.',
  VERSION_CONFLICT:
    'Ada perubahan peserta atau kelompok. Tutup jendela ini, muat ulang, lalu cek lagi sebelum menyimpan.',
  TEAM_FULL: 'Kelompok tujuan sudah penuh. Pilih kelompok lain.',
  CAPACITY_FULL:
    'Kapasitas acara sudah penuh. Cek kapasitas sebelum mengaktifkan peserta ini.',
  GAME_ROSTER_LOCKED:
    'Permainan sudah mulai. Tempatkan peserta di salah satu kelompok yang masih punya tempat.',
  INSUFFICIENT_CAPACITY:
    'Tempat yang tersisa belum cukup untuk membagi semua peserta. Cek kapasitas kelompok sebelum mencoba lagi.',
  TEAMS_EXIST:
    'Panitia lain sudah membuat kelompok awal. Muat ulang untuk melihatnya.',
  DUPLICATE_TEAM:
    'Nama dan penanda kelompok ini sudah dipakai. Coba penanda lain, ya.',
  TEAM_LIMIT: 'Maksimal 20 kelompok per acara.',
  TEAM_NOT_FOUND: 'Kelompoknya tidak ada di acara ini. Coba muat ulang, ya.',
  PARTICIPANT_NOT_FOUND:
    'Peserta ini belum ada di daftar acara atau sudah tidak aktif. Coba cek lagi, ya.',
  PARTICIPANT_INACTIVE:
    'Peserta ini tidak aktif. Hubungi penanggung jawab acara.',
  INVALID_TICKET:
    'Tiket atau kode ini tidak cocok. Pastikan pakai tiket terbaru untuk acara ini dan masa berlakunya belum habis.',
  RATE_LIMITED:
    'Terlalu banyak scan dalam waktu singkat. Tunggu sebentar, lalu coba lagi.',
  REASON_REQUIRED: 'Isi alasan perubahan antara 3–300 karakter.',
};
export function staffError(message: string) {
  const code = Object.keys(messages).find((k) => message.includes(k));
  return new Error(
    code
      ? messages[code]
      : 'Belum berhasil. Cek internetmu, muat ulang, lalu coba lagi.',
  );
}
export async function loadDashboard(
  eventId: string,
  options?: {
    page: number;
    search: string;
    status: string;
    team: string;
    branch: string | null;
    members: boolean;
  },
) {
  if (!staffClient)
    throw new Error('Aplikasi belum terhubung. Minta bantuan panitia, ya.');
  const { data, error } = await staffClient.rpc(
    options ? 'get_staff_dashboard_page' : 'get_staff_dashboard',
    {
      p_event: eventId,
      ...(options
        ? {
            p_page: options.page,
            p_search: options.search,
            p_status: options.status,
            p_team: options.team,
            p_members: options.members,
            p_branch: options.branch,
          }
        : {}),
    },
  );
  if (error) throw staffError(error.message);
  return dashboardSchema.parse(data);
}
export async function manageTeams(
  eventId: string,
  version: number,
  action: 'initialize' | 'create' | 'assign' | 'auto',
  payload: Record<string, unknown>,
) {
  if (!staffClient)
    throw new Error('Aplikasi belum terhubung. Minta bantuan panitia, ya.');
  const { error } = await staffClient.rpc('manage_teams', {
    p_event: eventId,
    p_action: action,
    p_version: version,
    p_payload: payload,
  });
  if (error)
    throw staffError(error.code === '23505' ? 'DUPLICATE_TEAM' : error.message);
}
export async function deactivateParticipant(
  eventId: string,
  participantId: string,
) {
  if (!staffClient)
    throw new Error('Aplikasi belum terhubung. Minta bantuan panitia, ya.');
  const { error } = await staffClient.rpc('deactivate_participant', {
    p_event: eventId,
    p_participant: participantId,
  });
  if (error) throw staffError(error.message);
}
export async function reactivateParticipant(
  eventId: string,
  participantId: string,
) {
  if (!staffClient)
    throw new Error('Aplikasi belum terhubung. Minta bantuan panitia, ya.');
  const { error } = await staffClient.rpc('reactivate_participant', {
    p_event: eventId,
    p_participant: participantId,
  });
  if (error) throw staffError(error.message);
}
export async function checkIn(
  eventId: string,
  ticket: string,
  confirm: boolean,
) {
  if (!staffClient)
    throw new Error('Aplikasi belum terhubung. Minta bantuan panitia, ya.');
  const { data, error } = await staffClient.functions.invoke('check-in', {
    body: { eventId, ticket, confirm },
  });
  if (error) {
    let code = '';
    try {
      code = (await error.context?.json())?.code;
    } catch {
      /* No private provider details in UI. */
    }
    throw staffError(code);
  }
  return checkInSchema.parse(data);
}
