import type { SupabaseClient } from '@supabase/supabase-js';
import { quizError } from '../quiz/api';
import { z } from 'zod';
export type Photo = {
  id: string;
  kind: string;
  caption: string;
  image: string | null;
  teamId: string | null;
  participantId: string | null;
};
export type Book = {
  photoContext?: { teamId: string | null; canUploadGroup: boolean };
  unlocked: boolean;
  settings: {
    version: number;
    intro: string;
    activities: string;
    meaning: string;
  };
  identity: null | {
    nickname: string;
    name: string;
    eventTitle: string;
    date: string | null;
    teamName: string | null;
    quizRank: number | null;
    quizScore: number;
    friendRank: number | null;
    friendCount: number;
    teamRank: number | null;
    teamScore: number | null;
  };
  photos: Photo[];
  teams: { id: string; name: string }[];
  participants: { id: string; name: string }[];
  friends: {
    nickname: string;
    origin: string;
    hobby: string;
    likes: string;
    dislikes: string;
    portrait?: string | null;
  }[];
};
const photoSchema = z.object({
  id: z.uuid(),
  kind: z.string(),
  caption: z.string(),
  image: z.string().nullable(),
  teamId: z.uuid().nullable(),
  participantId: z.uuid().nullable(),
});
const bookSchema: z.ZodType<Book> = z.object({
  photoContext: z
    .object({ teamId: z.uuid().nullable(), canUploadGroup: z.boolean() })
    .optional(),
  unlocked: z.boolean(),
  settings: z.object({
    version: z.number(),
    intro: z.string(),
    activities: z.string(),
    meaning: z.string(),
  }),
  identity: z
    .object({
      nickname: z.string(),
      name: z.string(),
      eventTitle: z.string(),
      date: z.string().nullable(),
      teamName: z.string().nullable(),
      quizRank: z.number().nullable(),
      quizScore: z.number(),
      friendRank: z.number().nullable(),
      friendCount: z.number(),
      teamRank: z.number().nullable(),
      teamScore: z.number().nullable(),
    })
    .nullable(),
  photos: z.array(photoSchema),
  teams: z.array(z.object({ id: z.uuid(), name: z.string() })),
  participants: z.array(z.object({ id: z.uuid(), name: z.string() })),
  friends: z.array(
    z.object({
      nickname: z.string(),
      origin: z.string(),
      hobby: z.string(),
      likes: z.string(),
      dislikes: z.string(),
      portrait: z.string().nullish(),
    }),
  ),
});
export class MemoryLoadError extends Error {
  constructor(
    message: string,
    readonly retryable: boolean,
  ) {
    super(message);
    this.name = 'MemoryLoadError';
  }
}
export async function loadMemory(
  client: SupabaseClient,
  eventId: string,
  staff = false,
) {
  const { data, error, status } = await client.rpc('get_memory_snapshot', {
    p_event: eventId,
    p_staff: staff,
  });
  if (error)
    throw new MemoryLoadError(
      quizError(error.message).message,
      status === 0 || status === 408 || status === 429 || status >= 500,
    );
  const parsed = bookSchema.safeParse(data);
  if (!parsed.success)
    throw Error('Buku kenangan belum bisa dibaca. Coba muat ulang, ya.');
  return parsed.data;
}
export async function saveMemory(
  client: SupabaseClient,
  eventId: string,
  action: string,
  payload: Record<string, unknown>,
) {
  const { error } = await client.rpc('manage_memory', {
    p_event: eventId,
    p_action: action,
    p_payload: payload,
  });
  if (error) {
    if (error.message.includes('INVALID_PHOTO'))
      throw Error(
        'Foto belum bisa dipakai. Pilih foto JPG, PNG, atau WebP yang lebih kecil.',
      );
    if (error.message.includes('PHOTO_LIMIT'))
      throw Error('Jumlah foto sudah penuh. Hapus foto lama dulu, ya.');
    throw quizError(error.message);
  }
}
export async function compressPhoto(file: File) {
  if (
    !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
    file.size > 12 * 1024 * 1024
  )
    throw Error('Pilih foto JPG, PNG, atau WebP, maksimal 12 MB.');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () =>
        reject(Error('Foto belum bisa dibaca. Coba foto lain.'));
      image.src = url;
    });
    const canvas = document.createElement('canvas'),
      scale = Math.min(1, 1200 / img.naturalWidth, 1200 / img.naturalHeight);
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) throw Error('Browser belum bisa menyiapkan foto.');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(img, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.8, 0.65, 0.5, 0.35]) {
      const data = canvas.toDataURL('image/jpeg', quality);
      if (data.length < 380000) return data;
    }
    throw Error(
      'Foto masih terlalu besar setelah diperkecil. Pilih foto lain, ya.',
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}
