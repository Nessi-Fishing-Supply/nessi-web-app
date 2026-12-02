'use client';

import { type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { HiOutlineLockClosed, HiOutlineSwitchHorizontal } from 'react-icons/hi';
import useContextStore from '@/features/context/stores/context-store';
import { useShopPermissions } from '@/features/shops/hooks/use-shop-permissions';
import { meetsLevel } from '@/features/shops/utils/check-permission';
import { useIsMounted } from '@/features/shared/hooks/use-is-mounted';
import useShellStore from '@/features/shell/stores/shell-store';
import EmptyState from '@/components/layout/empty-state';
import type {
  ShopPermissionFeature,
  ShopPermissionLevel,
} from '@/features/shops/types/permissions';
import styles from './shop-route-guard.module.scss';

const GUARDED_ROUTES: {
  pathPrefix: string;
  title: string;
  feature: ShopPermissionFeature;
  level: ShopPermissionLevel;
  /** What the page needs, in the words the Roles page uses. */
  needs: string;
}[] = [
  {
    pathPrefix: '/dashboard/shop/settings',
    title: 'Shop settings',
    feature: 'shop_settings',
    level: 'view',
    needs: 'Shop settings access',
  },
  {
    pathPrefix: '/dashboard/shop/roles',
    title: 'Roles & permissions',
    feature: 'members',
    level: 'view',
    needs: 'Members access',
  },
];

const ROLE_NAMES: Record<string, string> = {
  owner: 'Owner',
  manager: 'Manager',
  contributor: 'Contributor',
};

interface ShopRouteGuardProps {
  children: ReactNode;
}

/**
 * Shop-only dashboard pages. It never redirects: a hard load used to bounce the owner to
 * /dashboard because the decision ran before the persisted context and the permission query had
 * answered (audit SS-S4). Until both have, it shows a loading line; then the page, or a page that
 * says why it is closed and what to do about it.
 */
export default function ShopRouteGuard({ children }: ShopRouteGuardProps) {
  const pathname = usePathname();
  const isMounted = useIsMounted();
  const activeContext = useContextStore.use.activeContext();
  const openContextSheet = useShellStore.use.openContextSheet();

  const shopId = activeContext.type === 'shop' ? activeContext.shopId : '';
  const { permissions, role, isPending } = useShopPermissions(shopId);

  const matchedRoute = GUARDED_ROUTES.find((route) => pathname.startsWith(route.pathPrefix));
  if (!matchedRoute) return <>{children}</>;

  // The context lives in localStorage: nothing is decided from the server render.
  if (!isMounted || (activeContext.type === 'shop' && isPending)) {
    return (
      <div className={styles.page}>
        <p className={styles.loading} role="status" aria-live="polite">
          Loading {matchedRoute.title.toLowerCase()}…
        </p>
      </div>
    );
  }

  if (activeContext.type === 'member') {
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>{matchedRoute.title}</h1>
        <EmptyState
          icon={<HiOutlineSwitchHorizontal />}
          message="Switch to a shop first"
          description="This page belongs to a shop. Switch to the shop you want to manage, and it opens here."
          ctaLabel="Switch to a shop"
          onCtaClick={openContextSheet}
        />
      </div>
    );
  }

  if (!meetsLevel(permissions, matchedRoute.feature, matchedRoute.level)) {
    const roleName = role ? (ROLE_NAMES[role] ?? role) : null;
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>{matchedRoute.title}</h1>
        <EmptyState
          icon={<HiOutlineLockClosed />}
          message="Not part of your role"
          description={
            roleName
              ? `You're a ${roleName} in ${activeContext.shopName ?? 'this shop'}, and this page needs ${matchedRoute.needs}. Ask the shop owner if you need it.`
              : `You're no longer a member of ${activeContext.shopName ?? 'this shop'}.`
          }
          ctaLabel="Back to your dashboard"
          ctaHref="/dashboard"
        />
      </div>
    );
  }

  return <>{children}</>;
}
