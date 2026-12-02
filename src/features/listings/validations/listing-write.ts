import { validateListingAttributes } from '@/features/listings/validations/attributes';

export type ListingWriteCheck =
  | { ok: true; fields: Record<string, unknown> }
  | { ok: false; error: string };

/**
 * Server-side checks for the attribute and pickup fields of a listing create or update, run after
 * the route's field whitelist. `currentCategory` is the stored category (null on create).
 *
 * - `attributes` are validated against the category being written, else the stored one.
 * - A category change with no `attributes` in the same write clears them: attribute keys belong
 *   to a category, and a rod's "power" means nothing on a reel.
 * - `local_pickup` must be a boolean.
 */
export function checkListingWriteFields(
  input: Record<string, unknown>,
  currentCategory: string | null,
): ListingWriteCheck {
  const fields = { ...input };

  if ('local_pickup' in fields && typeof fields.local_pickup !== 'boolean') {
    return { ok: false, error: 'local_pickup must be true or false.' };
  }

  const nextCategory =
    typeof fields.category === 'string' ? fields.category : (currentCategory ?? null);

  if ('attributes' in fields) {
    if (!nextCategory) {
      return { ok: false, error: 'Choose a category before adding item details.' };
    }
    const result = validateListingAttributes(nextCategory, fields.attributes);
    if (!result.ok) return { ok: false, error: result.error };
    fields.attributes = result.value;
  } else if (
    currentCategory &&
    typeof fields.category === 'string' &&
    fields.category !== currentCategory
  ) {
    fields.attributes = {};
  }

  return { ok: true, fields };
}
