'use client';

import { useId } from 'react';

import styles from './filter-option-list.module.scss';

/**
 * FilterOptionList — a multi-select list of filter options (condition, category, species, listing
 * type). It replaces four copies of one 106-line stylesheet and one component, each identical but
 * for two font sizes (the style architecture audit, C2 #5; decision V11 settled them at 14px).
 *
 * Each row is a native checkbox, visually hidden but focusable, with a drawn box beside its label;
 * the whole row is the 44px tap target. The legend names the group for a screen reader.
 */

export interface FilterOption<Value extends string = string> {
  value: Value;
  label: string;
}

interface FilterOptionListProps<Value extends string> {
  /** Names the group for assistive technology; visually hidden. */
  legend: string;
  options: readonly FilterOption<Value>[];
  selected: readonly Value[];
  onChange: (selected: Value[]) => void;
  /** Result counts per option, shown as "(n)" after the label when known. */
  counts?: Partial<Record<Value, number>>;
}

export default function FilterOptionList<Value extends string>({
  legend,
  options,
  selected,
  onChange,
  counts,
}: FilterOptionListProps<Value>) {
  const baseId = useId();

  function toggle(value: Value) {
    onChange(selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value]);
  }

  return (
    <fieldset className={styles.fieldset}>
      <legend className="sr-only">{legend}</legend>

      <div className={styles.list}>
        {options.map((option) => {
          const inputId = `${baseId}-${option.value}`;
          const count = counts?.[option.value];

          return (
            <label key={option.value} htmlFor={inputId} className={styles.row}>
              <input
                type="checkbox"
                id={inputId}
                value={option.value}
                checked={selected.includes(option.value)}
                onChange={() => toggle(option.value)}
                className={styles.input}
              />
              <span className={styles.box} aria-hidden="true" />
              <span className={styles.label}>{option.label}</span>
              {count !== undefined && <span className={styles.count}>({count})</span>}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
