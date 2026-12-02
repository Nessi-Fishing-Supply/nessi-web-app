'use client';

import { useEffect, useRef, useState } from 'react';

import Button from '@/components/controls/button';
import BottomSheet from '@/components/layout/bottom-sheet';
import { useToast } from '@/components/indicators/toast/context';
import { useUpdateListing } from '@/features/listings/hooks/use-listings';
import {
  calculateFee,
  calculateNet,
  formatPrice,
  formatPriceExact,
} from '@/features/shared/utils/format';
import type { ListingWithPhotos } from '@/features/listings/types/listing';

import styles from './quick-edit-price.module.scss';

interface QuickEditPriceProps {
  listing: ListingWithPhotos;
  isOpen: boolean;
  onClose: () => void;
}

function dollarsToDisplay(cents: number): string {
  if (cents === 0) return '';
  return (cents / 100).toFixed(2);
}

function displayToCents(display: string): number {
  const parsed = parseFloat(display);
  if (isNaN(parsed)) return 0;
  return Math.round(parsed * 100);
}

/**
 * DS overlay type #2 — "quick edit / price (bottom sheet, live fee calc)"
 * (`docs/design/v1/components/extraction.md:415`). It shipped as a centered Modal; the owner's
 * 2026-09-05 ruling moved it to the sheet the DS assigns it, because on a phone a centered dialog
 * and a bottom sheet are different interactions rather than different skins.
 */
export default function QuickEditPrice({ listing, isOpen, onClose }: QuickEditPriceProps) {
  const { showToast } = useToast();
  const updateListing = useUpdateListing();
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [displayValue, setDisplayValue] = useState(() => dollarsToDisplay(listing.price_cents));
  const [feeCents, setFeeCents] = useState(listing.price_cents);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  function handlePriceChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value;
    setDisplayValue(raw);

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setFeeCents(displayToCents(raw));
    }, 200);
  }

  function handleBlur() {
    const cents = displayToCents(displayValue);
    if (cents > 0) {
      setDisplayValue(dollarsToDisplay(cents));
    }
  }

  function handleSave() {
    const newCents = displayToCents(displayValue);
    if (newCents <= 0) return;
    if (newCents === listing.price_cents) {
      onClose();
      return;
    }

    updateListing.mutate(
      { id: listing.id, data: { price_cents: newCents } },
      {
        onSuccess: () => {
          onClose();
          showToast({
            type: 'success',
            message: 'Price updated',
            description: `New price: ${formatPrice(newCents)}`,
          });
        },
        onError: () => {
          showToast({
            type: 'error',
            message: 'Failed to update price',
            description: 'Please try again.',
          });
        },
      },
    );
  }

  const hasValidPrice = feeCents >= 100 && feeCents <= 999900;
  // Save is disabled for these, so the sheet says why rather than leaving a dead button.
  const priceProblem =
    displayValue.trim() === ''
      ? 'Enter a price.'
      : feeCents < 100
        ? 'Enter a price of at least $1.00.'
        : feeCents > 999900
          ? 'Enter a price of $9,999.00 or less.'
          : null;
  const nessiFeeCents = hasValidPrice ? calculateFee(feeCents) : 0;
  const netCents = hasValidPrice ? calculateNet(feeCents) : 0;

  return (
    // The sheet owns the accessible name and the heading. `initialFocusRef` replaces the callback
    // ref that used to focus the input: the sheet stays mounted while closed, so a ref callback
    // would no longer fire on open — the sheet's own open effect does it instead.
    <BottomSheet
      title="Quick edit price"
      isOpen={isOpen}
      onClose={onClose}
      initialFocusRef={inputRef}
    >
      <div className={styles.content}>
        <div className={styles.fieldGroup}>
          <label htmlFor="quick-price" className={styles.label}>
            Price
          </label>
          <div className={styles.priceInputWrapper}>
            <span className={styles.currencyPrefix} aria-hidden="true">
              $
            </span>
            <input
              ref={inputRef}
              id="quick-price"
              type="text"
              inputMode="decimal"
              className={styles.priceInput}
              value={displayValue}
              onChange={handlePriceChange}
              onBlur={handleBlur}
              placeholder="0.00"
              autoComplete="off"
              aria-invalid={priceProblem ? 'true' : 'false'}
              aria-describedby={priceProblem ? 'quick-price-problem' : undefined}
            />
          </div>
          {priceProblem && (
            <p id="quick-price-problem" className={styles.problem}>
              {priceProblem}
            </p>
          )}
        </div>

        {hasValidPrice && (
          <div className={styles.feeCard} aria-live="polite" aria-atomic="true">
            <div className={styles.feeRow}>
              <span className={styles.feeLabel}>Nessi fee</span>
              <span className={styles.feeValue}>{formatPriceExact(nessiFeeCents)}</span>
            </div>
            <div className={`${styles.feeRow} ${styles.feeRowNet}`}>
              <span className={styles.feeLabel}>You&apos;ll receive</span>
              <span className={`${styles.feeValue} ${styles.feeValueNet}`}>
                {formatPriceExact(netCents)}
              </span>
            </div>
          </div>
        )}

        {listing.watcher_count > 0 && (
          <p className={styles.watcherNotice} role="status">
            {listing.watcher_count} {listing.watcher_count === 1 ? 'person is' : 'people are'}{' '}
            watching. Lowering your price will notify them.
          </p>
        )}

        <Button
          variant="primary"
          size="lg"
          fullWidth
          onClick={handleSave}
          loading={updateListing.isPending}
          disabled={updateListing.isPending || !hasValidPrice}
        >
          Save
        </Button>
      </div>
    </BottomSheet>
  );
}
