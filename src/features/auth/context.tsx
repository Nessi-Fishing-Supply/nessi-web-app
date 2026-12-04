'use client';

import React, {
  createContext,
  startTransition,
  useCallback,
  useRef,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { createClient } from '@/libs/supabase/client';
import type { User } from '@supabase/supabase-js';

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/** Hands a server-read session to the provider while it is still resolving its own (`AuthSeed`). */
const AuthSeedContext = createContext<((user: User | null) => void) | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const supabase = createClient();

  /*
   * A session the server already read for this request (`AuthSeed`, rendered by the signed-in
   * route layouts). It only fills the gap while the client's own lookup is in flight, so the
   * shell stops waiting a network round trip to learn what the page already knows; once the
   * client has an answer, it is the authority and a seed is ignored.
   */
  const resolved = useRef(false);
  const seed = useCallback((next: User | null) => {
    if (resolved.current) return;
    startTransition(() => {
      // Re-checked when the update runs: the client's own answer may have landed in between.
      setUser((current) => (resolved.current || current?.id === next?.id ? current : next));
      setIsLoading(false);
    });
  }, []);

  useEffect(() => {
    /*
     * Every auth update is a transition. The session usually resolves while the page is still
     * hydrating: on a slow connection the shell is interactive long before the route's code and
     * data arrive, so the route's `loading.tsx` boundary is still dehydrated server HTML. An
     * urgent context update that reaches a dehydrated boundary makes React give up on hydrating
     * it and client-render it instead — committing the loading skeleton over the page the
     * shopper was already reading. A transition waits for that boundary to hydrate first.
     */
    function apply(next: User | null) {
      resolved.current = true;
      startTransition(() => {
        // A new user object for the same session is not a change; keep the context value stable.
        setUser((current) =>
          current?.id === next?.id && current?.updated_at === next?.updated_at ? current : next,
        );
        setIsLoading(false);
      });
    }

    // A failed lookup (network error, rejected request) must resolve to signed out. Left unhandled
    // it would leave isLoading true for good and the top bar's account control a placeholder.
    supabase.auth
      .getUser()
      .then(({ data }) => apply(data?.user ?? null))
      .catch(() => {
        // user stays as onAuthStateChange (or the server's seed) last set it (null until then)
        resolved.current = true;
        startTransition(() => setIsLoading(false));
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      apply(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, [supabase]);

  const value = useMemo(() => ({ user, isAuthenticated: !!user, isLoading }), [user, isLoading]);

  return (
    <AuthSeedContext.Provider value={seed}>
      <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
    </AuthSeedContext.Provider>
  );
};

/**
 * The session as the server read it for this request, for a route that already knows who is
 * signed in (`getServerUser()` in its layout or page).
 *
 * Without it every signed-in page starts with `isLoading: true` and waits for the browser to ask
 * Supabase who the visitor is (a network round trip after hydration) before a single
 * `enabled: !!user` query starts: audit P-2, the 4.8–6.4 s phone LCPs on cart, orders, inbox and
 * the hub. With it, everything below renders for the member on the server and on the first
 * client render — no placeholder, and never a guest flash for a member.
 *
 * Two parts. Below the seed, the context is the server's answer until the provider has its own
 * (identical on the server and in the browser, so hydration matches). Above it (the shell: top
 * bar, tab bar, session effects), the provider adopts the seed in a transition, so it catches up
 * without waiting for its lookup and without forcing a not-yet-hydrated boundary to re-render.
 * The provider's own `getUser()` and `onAuthStateChange` still run and win from then on: a
 * sign-out in another tab, an expired session or an account switch replaces the seed.
 *
 * The user object is the member's own session and is only ever sent in that member's own,
 * dynamic, uncached response.
 */
export function AuthSeed({
  user,
  children,
}: {
  /** `undefined`: the server could not tell, so the seed steps aside and the browser decides. */
  user: User | null | undefined;
  children: ReactNode;
}) {
  const root = useContext(AuthContext);
  const seed = useContext(AuthSeedContext);
  if (!root || !seed) {
    throw new Error('AuthSeed must be used within an AuthProvider');
  }

  useEffect(() => {
    if (user !== undefined) seed(user);
  }, [seed, user]);

  const seeded = useMemo(
    () => (user === undefined ? null : { user, isAuthenticated: !!user, isLoading: false }),
    [user],
  );
  return (
    <AuthContext.Provider value={root.isLoading && seeded ? seeded : root}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
