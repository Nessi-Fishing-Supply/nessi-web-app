'use client';

import { useEffect, useRef, useState } from 'react';

import Button from '@/components/controls/button';
import Input from '@/components/controls/input';
import InlineBanner from '@/components/indicators/inline-banner';
import BottomSheet from '@/components/layout/bottom-sheet';
import { useToast } from '@/components/indicators/toast/context';
import { useUpdateListing } from '@/features/listings/hooks/use-listings';
import FeeCalculator from '@/features/listings/components/fee-calculator';
import { formatPrice, centsToInputValue } from '@/features/shared/utils/format';
import type { ListingWithPhotos } from '@/features/listings/types/listing';

import styles from './quick-edit-price.module.scss';

interface QuickEditPriceProps {
  listing: ListingWithPhotos;
  isOpen: boolean;
  onClose: () => void;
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

  const [displayValue, setDisplayValue] = useState(() => centsToInputValue(listing.price_cents));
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
      setDisplayValue(centsToInputValue(cents));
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
            message: 'Price Updated',
            description: `New price: ${formatPrice(newCents)}`,
          });
        },
        onError: () => {
          showToast({
            type: 'error',
            message: 'Couldn’t update price',
            description: 'Try again.',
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

  return (
    // The sheet owns the accessible name and the heading. `initialFocusRef` replaces the callback
    // ref that used to focus the input: the sheet stays mounted while closed, so a ref callback
    // would no longer fire on open — the sheet's own open effect does it instead.
    <BottomSheet
      title="Quick Edit Price"
      isOpen={isOpen}
      onClose={onClose}
      initialFocusRef={inputRef}
    >
      <div className={styles.content}>
        {/* The shared price field and the shared breakdown: the same two the wizard's price step
            shows, so a price reads the same wherever it is set. */}
        <div className={styles.field}>
          <Input
            name="quick-price"
            label="Price"
            size="lg"
            prefix="$"
            inputMode="decimal"
            placeholder="0.00"
            autoComplete="off"
            inputRef={inputRef}
            value={displayValue}
            error={priceProblem ?? undefined}
            onChange={handlePriceChange}
            onBlur={handleBlur}
          />
        </div>

        {hasValidPrice && (
          <div aria-live="polite" aria-atomic="true">
            <FeeCalculator price={feeCents} />
          </div>
        )}

        {listing.watcher_count > 0 && (
          <InlineBanner
            variant="warning"
            announce="polite"
            title={`${listing.watcher_count} ${listing.watcher_count === 1 ? 'person is' : 'people are'} watching.`}
            description="Lowering your price will notify them."
          />
        )}

        <Button
          variant="primary"
          size="lg"
          fullWidth
          onClick={handleSave}
          loading={updateListing.isPending}
          disabled={!hasValidPrice}
        >
          Save
        </Button>
      </div>
    </BottomSheet>
  );
}
