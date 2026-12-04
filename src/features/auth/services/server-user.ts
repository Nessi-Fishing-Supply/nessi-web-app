import 'server-only';
import { cache } from 'react';
import type { User } from '@supabase/supabase-js';
import { createClient } from '@/libs/supabase/server';

/**
 * The signed-in member for this request, read from the session cookies `proxy.ts` refreshed; null
 * for a guest; `undefined` when Supabase Auth could not be asked (a network failure). Unknown is
 * not "guest": `AuthSeed` leaves an unknown session to the browser rather than render a member's
 * page as a guest's. `getUser()` verifies the token with Supabase Auth rather than trusting the
 * cookie, so this is safe to authorize with and to hand to `AuthSeed`.
 *
 * Wrapped in React's `cache()`: a layout, its page and their prefetches share one lookup per
 * request. Calling it reads cookies, which makes the route dynamic — only call it from routes
 * that are personalized anyway (the dashboard, cart, checkout), never from a shared layout above
 * public pages.
 */
export const getServerUser = cache(async (): Promise<User | null | undefined> => {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getUser();
    if (data?.user) return data.user;
    // No session cookie at all is a guest; any other failure is "could not tell".
    return !error || error.name === 'AuthSessionMissingError' ? null : undefined;
  } catch {
    return undefined;
  }
});
