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
import { useShellBadges } from '@/features/shell/hooks/use-shell-badges';
import type { ShopPermissionFeature, ShopPermissions } from '@/features/shops/types/permissions';
import { canOpenInShop } from '@/features/shops/config/shop-route-access';
import styles from './side-nav.module.scss';

/** The block an item sits under. `main` is the unlabeled block at the top. */
export type SideNavGroup = 'main' | 'buying' | 'selling' | 'settings';

export interface SideNavItem {
  href: string;
  label: string;
  icon: IconType;
  group: SideNavGroup;
  /** Which unread count this item carries, if any. */
  count?: 'inbox' | 'notifications';
  requiredFeature?: ShopPermissionFeature;
}

/**
 * The blocks, in the order they are drawn. The list was flat: up to eleven links of equal weight,
 * buying beside selling beside settings, in an order nobody could predict. "Inbox" is the name the
 * top bar, the tab bar and the phone title already use for `/dashboard/messages`; this said
 * "Messages".
 */
const GROUPS: readonly { id: SideNavGroup; label: string | null }[] = [
  { id: 'main', label: null },
  { id: 'buying', label: 'Buying' },
  { id: 'selling', label: 'Selling' },
  { id: 'settings', label: 'Settings' },
];

const SHOP_NAV_ITEMS: readonly SideNavItem[] = [
  { href: '/dashboard', label: 'Dashboard', icon: HiOutlineHome, group: 'main' },
  {
    href: '/dashboard/messages',
    label: 'Messages',
    icon: HiOutlineChatAlt2,
    group: 'main',
    count: 'inbox',
    requiredFeature: 'messaging',
  },
  // Notifications are per-user, so no shop permission gates them
  {
    href: '/dashboard/notifications',
    label: 'Notifications',
    icon: HiOutlineBell,
    group: 'main',
    count: 'notifications',
  },
  {
    href: '/dashboard/listings',
    label: 'Listings',
    icon: HiOutlineShoppingBag,
    group: 'selling',
    requiredFeature: 'listings',
  },
  {
    href: '/dashboard/sales',
    label: 'Sales',
    icon: HiOutlineCurrencyDollar,
    group: 'selling',
    requiredFeature: 'orders',
  },
  {
    href: '/dashboard/payouts',
    label: 'Payouts',
    icon: HiOutlineCash,
    group: 'selling',
    requiredFeature: 'orders',
  },
  {
    href: '/dashboard/shop/roles',
    label: 'Roles & Permissions',
    icon: HiOutlineShieldCheck,
    group: 'settings',
    requiredFeature: 'members',
  },
  {
    href: '/dashboard/shop/settings',
    label: 'Shop Settings',
    icon: HiOutlineCog,
    group: 'settings',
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
  const items: SideNavItem[] = [
    { href: '/dashboard', label: 'Dashboard', icon: HiOutlineHome, group: 'main' },
    {
      href: '/dashboard/messages',
      label: 'Messages',
      icon: HiOutlineChatAlt2,
      group: 'main',
      count: 'inbox',
    },
    {
      href: '/dashboard/notifications',
      label: 'Notifications',
      icon: HiOutlineBell,
      group: 'main',
      count: 'notifications',
    },
    { href: '/dashboard/orders', label: 'Orders', icon: HiOutlineClipboardList, group: 'buying' },
    { href: '/dashboard/watchlist', label: 'Saved', icon: HiOutlineHeart, group: 'buying' },
    { href: '/dashboard/following', label: 'Following', icon: HiOutlineUsers, group: 'buying' },
  ];
  if (isSeller) {
    items.push(
      {
        href: '/dashboard/listings',
        label: 'Listings',
        icon: HiOutlineShoppingBag,
        group: 'selling',
      },
      { href: '/dashboard/sales', label: 'Sales', icon: HiOutlineCurrencyDollar, group: 'selling' },
      { href: '/dashboard/payouts', label: 'Payouts', icon: HiOutlineCash, group: 'selling' },
    );
  }
  if (!hasShops) {
    items.push({
      href: '/dashboard/shop/create',
      label: 'Create a Shop',
      icon: HiOutlinePlusCircle,
      group: 'selling',
    });
  }
  items.push({
    href: '/dashboard/account',
    label: 'Account',
    icon: HiOutlineUserCircle,
    group: 'settings',
  });
  return items;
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

  // The same two counts the tab bar and the account avatar show as dots; here there is room for
  // the number.
  const badges = useShellBadges();

  const activeHref = getActiveHref(
    pathname,
    items.map((item) => item.href),
  );

  const counts = { inbox: badges.inboxCount, notifications: badges.accountCount };

  return (
    <nav aria-label="Dashboard" className={styles.sideNav}>
      {GROUPS.map((group) => {
        const groupItems = items.filter((item) => item.group === group.id);
        if (groupItems.length === 0) return null;
        const labelId = `side-nav-${group.id}`;
        return (
          <div key={group.id} className={styles.group}>
            {group.label && (
              <p id={labelId} className={styles.groupLabel}>
                {group.label}
              </p>
            )}
            <ul className={styles.list} aria-labelledby={group.label ? labelId : undefined}>
              {groupItems.map((item) => {
                const Icon = item.icon;
                const isActive = item.href === activeHref;
                const count = item.count ? counts[item.count] : 0;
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
                      {count > 0 && (
                        <span className={styles.count}>
                          <span aria-hidden="true">{count > 99 ? '99+' : count}</span>
                          <span className="sr-only">, {count} unread</span>
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}
