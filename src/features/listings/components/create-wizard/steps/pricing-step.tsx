'use client';

import { useEffect, useRef, useState } from 'react';

import { useWizardStore } from '@/features/listings/components/create-wizard/wizard-store-context';
import {
  calculateFee,
  calculateNet,
  formatPrice,
  formatPriceExact,
} from '@/features/shared/utils/format';

import { FEE_COMPETITORS } from '@/features/listings/components/fee-calculator';

import PickupLocationFields from './pickup-location-fields';
import styles from './pricing-step.module.scss';

const MIN_CENTS = 100;
const MAX_CENTS = 999900;

function dollarsToDisplay(cents: number): string {
  if (cents === 0) return '';
  return (cents / 100).toFixed(2);
}

function displayToCents(display: string): number {
  const parsed = parseFloat(display);
  if (isNaN(parsed)) return 0;
  return Math.round(parsed * 100);
}

export default function PricingStep({ errors = {} }: { errors?: Record<string, string> }) {
  const store = useWizardStore();
  const priceCents = store.use.priceCents();
  const shippingPreference = store.use.shippingPreference();
  const category = store.use.category();
  const isWatercraft = category === 'watercraft';
  const setField = store.use.setField();

  const [displayValue, setDisplayValue] = useState(() => dollarsToDisplay(priceCents));
  const [feeDisplay, setFeeDisplay] = useState(priceCents);
  const [validationError, setValidationError] = useState<string | null>(null);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function handlePriceChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value;
    setDisplayValue(raw);

    const cents = displayToCents(raw);
    setField('priceCents', cents);

    if (debounceRef.current) clearTimeout(debounceRef.current);

    debounceRef.current = setTimeout(() => {
      setFeeDisplay(cents);

      if (raw === '' || cents === 0) {
        setValidationError('Price is required');
      } else if (cents < MIN_CENTS) {
        setValidationError('Price must be at least $1.00');
      } else if (cents > MAX_CENTS) {
        setValidationError('Price must be at most $9,999.00');
      } else {
        setValidationError(null);
      }
    }, 200);
  }

  function handleBlur() {
    const cents = displayToCents(displayValue);
    if (cents > 0) {
      setDisplayValue(dollarsToDisplay(cents));
    }
  }

  function handleShippingChange(value: 'ship' | 'local_pickup') {
    setField('shippingPreference', value);
  }

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const hasValidPrice = feeDisplay >= MIN_CENTS && feeDisplay <= MAX_CENTS;
  const nessiFeeCents = hasValidPrice ? calculateFee(feeDisplay) : 0;
  const netCents = hasValidPrice ? calculateNet(feeDisplay) : 0;

  const errorId = 'price-error';
  // Live checking as the seller types, else the reason Next refused.
  const priceError = validationError ?? errors.priceCents ?? null;

  return (
    <div className={styles.step}>
      <section className={styles.section}>
        <h2 className={styles.heading}>Set your price</h2>

        <div className={styles.fieldGroup}>
          <label className={styles.label} htmlFor="price-input">
            Price
            <span aria-hidden="true">*</span>
            <span className="sr-only"> (required)</span>
          </label>

          <div className={`${styles.priceInputWrapper} ${priceError ? styles.inputError : ''}`}>
            <span className={styles.currencyPrefix} aria-hidden="true">
              $
            </span>
            <input
              id="price-input"
              type="text"
              inputMode="decimal"
              className={styles.priceInput}
              value={displayValue}
              onChange={handlePriceChange}
              onBlur={handleBlur}
              placeholder="0.00"
              aria-required="true"
              aria-invalid={priceError ? 'true' : 'false'}
              aria-describedby={priceError ? errorId : undefined}
              autoComplete="off"
            />
          </div>

          {priceError && (
            <small id={errorId} className={styles.errorText}>
              {priceError}
            </small>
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

            <div className={styles.feeComparison}>
              <span className={styles.feeComparisonLabel}>How we compare</span>
              {FEE_COMPETITORS.map((platform, i) => (
                <span key={platform.name} className={styles.feeComparisonItem}>
                  {i > 0 && (
                    <span className={styles.feeComparisonDot} aria-hidden="true">
                      ·{' '}
                    </span>
                  )}
                  {platform.name}: ~{formatPrice(Math.round(feeDisplay * platform.rate))} fee (
                  {platform.rateLabel.replace('~', '')})
                </span>
              ))}
            </div>
            {/* Where the money goes, said where the price is set (SS-S13). */}
            <p className={styles.feeNote}>
              Nessi holds the buyer’s payment until they have it. Payouts to your bank are coming
              soon; until then, your completed sales wait for you on Nessi.
            </p>
          </div>
        )}
      </section>

      <section className={styles.section}>
        <h2 className={styles.heading}>Shipping preference</h2>
        {isWatercraft && (
          <p className={styles.pickupHint}>
            Boats are big to ship and worth the drive. Most watercraft sell with local pickup:
            choose it here, or offer it beside shipping on the next step.
          </p>
        )}

        <div className={styles.shippingToggle} role="group" aria-label="Shipping preference">
          <button
            type="button"
            className={`${styles.shippingOption} ${shippingPreference === 'ship' ? styles.shippingOptionSelected : ''}`}
            aria-pressed={shippingPreference === 'ship'}
            onClick={() => handleShippingChange('ship')}
          >
            <span className={styles.shippingOptionTitle}>I&apos;ll ship this item</span>
            <span className={styles.shippingOptionDescription}>
              Ship to buyers anywhere in the US
            </span>
          </button>

          <button
            type="button"
            className={`${styles.shippingOption} ${shippingPreference === 'local_pickup' ? styles.shippingOptionSelected : ''}`}
            aria-pressed={shippingPreference === 'local_pickup'}
            onClick={() => handleShippingChange('local_pickup')}
          >
            <span className={styles.shippingOptionTitle}>
              Local pickup only
              {isWatercraft && <span className={styles.recommended}>Recommended</span>}
            </span>
            <span className={styles.shippingOptionDescription}>
              The buyer collects it from you — no shipping price needed
            </span>
          </button>
        </div>

        {shippingPreference === 'local_pickup' && <PickupLocationFields errors={errors} />}
      </section>
    </div>
  );
}
