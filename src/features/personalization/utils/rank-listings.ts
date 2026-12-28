import {
  getFishingStyle,
  type FishingStyle,
} from '@/features/personalization/config/fishing-styles';
import { STATE_CENTROIDS } from '@/features/personalization/config/state-geo';
import { milesToState } from '@/features/personalization/utils/geo';
import type { Preferences, ScorableListing } from '@/features/personalization/types';

/**
 * How "Just for You" orders listings. Pure: the same pool and preferences always give the same
 * list, so it is tested without a database.
 *
 * A listing earns points for each thing the visitor said that it answers:
 *
 * | Signal                                                              | Points |
 * | ------------------------------------------------------------------- | ------ |
 * | A brand they chose (the brand field, or its name in the title)      | 6      |
 * | A fishing style they chose, by a structured attribute or category   | 5      |
 * | A gear category they chose                                          | 4      |
 * | ...the style by a keyword in the title (attribute fallback, below)  | 4      |
 * | ...the style only through one of its typical brands                 | 3      |
 * | ...the style only by a keyword in the description (fallback)        | 2      |
 * | Each further chosen style it also fits (two at most)                | 1      |
 * | Listed in their state                                               | 3      |
 * | ...and offers local pickup there                                    | 1      |
 * | Listed in another state within 200 miles of them                    | 2      |
 * | Listed in another state within 400 miles of them                    | 1      |
 *
 * **Attributes first, keywords as the fallback.** A style is defined by listing attributes from
 * the sell flow's schema (`listings/config/attributes.ts`), the same vocabulary the browse
 * filters use. Keywords are consulted only when the listing carries none of the attribute keys
 * the style names: a reel with no `reel_type`, a lot listed under "Other", a rod when the style
 * says nothing about rods. When the seller did fill in such an attribute and its value is not one
 * of the style's, that is the answer and no keyword overrides it.
 *
 * **Distance.** A listing has a state and no coordinates, so its position is its state's
 * centroid. The visitor's position is the rough one from "Use My Location" when there is one,
 * otherwise the centroid of the state they picked. Same state always beats near.
 *
 * Styles count once at their strongest sign, so a listing does not win by repeating a keyword.
 * Ties go to the newer listing. A listing with any points is a match. When matches do not fill
 * the row, the rest are the most watched listings (then newest), and `matched` says how many
 * were real so the section can say so.
 */
export const SCORE = {
  brand: 6,
  style: 5,
  category: 4,
  styleKeyword: 4,
  styleBrand: 3,
  styleMention: 2,
  extraStyle: 1,
  maxExtraStyles: 2,
  state: 3,
  pickup: 1,
  near: 2,
  region: 1,
} as const;

/** Another state counts as "near" inside this many miles, and as "in the region" inside the next. */
export const NEAR_MILES = 200;
export const REGION_MILES = 400;

/** Lowercase words padded with spaces, punctuation flattened: " g loomis nrx 852c ". */
function flatten(text: string | null | undefined): string {
  const words = (text ?? '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
  return ` ${words} `;
}

/** Whole-word (or whole-phrase) containment, tolerating a plural "s". */
function hasPhrase(haystack: string, phrase: string): boolean {
  const needle = flatten(phrase).trimEnd();
  if (needle.trim().length === 0) return false;
  return haystack.includes(`${needle} `) || haystack.includes(`${needle}s `);
}

type Prepared = {
  category: string;
  /** Title, model and brand: what the seller chose to lead with. */
  head: string;
  /** The description: mentions in passing. */
  body: string;
  attributes: Record<string, string>;
};

function prepare(listing: ScorableListing): Prepared {
  const attributes: Record<string, string> = {};
  if (typeof listing.attributes === 'object' && listing.attributes !== null) {
    for (const [key, value] of Object.entries(listing.attributes)) {
      if (typeof value === 'string') attributes[key] = value.toLowerCase();
    }
  }
  return {
    category: listing.category,
    head: flatten(`${listing.title} ${listing.model ?? ''} ${listing.brand ?? ''}`),
    body: flatten(listing.description),
    attributes,
  };
}

/** How strongly one style claims a listing: 0, or the points of its strongest sign. */
function styleStrength(style: FishingStyle, listing: Prepared): number {
  if (style.categories?.some((category) => category === listing.category)) return SCORE.style;

  // The schema speaks for this listing when it carries any attribute the style is defined by.
  let schemaSpeaks = false;
  for (const [key, values] of Object.entries(style.attributes ?? {})) {
    const actual = listing.attributes[key];
    if (!actual) continue;
    schemaSpeaks = true;
    if (values.some((value) => value.toLowerCase() === actual)) return SCORE.style;
  }

  const keywords = schemaSpeaks ? [] : style.keywords;
  if (keywords.some((keyword) => hasPhrase(listing.head, keyword))) return SCORE.styleKeyword;
  if (style.brands?.some((brand) => hasPhrase(listing.head, brand))) return SCORE.styleBrand;
  if (keywords.some((keyword) => hasPhrase(listing.body, keyword))) return SCORE.styleMention;
  return 0;
}

/** Points for where a listing is, relative to the visitor. */
function placeScore(listing: ScorableListing, preferences: Preferences): number {
  const listingState = listing.location_state?.toUpperCase();
  if (!listingState) return 0;

  if (preferences.state && listingState === preferences.state) {
    return SCORE.state + (listing.local_pickup ? SCORE.pickup : 0);
  }

  const position =
    preferences.near ?? (preferences.state ? STATE_CENTROIDS[preferences.state] : undefined);
  const miles = position ? milesToState(position, listingState) : null;
  if (miles === null) return 0;
  if (miles <= NEAR_MILES) return SCORE.near;
  if (miles <= REGION_MILES) return SCORE.region;
  return 0;
}

/**
 * A listing's points in two parts: `taste` for what it is (a chosen brand, category or fishing
 * style) and `place` for where it is. `scoreListing` is their sum.
 */
export function scoreParts(
  listing: ScorableListing,
  preferences: Preferences,
): { taste: number; place: number } {
  const prepared = prepare(listing);
  let score = 0;

  if (preferences.brands.some((brand) => hasPhrase(prepared.head, brand))) score += SCORE.brand;

  if (preferences.categories.some((category) => category === prepared.category)) {
    score += SCORE.category;
  }

  const strengths = preferences.styles
    .map((id) => getFishingStyle(id))
    .map((style) => (style ? styleStrength(style, prepared) : 0))
    .filter((strength) => strength > 0);
  if (strengths.length > 0) {
    score += Math.max(...strengths);
    score += Math.min(strengths.length - 1, SCORE.maxExtraStyles) * SCORE.extraStyle;
  }

  return { taste: score, place: placeScore(listing, preferences) };
}

export function scoreListing(listing: ScorableListing, preferences: Preferences): number {
  const { taste, place } = scoreParts(listing, preferences);
  return taste + place;
}

/** True when the visitor chose something a listing can be (a style, a category or a brand). */
export function hasTaste(preferences: Preferences): boolean {
  return preferences.styles.length + preferences.categories.length + preferences.brands.length > 0;
}

/** True when there is anything at all to rank by: a taste, or a place. */
export function isRankable(
  preferences: Preferences | null | undefined,
): preferences is Preferences {
  return !!preferences && (hasTaste(preferences) || !!preferences.state);
}

/**
 * A whole result set in "For you" order, for Browse. Unlike `rankListings` it drops nothing and
 * fills nothing in: every listing in `pool` comes back exactly once.
 *
 * - **Fits first.** A listing fits when it answers what the visitor fishes for or with (any
 *   taste points). For a visitor who told us only where they are, a listing fits when it is in
 *   their state or within `REGION_MILES` of them. Fits are ordered by total points, so a fit
 *   nearby beats the same fit across the country.
 * - **Then everything else, in the order it came in** (the caller's own order: newest first, or
 *   best keyword match first). Place alone never lifts a listing above that line for a visitor
 *   with a taste: a bass boat down the road is not a pick for a fly angler.
 *
 * Ties keep the order the pool came in (the sort is stable), so the same request always gives the
 * same list and paging through it never repeats a listing. `matched` is how many fit.
 */
export function orderForViewer<T extends ScorableListing>(
  pool: readonly T[],
  preferences: Preferences,
): { ordered: T[]; matched: number } {
  const byTaste = hasTaste(preferences);
  const fits: { listing: T; score: number }[] = [];
  const rest: T[] = [];

  for (const listing of pool) {
    const { taste, place } = scoreParts(listing, preferences);
    if ((byTaste ? taste : place) > 0) fits.push({ listing, score: taste + place });
    else rest.push(listing);
  }

  fits.sort((a, b) => b.score - a.score);
  return { ordered: [...fits.map((fit) => fit.listing), ...rest], matched: fits.length };
}

const byNewest = (a: ScorableListing, b: ScorableListing): number =>
  Date.parse(b.created_at) - Date.parse(a.created_at) || a.id.localeCompare(b.id);

/**
 * The top `limit` of a pool for these preferences: matches by score (newest first on a tie), then
 * the most watched of the rest. `matched` is how many of `picks` earned their place.
 */
export function rankListings<T extends ScorableListing>(
  pool: readonly T[],
  preferences: Preferences,
  limit: number,
): { picks: T[]; matched: number } {
  const scored = pool.map((listing) => ({ listing, score: scoreListing(listing, preferences) }));

  const matches = scored
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || byNewest(a.listing, b.listing));
  const rest = scored
    .filter((entry) => entry.score === 0)
    .sort(
      (a, b) =>
        (b.listing.watcher_count ?? 0) - (a.listing.watcher_count ?? 0) ||
        byNewest(a.listing, b.listing),
    );

  return {
    picks: [...matches, ...rest].slice(0, limit).map((entry) => entry.listing),
    matched: Math.min(matches.length, limit),
  };
}
