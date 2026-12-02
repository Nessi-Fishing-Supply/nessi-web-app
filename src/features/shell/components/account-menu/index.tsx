'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Avatar from '@/components/controls/avatar';
import Button from '@/components/controls/button';
import { getActiveHref } from '@/components/navigation/side-nav';
import { useAuth } from '@/features/auth/context';
import useContextStore from '@/features/context/stores/context-store';
import { useMember } from '@/features/members/hooks/use-member';
import ContextSwitcher from '@/features/shell/components/context-switcher';
import { ACCOUNT_MENU_ID, ACCOUNT_TRIGGER_ID } from '@/features/shell/constants';
import { useLogout } from '@/features/shell/hooks/use-logout';
import { useShellBadges } from '@/features/shell/hooks/use-shell-badges';
import { useShellIdentity } from '@/features/shell/hooks/use-shell-identity';
import useShellStore from '@/features/shell/stores/shell-store';
import { useShopPermissions } from '@/features/shops/hooks/use-shop-permissions';
import { useShopsByMember } from '@/features/shops/hooks/use-shops';
import type { ShopPermissionFeature, ShopPermissions } from '@/features/shops/types/permissions';
import { hasAccess } from '@/features/shops/utils/check-permission';
import styles from './account-menu.module.scss';

interface MenuLink {
  href: string;
  label: string;
  pill?: string;
}

/**
 * Shop-scoped feature gate, pulled out of the component so it can be unit-tested
 * with combinations the real hook can never actually produce (e.g. permissions
 * claiming full access while still pending, or outside shop context). Both the
 * `isShopCtx` and `!permissionsPending` terms are load-bearing even though
 * useShopPermissions' current defaults make them individually unreachable via
 * the real hook — they are the guard against a future hook change (e.g. adding
 * `placeholderData: keepPreviousData`) leaking a shop-management link.
 */
export function canAccessShopFeature(
  isShopCtx: boolean,
  permissionsPending: boolean,
  permissions: Partial<ShopPermissions>,
  feature: ShopPermissionFeature,
): boolean {
  return isShopCtx && !permissionsPending && hasAccess(permissions, feature);
}

/**
 * lg+ account popover. Non-modal: no scrim, no Tab trap; closes on Escape
 * (focus back to the trigger), on focusout to outside, on click-outside and
 * when the session ends. Rendered by AccountTrigger inside the sticky header.
 */
export default function AccountMenu() {
  const accountMenuOpen = useShellStore.use.accountMenuOpen();
  return accountMenuOpen ? <AccountMenuPanel /> : null;
}

function focusTrigger() {
  document.getElementById(ACCOUNT_TRIGGER_ID)?.focus();
}

function isInsideTrigger(node: Node | null) {
  return !!node && !!document.getElementById(ACCOUNT_TRIGGER_ID)?.contains(node);
}

function AccountMenuPanel() {
  const closeAccountMenu = useShellStore.use.closeAccountMenu();
  const signingOut = useShellStore.use.signingOut();
  const { user, isAuthenticated } = useAuth();
  const { displayName, avatarUrl, isShop, colorSeed, memberName, shopName } = useShellIdentity();
  const { accountDot } = useShellBadges();
  const logout = useLogout();
  const activeContext = useContextStore.use.activeContext();
  const pathname = usePathname();
  const rootRef = useRef<HTMLDivElement>(null);
  const linkRefs = useRef<Array<HTMLAnchorElement | null>>([]);

  const isShopCtx = activeContext.type === 'shop';
  const shopId = activeContext.type === 'shop' ? activeContext.shopId : '';

  const { data: member } = useMember(user?.id ?? '', !!user);
  const { data: shops, isLoading: shopsLoading } = useShopsByMember(user?.id ?? '', !!user);
  const { permissions, isPending: permissionsPending } = useShopPermissions(shopId);

  const isSeller = member?.is_seller === true;
  // Loading counts as "has shops" so the Create-a-shop link never flashes (SideNav rule).
  const hasShops = shopsLoading || (shops?.length ?? 0) > 0;
  const can = (feature: ShopPermissionFeature) =>
    canAccessShopFeature(isShopCtx, permissionsPending, permissions, feature);

  // The panel mounts when the store opens it, so mount === open.
  useEffect(() => {
    linkRefs.current[0]?.focus();
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeAccountMenu();
        focusTrigger();
      }
    };
    const onMouseDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (rootRef.current?.contains(target)) return;
      // The trigger's own click toggles the menu; closing here too would reopen it.
      if (isInsideTrigger(target)) return;
      closeAccountMenu();
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onMouseDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, [closeAccountMenu]);

  useEffect(() => {
    if (!isAuthenticated) closeAccountMenu();
  }, [isAuthenticated, closeAccountMenu]);

  const handleBlur = (event: React.FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget as Node | null;
    // Chrome fires focusout with relatedTarget null whenever focus lands on <body> —
    // clicking the panel's own padding or identity block, dragging its scrollbar, or
    // switching windows all do this. The mousedown listener above already closes on
    // genuine outside clicks, so there is nothing to do here without a relatedTarget.
    if (!next) return;
    if (rootRef.current?.contains(next)) return;
    if (isInsideTrigger(next)) return;
    closeAccountMenu();
  };

  // Non-modal popover arrow-key movement (APG menu pattern): only takes over when focus
  // is already on one of this list's own links, so it never fights ContextSwitcher's own
  // listbox key handling (that handler calls preventDefault, which this checks for too).
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.defaultPrevented) return;
    const items = linkRefs.current.filter((el): el is HTMLAnchorElement => !!el);
    const currentIndex = items.indexOf(document.activeElement as HTMLAnchorElement);
    if (currentIndex === -1) return;
    let nextIndex: number;
    switch (event.key) {
      case 'ArrowDown':
        nextIndex = (currentIndex + 1) % items.length;
        break;
      case 'ArrowUp':
        nextIndex = (currentIndex - 1 + items.length) % items.length;
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = items.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    items[nextIndex]?.focus();
  };

  const links: MenuLink[] = [
    // Intentionally 'Dashboard', not routes.ts's DASHBOARD_TITLES['/dashboard']
    // ('Account') — this is the hub entry link, not a claim about the landed
    // page's own title. Every other label below must match its routes.ts entry.
    { href: '/dashboard', label: 'Dashboard' },
    {
      href: '/dashboard/notifications',
      label: 'Notifications',
      pill: accountDot ? 'New' : undefined,
    },
  ];
  // Matches SideNav: Messages is unconditional outside shop context, gated by the
  // `messaging` shop permission inside it.
  if (!isShopCtx || can('messaging')) {
    // Matches routes.ts: DASHBOARD_TITLES['/dashboard/messages'] = 'Inbox', and
    // TABS labels the same destination's bottom tab 'Inbox' too.
    links.push({ href: '/dashboard/messages', label: 'Inbox' });
  }
  links.push(
    { href: '/dashboard/orders', label: 'Orders' },
    // Matches routes.ts: DASHBOARD_TITLES['/dashboard/watchlist'] = 'Saved', and
    // TABS labels the same destination's bottom tab 'Saved' too.
    { href: '/dashboard/watchlist', label: 'Saved' },
    { href: '/dashboard/following', label: 'Following' },
  );
  if ((!isShopCtx && isSeller) || can('listings')) {
    links.push({ href: '/dashboard/listings', label: 'Listings' });
    links.push({ href: '/dashboard/sales', label: 'Sales' });
  }
  if (!isShopCtx && isSeller) links.push({ href: '/dashboard/payouts', label: 'Payouts' });
  if (can('shop_settings'))
    // Matches routes.ts: DASHBOARD_TITLES['/dashboard/shop/settings'] = 'Shop settings'
    // (sentence case, matching every other label in this list).
    links.push({ href: '/dashboard/shop/settings', label: 'Shop settings' });
  if (can('members')) links.push({ href: '/dashboard/shop/roles', label: 'Roles & permissions' });
  if (!hasShops) links.push({ href: '/dashboard/shop/create', label: 'Create a shop' });
  links.push({ href: '/dashboard/account', label: 'Account settings' });
  links.push({ href: '/help', label: 'Help' });

  const activeHref = getActiveHref(
    pathname,
    links.map((link) => link.href),
  );

  return (
    <div
      ref={rootRef}
      id={ACCOUNT_MENU_ID}
      role="dialog"
      aria-label="Account"
      className={styles.menu}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
    >
      <div className={styles.identity}>
        <Avatar
          size="md"
          name={displayName || 'Account'}
          imageUrl={avatarUrl ?? undefined}
          isShop={isShop}
          colorSeed={colorSeed}
          decorative
        />
        <div className={styles.identityText}>
          <p className={styles.name}>{displayName}</p>
          {isShop && shopName && memberName ? (
            <p className={styles.meta}>
              Acting as {shopName} · Logged in as {memberName}
            </p>
          ) : null}
        </div>
      </div>

      {(shops?.length ?? 0) > 0 ? (
        <div className={styles.section}>
          <ContextSwitcher onSwitched={closeAccountMenu} />
        </div>
      ) : null}

      <ul className={styles.list}>
        {links.map((link, index) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className={styles.item}
              onClick={closeAccountMenu}
              aria-current={link.href === activeHref ? 'page' : undefined}
              ref={(el) => {
                linkRefs.current[index] = el;
              }}
            >
              <span>{link.label}</span>
              {link.pill ? <span className={styles.pill}>{link.pill}</span> : null}
            </Link>
          </li>
        ))}
      </ul>

      <div className={styles.footer}>
        <Button onClick={logout} fullWidth loading={signingOut}>
          Log out
        </Button>
      </div>
    </div>
  );
}
