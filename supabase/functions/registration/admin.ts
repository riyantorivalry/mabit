import { AuthClient } from '@supabase/auth-js';
import { PostgrestClient } from '@supabase/postgrest-js';

/** Registration needs Auth verification and PostgREST, without Storage/Realtime startup. */
export function createRegistrationAdmin(
  url: string,
  serviceKey: string,
  fetcher: typeof fetch = fetch,
) {
  const base = url.replace(/\/$/, '');
  const headers = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` };
  const auth = new AuthClient({
    url: `${base}/auth/v1`,
    headers,
    fetch: fetcher,
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
    skipAutoInitialize: true,
  });
  const rest = new PostgrestClient(`${base}/rest/v1`, {
    headers,
    fetch: fetcher,
  });
  return { auth, rpc: rest.rpc.bind(rest), from: rest.from.bind(rest) };
}
