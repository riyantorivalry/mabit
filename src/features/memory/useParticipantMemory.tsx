import { useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { loadMemory, MemoryLoadError } from './api';

export function useParticipantMemory(eventId: string, userId: string) {
  const query = useQuery({
    queryKey: ['memory', 'participant', userId, eventId],
    queryFn: () => loadMemory(supabase!, eventId),
    retry: false,
    refetchInterval: 15000,
  });
  // A connection failure after a denial must not reopen cached private data.
  const accessBlocked = useRef(false);
  if (query.isSuccess) accessBlocked.current = false;
  else if (
    query.error &&
    !(query.error instanceof MemoryLoadError && query.error.retryable)
  )
    accessBlocked.current = true;
  return { query, book: accessBlocked.current ? undefined : query.data };
}

export function MemoryLoadNotice({
  query,
}: {
  query: ReturnType<typeof useParticipantMemory>['query'];
}) {
  if (!query.error) return null;
  return (
    <div className="memory-controls">
      <p role="alert">
        {query.error instanceof MemoryLoadError && query.error.retryable
          ? 'Buku kenangan belum bisa diperbarui. Coba lagi, ya.'
          : query.error.message}
      </p>
      <button
        className="secondary"
        disabled={query.isFetching}
        onClick={() => void query.refetch()}
      >
        Coba lagi
      </button>
    </div>
  );
}
