import { useRef, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { command, loadGame, type Command } from './api';
import { clearMissionDraft } from './drafts';
const gameQueryKey = (eventId: string, userId: string, staff: boolean) =>
  ['game', staff ? 'staff' : 'participant', userId, eventId] as const;
export function useGameSnapshot(
  client: SupabaseClient | null,
  eventId: string,
  userId: string,
  staff: boolean,
) {
  return useQuery({
    queryKey: gameQueryKey(eventId, userId, staff),
    queryFn: () => loadGame(client!, eventId, staff),
    enabled: !!client,
    retry: false,
    refetchInterval: 10000,
    refetchOnWindowFocus: true,
  });
}
export function useGame(
  client: SupabaseClient,
  eventId: string,
  userId: string,
  staff: boolean,
) {
  const cache = useQueryClient();
  const query = useGameSnapshot(client, eventId, userId, staff);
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
      const isTrail =
        input.action === 'finish_session' &&
        query.data?.missions.some(
          (mission) =>
            mission.activity === 'trail' &&
            mission.id === input.payload.missionId,
        );
      if (input.action === 'submit')
        clearMissionDraft(`${eventId}:${userId}:${input.payload.assignmentId}`);
      request.current = null;
      setNotice(
        input.action === 'resume_session'
          ? 'Sesi dibuka kembali. Pengirim kelompok bisa membuka halaman Misi, mengisi jawaban, lalu menekan Kirim jawaban. Lentera bertambah setelah kiriman disetujui panitia.'
          : input.action === 'finish_session'
            ? isTrail
              ? 'Jelajah diakhiri. Kartu yang sudah ditemukan dicatat sebagai Lentera.'
              : 'Sesi sudah diakhiri. Lentera belum ditambahkan lewat tombol ini. Buka jawaban yang belum dinilai lalu setujui untuk mencatat Lentera. Kelompok bisa membuka kuis sambil menunggu sesi berikutnya.'
            : input.action === 'review' && input.payload.decision === 'approve'
              ? 'Misi kelompok selesai! Semua anggotanya bisa memakai sisa waktu untuk kuis.'
              : 'Sudah disimpan!',
      );
      await cache.invalidateQueries({ queryKey: ['game'] });
      await cache.invalidateQueries({ queryKey: ['quiz'] });
      await cache.invalidateQueries({ queryKey: ['portrait'] });
    },
    onError: () =>
      void cache.invalidateQueries({
        queryKey: gameQueryKey(eventId, userId, staff),
      }),
  });
  return { query, mutation, notice, setNotice };
}
