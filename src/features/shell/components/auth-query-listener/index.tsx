'use client';

import { useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/features/auth/context';
import { useToast } from '@/components/indicators/toast/context';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import { sanitizeReturnTo } from '@/features/shell/utils/sanitize-return-to';
import type { Continuation } from '@/features/shell/types';

/** Every param this listener consumes; all are stripped in one replaceState. */
export const AUTH_QUERY_PARAMS = [
  'login',
  'register',
  'invite',
  'verified',
  'auth_error',
  'account_deleted',
  'returnTo',
] as const;

/**
 * The ONLY useSearchParams consumer in the shell (mounted under
 * <Suspense fallback={null}> in the root layout). URL contract:
 *   ?login=true[&returnTo=<same-origin path>]   ?register=true[&invite=<token>]
 *   ?verified=true   ?auth_error=true   ?account_deleted=true
 * Waits for auth to resolve, then acts once per navigation: the effect reads the
 * live window.location and bails when none of the params is present there.
 */
export default function AuthQueryListener(): null {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuth();
  const { showToast } = useToast();

  useEffect(() => {
    if (isLoading) return;

    const url = new URL(window.location.href);
    const params = url.searchParams;
    if (!AUTH_QUERY_PARAMS.some((key) => params.has(key))) return;

    const login = params.get('login') === 'true';
    const register = params.get('register') === 'true';
    const invite = params.get('invite');
    const verified = params.get('verified') === 'true';
    const authError = params.get('auth_error') === 'true';
    const accountDeleted = params.get('account_deleted') === 'true';
    const returnTo = sanitizeReturnTo(params.get('returnTo'));

    // Strip first so a re-run (searchParams update, auth flip) finds nothing to do.
    for (const key of AUTH_QUERY_PARAMS) params.delete(key);
    window.history.replaceState(null, '', url.pathname + url.search + url.hash);

    const continueWith: Continuation | null = returnTo ? { kind: 'href', href: returnTo } : null;
    const { openLogin, openRegister } = useAuthModalStore.getState();

    if (accountDeleted) {
      showToast({
        type: 'success',
        message: 'Your account has been deleted',
        description: "We're sorry to see you go.",
      });
    }
    if (verified) {
      showToast({
        type: 'success',
        message: 'Email verified',
        description: isAuthenticated
          ? 'Your email address is confirmed.'
          : 'Sign in to get started.',
      });
    }
    if (authError) {
      showToast({
        type: 'error',
        message: "We couldn't confirm your email",
        description: 'Request a new link from the sign-in dialog.',
      });
    }

    if (isAuthenticated) {
      // No dialogs for a signed-in user following a stale link.
      if (register && invite) {
        router.replace(`/invite/${encodeURIComponent(invite)}`);
        return;
      }
      if (returnTo) router.replace(returnTo);
      return;
    }

    if (register) {
      openRegister(invite ?? undefined, { continueWith });
      return;
    }
    if (login || verified || authError) {
      openLogin({ continueWith });
    }
  }, [searchParams, isLoading, isAuthenticated, router, showToast]);

  return null;
}
