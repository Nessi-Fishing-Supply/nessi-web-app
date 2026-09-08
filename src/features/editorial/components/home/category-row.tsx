'use client';

import { useRouter } from 'next/navigation';
import SpeciesBrowseRow from '@/features/editorial/components/species-browse-row';
import { LISTING_CATEGORIES } from '@/features/listings/constants/category';

/**
 * The fast way into browse from the front door.
 *
 * **This browses categories, not species, and that is deliberate.** The design system's row was
 * drawn for species, and `SpeciesBrowseRow` is named for it — but a species filter does not exist:
 * `primary_species` is a column on MEMBERS, describing what an angler fishes for, and
 * `api/listings/search/route.ts` says outright that its `species` parameter is "accepted but no-op
 * (columns don't exist yet)". Pointing this row at `/search?species=` would send every tile to an
 * unfiltered result set.
 *
 * Categories are real, indexed, and already have their own routes, so the row does the job the DS
 * wanted it to do — one tap from the front door into gear — using the taxonomy that exists. Making
 * it a genuine species row needs a species column on listings and a field in the sell flow, which
 * is SP4's territory.
 */

/** One per LISTING_CATEGORIES value. Presentational only — the DS row leads each tile with a glyph. */
const CATEGORY_EMOJI: Record<string, string> = {
  rods: '🎣',
  reels: '🌀',
  lures: '🪝',
  flies: '🪶',
  tackle: '🧰',
  line: '🧵',
  apparel: '🧥',
  electronics: '📡',
  watercraft: '🛶',
  other: '📦',
};

export default function CategoryRow() {
  const router = useRouter();

  const items = LISTING_CATEGORIES.map((category) => ({
    id: category.value,
    name: category.label,
    emoji: CATEGORY_EMOJI[category.value] ?? '📦',
    isActive: false,
  }));

  return <SpeciesBrowseRow species={items} onSelect={(id) => router.push(`/category/${id}`)} />;
}
