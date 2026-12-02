import { getCategoryAttributes } from '@/features/listings/config/attributes';

export interface FormattedAttribute {
  key: string;
  label: string;
  value: string;
}

/**
 * A listing's filled attributes as label/value rows for the spec table, in the category's config
 * order. Empty, unknown and mistyped values are left out, so a stale key never renders.
 */
export function formatListingAttributes(
  category: string | null | undefined,
  attributes: unknown,
): FormattedAttribute[] {
  if (typeof attributes !== 'object' || attributes === null || Array.isArray(attributes)) return [];
  const values = attributes as Record<string, unknown>;
  const rows: FormattedAttribute[] = [];

  for (const field of getCategoryAttributes(category)) {
    const raw = values[field.key];
    if (field.kind === 'number') {
      if (typeof raw !== 'number' || !Number.isFinite(raw)) continue;
      rows.push({
        key: field.key,
        label: field.label,
        value: field.unit ? `${raw} ${field.unit}` : String(raw),
      });
    } else {
      if (typeof raw !== 'string' || raw.trim() === '') continue;
      if (field.kind === 'select' && !field.options.includes(raw)) continue;
      rows.push({ key: field.key, label: field.label, value: raw.trim() });
    }
  }

  return rows;
}
