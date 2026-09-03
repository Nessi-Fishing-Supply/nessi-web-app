'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import Avatar from '@/components/controls/avatar';
import Button from '@/components/controls/button';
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
import type { ShopPermissionFeature } from '@/features/shops/types/permissions';
import { hasAccess } from '@/features/shops/utils/check-permission';
import styles from './account-menu.module.scss';

interface MenuLink {
  href: string;
  label: string;
  pill?: string;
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
  const { user, isAuthenticated } = useAuth();
  const { displayName, avatarUrl, isShop, colorSeed, memberName, shopName } = useShellIdentity();
  const { accountDot } = useShellBadges();
  const logout = useLogout();
  const activeContext = useContextStore.use.activeContext();
  const rootRef = useRef<HTMLDivElement>(null);
  const firstLinkRef = useRef<HTMLAnchorElement>(null);

  const isShopCtx = activeContext.type === 'shop';
  const shopId = activeContext.type === 'shop' ? activeContext.shopId : '';

  const { data: member } = useMember(user?.id ?? '', !!user);
  const { data: shops, isLoading: shopsLoading } = useShopsByMember(user?.id ?? '', !!user);
  const { permissions, isPending: permissionsPending } = useShopPermissions(shopId);

  const isSeller = member?.is_seller === true;
  // Loading counts as "has shops" so the Create-a-shop link never flashes (SideNav rule).
  const hasShops = shopsLoading || (shops?.length ?? 0) > 0;
  const can = (feature: ShopPermissionFeature) =>
    isShopCtx && !permissionsPending && hasAccess(permissions, feature);

  // The panel mounts when the store opens it, so mount === open.
  useEffect(() => {
    firstLinkRef.current?.focus();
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
    if (next && rootRef.current?.contains(next)) return;
    if (isInsideTrigger(next)) return;
    closeAccountMenu();
  };

  const links: MenuLink[] = [
    { href: '/dashboard', label: 'Account hub' },
    {
      href: '/dashboard/notifications',
      label: 'Notifications',
      pill: accountDot ? 'New' : undefined,
    },
    { href: '/dashboard/messages', label: 'Messages' },
    { href: '/dashboard/orders', label: 'Orders' },
    { href: '/dashboard/watchlist', label: 'Saved' },
    { href: '/dashboard/following', label: 'Following' },
  ];
  if ((!isShopCtx && isSeller) || can('listings')) {
    links.push({ href: '/dashboard/listings', label: 'Listings' });
    links.push({ href: '/dashboard/sales', label: 'Sales' });
  }
  if (!isShopCtx && isSeller) links.push({ href: '/dashboard/payouts', label: 'Payouts' });
  if (can('shop_settings'))
    links.push({ href: '/dashboard/shop/settings', label: 'Shop settings' });
  if (can('members')) links.push({ href: '/dashboard/shop/roles', label: 'Roles & permissions' });
  if (!hasShops) links.push({ href: '/dashboard/shop/create', label: 'Create a shop' });
  links.push({ href: '/dashboard/account', label: 'Account settings' });

  return (
    <div
      ref={rootRef}
      id={ACCOUNT_MENU_ID}
      role="dialog"
      aria-label="Account"
      className={styles.menu}
      onBlur={handleBlur}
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
              ref={index === 0 ? firstLinkRef : undefined}
            >
              <span>{link.label}</span>
              {link.pill ? <span className={styles.pill}>{link.pill}</span> : null}
            </Link>
          </li>
        ))}
      </ul>

      <div className={styles.footer}>
        <Button onClick={logout} fullWidth>
          Log out
        </Button>
      </div>
    </div>
  );
}
