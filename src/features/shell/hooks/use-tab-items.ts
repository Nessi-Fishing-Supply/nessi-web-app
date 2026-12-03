import type { TabItem } from '@/components/navigation/tab-bar-item';
import { useAuth } from '@/features/auth/context';
import { useShellPathname } from '@/features/shell/context/shell-pathname';
import useContextStore from '@/features/context/stores/context-store';
import { useIsMounted } from '@/features/shared/hooks/use-is-mounted';
import { TABS } from '@/features/shell/config/routes';
import { useShellBadges } from '@/features/shell/hooks/use-shell-badges';
import useShellStore from '@/features/shell/stores/shell-store';
import { useShopPermissions } from '@/features/shops/hooks/use-shop-permissions';
import { canOpenInShop, shopRouteRule } from '@/features/shops/config/shop-route-access';

/**
 * TABS + auth + context + permissions + badges → TabItem[]. Consumed by BottomTabBar and (step 7)
 * the lg PrimaryNav row, so gating/active logic lives and is tested exactly once.
 */
export function useTabItems(): TabItem[] {
  const pathname = useShellPathname();
  const mounted = useIsMounted();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const activeContext = useContextStore.use.activeContext();
  const shopId = activeContext.type === 'shop' ? activeContext.shopId : '';
  const { permissions, isPending } = useShopPermissions(shopId);
  const badges = useShellBadges();
  const isShopCtx = mounted && activeContext.type === 'shop';
  const resolving = !mounted || authLoading;

  return TABS.map((tab) => {
    const item: TabItem = {
      id: tab.id,
      label: tab.label,
      href: tab.href,
      icon: tab.icon,
      activeIcon: tab.activeIcon,
      isActive: tab.isActive(pathname),
    };

    if (tab.id === 'inbox' && badges.inboxDot) {
      item.dot = true;
      item.dotLabel = `${badges.inboxCount} unread`;
    }

    // While auth resolves every tab is a plain link: a real guest who taps before hydration
    // hits the proxy's /?login=true redirect, a member gets a working link immediately.
    if (resolving || tab.auth === 'public') return item;

    if (!isAuthenticated) {
      const reason = tab.gateReason;
      if (reason) {
        item.gate = (event) =>
          useShellStore
            .getState()
            .openGate(reason, event.currentTarget, { kind: 'href', href: tab.href });
      }
      return item;
    }

    // Acting as a shop, the role-to-route table (`SHOP_ROUTE_RULES`) decides, the same one the
    // side nav, the account menu and the route guard read. A tab the role cannot open stays in the
    // bar (the bar keeps its shape across contexts) and explains instead of navigating.
    const rule = isShopCtx ? shopRouteRule(tab.href) : null;
    if (rule) {
      if (isPending) {
        item.busy = true;
        return item;
      }
      if (!canOpenInShop(tab.href, permissions)) {
        delete item.dot;
        delete item.dotLabel;
        item.gate = (event) =>
          useShellStore.getState().openGate('inbox-no-permission', event.currentTarget, null);
      }
    }

    return item;
  });
}
