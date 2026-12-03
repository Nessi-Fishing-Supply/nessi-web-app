'use client';

import type { IconType } from 'react-icons';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  HiOutlineBell,
  HiOutlineCash,
  HiOutlineChatAlt2,
  HiOutlineClipboardList,
  HiOutlineCog,
  HiOutlineCurrencyDollar,
  HiOutlineHeart,
  HiOutlineHome,
  HiOutlinePlusCircle,
  HiOutlineShieldCheck,
  HiOutlineShoppingBag,
  HiOutlineUserCircle,
  HiOutlineUsers,
} from 'react-icons/hi';
import { useAuth } from '@/features/auth/context';
import useContextStore from '@/features/context/stores/context-store';
import { useMember } from '@/features/members/hooks/use-member';
import { useIsMounted } from '@/features/shared/hooks/use-is-mounted';
import { useShopPermissions } from '@/features/shops/hooks/use-shop-permissions';
import { useShopsByMember } from '@/features/shops/hooks/use-shops';
import type { ShopPermissionFeature, ShopPermissions } from '@/features/shops/types/permissions';
import { canOpenInShop } from '@/features/shops/config/shop-route-access';
import styles from './side-nav.module.scss';

export interface SideNavItem {
  href: string;
  label: string;
  icon: IconType;
  requiredFeature?: ShopPermissionFeature;
}

const SHOP_NAV_ITEMS: readonly SideNavItem[] = [
  { href: '/dashboard', label: 'Dashboard', icon: HiOutlineHome },
  {
    href: '/dashboard/messages',
    label: 'Messages',
    icon: HiOutlineChatAlt2,
    requiredFeature: 'messaging',
  },
  // Notifications are per-user, so no shop permission gates them
  { href: '/dashboard/notifications', label: 'Notifications', icon: HiOutlineBell },
  {
    href: '/dashboard/listings',
    label: 'Listings',
    icon: HiOutlineShoppingBag,
    requiredFeature: 'listings',
  },
  {
    href: '/dashboard/sales',
    label: 'Sales',
    icon: HiOutlineCurrencyDollar,
    requiredFeature: 'orders',
  },
  {
    href: '/dashboard/payouts',
    label: 'Payouts',
    icon: HiOutlineCash,
    requiredFeature: 'orders',
  },
  {
    href: '/dashboard/shop/roles',
    label: 'Roles & permissions',
    icon: HiOutlineShieldCheck,
    requiredFeature: 'members',
  },
  {
    href: '/dashboard/shop/settings',
    label: 'Shop settings',
    icon: HiOutlineCog,
    requiredFeature: 'shop_settings',
  },
];

/**
 * The shop nav for a resolved role: only the pages it can open (`canOpenInShop`, the same rule
 * the route guard explains), so nothing here leads to a closed page.
 */
export function getShopNavItems(permissions: Partial<ShopPermissions>): SideNavItem[] {
  return SHOP_NAV_ITEMS.filter((item) => canOpenInShop(item.href, permissions));
}

function getMemberNavItems({
  isSeller,
  hasShops,
}: {
  isSeller: boolean;
  hasShops: boolean;
}): SideNavItem[] {
  return [
    { href: '/dashboard', label: 'Dashboard', icon: HiOutlineHome },
    { href: '/dashboard/account', label: 'Account', icon: HiOutlineUserCircle },
    { href: '/dashboard/messages', label: 'Messages', icon: HiOutlineChatAlt2 },
    { href: '/dashboard/notifications', label: 'Notifications', icon: HiOutlineBell },
    { href: '/dashboard/watchlist', label: 'Saved', icon: HiOutlineHeart },
    { href: '/dashboard/following', label: 'Following', icon: HiOutlineUsers },
    { href: '/dashboard/orders', label: 'Orders', icon: HiOutlineClipboardList },
    ...(isSeller
      ? [
          { href: '/dashboard/listings', label: 'Listings', icon: HiOutlineShoppingBag },
          { href: '/dashboard/sales', label: 'Sales', icon: HiOutlineCurrencyDollar },
          { href: '/dashboard/payouts', label: 'Payouts', icon: HiOutlineCash },
        ]
      : []),
    ...(hasShops
      ? []
      : [{ href: '/dashboard/shop/create', label: 'Create a shop', icon: HiOutlinePlusCircle }]),
  ];
}

/**
 * Longest-prefix match for `aria-current`. The hub root `/dashboard` only matches
 * exactly — otherwise it would read as "current" on every sub-page.
 */
export function getActiveHref(pathname: string, hrefs: readonly string[]): string | null {
  let best: string | null = null;
  for (const href of hrefs) {
    const matches =
      href === '/dashboard'
        ? pathname === '/dashboard'
        : pathname === href || pathname.startsWith(`${href}/`);
    if (matches && (best === null || href.length > best.length)) {
      best = href;
    }
  }
  return best;
}

export default function SideNav() {
  const mounted = useIsMounted();
  const pathname = usePathname();
  const activeContext = useContextStore.use.activeContext();
  const { user } = useAuth();
  const { data: member } = useMember(user?.id ?? '', !!user);
  const { data: shops, isLoading: shopsLoading } = useShopsByMember(user?.id ?? '', !!user);
  // Loading counts as "has shops" so the Create a shop item never flashes in
  const hasShops = shopsLoading || (shops?.length ?? 0) > 0;
  const isSeller = member?.is_seller ?? false;

  const isShopContext = mounted && activeContext.type === 'shop';
  const shopId = activeContext.type === 'shop' ? activeContext.shopId : '';
  // Gate on isPending (data not yet resolved), never isLoading — see use-shop-permissions
  const { permissions, isPending: permissionsPending } = useShopPermissions(shopId);

  const items = isShopContext
    ? permissionsPending
      ? [...SHOP_NAV_ITEMS]
      : getShopNavItems(permissions)
    : getMemberNavItems({ isSeller, hasShops });

  const activeHref = getActiveHref(
    pathname,
    items.map((item) => item.href),
  );

  return (
    <nav aria-label="Dashboard" className={styles.sideNav}>
      <ul className={styles.list}>
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = item.href === activeHref;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={styles.link}
                aria-current={isActive ? 'page' : undefined}
              >
                <span className={styles.icon} aria-hidden="true">
                  <Icon />
                </span>
                <span className={styles.label}>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
