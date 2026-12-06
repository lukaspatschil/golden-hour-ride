// The only module that imports supabase-js. Without VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY there is no client:
// the app rides offline, with no login, as before M7.
import { createClient, type SupabaseClient, type RealtimeChannel } from '@supabase/supabase-js';
import { KEYS } from '../storage/keys';

export type { SupabaseClient, RealtimeChannel };
export const TIMEOUT_MS = 10_000;

/** fetch with a 10 s limit on every call, so a hanging server never holds anything up for long; 45 s for the edge
 *  functions, as a Strava upload waits up to 30 s for Strava */
const timedFetch: typeof fetch = (input, init) => {
  const limit = AbortSignal.timeout(String(input instanceof Request ? input.url : input).includes('/functions/v1/') ? 45_000 : TIMEOUT_MS);
  return fetch(input, { ...init, signal: init?.signal ? AbortSignal.any([init.signal, limit]) : limit });
};

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined, key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const client: SupabaseClient | null = url && key
  // no retries inside supabase-js: a ride that cannot be sent waits in the pending buffer and is tried again from there
  ? createClient(url, key, { auth: { storageKey: KEYS.auth, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }, global: { fetch: timedFetch }, db: { retry: false } })
  : null;
