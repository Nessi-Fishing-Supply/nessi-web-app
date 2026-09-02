'use client';

import { useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/context';
import { useToast } from '@/components/indicators/toast/context';
import { useCartMerge } from '@/features/cart/hooks/use-cart-merge';
import { useRecentlyViewedMerge } from '@/features/recently-viewed/hooks/use-recently-viewed-merge';
import { useRealtimeUnreadCount } from '@/features/messaging/hooks/use-realtime-unread-count';
import { useRealtimeNotifications } from '@/features/notifications/hooks/use-realtime-notifications';
import { useOnlineStatus } from '@/features/messaging/hooks/use-online-status';
import useContextStore, { type ActiveContext } from '@/features/context/stores/context-store';
import useShellStore from '@/features/shell/stores/shell-store';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';

function sameContext(a: ActiveContext, b: ActiveContext): boolean {
  if (a.type !== b.type) return false;
  return a.type !== 'shop' || b.type !== 'shop' || a.shopId === b.shopId;
}

/**
 * Mounted once by the root layout (inside <Providers>). Owns every session-wide
 * hook and store subscription so no page or nav component has to.
 *
 * This is the ONLY subscriber of the `realtime-unread-<uid>` and
 * `realtime-notifications-<uid>` channels: a second mount elsewhere would share
 * the channel and kill it on its first unmount (see the test asserting exactly
 * two subscribeToTable calls).
 */
export default function SessionEffects(): null {
  const { user, isAuthenticated } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  useCartMerge();
  useRecentlyViewedMerge();
  useRealtimeUnreadCount(user?.id ?? null, isAuthenticated);
  useRealtimeNotifications(user?.id ?? null, isAuthenticated);
  useOnlineStatus(isAuthenticated);

  // Context change → the two context-blind key families go stale, whoever wrote the store.
  useEffect(
    () =>
      useContextStore.subscribe((state, prev) => {
        if (!sameContext(state.activeContext, prev.activeContext)) {
          queryClient.invalidateQueries({ queryKey: ['messages'] });
          queryClient.invalidateQueries({ queryKey: ['orders'] });
        }
      }),
    [queryClient],
  );

  // Sign-out watcher: user → null while on /dashboard/* leaves for / with a toast,
  // unless useLogout set `signingOut` first (its hard redirect is on the way).
  const prevUserRef = useRef(user);
  useEffect(() => {
    const prevUser = prevUserRef.current;
    prevUserRef.current = user;

    if (prevUser && !user) {
      const shell = useShellStore.getState();
      shell.setPendingSell(false);
      useAuthModalStore.getState().reset();
      if (!shell.signingOut && pathname.startsWith('/dashboard')) {
        useContextStore.getState().reset();
        router.replace('/');
        showToast({
          type: 'success',
          message: "You've been signed out",
          description: 'Sign in again to get back to your account.',
        });
      }
      return;
    }

    if (!prevUser && user) {
      useShellStore.getState().setSigningOut(false);
    }
  }, [user, pathname, router, showToast]);

  return null;
}
