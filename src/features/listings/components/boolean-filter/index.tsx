'use client';

import { useId } from 'react';
import Toggle from '@/components/controls/toggle';
import styles from './boolean-filter.module.scss';

interface BooleanFilterProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

/**
 * A filter that is one on/off choice: a row the height and type of a filter group's header, with
 * the switch where a group has its chevron. The id is generated, because the rail and the sheet
 * can both be in the document.
 */
export default function BooleanFilter({ label, checked, onChange }: BooleanFilterProps) {
  const inputId = useId();

  return (
    <div className={styles.row}>
      <label id={`${inputId}-label`} htmlFor={inputId} className={styles.label}>
        {label}
      </label>
      <Toggle
        id={inputId}
        checked={checked}
        onChange={onChange}
        ariaLabelledBy={`${inputId}-label`}
      />
    </div>
  );
}
