import { US_STATES } from '@/features/listings/config/us-states';
import { getCategoryLabel } from '@/features/listings/constants/category';
import { getFishingStyle } from '@/features/personalization/config/fishing-styles';
import { cleanBrand } from '@/features/personalization/utils/preferences';
import type { Preferences, StockFacets } from '@/features/personalization/types';

export function stateName(code: string): string {
  return US_STATES.find((state) => state.value === code)?.label ?? code;
}

/** "Orvis, Simms" or "Orvis, Simms +2": a list short enough for one line. */
function shortList(items: string[], visible = 2): string {
  if (items.length <= visible) return items.join(', ');
  return `${items.slice(0, visible).join(', ')} +${items.length - visible}`;
}

/** "Near Tennessee" when the visitor shared their location, "Tennessee" when they picked it. */
function describePlace(preferences: Preferences): string {
  if (!preferences.state) return '';
  const name = stateName(preferences.state);
  return preferences.near ? `Near ${name}` : name;
}

/**
 * What the picks are based on, in the visitor's words:
 * "Fly Fishing · Near Colorado · Orvis, Simms".
 */
export function describePreferences(preferences: Preferences): string {
  const styles = preferences.styles.map((id) => getFishingStyle(id)?.label ?? id);
  const categories = preferences.categories.map(getCategoryLabel);
  return [
    shortList(styles),
    shortList(categories),
    describePlace(preferences),
    shortList(preferences.brands),
  ]
    .filter(Boolean)
    .join(' · ');
}

/** A visitor who told us only where they are: the picks are about place and nothing else. */
function isPlaceOnly(preferences: Preferences): boolean {
  return (
    !!preferences.state &&
    preferences.styles.length + preferences.categories.length + preferences.brands.length === 0
  );
}

/**
 * The line under "Just for You". It says what the picks are based on and, when the marketplace
 * could not fill the rows with real matches, says that too. A thin catalog is not hidden behind
 * the word "for you".
 */
export function describeFeed(preferences: Preferences, matched: number, shown: number): string {
  const basis = describePreferences(preferences);
  const placeOnly = isPlaceOnly(preferences);
  const place = preferences.state ? stateName(preferences.state) : '';

  if (shown === 0) return `Nothing is listed yet. Picks for ${basis} will show up here.`;
  if (matched === 0) {
    return placeOnly
      ? `Nothing is listed near ${place} yet, so here is what is popular right now.`
      : `Nothing listed matches ${basis} yet, so here is what is popular right now.`;
  }
  const lead = placeOnly ? `Gear near ${place}` : `Based on ${basis}`;
  if (matched < shown) {
    const count = matched === 1 ? '1 listing matches' : `${matched} listings match`;
    return `${lead}. ${count} right now, so the rest are popular picks.`;
  }
  return lead;
}

type FacetRow = {
  brand: string | null;
  location_state: string | null;
  watcher_count: number | null;
};

/**
 * What the picker shows about live stock, from one narrow read of active listings: the brands
 * with the most for sale (most watched first on a tie, which is nearly every tie while most
 * brands have one listing) and how many listings sit in each state.
 *
 * Brand is free text on a listing, so names are grouped without case, shown in their commonest
 * spelling, and one that fails `cleanBrand` is never offered.
 */
export function buildFacets(rows: readonly FacetRow[], brandLimit = 16): StockFacets {
  const stateCounts: Record<string, number> = {};
  const brands = new Map<
    string,
    { listings: number; watchers: number; spellings: Map<string, number> }
  >();

  for (const row of rows) {
    const state = row.location_state?.trim().toUpperCase();
    if (state) stateCounts[state] = (stateCounts[state] ?? 0) + 1;

    const brand = cleanBrand(row.brand);
    if (!brand) continue;
    const key = brand.toLowerCase();
    const entry = brands.get(key) ?? { listings: 0, watchers: 0, spellings: new Map() };
    entry.listings += 1;
    entry.watchers += row.watcher_count ?? 0;
    entry.spellings.set(brand, (entry.spellings.get(brand) ?? 0) + 1);
    brands.set(key, entry);
  }

  const ranked = [...brands.entries()]
    .sort(
      ([keyA, a], [keyB, b]) =>
        b.listings - a.listings || b.watchers - a.watchers || keyA.localeCompare(keyB),
    )
    .slice(0, brandLimit)
    .map(([, entry]) => [...entry.spellings.entries()].sort((a, b) => b[1] - a[1])[0][0]);

  return { brands: ranked.sort((a, b) => a.localeCompare(b)), stateCounts };
}
