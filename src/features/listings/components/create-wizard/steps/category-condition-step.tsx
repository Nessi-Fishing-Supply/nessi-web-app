'use client';

import { useState } from 'react';

import Button from '@/components/controls/button';
import ConfirmationDialog from '@/components/layout/confirmation-dialog';
import CategorySelector from '@/features/listings/components/category-selector';
import ConditionSelector from '@/features/listings/components/condition-selector';
import { useWizardStore } from '@/features/listings/components/create-wizard/wizard-store-context';
import {
  getCategoryAttributes,
  type ListingAttributes,
} from '@/features/listings/config/attributes';
import { getCategoryLabel } from '@/features/listings/constants/category';
import type { ListingCategory, ListingCondition } from '@/features/listings/types/listing';
import { joinGaps } from '@/features/listings/utils/seller-listings';
import styles from './category-condition-step.module.scss';

/** "Reel details", "Fly details" — one item of the category, not the shelf. */
const SINGULAR: Partial<Record<ListingCategory, string>> = {
  rods: 'Rod',
  reels: 'Reel',
  lures: 'Lure',
  flies: 'Fly',
};

function itemNoun(category: string | null): string {
  if (!category) return 'Item';
  return SINGULAR[category as ListingCategory] ?? getCategoryLabel(category as ListingCategory);
}

/** The labels of the category's details that hold a value, in the form's order. */
function filledDetailLabels(category: string | null, attributes: ListingAttributes): string[] {
  return getCategoryAttributes(category)
    .filter((field) => {
      const value = attributes[field.key];
      return value !== undefined && value !== null && value !== '';
    })
    .map((field) => field.label.toLowerCase());
}

export default function CategoryConditionStep({
  errors = {},
  onGoToDetails,
}: {
  errors?: Record<string, string>;
  /** Shown after a category change cleared the item details: takes the seller to fill them in. */
  onGoToDetails?: () => void;
}) {
  const store = useWizardStore();
  const category = store.use.category();
  const condition = store.use.condition();
  const attributes: ListingAttributes = store.use.attributes() ?? {};
  const setField = store.use.setField();

  const [pendingCategory, setPendingCategory] = useState<string | null>(null);
  const [changedTo, setChangedTo] = useState<string | null>(null);
  const filled = filledDetailLabels(category, attributes);

  function applyCategory(value: string) {
    // Attribute keys belong to a category: a rod's "power" means nothing on a reel.
    if (value !== category) {
      setField('attributes', {});
      if (getCategoryAttributes(value).length > 0) setChangedTo(value);
    }
    setField('category', value);
  }

  function handleCategoryChange(value: string) {
    if (value === category) return;
    // Switching would silently throw away details the seller typed in: ask first.
    if (filled.length > 0) {
      setPendingCategory(value);
      return;
    }
    applyCategory(value);
  }

  function handleConditionChange(value: ListingCondition) {
    setField('condition', value);
  }

  const fromNoun = itemNoun(category);
  const toLabel = pendingCategory ? getCategoryLabel(pendingCategory as ListingCategory) : '';

  return (
    <div className={styles.step}>
      <section className={styles.section}>
        <h2 className={styles.heading}>Select a category</h2>
        {errors.category && (
          <p id="category-error" className={styles.error}>
            {errors.category}
          </p>
        )}
        <CategorySelector
          value={category}
          onChange={handleCategoryChange}
          invalid={!!errors.category}
          describedBy={errors.category ? 'category-error' : undefined}
        />
        {changedTo && changedTo === category && (
          <div className={styles.changedNote} role="status">
            <p className={styles.changedText}>
              {itemNoun(changedTo)} details start empty. Add them so buyers can filter for it.
            </p>
            {onGoToDetails && (
              <Button variant="secondary" outline size="sm" onClick={onGoToDetails}>
                Add {itemNoun(changedTo).toLowerCase()} details
              </Button>
            )}
          </div>
        )}
      </section>

      <section className={styles.section}>
        <h2 className={styles.heading}>What condition is this item in?</h2>
        {errors.condition && (
          <p id="condition-error" className={styles.error}>
            {errors.condition}
          </p>
        )}
        <ConditionSelector
          invalid={!!errors.condition}
          describedBy={errors.condition ? 'condition-error' : undefined}
          value={condition as ListingCondition | null}
          onChange={handleConditionChange}
          category={category as ListingCategory | undefined}
        />
      </section>

      <ConfirmationDialog
        isOpen={pendingCategory !== null}
        onClose={() => setPendingCategory(null)}
        onConfirm={() => {
          if (pendingCategory) applyCategory(pendingCategory);
          setPendingCategory(null);
        }}
        title={`Change to ${toLabel}?`}
        message={`${fromNoun} details will be cleared: ${joinGaps(filled)}. ${toLabel} have details of their own to fill in.`}
        confirmLabel={`Change to ${toLabel}`}
        cancelLabel={`Keep ${getCategoryLabel((category ?? 'other') as ListingCategory)}`}
        variant="destructive"
      />
    </div>
  );
}
