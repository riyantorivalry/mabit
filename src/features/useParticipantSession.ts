import { useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { clearParticipantDrafts } from './game/drafts';
const participantKeys = [
  ['game', 'participant'],
  ['quiz', 'participant'],
  ['required-quiz', 'participant'],
  ['memory', 'participant'],
  ['friends', 'participant'],
  ['finale', 'participant'],
  ['capsule'],
  ['portrait'],
  ['activity-check-in'],
  ['my-participant'],
];
export function useParticipantSession() {
  const cache = useQueryClient();
  const [session, setSession] = useState<Session | null>(null),
    [ready, setReady] = useState(false);
  const previous = useRef<string | undefined>(undefined);
  useEffect(() => {
    let active = true,
      authVersion = 0;
    if (!supabase) {
      setReady(true);
      return;
    }
    const update = (value: Session | null) => {
      if (!active) return;
      const id = value?.user.id || '';
      if (previous.current !== undefined && previous.current !== id) {
        clearParticipantDrafts();
        for (const queryKey of participantKeys)
          cache.removeQueries({ queryKey });
      }
      previous.current = id;
      setSession(value);
      setReady(true);
    };
    void supabase.auth.getSession().then(({ data }) => {
      if (authVersion === 0) update(data.session);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, value) => {
      authVersion++;
      update(value);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [cache]);
  return { session, ready };
}
