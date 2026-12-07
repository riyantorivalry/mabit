import { useRef, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { command, loadGame, type Command } from './api';
import { clearMissionDraft } from './drafts';
export function useGame(
  client: SupabaseClient,
  eventId: string,
  userId: string,
  staff: boolean,
) {
  const cache = useQueryClient();
  const queryKey = ['game', staff ? 'staff' : 'participant', userId, eventId];
  const query = useQuery({
    queryKey,
    queryFn: () => loadGame(client, eventId, staff),
    retry: false,
    refetchInterval: 10000,
    refetchOnWindowFocus: true,
  });
  const request = useRef<{ key: string; id: string } | null>(null),
    [notice, setNotice] = useState('');
  const mutation = useMutation({
    mutationFn: async (input: Command) => {
      const key = JSON.stringify(input);
      if (request.current?.key !== key)
        request.current = { key, id: crypto.randomUUID() };
      await command(client, eventId, input, request.current.id);
    },
    onSuccess: async (_result, input) => {
      if (input.action === 'submit')
        clearMissionDraft(`${eventId}:${userId}:${input.payload.assignmentId}`);
      request.current = null;
      setNotice(
        input.action === 'resume_session'
          ? 'Sesi dibuka kembali. Pengirim kelompok bisa membuka halaman Misi, mengisi jawaban, lalu menekan Kirim jawaban. Lentera bertambah setelah kiriman disetujui panitia.'
          : input.action === 'finish_session'
            ? 'Sesi sudah diakhiri. Lentera belum ditambahkan lewat tombol ini. Buka jawaban yang belum dinilai lalu setujui untuk mencatat Lentera. Kelompok bisa membuka kuis sambil menunggu sesi berikutnya.'
            : input.action === 'review' && input.payload.decision === 'approve'
              ? 'Misi kelompok selesai! Semua anggotanya bisa memakai sisa waktu untuk kuis.'
              : 'Sudah disimpan!',
      );
      await cache.invalidateQueries({ queryKey: ['game'] });
      await cache.invalidateQueries({ queryKey: ['quiz'] });
      await cache.invalidateQueries({ queryKey: ['portrait'] });
    },
    onError: () => void cache.invalidateQueries({ queryKey }),
  });
  return { query, mutation, notice, setNotice };
}
