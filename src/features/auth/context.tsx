'use client';

import React, {
  createContext,
  startTransition,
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

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const supabase = createClient();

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
        // user stays as onAuthStateChange last set it (null until then)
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

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
