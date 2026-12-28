import type { ListingCategory } from '@/features/listings/types/listing';
import { getFishingStyle } from '@/features/personalization/config/fishing-styles';
import type { Preferences } from '@/features/personalization/types';

/**
 * A visitor's profile in the browse filters' own terms.
 *
 * - `categories`: `listing_category` values, the ones they chose plus any a chosen style owns
 *   outright (fly fishing owns `flies`).
 * - `brands`: the brands they chose, as the `listings.brand` strings the picker offered.
 * - `attributes`: for each chosen fishing style, its listing attributes, merged by key. Keys and
 *   values are `LISTING_ATTRIBUTES` keys and options (`listings/config/attributes.ts`), so
 *   `attributes.reel_type` can be handed straight to a `reel_type` filter.
 * - `state`: where they fish, for a location filter or a "near me" sort.
 */
export type ProfileFacets = {
  state: string | null;
  categories: ListingCategory[];
  brands: string[];
  attributes: Record<string, string[]>;
};

/**
 * What the visitor chose, as filter facets, for Browse to pre-rank with or to offer as "match my
 * profile". Pure, and safe on a null profile (everything empty). It adds nothing the visitor did
 * not choose: a style's typical brands and its fallback keywords are left out on purpose, because
 * they are how the ranking guesses, not something a filter should assert.
 */
export function profileToFacets(preferences: Preferences | null): ProfileFacets {
  const facets: ProfileFacets = {
    state: preferences?.state ?? null,
    categories: [...(preferences?.categories ?? [])],
    brands: [...(preferences?.brands ?? [])],
    attributes: {},
  };

  for (const id of preferences?.styles ?? []) {
    const style = getFishingStyle(id);
    if (!style) continue;
    for (const category of style.categories ?? []) {
      if (!facets.categories.includes(category)) facets.categories.push(category);
    }
    for (const [key, values] of Object.entries(style.attributes ?? {})) {
      const merged = facets.attributes[key] ?? [];
      for (const value of values) if (!merged.includes(value)) merged.push(value);
      facets.attributes[key] = merged;
    }
  }

  return facets;
}
