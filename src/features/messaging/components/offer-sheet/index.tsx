'use client';

import { useState, useId, useCallback } from 'react';
import Photo from '@/components/media/photo';
import { listingThumbnail } from '@/features/listings/utils/listing-thumbnail';
import Button from '@/components/controls/button';
import BottomSheet from '@/components/layout/bottom-sheet';
import { useToast } from '@/components/indicators/toast/context';
import { useCreateOffer } from '@/features/messaging/hooks/use-create-offer';
import { useOfferActions } from '@/features/messaging/hooks/use-offer-actions';
import {
  validateOfferAmount,
  calculateDefaultOffer,
  calculateMinOffer,
  OFFER_EXPIRY_HOURS,
} from '@/features/messaging/utils/offer-validation';
import { formatPrice, formatPriceExact, centsToInputValue } from '@/features/shared/utils/format';
import styles from './offer-sheet.module.scss';

interface OfferSheetProps {
  isOpen: boolean;
  onClose: () => void;
  listingId: string;
  listingTitle: string;
  listingPriceCents: number;
  /** The listing's photo, shown beside its title when the caller has it. */
  listingImageUrl?: string | null;
  /** The cover's focal point (`coverFocus(listing)`); absent when it is the center. */
  listingImageFocus?: { x: number; y: number } | null;
  sellerId: string;
  mode: 'create' | 'counter';
  currentOfferAmountCents?: number;
  offerId?: string;
  onOfferCreated?: (offer: { thread_id: string }) => void;
}

/**
 * DS overlay type #3 — "make an offer (bottom sheet, 70% floor, error validation)"
 * (`docs/design/v1/components/extraction.md:416`). It was named a sheet and rendered as a centered
 * modal; the owner's 2026-09-05 ruling put the component and its name back in agreement.
 */
/** The amounts offered as one-tap choices: this much off the asking price. */
const SUGGESTED_DISCOUNTS = [5, 10, 15, 20];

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
  listingImageUrl,
  listingImageFocus,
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

  const [inputValue, setInputValue] = useState(() => centsToInputValue(defaultCents));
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
        message: 'Offer Sent',
        description: 'Your offer has been submitted to the seller.',
        type: 'success',
      });
      onClose();
      onOfferCreated?.({ thread_id: offer.thread_id });
    },
    onError: (err) => {
      showToast({
        message: 'Couldn’t send your offer',
        description: err?.message || 'Check your connection and try again.',
        type: 'error',
      });
    },
  });

  const offerActions = useOfferActions({
    offerId: offerId ?? '',
    onSuccess: () => {
      showToast({
        message: 'Counter-Offer Sent',
        description: 'Your counter offer has been submitted.',
        type: 'success',
      });
      onClose();
    },
    onError: (err) => {
      showToast({
        message: 'Couldn’t send your counter-offer',
        description: err?.message || 'Check your connection and try again.',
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
    setInputValue(centsToInputValue(cents));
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
  const thumbnail = listingImageUrl ? listingThumbnail(listingImageUrl) : null;
  const theirOfferCents = mode === 'counter' ? currentOfferAmountCents : undefined;

  // One-tap amounts, as a share off the asking price: only the ones that can be sent, and never
  // the amount already on the table.
  const suggestions = SUGGESTED_DISCOUNTS.map((percent) => ({
    percent,
    cents: Math.round((listingPriceCents * (100 - percent)) / 100),
  })).filter(
    ({ cents }) => validateOfferAmount(cents, listingPriceCents).valid && cents !== theirOfferCents,
  );
  const pickSuggestion = (cents: number) => {
    setInputValue(centsToInputValue(cents));
    setError(null);
  };

  // What the typed amount means against the asking price, said under the field as it changes.
  const percentOff =
    isValid && listingPriceCents > 0
      ? Math.round(((listingPriceCents - amountCents) / listingPriceCents) * 100)
      : 0;

  return (
    // The sheet renders the heading and owns the accessible name, so the hand-rolled <h2> is gone.
    <BottomSheet
      title={mode === 'create' ? 'Make an Offer' : 'Counter-Offer'}
      isOpen={isOpen}
      onClose={onClose}
    >
      <div className={styles.listingContext}>
        {thumbnail && (
          <div className={styles.listingThumb}>
            <Photo
              {...thumbnail}
              focus={listingImageFocus}
              alt=""
              fill
              sizes="48px"
              style={{ objectFit: 'cover' }}
            />
          </div>
        )}
        <div className={styles.listingText}>
          <p className={styles.listingTitle}>{listingTitle}</p>
          <p className={styles.listingPrice}>
            Listed at {formatPrice(listingPriceCents)}
            {theirOfferCents ? ` · their offer ${formatPriceExact(theirOfferCents)}` : ''}
          </p>
        </div>
      </div>

      <div className={styles.inputGroup}>
        <label className={styles.inputLabel} htmlFor="offer-amount">
          {mode === 'create' ? 'Your Offer' : 'Your Counter-Offer'}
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
        {error ? (
          <p id={errorId} className={styles.errorMessage} role="alert">
            {error}
          </p>
        ) : (
          <p className={styles.inputHelp}>
            {percentOff > 0 ? `${percentOff}% off the asking price` : 'Enter an amount'}
          </p>
        )}
      </div>

      {suggestions.length > 0 && (
        <div className={styles.suggestions} role="group" aria-label="Suggested Amounts">
          {suggestions.map(({ percent, cents }) => (
            <button
              key={percent}
              type="button"
              className={styles.suggestion}
              aria-pressed={amountCents === cents}
              disabled={isPending}
              onClick={() => pickSuggestion(cents)}
            >
              <span className={styles.suggestionAmount}>{formatPrice(cents)}</span>
              <span className={styles.suggestionNote}>{percent}% Off</span>
            </button>
          ))}
        </div>
      )}

      <p className={styles.terms}>
        {mode === 'create'
          ? `The seller has ${OFFER_EXPIRY_HOURS} hours to accept, counter or decline. Nothing is charged until you check out.`
          : `They have ${OFFER_EXPIRY_HOURS} hours to accept, counter or decline.`}
      </p>

      {/* The DS sheet's CTA is the shared Button. BottomSheet's own `cta` prop cannot express a
          disabled or loading action, so it lives in the body's footer instead — see the handoff. */}
      <div className={styles.footer}>
        <Button
          variant="primary"
          size="lg"
          fullWidth
          onClick={handleSubmit}
          loading={isPending}
          disabled={!isValid}
        >
          {mode === 'create' ? 'Send Offer' : 'Send Counter-Offer'}
        </Button>
      </div>
    </BottomSheet>
  );
}
