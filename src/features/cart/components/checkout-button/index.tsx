'use client';

import Link from 'next/link';
import Button from '@/components/controls/button';
import buttonStyles from '@/components/controls/button/button.module.scss';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';

import styles from './checkout-button.module.scss';

interface CheckoutButtonProps {
  isAuthenticated: boolean;
  /** Why checkout is unavailable, said next to the button. Null when it is available. */
  blockedReason?: string | null;
  fullWidth?: boolean;
  /** Visible label; the sign-in prompt for a guest is always "Sign in to check out". */
  label?: string;
  /** Unique per placement so each disabled button points at its own reason text. */
  reasonId: string;
  /** Something the shopper should know about an available checkout, said under the button. */
  note?: string | null;
}

/**
 * The one way forward from the cart. Signed in, a real link to `/checkout`; a guest opens the
 * sign-in dialog and continues to `/checkout` afterwards. It is disabled only with a stated reason.
 */
export default function CheckoutButton({
  isAuthenticated,
  blockedReason = null,
  fullWidth = false,
  label = 'Checkout',
  reasonId,
  note = null,
}: CheckoutButtonProps) {
  if (blockedReason) {
    return (
      <div className={styles.wrap}>
        <Button variant="primary" fullWidth={fullWidth} disabled aria-describedby={reasonId}>
          {label}
        </Button>
        <p id={reasonId} className={styles.reason}>
          {blockedReason}
        </p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <Button
        variant="primary"
        fullWidth={fullWidth}
        onClick={() =>
          useAuthModalStore.getState().openLogin({
            reason: 'checkout',
            continueWith: { kind: 'href', href: '/checkout' },
          })
        }
      >
        Sign in to check out
      </Button>
    );
  }

  const classes = [
    buttonStyles.base,
    buttonStyles.primary,
    buttonStyles.md,
    fullWidth ? buttonStyles.fullWidth : '',
  ]
    .filter(Boolean)
    .join(' ');

  const link = (
    <Link href="/checkout" className={classes} aria-describedby={note ? reasonId : undefined}>
      {label}
    </Link>
  );
  if (!note) return link;
  return (
    <div className={styles.wrap}>
      {link}
      <p id={reasonId} className={styles.reason}>
        {note}
      </p>
    </div>
  );
}
