'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { HiOutlineUser } from 'react-icons/hi';
import Avatar from '@/components/controls/avatar';
import Button from '@/components/controls/button';
import { useAuth } from '@/features/auth/context';
import { ACCOUNT_MENU_ID, ACCOUNT_TRIGGER_ID } from '@/features/shell/constants';
import { useDeferredMount } from '@/features/shell/hooks/use-deferred-mount';
import { useShellBadges } from '@/features/shell/hooks/use-shell-badges';
import { useShellIdentity } from '@/features/shell/hooks/use-shell-identity';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import useShellStore from '@/features/shell/stores/shell-store';
import styles from './account-trigger.module.scss';

// The popover (its links, the identity switcher, sign-out) only exists for a signed-in member at
// lg and only after a click, so its code is split out of the JavaScript every page loads first
// (about 4 KB gzip that a guest never ran). It mounts closed once the browser is idle, or at once
// when opened or when the trigger is pointed at or focused, so the click finds it ready.
const loadAccountMenu = () => import('@/features/shell/components/account-menu');
const AccountMenu = dynamic(() => import('@/features/shell/components/account-menu'), {
  ssr: false,
});

/**
 * Top-right account control of the brand TopBar.
 * - not ready: fixed --min-touch-target (44px) placeholder (no guest → member flash, no layout shift)
 * - guest: ghost circle button that opens the login modal directly
 * - member: `<Link href="/dashboard">` below lg and a popover trigger at lg,
 *   both wrapping a decorative Avatar; the control carries the accessible name.
 */
export default function AccountTrigger() {
  const { isAuthenticated } = useAuth();
  const { isReady, displayName, avatarUrl, isShop, colorSeed } = useShellIdentity();
  const { accountDot } = useShellBadges();
  const accountMenuOpen = useShellStore.use.accountMenuOpen();
  const toggleAccountMenu = useShellStore.use.toggleAccountMenu();
  const menuMounted = useDeferredMount(accountMenuOpen);

  if (!isReady) {
    return <span aria-hidden="true" className={styles.placeholder} />;
  }

  if (!isAuthenticated) {
    return (
      <Button
        iconOnly
        variant="quiet"
        ariaLabel="Sign In"
        className={styles.guest}
        data-preload-dialog="auth"
        onClick={(event) =>
          useAuthModalStore.getState().openLogin({ returnFocusTo: event.currentTarget })
        }
      >
        <span className={styles.ghost}>
          <HiOutlineUser aria-hidden="true" />
        </span>
      </Button>
    );
  }

  const label = accountDot ? 'Account, new notifications' : 'Account';
  const avatar = (
    <span className={`${styles.avatarWrap} ${isShop ? '' : styles.ring}`}>
      <Avatar
        size="md"
        name={displayName || 'Account'}
        imageUrl={avatarUrl ?? undefined}
        isShop={isShop}
        colorSeed={colorSeed}
        hasDot={accountDot}
        decorative
      />
    </span>
  );

  return (
    <div className={styles.root}>
      <Link href="/dashboard" className={styles.belowLg} aria-label={label}>
        {avatar}
      </Link>
      <button
        id={ACCOUNT_TRIGGER_ID}
        type="button"
        className={styles.lgUp}
        aria-haspopup="dialog"
        aria-expanded={accountMenuOpen}
        aria-controls={ACCOUNT_MENU_ID}
        aria-label={label}
        onClick={toggleAccountMenu}
        onPointerEnter={() => void loadAccountMenu()}
        onFocus={() => void loadAccountMenu()}
      >
        {avatar}
      </button>
      {menuMounted ? <AccountMenu /> : null}
    </div>
  );
}
