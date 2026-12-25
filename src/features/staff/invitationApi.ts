import { z } from 'zod';
import { invitationRoles } from '../../../shared/staff-invitation';
import { staffClient } from './api';

const role = z.enum(invitationRoles);
export const invitationRows = z.array(
  z.object({
    id: z.uuid(),
    nickname: z.string(),
    phone: z.string(),
    role,
    status: z.enum(['pending', 'accepted', 'expired', 'revoked']),
    expiresAt: z.string(),
  }),
);
export const issuedInvitation = z.object({
  id: z.uuid(),
  token: z.string(),
  phone: z.string(),
});
export const invitationPreview = z.object({
  nickname: z.string(),
  role,
  title: z.string(),
  slug: z.string(),
  phoneHint: z.string(),
  existing: z.boolean(),
  expiresAt: z.string(),
});
export const acceptedInvitation = z.object({
  phone: z.string(),
  role,
  slug: z.string(),
});

const messages: Record<string, string> = {
  STAFF_SESSION_REQUIRED:
    'Sesi panitia sudah berakhir. Keluar lalu masuk lagi untuk membuat undangan.',
  FORBIDDEN: 'Hanya admin acara yang bisa mengelola undangan.',
  EVENT_UNAVAILABLE: 'Undangan sudah tidak tersedia untuk acara ini.',
  INVITATION_UNAVAILABLE:
    'Undangan ini sudah dipakai, dibatalkan, atau kedaluwarsa. Kalau sudah punya akun, masuk lewat Ruang Panitia.',
  INVALID_PHONE: 'Cek lagi nomor HP-nya, ya.',
  INVALID_PASSWORD:
    'Kata sandi belum cocok. Coba pakai kata sandi akun panitiamu.',
  PASSWORD_LENGTH:
    'Pakai minimal 10 karakter dan maksimal 72 byte untuk kata sandi baru.',
  WEAK_PASSWORD: 'Pilih kata sandi yang lebih kuat, ya.',
  ACCOUNT_EXISTS:
    'Nomor ini sudah punya akun. Muat ulang undangan, lalu pakai kata sandi akunmu.',
  RATE_LIMITED: 'Terlalu banyak percobaan. Tunggu sebentar, lalu coba lagi.',
};

export async function invokeInvitation<T>(
  schema: z.ZodType<T>,
  body: Record<string, unknown>,
) {
  if (!staffClient)
    throw Error('Aplikasi belum terhubung. Coba lagi nanti, ya.');
  let headers: Record<string, string> | undefined;
  if (body.action === 'issue') {
    const { data } = await staffClient.auth.getSession();
    if (!data.session || data.session.user.is_anonymous)
      throw Error(messages.STAFF_SESSION_REQUIRED);
    headers = { Authorization: `Bearer ${data.session.access_token}` };
  }
  const { data, error } = await staffClient.functions.invoke(
    'staff-invitation',
    { body, headers },
  );
  if (error) {
    let code = '';
    try {
      code = (await error.context?.json())?.code ?? '';
    } catch {}
    throw Error(
      messages[code] ?? 'Undangan belum bisa diproses. Coba lagi, ya.',
    );
  }
  return schema.parse(data);
}
