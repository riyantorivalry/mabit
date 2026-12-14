import { useRef, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { finaleCommand, loadFinale, type FinaleCommand } from './api';
export function useFinaleMutation(client: SupabaseClient, eventId: string) {
  const cache = useQueryClient(),
    request = useRef<{ key: string; id: string } | null>(null),
    [notice, setNotice] = useState('');
  const mutation = useMutation({
    mutationFn: async (input: FinaleCommand) => {
      const key = JSON.stringify(input);
      if (request.current?.key !== key)
        request.current = { key, id: crypto.randomUUID() };
      await finaleCommand(client, eventId, input, request.current.id);
    },
    onSuccess: async (_result, input) => {
      request.current = null;
      setNotice('Sudah disimpan!');
      await Promise.all([
        cache.invalidateQueries({ queryKey: ['finale'] }),
        cache.invalidateQueries({ queryKey: ['capsule'] }),
        cache.invalidateQueries({ queryKey: ['display'] }),
        ...(input.action === 'survey'
          ? [cache.invalidateQueries({ queryKey: ['feedback'] })]
          : []),
      ]);
    },
  });
  return { mutation, notice, setNotice };
}
export function useFinale(
  client: SupabaseClient,
  eventId: string,
  userId: string,
  staff: boolean,
) {
  const query = useQuery({
    queryKey: ['finale', staff ? 'staff' : 'participant', userId, eventId],
    queryFn: () => loadFinale(client, eventId, staff),
    retry: false,
    refetchInterval: 5000,
    refetchOnWindowFocus: true,
  });
  return { query, ...useFinaleMutation(client, eventId) };
}
