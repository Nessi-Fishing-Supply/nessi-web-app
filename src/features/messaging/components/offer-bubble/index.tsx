'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { HiX } from 'react-icons/hi';
import type { OfferStatus } from '@/features/messaging/types/offer';
import type { AcceptedOfferResolution } from '@/features/messaging/utils/offer-state';
import { formatPrice, formatPriceExact } from '@/features/shared/utils/format';
import { formatCountdown } from '@/features/shared/utils/dates';
import { useRecoverFocus } from '@/features/shared/hooks/use-recover-focus';

import styles from './offer-bubble.module.scss';

/** What is said when the offer's status changes under the reader's focus. */
const STATUS_ANNOUNCEMENT: Record<OfferStatus, string | undefined> = {
  pending: undefined,
  accepted: 'Offer accepted',
  declined: 'Offer declined',
  countered: 'Offer countered',
  expired: 'Offer expired',
};

interface OfferBubbleProps {
  amount: number;
  originalPrice: number;
  expiresAt: Date;
  status: OfferStatus;
  onAccept?: () => void;
  onCounter?: () => void;
  onDecline?: () => void;
  isPending?: boolean;
  /** A counter-offer rather than an opening offer. */
  isCounter?: boolean;
  /** Accepted, and the viewer is the buyer: take them to checkout at this price. */
  onCheckout?: () => void;
  /** A line under the status for the viewer, such as "Waiting for Tom to answer". */
  hint?: string;
  /**
   * How an accepted offer ended (bought, sold, sold to someone else, taken down, expired). Replaces
   * the status, countdown and checkout: nothing about it is live any more.
   */
  resolution?: AcceptedOfferResolution | null;
  /** The buyer's "Make another offer", shown on an expired accepted offer that allows it. */
  onOfferAgain?: () => void;
  /** Why the last checkout attempt could not go ahead, said next to the button. */
  checkoutProblem?: string | null;
  className?: string;
}

function getCountdown(expiresAt: Date): string {
  const left = formatCountdown(expiresAt);
  return left ? `Expires in ${left}` : 'Expired';
}

export default function OfferBubble({
  amount,
  originalPrice,
  expiresAt,
  status,
  onAccept,
  onCounter,
  onDecline,
  isPending = false,
  isCounter = false,
  onCheckout,
  hint,
  resolution,
  onOfferAgain,
  checkoutProblem,
  className,
}: OfferBubbleProps) {
  // Derived from the prop on every render; the tick only re-renders it each minute. Kept in state,
  // it held the pending offer's 24h after the offer was accepted ("Price held for 23h 59m" beside a
  // system line saying 4 hours) until the next tick.
  const [, setTick] = useState(0);
  const countdown = getCountdown(expiresAt);

  useEffect(() => {
    if ((status !== 'pending' && status !== 'accepted') || resolution) return;
    const interval = setInterval(() => setTick((t) => t + 1), 60_000);
    return () => clearInterval(interval);
  }, [status, resolution]);

  // Accept, Counter and Decline are gone once the offer is answered: focus the new status and
  // say it, rather than dropping the reader to the top of the page.
  const bubbleRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const statusText = resolution ? resolution.title : STATUS_ANNOUNCEMENT[status];
  useRecoverFocus(bubbleRef, statusRef, `${status}:${resolution?.kind ?? ''}`, () => statusText);

  const savingsCents = originalPrice - amount;
  const savingsPct = Math.round((savingsCents / originalPrice) * 100);

  return (
    <div className={`${styles.bubble}${className ? ` ${className}` : ''}`} ref={bubbleRef}>
      <span className={styles.label}>{isCounter ? 'Counter-offer' : 'Offer'}</span>
      <p className={styles.amount}>{formatPriceExact(amount)}</p>
      <p className={styles.note}>
        {savingsCents > 0
          ? `${savingsPct}% off the listed price of ${formatPrice(originalPrice)}`
          : `Listed at ${formatPrice(originalPrice)}`}
      </p>
      {resolution ? (
        <div className={styles.resolution}>
          <p
            ref={statusRef}
            className={`${styles.statusBadge} ${styles[`resolution_${resolution.kind}`] ?? ''}`}
          >
            {resolution.title}
          </p>
          {resolution.detail && <p className={styles.note}>{resolution.detail}</p>}
          {resolution.link && (
            <Link href={resolution.link.href} className={styles.resolutionLink}>
              {resolution.link.label}
            </Link>
          )}
          {resolution.canOfferAgain && onOfferAgain && (
            <div className={styles.actions}>
              <button type="button" className={styles.btnCounter} onClick={onOfferAgain}>
                Make another offer
              </button>
            </div>
          )}
        </div>
      ) : (
        <>
          {status === 'pending' && <p className={styles.expiry}>{countdown}</p>}
          {status === 'accepted' && onCheckout && countdown !== 'Expired' && (
            <p className={styles.expiry}>{countdown.replace('Expires in', 'Price held for')}</p>
          )}
          {status === 'accepted' && (
            <p ref={statusRef} className={`${styles.statusBadge} ${styles.accepted}`}>
              Accepted
            </p>
          )}
          {status === 'declined' && (
            <p ref={statusRef} className={`${styles.statusBadge} ${styles.declined}`}>
              Declined
            </p>
          )}
          {status === 'countered' && (
            <p ref={statusRef} className={`${styles.statusBadge} ${styles.countered}`}>
              Countered
            </p>
          )}
          {status === 'expired' && (
            <p ref={statusRef} className={`${styles.statusBadge} ${styles.expired}`}>
              Expired
            </p>
          )}
          {hint && <p className={styles.note}>{hint}</p>}
          {status === 'accepted' && onCheckout && (
            <div className={styles.actions}>
              <button
                type="button"
                className={styles.btnAccept}
                onClick={onCheckout}
                aria-busy={isPending}
                aria-describedby={checkoutProblem ? 'offer-checkout-problem' : undefined}
              >
                Check out at {formatPriceExact(amount)}
              </button>
            </div>
          )}
          {status === 'accepted' && onCheckout && checkoutProblem && (
            <p id="offer-checkout-problem" className={styles.problem} role="alert">
              {checkoutProblem}
            </p>
          )}
        </>
      )}
      {status === 'pending' && (onAccept || onCounter || onDecline) && (
        <div className={styles.actions}>
          {onAccept && (
            <button
              type="button"
              className={styles.btnAccept}
              onClick={onAccept}
              aria-busy={isPending}
            >
              Accept
            </button>
          )}
          {onCounter && (
            <button
              type="button"
              className={styles.btnCounter}
              onClick={onCounter}
              aria-busy={isPending}
            >
              Counter
            </button>
          )}
          {onDecline && (
            <button
              type="button"
              className={styles.btnDecline}
              onClick={onDecline}
              aria-label="Decline offer"
              aria-busy={isPending}
            >
              <HiX aria-hidden="true" />
              Decline
            </button>
          )}
        </div>
      )}
    </div>
  );
}
