'use client';

import { useCallback } from 'react';
import { logout } from '@/features/auth/services/auth';
import useContextStore from '@/features/context/stores/context-store';
import useShellStore from '@/features/shell/stores/shell-store';

/**
 * The single sign-out implementation (Navbar L178–186 order):
 * setSigningOut(true) → context reset → logout() → hard redirect.
 * `signingOut` keeps SessionEffects' watcher from toasting / soft-navigating
 * during the synchronous SIGNED_OUT event, so the hard redirect (and any
 * `?account_deleted=true`) survives.
 */
export function useLogout(redirectTo = '/'): () => Promise<void> {
  return useCallback(async () => {
    useShellStore.getState().setSigningOut(true);
    useContextStore.getState().reset();
    try {
      await logout();
    } catch {
      // Logout failed silently — user stays on the page (Navbar precedent)
      useShellStore.getState().setSigningOut(false);
      return;
    }
    window.location.href = redirectTo;
  }, [redirectTo]);
}
