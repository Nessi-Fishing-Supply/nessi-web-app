'use client';

import { useEffect, useRef, useState } from 'react';

import { useWizardStore } from '@/features/listings/components/create-wizard/wizard-store-context';
import { centsToInputValue } from '@/features/shared/utils/format';

import Input from '@/components/controls/input';
import FeeCalculator from '@/features/listings/components/fee-calculator';

import PickupLocationFields from './pickup-location-fields';
import { priceProblem } from '@/features/listings/validations/listing';
import styles from './pricing-step.module.scss';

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

  const [displayValue, setDisplayValue] = useState(() => centsToInputValue(priceCents));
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

      // The schema's own wording, so the field and the error summary never disagree.
      setValidationError(priceProblem(raw === '' ? 0 : cents));
    }, 200);
  }

  function handleBlur() {
    const cents = displayToCents(displayValue);
    if (cents > 0) {
      setDisplayValue(centsToInputValue(cents));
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

  const hasValidPrice = priceProblem(feeDisplay) === null;

  // Live checking as the seller types, else the reason Next refused.
  const priceError = validationError ?? errors.priceCents ?? undefined;

  return (
    <div className={styles.step}>
      <section className={styles.section}>
        <h2 className={styles.heading}>Set Your Price</h2>

        <div className={styles.priceField}>
          <Input
            name="price-input"
            label="Price"
            size="lg"
            prefix="$"
            inputMode="decimal"
            placeholder="0.00"
            autoComplete="off"
            isRequired
            value={displayValue}
            error={priceError}
            onChange={handlePriceChange}
            onBlur={handleBlur}
          />
        </div>

        {/* The calculator from /sell, on this price: the fee, what is left, and the same sale
            on the other marketplaces. */}
        {hasValidPrice && (
          <div className={styles.fees} aria-live="polite" aria-atomic="true">
            <FeeCalculator price={feeDisplay} comparison />
            {/* Where the money goes, said where the price is set (SS-S13). */}
            <p className={styles.feeNote}>
              Nessi holds the buyer’s payment until they have it. Payouts to your bank are coming
              soon; until then, your completed sales wait for you on Nessi.
            </p>
          </div>
        )}
      </section>

      <section className={styles.section}>
        <h2 className={styles.heading}>Shipping Preference</h2>
        {isWatercraft && (
          <p className={styles.pickupHint}>
            Boats are big to ship and worth the drive. Most watercraft sell with local pickup:
            choose it here, or offer it beside shipping on the next step.
          </p>
        )}

        <div className={styles.shippingToggle} role="group" aria-label="Shipping Preference">
          <button
            type="button"
            className={`${styles.shippingOption} ${shippingPreference === 'ship' ? styles.shippingOptionSelected : ''}`}
            aria-pressed={shippingPreference === 'ship'}
            onClick={() => handleShippingChange('ship')}
          >
            <span className={styles.shippingOptionTitle}>I&apos;ll Ship This Item</span>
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
              Local Pickup Only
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
