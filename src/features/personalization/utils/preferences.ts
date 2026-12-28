import { US_STATES } from '@/features/listings/config/us-states';
import type { ListingCategory } from '@/features/listings/types/listing';
import {
  FISHING_STYLES,
  ONBOARDING_TO_STYLE,
} from '@/features/personalization/config/fishing-styles';
import type { LatLng } from '@/features/personalization/config/state-geo';
import {
  coarsePosition,
  isValidPosition,
  isWithinStateBounds,
} from '@/features/personalization/utils/geo';
import { stateForCoordinates } from '@/features/personalization/utils/state-at';
import type { Preferences } from '@/features/personalization/types';

/**
 * The "Just for You" preferences: validation, and the cookie they live in.
 *
 * **The cookie.** `nessi_prefs`, first-party, written only by the server (the `Set-Cookie` of
 * `POST /api/personalization/preferences`), `HttpOnly`, `SameSite=Lax`, `Path=/`, 400 days. Server
 * -set on purpose: Safari caps a cookie written by script at 7 days and does not cap one the
 * server sets; 400 days is Chrome's ceiling for any cookie.
 *
 * **The value** is six `~`-separated fields, lists joined with `*`:
 *
 *     2~CO~39.7_-105.0~fly*trout~rods*reels~Orvis*G. Loomis
 *     version ~ state ~ rough position ~ style ids ~ categories ~ brands
 *
 * Codes only, typically 50 to 160 bytes and never more than `MAX_COOKIE_LENGTH`. No separator can
 * appear in a value: ids and categories are lowercase words, a brand must pass `BRAND_PATTERN`
 * and the position is two numbers.
 *
 * **The position** is present only when the visitor pressed "Use My Location", and only ever to
 * one decimal place (about 7 miles): the server rounds whatever it is sent, so a precise fix is
 * never written down. A position outside the United States is dropped.
 *
 * **Never trusted on read.** A cookie is visitor-controlled text. `parsePreferencesCookie` rejects
 * anything of the wrong shape, version or size outright and passes what is left through
 * `sanitizePreferences`, the same allowlist the route applies to a request body. Whatever fails is
 * "no preferences", and the picker simply shows again.
 */
export const PREFERENCES_COOKIE = 'nessi_prefs';

/** 400 days, in seconds. */
export const PREFERENCES_COOKIE_MAX_AGE = 60 * 60 * 24 * 400;

export const MAX_BRANDS = 12;
export const MAX_BRAND_LENGTH = 30;

/** The longest value the reader accepts. The fullest valid answer serializes to about 540. */
export const MAX_COOKIE_LENGTH = 600;

/** A list longer than this is not a visitor's answer; the whole input is refused. */
const MAX_LIST_INPUT = 60;

/** 2 added the rough position. A version-1 cookie is read as "no preferences". */
const VERSION = '2';
const FIELD_SEPARATOR = '~';
const ITEM_SEPARATOR = '*';
const COORDINATE_SEPARATOR = '_';
const COORDINATE_PATTERN = /^-?\d{1,3}(\.\d)?$/;

/**
 * The gear categories the picker offers, in its order. "Other" is left out: it is where a listing
 * goes when nothing fits, not something anyone shops for.
 */
export const PICKER_CATEGORIES: readonly ListingCategory[] = [
  'rods',
  'reels',
  'lures',
  'flies',
  'tackle',
  'line',
  'apparel',
  'electronics',
  'watercraft',
];

const STATE_CODES = new Set<string>(US_STATES.map((state) => state.value));

/**
 * What a brand name may look like: starts with a letter or digit, then letters, digits, spaces and
 * `. & ' + -` ("G. Loomis", "Lew's", "Z-Man", "13 Fishing"). Brand is free text on a listing, so
 * this is also what keeps a hostile one out of the cookie and out of the picker.
 */
const BRAND_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} .&'+-]*$/u;

/** A brand trimmed and single-spaced, or null when it is not something to store or offer. */
export function cleanBrand(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const brand = value.trim().replace(/\s+/g, ' ');
  if (brand.length === 0 || brand.length > MAX_BRAND_LENGTH) return null;
  return BRAND_PATTERN.test(brand) ? brand : null;
}

export function isEmptyPreferences(preferences: Preferences): boolean {
  return (
    !preferences.state &&
    !preferences.near &&
    preferences.styles.length === 0 &&
    preferences.categories.length === 0 &&
    preferences.brands.length === 0
  );
}

/** A list field: absent is empty, anything but a modest array is malformed. */
function readList(value: unknown): unknown[] | null {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > MAX_LIST_INPUT) return null;
  return value;
}

/**
 * Untrusted input (a request body, a parsed cookie, a member's onboarding answers) to a
 * `Preferences`, or null.
 *
 * Null means "nothing usable": the input is not an object, a field has the wrong type, a list is
 * absurdly long, or nothing valid is left. Inside a well-formed input, a value that is not on its
 * allowlist is dropped rather than failing the rest, so a style retired from the config costs a
 * returning visitor that one answer, not all of them. Order is canonical (the config's), and
 * duplicates are removed.
 */
export function sanitizePreferences(input: unknown): Preferences | null {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) return null;
  const raw = input as Record<string, unknown>;

  if (raw.state !== undefined && raw.state !== null && typeof raw.state !== 'string') return null;
  if (raw.near !== undefined && raw.near !== null && typeof raw.near !== 'object') return null;
  const styles = readList(raw.styles);
  const categories = readList(raw.categories);
  const brands = readList(raw.brands);
  if (!styles || !categories || !brands) return null;

  const stateCode = typeof raw.state === 'string' ? raw.state.trim().toUpperCase() : '';

  // A position is kept only if it is a real one, inside the country, and only ever rounded. With
  // no state alongside it, the state is worked out from it. With one, the two must agree to within
  // the state's bounding box: that keeps a visitor's correction at a border (located just across
  // the line, then pressed their real state) and drops a pair that cannot both be true.
  const state = STATE_CODES.has(stateCode) ? stateCode : null;
  const position: LatLng | null = isValidPosition(raw.near) ? coarsePosition(raw.near) : null;
  const positionState = position ? stateForCoordinates(position) : null;
  const near =
    position && positionState && (!state || isWithinStateBounds(state, position)) ? position : null;

  const seenBrands = new Set<string>();
  const cleanBrands: string[] = [];
  for (const value of brands) {
    const brand = cleanBrand(value);
    const key = brand?.toLowerCase();
    if (!brand || !key || seenBrands.has(key)) continue;
    seenBrands.add(key);
    cleanBrands.push(brand);
  }

  const preferences: Preferences = {
    state: state ?? (near ? positionState : null),
    near,
    styles: FISHING_STYLES.map((style) => style.id).filter((id) => styles.includes(id)),
    categories: PICKER_CATEGORIES.filter((category) => categories.includes(category)),
    brands: cleanBrands.slice(0, MAX_BRANDS),
  };

  return isEmptyPreferences(preferences) ? null : preferences;
}

/** The cookie value for a `Preferences` that has already been through `sanitizePreferences`. */
export function serializePreferences(preferences: Preferences): string {
  return [
    VERSION,
    preferences.state ?? '',
    preferences.near
      ? [preferences.near.lat, preferences.near.lng]
          .map((value) => value.toFixed(1))
          .join(COORDINATE_SEPARATOR)
      : '',
    preferences.styles.join(ITEM_SEPARATOR),
    preferences.categories.join(ITEM_SEPARATOR),
    preferences.brands.join(ITEM_SEPARATOR),
  ].join(FIELD_SEPARATOR);
}

const splitList = (field: string): string[] => (field ? field.split(ITEM_SEPARATOR) : []);
const isCoordinate = (value: string): boolean => COORDINATE_PATTERN.test(value);

/** The cookie's (already URL-decoded) value to a `Preferences`; null for anything unexpected. */
export function parsePreferencesCookie(value: string | null | undefined): Preferences | null {
  if (typeof value !== 'string' || value.length === 0 || value.length > MAX_COOKIE_LENGTH) {
    return null;
  }
  const fields = value.split(FIELD_SEPARATOR);
  if (fields.length !== 6 || fields[0] !== VERSION) return null;

  const [, state, position, styles, categories, brands] = fields;
  const coordinates = position ? position.split(COORDINATE_SEPARATOR) : [];
  if (position && (coordinates.length !== 2 || !coordinates.every(isCoordinate))) return null;

  return sanitizePreferences({
    state: state || null,
    near: position ? { lat: Number(coordinates[0]), lng: Number(coordinates[1]) } : null,
    styles: splitList(styles),
    categories: splitList(categories),
    brands: splitList(brands),
  });
}

/**
 * A signed-in member's onboarding answers as a starting point for the picker. Only ever a
 * prefill: nothing is saved until the visitor presses "Show My Picks".
 */
export function prefillFromMember(member: {
  home_state?: string | null;
  primary_species?: string[] | null;
  primary_technique?: string[] | null;
}): Preferences | null {
  const answers = [...(member.primary_species ?? []), ...(member.primary_technique ?? [])];
  return sanitizePreferences({
    state: member.home_state ?? null,
    styles: answers.map((answer) => ONBOARDING_TO_STYLE[answer]).filter(Boolean),
  });
}
