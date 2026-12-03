'use client';

import { useId } from 'react';
import CollapsibleCard from '@/components/layout/collapsible-card';
import { CATEGORY_PHOTO_GUIDANCE, CONDITION_TIERS } from '@/features/listings/constants/condition';
import type { ListingCategory, ListingCondition } from '@/features/listings/types/listing';
import styles from './condition-selector.module.scss';

interface ConditionSelectorProps {
  value: ListingCondition | null;
  onChange: (value: ListingCondition) => void;
  category?: ListingCategory;
  /** Marks the first choice as where focus goes, and names the message that says why. */
  invalid?: boolean;
  describedBy?: string;
}

function toCategoryDisplayName(category: string): string {
  return category
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export default function ConditionSelector({
  value,
  onChange,
  category,
  invalid = false,
  describedBy,
}: ConditionSelectorProps) {
  const legendId = useId();
  const guidanceKey = category && CATEGORY_PHOTO_GUIDANCE[category] ? category : '_default';
  const guidanceText = category ? CATEGORY_PHOTO_GUIDANCE[guidanceKey] : null;
  const categoryDisplayName = category ? toCategoryDisplayName(category) : null;

  return (
    // radiogroup, not the fieldset's implicit group: aria-required is not allowed on a group and
    // was ignored (audit A-N10). It is a single choice, so radiogroup is also the truer role.
    <fieldset
      className={styles.fieldset}
      role="radiogroup"
      aria-labelledby={legendId}
      aria-required="true"
      aria-describedby={describedBy}
    >
      <legend id={legendId} className="sr-only">
        Select item condition
      </legend>

      <div className={styles.tierList}>
        {CONDITION_TIERS.map((tier, index) => {
          const inputId = `condition-${tier.value}`;
          const isSelected = value === tier.value;

          return (
            <label
              key={tier.value}
              htmlFor={inputId}
              className={`${styles.tierRow}${isSelected ? ` ${styles.tierRowSelected}` : ''}`}
            >
              <input
                type="radio"
                id={inputId}
                name="condition"
                value={tier.value}
                checked={isSelected}
                onChange={() => onChange(tier.value)}
                data-error-focus={invalid && index === 0 ? true : undefined}
                className={styles.radioInput}
              />
              <span className={styles.radioCircle} aria-hidden="true" />
              <span className={styles.tierContent}>
                <span className={styles.tierName}>{tier.label}</span>
                <span className={styles.tierDescription}>{tier.description}</span>
              </span>
            </label>
          );
        })}
      </div>

      {/*
        This used to be a second private accordion — its own aria-expanded, its own rotating
        chevron and its own copy of the `grid-template-rows: 0fr -> 1fr` animation. The design
        system has one accordion, and CollapsibleCard's `flat` variant is it.
      */}
      {category && guidanceText && (
        <CollapsibleCard
          variant="flat"
          title={`What does this mean for ${categoryDisplayName}?`}
          className={styles.guidance}
        >
          <p className={styles.guidanceText}>{guidanceText}</p>
        </CollapsibleCard>
      )}
    </fieldset>
  );
}
