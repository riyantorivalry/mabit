import { z } from 'zod';
import { parsePhoneNumberFromString } from 'libphonenumber-js';

export const NOTICE_VERSION = '2026-11-14';
const text = (min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min, `Isi minimal ${min} karakter.`)
    .max(max, `Maksimal ${max} karakter.`)
    .refine(
      (v) => !/[\u0000-\u001f\u007f]/.test(v),
      'Pakai huruf, angka, atau tanda baca biasa, ya.',
    );
export const registrationSchema = z
  .object({
    fullName: text(2, 120),
    nickname: text(2, 40),
    origin: text(2, 120),
    phone: z
      .string()
      .trim()
      .transform((value, ctx) => {
        const phone = parsePhoneNumberFromString(value, 'ID');
        if (!phone?.isValid()) {
          ctx.addIssue({
            code: 'custom',
            message: 'Cek lagi nomor HP-nya, misalnya 081234567890.',
          });
          return z.NEVER;
        }
        return phone.number;
      }),
    isStudying: z.boolean(),
    studyMajor: z.string().nullable().optional(),
    institution: z.string().nullable().optional(),
    isWorking: z.boolean(),
    occupation: z.string().nullable().optional(),
    privacyAccepted: z.literal(true, {
      error: 'Centang persetujuan penggunaan data dulu, ya.',
    }),
    photoConsent: z.boolean(),
  })
  .superRefine((data, ctx) => {
    for (const [enabled, key, max] of [
      [data.isStudying, 'studyMajor', 120],
      [data.isStudying, 'institution', 160],
      [data.isWorking, 'occupation', 160],
    ] as const) {
      if (enabled) {
        const result = text(1, max).safeParse(data[key]);
        if (!result.success)
          ctx.addIssue({
            code: 'custom',
            path: [key],
            message: 'Lengkapi bagian ini (maksimal ' + max + ' karakter).',
          });
      }
    }
  })
  .transform((data) => ({
    ...data,
    studyMajor: data.isStudying ? data.studyMajor!.trim() : null,
    institution: data.isStudying ? data.institution!.trim() : null,
    occupation: data.isWorking ? data.occupation!.trim() : null,
  }));
export const registrationRequestSchema = z.object({
  eventId: z.uuid(),
  requestId: z.uuid(),
  privacyNoticeVersion: z.literal(NOTICE_VERSION),
  form: registrationSchema,
});
export type RegistrationForm = z.input<typeof registrationSchema>;
export type RegistrationData = z.output<typeof registrationSchema>;
