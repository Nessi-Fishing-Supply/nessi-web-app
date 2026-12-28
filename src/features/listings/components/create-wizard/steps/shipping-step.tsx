'use client';

import { useState } from 'react';

import Input from '@/components/controls/input';
import ToggleField from '@/components/controls/toggle/toggle-field';
import CollapsibleCard from '@/components/layout/collapsible-card';
import { useWizardStore } from '@/features/listings/components/create-wizard/wizard-store-context';

import PickupLocationFields from './pickup-location-fields';
import styles from './shipping-step.module.scss';
import { centsToInputValue } from '@/features/shared/utils/format';

/** A whole number from a weight field: blank, negative and non-numbers are zero. */
function toCount(raw: string): number {
  const parsed = Math.floor(Number(raw));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export default function ShippingStep({ errors = {} }: { errors?: Record<string, string> }) {
  const store = useWizardStore();
  const weightOz: number = store.use.weightOz() ?? 0;
  const shippingPaidBy = store.use.shippingPaidBy();
  const shippingPriceCents: number = store.use.shippingPriceCents() ?? 0;
  const localPickup: boolean = store.use.localPickup() ?? false;
  const category = store.use.category();
  const setField = store.use.setField();
  const [priceDisplay, setPriceDisplay] = useState(() => centsToInputValue(shippingPriceCents));
  // What is typed, kept as typed: an empty pounds field stays empty instead of snapping to 0.
  const [lbs, setLbs] = useState(() => (weightOz >= 16 ? String(Math.floor(weightOz / 16)) : ''));
  const [oz, setOz] = useState(() => (weightOz % 16 > 0 ? String(weightOz % 16) : ''));

  const freeShipping = shippingPaidBy === 'seller';

  function writeWeight(nextLbs: string, nextOz: string) {
    setLbs(nextLbs);
    setOz(nextOz);
    setField('weightOz', toCount(nextLbs) * 16 + toCount(nextOz));
  }

  return (
    <div className={styles.step}>
      <fieldset className={styles.section}>
        <legend className={styles.heading}>Package Weight</legend>
        <p className={styles.hint}>Boxed and padded, as it will go to the carrier.</p>
        <div className={styles.weightRow}>
          <Input
            name="weightLbs"
            type="number"
            inputMode="numeric"
            min={0}
            placeholder="0"
            suffix="lb"
            ariaLabel="Weight in Pounds"
            autoComplete="off"
            value={lbs}
            error={errors.weightOz}
            onChange={(e) => writeWeight(e.target.value, oz)}
          />
          <Input
            name="weightOz"
            type="number"
            inputMode="numeric"
            min={0}
            max={15}
            placeholder="0"
            suffix="oz"
            ariaLabel="Weight in Ounces"
            autoComplete="off"
            value={oz}
            onChange={(e) => writeWeight(lbs, e.target.value)}
          />
        </div>
      </fieldset>

      <section className={styles.section}>
        <h2 className={styles.heading}>Shipping Cost</h2>
        {/* One setting that is on or off: the switch, like local pickup below. Off, the buyer
            pays the flat rate asked for next; on, the seller covers it and no rate is needed. */}
        <ToggleField
          id="free-shipping"
          label="Offer Free Shipping"
          helperText="You cover the postage, and your listing is marked “Free Shipping”."
          checked={freeShipping}
          onChange={(checked) => setField('shippingPaidBy', checked ? 'seller' : 'buyer')}
        />
        {!freeShipping && (
          <div className={styles.field}>
            <Input
              name="shipping-price"
              label="Shipping Price"
              inputMode="decimal"
              prefix="$"
              placeholder="0.00"
              autoComplete="off"
              isRequired
              value={priceDisplay}
              error={errors.shippingPriceCents}
              helperText="One flat rate per order, charged to the buyer at checkout. Check the carrier’s price for your box and weight first."
              onChange={(e) => {
                setPriceDisplay(e.target.value);
                const parsed = parseFloat(e.target.value);
                setField('shippingPriceCents', Number.isNaN(parsed) ? 0 : Math.round(parsed * 100));
              }}
              onBlur={() => setPriceDisplay(centsToInputValue(shippingPriceCents))}
            />
          </div>
        )}
      </section>

      <section className={styles.section}>
        <h2 className={styles.heading}>Local Pickup</h2>
        <ToggleField
          id="offer-local-pickup"
          label="Also Offer Local Pickup"
          helperText={
            category === 'watercraft'
              ? 'Recommended for watercraft. Buyers nearby skip the freight and pay nothing for shipping.'
              : 'Buyers nearby can collect it instead and pay nothing for shipping.'
          }
          checked={localPickup}
          onChange={(checked) => setField('localPickup', checked)}
        />
        {localPickup && (
          <div className={styles.field}>
            <PickupLocationFields errors={errors} />
          </div>
        )}
      </section>

      <CollapsibleCard title="What box should I use?">
        <div className={styles.boxGuide}>
          <p>Pick a box that fits your item snugly with a little room for padding on all sides.</p>
          <ul className={styles.boxTips}>
            <li>Use at least 2 inches of bubble wrap or packing peanuts around the item.</li>
            <li>
              USPS Priority Mail boxes are free at any post office and work for most fishing gear.
            </li>
            <li>
              Fishing rods: use a PVC tube or ship in the original rod case to prevent breakage.
            </li>
            <li>Reels: wrap in foam or cloth and cushion inside a rigid box.</li>
            <li>Avoid oversized boxes — they increase shipping costs and can arrive damaged.</li>
          </ul>
        </div>
      </CollapsibleCard>
    </div>
  );
}
