'use client';

import { useId } from 'react';
import { HiChevronDown } from 'react-icons/hi';
import { US_STATES } from '../../config/us-states';
import styles from './state-filter.module.scss';

interface StateFilterProps {
  value: string | undefined;
  onChange: (value: string | undefined) => void;
}

/**
 * The state a listing is in. The filter panel's group already says "Location" above it, so the
 * field's own label ("State") is for a screen reader only.
 */
export default function StateFilter({ value, onChange }: StateFilterProps) {
  const id = useId();

  return (
    <div className={styles.field}>
      <label htmlFor={id} className="sr-only">
        State
      </label>
      <select
        id={id}
        className={styles.select}
        value={value || ''}
        onChange={(e) => onChange(e.target.value || undefined)}
      >
        <option value="">All States</option>
        {US_STATES.map((state) => (
          <option key={state.value} value={state.value}>
            {state.label}
          </option>
        ))}
      </select>
      <HiChevronDown className={styles.chevron} aria-hidden="true" />
    </div>
  );
}
