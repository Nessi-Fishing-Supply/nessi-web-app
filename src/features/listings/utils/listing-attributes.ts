import { getCategoryAttributes } from '@/features/listings/config/attributes';
import { formatAttributeValue } from '@/features/listings/config/attribute-display';

export interface FormattedAttribute {
  key: string;
  label: string;
  value: string;
}

/**
 * A listing's filled attributes as label/value rows, in the category's config order, each value
 * worded by `formatAttributeValue`. Empty, unknown and mistyped values are left out, so a stale
 * key never renders.
 */
export function formatListingAttributes(
  category: string | null | undefined,
  attributes: unknown,
): FormattedAttribute[] {
  if (typeof attributes !== 'object' || attributes === null || Array.isArray(attributes)) return [];
  const values = attributes as Record<string, unknown>;
  const rows: FormattedAttribute[] = [];

  for (const field of getCategoryAttributes(category)) {
    const value = formatAttributeValue(field, values[field.key]);
    if (value !== null) rows.push({ key: field.key, label: field.label, value });
  }

  return rows;
}
