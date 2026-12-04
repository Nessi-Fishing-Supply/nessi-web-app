'use client';

import React from 'react';
import Link from 'next/link';
import { HiOutlineUser } from 'react-icons/hi';
import Avatar from '@/components/controls/avatar';
import Button from '@/components/controls/button';
import { useAuth } from '@/features/auth/context';
import AccountMenu from '@/features/shell/components/account-menu';
import { ACCOUNT_MENU_ID, ACCOUNT_TRIGGER_ID } from '@/features/shell/constants';
import { useShellBadges } from '@/features/shell/hooks/use-shell-badges';
import { useShellIdentity } from '@/features/shell/hooks/use-shell-identity';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import useShellStore from '@/features/shell/stores/shell-store';
import styles from './account-trigger.module.scss';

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

  if (!isReady) {
    return <span aria-hidden="true" className={styles.placeholder} />;
  }

  if (!isAuthenticated) {
    return (
      <Button
        iconOnly
        variant="quiet"
        ariaLabel="Sign in"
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
      >
        {avatar}
      </button>
      <AccountMenu />
    </div>
  );
}
