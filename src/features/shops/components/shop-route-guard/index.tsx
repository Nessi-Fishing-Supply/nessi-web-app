'use client';

import { endSentence } from '@/features/shared/utils/sentence';
import { type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import useContextStore from '@/features/context/stores/context-store';
import { useShopPermissions } from '@/features/shops/hooks/use-shop-permissions';
import {
  canOpenInShop,
  noAccessSentence,
  shopRouteRule,
} from '@/features/shops/config/shop-route-access';
import { useIsMounted } from '@/features/shared/hooks/use-is-mounted';
import useShellStore from '@/features/shell/stores/shell-store';
import EmptyState from '@/components/layout/empty-state';
import { LockDoodle } from '@/components/media/doodle/lock';
import { SwitchDoodle } from '@/components/media/doodle/switch';
import DashboardLoading from '@/features/shell/components/route-loading/dashboard-loading';
import styles from './shop-route-guard.module.scss';

interface ShopRouteGuardProps {
  children: ReactNode;
}

/**
 * Every dashboard page a shop role can lack (`SHOP_ROUTE_RULES`): acting as a shop, a page the
 * role does not include says so in one shared sentence instead of erroring or showing an empty
 * list. Shop-only pages (settings, roles) ask a member acting as themselves to switch. It never
 * redirects: a hard load used to bounce the owner to
 * /dashboard because the decision ran before the persisted context and the permission query had
 * answered (audit SS-S4). Until both have, it shows the route's loading shape; then the page, or a
 * page that says why it is closed and what to do about it.
 */
export default function ShopRouteGuard({ children }: ShopRouteGuardProps) {
  const pathname = usePathname();
  const isMounted = useIsMounted();
  const activeContext = useContextStore.use.activeContext();
  const openContextSheet = useShellStore.use.openContextSheet();

  const shopId = activeContext.type === 'shop' ? activeContext.shopId : '';
  const { permissions, role, isPending } = useShopPermissions(shopId);

  const matchedRoute = shopRouteRule(pathname);
  if (!matchedRoute) return <>{children}</>;
  // Listings, Inbox, Sales and Payouts are the member's own pages outside shop context.
  if (isMounted && activeContext.type === 'member' && !matchedRoute.shopOnly) {
    return <>{children}</>;
  }

  // The context lives in localStorage: nothing is decided from the server render.
  if (!isMounted || (activeContext.type === 'shop' && isPending)) {
    // The route's own loading shape, the one `dashboard/loading.tsx` has just shown. This was a
    // line of text ("Loading listings…") on an otherwise empty page, so a hard load of Listings,
    // Inbox, Sales or Payouts went skeleton, then a blank page with one line, then the page.
    return <DashboardLoading />;
  }

  if (activeContext.type === 'member') {
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>{matchedRoute.title}</h1>
        <EmptyState
          icon={<SwitchDoodle />}
          message="Switch to a Shop First"
          description="This page belongs to a shop. Switch to the shop you want to manage, and it opens here."
          ctaLabel="Switch to a Shop"
          onCtaClick={openContextSheet}
        />
      </div>
    );
  }

  if (!canOpenInShop(pathname, permissions)) {
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>{matchedRoute.title}</h1>
        <EmptyState
          icon={<LockDoodle />}
          message="Not Part of Your Role"
          description={
            role
              ? noAccessSentence(activeContext.shopName, matchedRoute.area)
              : endSentence(`You're no longer a member of ${activeContext.shopName ?? 'this shop'}`)
          }
          ctaLabel="Back to the Shop Dashboard"
          ctaHref="/dashboard"
        />
      </div>
    );
  }

  return <>{children}</>;
}
