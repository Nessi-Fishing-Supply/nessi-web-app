'use client';

import { useId, useState } from 'react';

import styles from './filter-option-list.module.scss';
import { formatCount } from '@/features/shared/utils/format';

/**
 * FilterOptionList — a multi-select list of filter options (condition, category, species, listing
 * type). It replaces four copies of one 106-line stylesheet and one component, each identical but
 * for two font sizes (the style architecture audit, C2 #5; decision V11 settled them at 14px).
 *
 * Each row is a native checkbox, visually hidden but focusable, with a drawn box beside its label;
 * the whole row is the tap target (44px on a phone, tighter from lg). The rows sit on whatever
 * ground the list is placed on: the filter rail, the filter sheet. The legend names the group for
 * a screen reader.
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
  /** Result counts per option, shown at the end of the row when known. */
  counts?: Partial<Record<Value, number>>;
  /**
   * Show this many options and put the rest behind "Show N more". A list that is only one or two
   * longer than the cap is shown whole, and so is one with a selected option past the cap.
   */
  collapseAfter?: number;
}

export default function FilterOptionList<Value extends string>({
  legend,
  options,
  selected,
  onChange,
  counts,
  collapseAfter,
}: FilterOptionListProps<Value>) {
  const baseId = useId();
  const listId = `${baseId}-list`;

  const collapsible = collapseAfter !== undefined && options.length > collapseAfter + 2;
  const [expanded, setExpanded] = useState(
    () => collapsible && options.slice(collapseAfter).some((o) => selected.includes(o.value)),
  );
  const visible = collapsible && !expanded ? options.slice(0, collapseAfter) : options;
  const hiddenCount = options.length - (collapseAfter ?? options.length);

  function toggle(value: Value) {
    onChange(selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value]);
  }

  return (
    <fieldset className={styles.fieldset}>
      <legend className="sr-only">{legend}</legend>

      <div id={listId}>
        {visible.map((option) => {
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
              {count !== undefined && (
                <span className={styles.count}>
                  <span className="sr-only">, </span>
                  {formatCount(count)}
                  <span className="sr-only"> listed</span>
                </span>
              )}
            </label>
          );
        })}
      </div>

      {collapsible ? (
        <button
          type="button"
          className={styles.more}
          aria-expanded={expanded}
          aria-controls={listId}
          onClick={() => setExpanded((open) => !open)}
        >
          {expanded ? 'Show Fewer' : `Show ${hiddenCount} More`}
        </button>
      ) : null}
    </fieldset>
  );
}
