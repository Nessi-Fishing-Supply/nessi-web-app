import { formatPrice } from '@/features/shared/utils/format';

/**
 * The price slider's scale.
 *
 * Prices are long-tailed: most gear sells under $300 and a few boats and kayaks run to thousands,
 * so a linear track would spend most of its length on prices almost nothing is listed at. The
 * track is instead a row of fixed stops that grow with the price ($5 steps at the bottom, $500 at
 * the top), which gives the first $300 well over half of it. A thumb snaps to a stop.
 *
 * Positions run 0…`PRICE_TOP_INDEX`. Position `i` below the top is `PRICE_STOPS[i]` dollars; the
 * top position is "no maximum" and reads "$2,500+". The histogram has one bar per gap between
 * neighboring positions, so bar `i` counts listings from stop `i` up to (not including) stop
 * `i + 1`, and the last bar counts everything from the last stop up.
 */
export const PRICE_STOPS = [
  0, 5, 10, 20, 30, 40, 50, 75, 100, 150, 200, 250, 300, 400, 500, 750, 1000, 1500, 2000, 2500,
] as const;

/** The slider's last position: no maximum. */
export const PRICE_TOP_INDEX = PRICE_STOPS.length;

/** One histogram bar per gap between positions. */
export const PRICE_BUCKET_COUNT = PRICE_STOPS.length;

function stopCents(index: number): number {
  return PRICE_STOPS[index] * 100;
}

/** The highest stop at or below `cents`: where a listing's bar is, and where a minimum sits. */
export function priceBucketIndex(cents: number): number {
  let index = 0;
  for (let i = 1; i < PRICE_STOPS.length; i += 1) {
    if (cents >= stopCents(i)) index = i;
  }
  return index;
}

/** Where the minimum thumb sits for a `price_min` from the URL (none: the bottom). */
export function minIndexForCents(cents: number | undefined): number {
  if (cents === undefined || !Number.isFinite(cents) || cents <= 0) return 0;
  return priceBucketIndex(cents);
}

/** Where the maximum thumb sits for a `price_max` from the URL (none, or past the last stop: the top). */
export function maxIndexForCents(cents: number | undefined): number {
  if (cents === undefined || !Number.isFinite(cents)) return PRICE_TOP_INDEX;
  const index = PRICE_STOPS.findIndex((_, i) => stopCents(i) >= cents);
  return index === -1 ? PRICE_TOP_INDEX : index;
}

/**
 * Both thumbs, never crossed and never on the same position: the maximum is always at least one
 * step above the minimum. A URL can state a range the scale cannot show (equal bounds, a minimum
 * above the maximum); the thumbs then show the nearest range it can.
 */
export function clampPriceRange(minIndex: number, maxIndex: number): { min: number; max: number } {
  const min = Math.min(Math.max(0, Math.round(minIndex)), PRICE_TOP_INDEX - 1);
  const max = Math.min(Math.max(min + 1, Math.round(maxIndex)), PRICE_TOP_INDEX);
  return { min, max };
}

/** The `price_min` a minimum position writes: nothing at the bottom. */
export function minCentsAtIndex(index: number): number | undefined {
  return index <= 0 ? undefined : stopCents(Math.min(index, PRICE_STOPS.length - 1));
}

/** The `price_max` a maximum position writes: nothing at the top. */
export function maxCentsAtIndex(index: number): number | undefined {
  return index >= PRICE_TOP_INDEX ? undefined : stopCents(Math.max(index, 0));
}

/** A position in dollars: "$25", and "$2,500+" at the top. */
export function formatPriceStop(index: number): string {
  if (index >= PRICE_TOP_INDEX) return `${formatPrice(stopCents(PRICE_STOPS.length - 1))}+`;
  return formatPrice(stopCents(Math.max(index, 0)));
}

/** An applied price filter in a few words, for its chip: "$25 – $400", "$25+", "Up to $400". */
export function describePriceFilter(min: number | undefined, max: number | undefined): string {
  if (min !== undefined && max !== undefined) return `${formatPrice(min)} – ${formatPrice(max)}`;
  if (min !== undefined) return `${formatPrice(min)}+`;
  if (max !== undefined) return `Up to ${formatPrice(max)}`;
  return 'Any Price';
}

/** Bar heights from counts, 0…1. Square-rooted, so one busy price band does not flatten the rest. */
export function histogramHeights(counts: readonly number[]): number[] {
  const peak = Math.max(0, ...counts);
  if (peak === 0) return counts.map(() => 0);
  return counts.map((count) => (count > 0 ? Math.sqrt(count / peak) : 0));
}
