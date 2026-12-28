'use client';

import { useState } from 'react';

import Input from '@/components/controls/input';
import Select from '@/components/controls/select';
import { useWizardStore } from '@/features/listings/components/create-wizard/wizard-store-context';
import {
  getCategoryAttributes,
  type ListingAttributeField,
  type ListingAttributes,
} from '@/features/listings/config/attributes';
import { formatAttributeValue } from '@/features/listings/config/attribute-display';
import { getCategoryLabel } from '@/features/listings/constants/category';
import type { ListingCategory } from '@/features/listings/types/listing';

import styles from './attribute-fields.module.scss';

function toDraft(value: unknown): string {
  return value === undefined || value === null ? '' : String(value);
}

function fieldLabel(field: ListingAttributeField): string {
  return field.kind === 'number' && field.unit ? `${field.label} (${field.unit})` : field.label;
}

/**
 * The category's gear attributes (`config/attributes.ts`) — rod length and power, reel size and
 * gear ratio — in the Details step. All optional. Rendered outside the step's react-hook-form
 * provider, so each control takes its standalone path and writes straight to the wizard store.
 *
 * Number fields keep the typed text locally: "7." is a valid moment in typing 7.5, and a number
 * round-tripped through the store would eat the dot.
 */
export default function AttributeFields({ error }: { error?: string }) {
  const store = useWizardStore();
  const category: string | null = store.use.category();
  const attributes: ListingAttributes = store.use.attributes() ?? {};
  const setField = store.use.setField();

  const fields = getCategoryAttributes(category);
  const [drafts, setDrafts] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries(attributes).map(([k, v]) => [k, toDraft(v)])),
  );

  if (fields.length === 0) return null;

  function write(key: string, value: string | number | null) {
    const next = { ...attributes };
    if (value === null || value === '') delete next[key];
    else next[key] = value;
    setField('attributes', next);
  }

  function handleNumber(key: string, raw: string) {
    setDrafts((d) => ({ ...d, [key]: raw }));
    const trimmed = raw.trim();
    const parsed = Number(trimmed);
    write(key, trimmed === '' || Number.isNaN(parsed) ? null : parsed);
  }

  const errorId = 'attributes-error';

  return (
    <section className={styles.section} aria-labelledby="attributes-heading">
      <div className={styles.head}>
        <h2 id="attributes-heading" className={styles.heading}>
          Item Details
        </h2>
        <p className={styles.intro}>
          Optional. Buyers of {getCategoryLabel(category as ListingCategory).toLowerCase()} decide
          on these, so filled-in listings answer the first questions for you.
        </p>
      </div>

      <div className={styles.grid}>
        {fields.map((field) => {
          const id = `attribute-${field.key}`;
          if (field.kind === 'select') {
            return (
              <Select
                key={field.key}
                name={id}
                label={field.label}
                placeholder="Not specified"
                options={field.options.map((o) => ({
                  value: o,
                  label: formatAttributeValue(field, o) ?? o,
                }))}
                value={toDraft(attributes[field.key])}
                onChange={(e) => write(field.key, e.target.value || null)}
              />
            );
          }
          if (field.kind === 'number') {
            return (
              <Input
                key={field.key}
                name={id}
                label={fieldLabel(field)}
                type="text"
                value={drafts[field.key] ?? toDraft(attributes[field.key])}
                placeholder={`${field.min}–${field.max}`}
                autoComplete="off"
                onChange={(e) => handleNumber(field.key, e.target.value)}
              />
            );
          }
          return (
            <Input
              key={field.key}
              name={id}
              label={field.label}
              value={toDraft(attributes[field.key])}
              placeholder={field.placeholder}
              autoComplete="off"
              onChange={(e) => write(field.key, e.target.value.slice(0, field.maxLength))}
            />
          );
        })}
      </div>

      {error && (
        <p id={errorId} className={styles.error} role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
