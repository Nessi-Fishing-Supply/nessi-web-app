'use client';

import RadioButton from '@/components/controls/radio-button';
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
  const guidanceKey = category && CATEGORY_PHOTO_GUIDANCE[category] ? category : '_default';
  const guidanceText = category ? CATEGORY_PHOTO_GUIDANCE[guidanceKey] : null;
  const categoryDisplayName = category ? toCategoryDisplayName(category) : null;

  return (
    <div className={styles.selector}>
      {/* The shared RadioButton's card list: radiogroup + aria-required (audit A-N10), each tier's
          description associated with its radio, and the error-focus hook the wizard looks for. */}
      <RadioButton
        name="condition"
        id="condition"
        label="Select item condition"
        hideLabel
        variant="cards"
        isRequired
        className={styles.tiers}
        options={CONDITION_TIERS.map(({ value: tier, label, description }) => ({
          value: tier,
          label,
          description,
        }))}
        value={value ?? ''}
        onChange={(next) => onChange(next as ListingCondition)}
        errorFocus={invalid}
        describedBy={describedBy}
      />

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
    </div>
  );
}
