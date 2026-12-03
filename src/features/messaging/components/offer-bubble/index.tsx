'use client';

import { useEffect, useState } from 'react';
import { HiX } from 'react-icons/hi';
import type { OfferStatus } from '@/features/messaging/types/offer';
import { formatPrice, formatPriceExact } from '@/features/shared/utils/format';

import styles from './offer-bubble.module.scss';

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
  className?: string;
}

function getCountdown(expiresAt: Date): string {
  const diff = expiresAt.getTime() - Date.now();
  if (diff <= 0) return 'Expired';
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  if (hours > 0) return `Expires in ${hours}h ${minutes}m`;
  return `Expires in ${minutes}m`;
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
  className,
}: OfferBubbleProps) {
  // Derived from the prop on every render; the tick only re-renders it each minute. Kept in state,
  // it held the pending offer's 24h after the offer was accepted ("Price held for 23h 59m" beside a
  // system line saying 4 hours) until the next tick.
  const [, setTick] = useState(0);
  const countdown = getCountdown(expiresAt);

  useEffect(() => {
    if (status !== 'pending' && status !== 'accepted') return;
    const interval = setInterval(() => setTick((t) => t + 1), 60_000);
    return () => clearInterval(interval);
  }, [status]);

  const savingsCents = originalPrice - amount;
  const savingsPct = Math.round((savingsCents / originalPrice) * 100);

  return (
    <div className={`${styles.bubble}${className ? ` ${className}` : ''}`}>
      <span className={styles.label}>{isCounter ? 'Counter-offer' : 'Offer'}</span>
      <p className={styles.amount}>{formatPriceExact(amount)}</p>
      <p className={styles.note}>
        {savingsCents > 0
          ? `${savingsPct}% off the listed price of ${formatPrice(originalPrice)}`
          : `Listed at ${formatPrice(originalPrice)}`}
      </p>
      {status === 'pending' && <p className={styles.expiry}>{countdown}</p>}
      {status === 'accepted' && onCheckout && countdown !== 'Expired' && (
        <p className={styles.expiry}>{countdown.replace('Expires in', 'Price held for')}</p>
      )}
      {status === 'accepted' && (
        <p className={`${styles.statusBadge} ${styles.accepted}`}>Accepted</p>
      )}
      {status === 'declined' && (
        <p className={`${styles.statusBadge} ${styles.declined}`}>Declined</p>
      )}
      {status === 'countered' && (
        <p className={`${styles.statusBadge} ${styles.countered}`}>Countered</p>
      )}
      {status === 'expired' && <p className={`${styles.statusBadge} ${styles.expired}`}>Expired</p>}
      {hint && <p className={styles.note}>{hint}</p>}
      {status === 'accepted' && onCheckout && (
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.btnAccept}
            onClick={onCheckout}
            aria-busy={isPending}
          >
            Check out at {formatPriceExact(amount)}
          </button>
        </div>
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
