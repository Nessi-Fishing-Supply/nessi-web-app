'use client';

import Input from '@/components/controls/input';
import Select from '@/components/controls/select';
import { useWizardStore } from '@/features/listings/components/create-wizard/wizard-store-context';
import { US_STATES } from '@/features/listings/config/us-states';

import styles from './pickup-location-fields.module.scss';

/**
 * Where a buyer collects a local-pickup listing: city and state, shown on the listing as
 * "Local pickup in Austin, TX". Deliberately no street field — the exact spot is arranged by
 * message after the sale, never published.
 */
export default function PickupLocationFields({ errors = {} }: { errors?: Record<string, string> }) {
  const store = useWizardStore();
  const locationCity: string = store.use.locationCity() ?? '';
  const locationState: string = store.use.locationState() ?? '';
  const setField = store.use.setField();

  return (
    <fieldset className={styles.fieldset}>
      <legend className={styles.legend}>Pickup Area</legend>
      <p className={styles.note}>
        Buyers see the city and state only. You agree the exact spot by message after the sale.
      </p>
      <div className={styles.row}>
        <Input
          name="pickup-city"
          label="City"
          value={locationCity}
          autoComplete="address-level2"
          isRequired
          error={errors.locationCity}
          onChange={(e) => setField('locationCity', e.target.value)}
        />
        <Select
          name="pickup-state"
          label="State"
          placeholder="Choose a state"
          options={US_STATES.map((s) => ({ value: s.value, label: s.label }))}
          value={locationState}
          autoComplete="address-level1"
          isRequired
          error={errors.locationState}
          onChange={(e) => setField('locationState', e.target.value)}
        />
      </div>
    </fieldset>
  );
}
