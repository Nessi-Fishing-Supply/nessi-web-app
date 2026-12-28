'use client';

import { useEffect, useRef, useState } from 'react';
import { HiOutlineClock } from 'react-icons/hi';
import Button from '@/components/controls/button';
import Pill, { type PillColor } from '@/components/indicators/pill';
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

/** The settled statuses as the DS status chip; a pending offer shows its countdown instead. */
const STATUS_PILL: Partial<Record<OfferStatus, { label: string; color: PillColor }>> = {
  accepted: { label: 'Accepted', color: 'success' },
  declined: { label: 'Declined', color: 'error' },
  countered: { label: 'Countered', color: 'default' },
  expired: { label: 'Expired', color: 'default' },
};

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

  // Live: someone can still act on it (answer it, or check out). Anything else is history and
  // recedes, so the one offer that matters is the one that stands out in a long thread.
  const isLive = !resolution && (status === 'pending' || status === 'accepted');
  const pill = resolution
    ? {
        label: resolution.title,
        color: (resolution.kind === 'bought' || resolution.kind === 'sold'
          ? 'success'
          : 'default') as PillColor,
      }
    : STATUS_PILL[status];
  const timeLeft =
    resolution || countdown === 'Expired'
      ? null
      : status === 'pending'
        ? countdown
        : status === 'accepted' && onCheckout
          ? countdown.replace('Expires in', 'Price held for')
          : null;
  const hasAnswers = status === 'pending' && !!(onAccept || onCounter || onDecline);
  const hasCheckout = !resolution && status === 'accepted' && !!onCheckout;
  const hasFooter =
    !!hint ||
    hasAnswers ||
    hasCheckout ||
    !!resolution?.detail ||
    !!resolution?.link ||
    !!(resolution?.canOfferAgain && onOfferAgain);

  return (
    <div
      className={`${styles.bubble} ${isLive ? styles.live : styles.settled}${className ? ` ${className}` : ''}`}
      ref={bubbleRef}
    >
      <div className={styles.head}>
        <span className={styles.label}>{isCounter ? 'Counter-Offer' : 'Offer'}</span>
        {pill && (
          <p ref={statusRef} className={styles.status}>
            <Pill color={pill.color}>{pill.label}</Pill>
          </p>
        )}
      </div>

      <div className={styles.figure}>
        <p className={styles.amount}>{formatPriceExact(amount)}</p>
        {savingsCents > 0 && <Pill color="default">{savingsPct}% Off</Pill>}
      </div>
      <p className={styles.note}>Listed at {formatPrice(originalPrice)}</p>

      {timeLeft && (
        <p className={styles.expiry}>
          <HiOutlineClock aria-hidden="true" />
          <span>{timeLeft}</span>
        </p>
      )}

      {hasFooter && (
        <div className={styles.footer}>
          {resolution?.detail && <p className={styles.note}>{resolution.detail}</p>}
          {hint && !resolution && <p className={styles.turn}>{hint}</p>}

          {resolution?.link && (
            <Button href={resolution.link.href} variant="ghost" size="sm" fullWidth>
              {resolution.link.label}
            </Button>
          )}
          {resolution?.canOfferAgain && onOfferAgain && (
            <Button variant="ghost" size="sm" fullWidth onClick={onOfferAgain}>
              Make Another Offer
            </Button>
          )}

          {hasCheckout && (
            <Button
              size="sm"
              fullWidth
              onClick={onCheckout}
              loading={isPending}
              aria-describedby={checkoutProblem ? 'offer-checkout-problem' : undefined}
            >
              Check Out at {formatPriceExact(amount)}
            </Button>
          )}
          {hasCheckout && checkoutProblem && (
            <p id="offer-checkout-problem" className={styles.problem} role="alert">
              {checkoutProblem}
            </p>
          )}

          {hasAnswers && (
            <div className={styles.actions}>
              {onAccept && (
                <Button size="sm" onClick={onAccept} loading={isPending} loader={null}>
                  Accept
                </Button>
              )}
              {onCounter && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onCounter}
                  loading={isPending}
                  loader={null}
                >
                  Counter
                </Button>
              )}
              {onDecline && (
                <Button
                  variant="danger"
                  outline
                  size="sm"
                  className={styles.decline}
                  onClick={onDecline}
                  ariaLabel="Decline Offer"
                  loading={isPending}
                  loader={null}
                >
                  Decline
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
