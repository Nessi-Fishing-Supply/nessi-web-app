'use client';

import { useState, useId, useCallback } from 'react';
import Button from '@/components/controls/button';
import BottomSheet from '@/components/layout/bottom-sheet';
import { useToast } from '@/components/indicators/toast/context';
import { useCreateOffer } from '@/features/messaging/hooks/use-create-offer';
import { useOfferActions } from '@/features/messaging/hooks/use-offer-actions';
import {
  validateOfferAmount,
  calculateDefaultOffer,
  calculateMinOffer,
} from '@/features/messaging/utils/offer-validation';
import { formatPrice, formatPriceExact } from '@/features/shared/utils/format';
import styles from './offer-sheet.module.scss';

interface OfferSheetProps {
  isOpen: boolean;
  onClose: () => void;
  listingId: string;
  listingTitle: string;
  listingPriceCents: number;
  sellerId: string;
  mode: 'create' | 'counter';
  currentOfferAmountCents?: number;
  offerId?: string;
  onOfferCreated?: (offer: { thread_id: string }) => void;
}

function centsToDollars(cents: number): string {
  return (cents / 100).toFixed(2);
}

/**
 * DS overlay type #3 — "make an offer (bottom sheet, 70% floor, error validation)"
 * (`docs/design/v1/components/extraction.md:416`). It was named a sheet and rendered as a centered
 * modal; the owner's 2026-09-05 ruling put the component and its name back in agreement.
 */
function dollarsToCents(dollars: string): number {
  const parsed = parseFloat(dollars);
  if (isNaN(parsed)) return 0;
  return Math.round(parsed * 100);
}

export default function OfferSheet({
  isOpen,
  onClose,
  listingId,
  listingTitle,
  listingPriceCents,
  sellerId,
  mode,
  currentOfferAmountCents,
  offerId,
  onOfferCreated,
}: OfferSheetProps) {
  const errorId = useId();
  const { showToast } = useToast();

  const defaultCents =
    mode === 'counter' && currentOfferAmountCents
      ? currentOfferAmountCents
      : calculateDefaultOffer(listingPriceCents);

  const [inputValue, setInputValue] = useState(() => centsToDollars(defaultCents));
  const [error, setError] = useState<string | null>(null);

  const amountCents = dollarsToCents(inputValue);
  const minCents = calculateMinOffer(listingPriceCents);

  /** The reason an amount cannot be sent, in words a member can act on; null when it can. */
  const amountError = useCallback(
    (cents: number): string | null => {
      if (validateOfferAmount(cents, listingPriceCents).valid) return null;
      if (cents >= listingPriceCents) {
        return `Offers have to be below the asking price of ${formatPriceExact(listingPriceCents)}. At that price, add it to your cart and buy it now.`;
      }
      return `Minimum offer is ${formatPriceExact(minCents)}`;
    },
    [listingPriceCents, minCents],
  );

  const createOffer = useCreateOffer({
    onSuccess: (offer) => {
      showToast({
        message: 'Offer sent!',
        description: 'Your offer has been submitted to the seller.',
        type: 'success',
      });
      onClose();
      onOfferCreated?.({ thread_id: offer.thread_id });
    },
    onError: (err) => {
      showToast({
        message: 'Your offer was not sent',
        description: err?.message || 'Something went wrong. Please try again.',
        type: 'error',
      });
    },
  });

  const offerActions = useOfferActions({
    offerId: offerId ?? '',
    onSuccess: () => {
      showToast({
        message: 'Counter sent!',
        description: 'Your counter offer has been submitted.',
        type: 'success',
      });
      onClose();
    },
    onError: (err) => {
      showToast({
        message: 'Your counter-offer was not sent',
        description: err?.message || 'Something went wrong. Please try again.',
        type: 'error',
      });
    },
  });

  const isPending = createOffer.isPending || offerActions.counter.isPending;

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = e.target.value;
      // Allow only numeric and single decimal point
      if (val !== '' && !/^\d*\.?\d{0,2}$/.test(val)) return;
      setInputValue(val);

      setError(amountError(dollarsToCents(val)));
    },
    [amountError],
  );

  const handleBlur = useCallback(() => {
    if (inputValue === '') return;
    const cents = dollarsToCents(inputValue);
    setInputValue(centsToDollars(cents));
  }, [inputValue]);

  const handleSubmit = useCallback(() => {
    const problem = amountError(amountCents);
    if (problem) {
      setError(problem);
      return;
    }

    if (mode === 'create') {
      createOffer.mutate({ listingId, sellerId, amountCents });
    } else if (offerId) {
      offerActions.counter.mutate({ amountCents });
    }
  }, [
    amountCents,
    amountError,
    mode,
    createOffer,
    offerActions.counter,
    listingId,
    sellerId,
    offerId,
  ]);

  const isValid = amountCents > 0 && !error;
  const buyerFee = 0; // placeholder
  const totalCents = amountCents + buyerFee;

  return (
    // The sheet renders the heading and owns the accessible name, so the hand-rolled <h2> is gone.
    <BottomSheet
      title={mode === 'create' ? 'Make an offer' : 'Counter-offer'}
      isOpen={isOpen}
      onClose={onClose}
    >
      <div className={styles.listingContext}>
        <div>
          <p className={styles.listingTitle}>{listingTitle}</p>
          <p className={styles.listingPrice}>Listed at {formatPrice(listingPriceCents)}</p>
        </div>
      </div>

      <div className={styles.inputGroup}>
        <label className={styles.inputLabel} htmlFor="offer-amount">
          {mode === 'create' ? 'Your offer' : 'Your counter-offer'}
        </label>
        <div className={styles.inputWrapper}>
          <span className={styles.currencySymbol} aria-hidden="true">
            $
          </span>
          <input
            id="offer-amount"
            type="text"
            className={`${styles.priceInput}${error ? ` ${styles.priceInputError}` : ''}`}
            value={inputValue}
            onChange={handleInputChange}
            onBlur={handleBlur}
            inputMode="decimal"
            autoComplete="off"
            placeholder="0.00"
            disabled={isPending}
            aria-required="true"
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={error ? errorId : undefined}
          />
        </div>
        {error && (
          <p id={errorId} className={styles.errorMessage} role="alert">
            {error}
          </p>
        )}
      </div>

      <div className={styles.feeBreakdown}>
        <div className={styles.feeRow}>
          <span>Offer amount</span>
          <span>{formatPriceExact(amountCents)}</span>
        </div>
        <div className={styles.feeRow}>
          <span>Buyer fee</span>
          <span>{formatPriceExact(buyerFee)}</span>
        </div>
        <div className={`${styles.feeRow} ${styles.feeRowTotal}`}>
          <span>Total</span>
          <span>{formatPriceExact(totalCents)}</span>
        </div>
      </div>

      {/* The DS sheet's CTA is the shared Button. BottomSheet's own `cta` prop cannot express a
          disabled or loading action, so it lives in the body's footer instead — see the handoff. */}
      <div className={styles.footer}>
        <Button
          variant="primary"
          size="lg"
          fullWidth
          onClick={handleSubmit}
          loading={isPending}
          disabled={!isValid || isPending}
        >
          {mode === 'create' ? 'Send offer' : 'Send counter-offer'}
        </Button>
      </div>
    </BottomSheet>
  );
}
