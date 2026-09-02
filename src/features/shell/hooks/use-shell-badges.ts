import { useAuth } from '@/features/auth/context';
import useContextStore from '@/features/context/stores/context-store';
import { useIsMounted } from '@/features/shared/hooks/use-is-mounted';
import { useShopPermissions } from '@/features/shops/hooks/use-shop-permissions';
import { hasAccess } from '@/features/shops/utils/check-permission';
import { useUnreadCount } from '@/features/messaging/hooks/use-unread-count';
import { useUnreadNotificationCount } from '@/features/notifications/hooks/use-unread-notification-count';

export interface ShellBadges {
  /** Unread messages > 0 (Inbox tab dot, --color-accent-700). */
  inboxDot: boolean;
  inboxCount: number;
  /** Unread notifications > 0 (avatar dot, --color-accent-500 on green). */
  accountDot: boolean;
  accountCount: number;
}

export function useShellBadges(): ShellBadges {
  const mounted = useIsMounted();
  const { isAuthenticated } = useAuth();
  const activeContext = useContextStore.use.activeContext();
  const shopId = activeContext.type === 'shop' ? activeContext.shopId : '';
  const { permissions, isPending } = useShopPermissions(shopId);
  const isMemberCtx = mounted && activeContext.type === 'member';

  // ['messages','unread-count'] 403s in shop context without messaging access (→ revocation),
  // so it is enabled only once permissions have resolved AND grant access.
  const inboxEnabled =
    mounted &&
    isAuthenticated &&
    (isMemberCtx || (!isPending && hasAccess(permissions, 'messaging')));
  // ['notifications','unread-count'] is per-user and cannot 403.
  const accountEnabled = mounted && isAuthenticated;

  const unreadMessages = useUnreadCount(inboxEnabled);
  const unreadNotifications = useUnreadNotificationCount(accountEnabled);

  // Both keys are context-/auth-blind: never surface a cached count the current state may not see.
  const inboxCount = inboxEnabled ? (unreadMessages.data?.count ?? 0) : 0;
  const accountCount = accountEnabled ? (unreadNotifications.data?.count ?? 0) : 0;

  return {
    inboxDot: inboxCount > 0,
    inboxCount,
    accountDot: accountCount > 0,
    accountCount,
  };
}
