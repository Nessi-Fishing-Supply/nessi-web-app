import {
  LISTING_ATTRIBUTES,
  type ListingAttributeField,
  type ListingAttributes,
} from '@/features/listings/config/attributes';

export type AttributeValidationResult =
  | { ok: true; value: ListingAttributes }
  | { ok: false; error: string };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isEmpty(value: unknown): boolean {
  return (
    value === null || value === undefined || (typeof value === 'string' && value.trim() === '')
  );
}

function checkField(
  field: ListingAttributeField,
  raw: unknown,
): { ok: true; value: string | number } | { ok: false; error: string } {
  switch (field.kind) {
    case 'select':
      if (typeof raw === 'string' && field.options.includes(raw)) return { ok: true, value: raw };
      return { ok: false, error: `${field.label} must be one of: ${field.options.join(', ')}.` };
    case 'number': {
      if (typeof raw !== 'number' || !Number.isFinite(raw)) {
        return { ok: false, error: `${field.label} must be a number.` };
      }
      if (field.integer && !Number.isInteger(raw)) {
        return { ok: false, error: `${field.label} must be a whole number.` };
      }
      if (raw < field.min || raw > field.max) {
        return {
          ok: false,
          error: `${field.label} must be between ${field.min} and ${field.max}.`,
        };
      }
      return { ok: true, value: raw };
    }
    case 'text': {
      if (typeof raw !== 'string') return { ok: false, error: `${field.label} must be text.` };
      const trimmed = raw.trim();
      if (trimmed.length > field.maxLength) {
        return {
          ok: false,
          error: `${field.label} must be at most ${field.maxLength} characters.`,
        };
      }
      return { ok: true, value: trimmed };
    }
  }
}

/**
 * Check a listing's `attributes` against its category's schema (`config/attributes.ts`).
 *
 * Used by `POST /api/listings` and `PUT /api/listings/[id]`. Unknown keys are rejected, values are
 * type-checked, empty values are dropped (every attribute is optional), and text is trimmed. The
 * returned `value` is what gets stored.
 */
export function validateListingAttributes(
  category: string,
  input: unknown,
): AttributeValidationResult {
  if (input === null || input === undefined) return { ok: true, value: {} };
  if (!isPlainObject(input)) return { ok: false, error: 'Attributes must be an object.' };

  const fields = (LISTING_ATTRIBUTES as Record<string, readonly ListingAttributeField[]>)[category];
  if (!fields) return { ok: false, error: `Unknown category "${category}".` };

  const byKey = new Map(fields.map((f) => [f.key, f]));
  const value: ListingAttributes = {};

  for (const [key, raw] of Object.entries(input)) {
    const field = byKey.get(key);
    if (!field) {
      return { ok: false, error: `"${key}" is not an attribute of this category.` };
    }
    if (isEmpty(raw)) continue;
    const checked = checkField(field, raw);
    if (!checked.ok) return checked;
    value[key] = checked.value;
  }

  return { ok: true, value };
}
