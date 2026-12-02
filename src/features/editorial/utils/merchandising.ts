import type { ListingWithPhotos } from '@/features/listings/types/listing';

/**
 * Below this many listings a merchandised row does not render. Three cards in a row of eight is a
 * gap that says "nothing here"; the rows exist to show depth, so they stay out of the way until
 * there is some.
 */
export const MERCH_MIN_LISTINGS = 4;

/** The most listings one merchandised row shows. */
export const MERCH_MAX_LISTINGS = 8;

/** A drop older than this is history, not a deal. */
const DROP_WINDOW_DAYS = 30;

export interface PriceDropRecord {
  listing_id: string;
  old_price_cents: number;
  new_price_cents: number;
  created_at: string;
}

export interface PriceDropListing {
  listing: ListingWithPhotos;
  previousPriceCents: number;
}

export function hasEnoughStock(listings: readonly unknown[]): boolean {
  return listings.length >= MERCH_MIN_LISTINGS;
}

/**
 * Pairs active listings with the price they last dropped from.
 *
 * A drop only counts while it is still true: the listing's current price must equal the price the
 * drop landed on. A seller who dropped to $90 and later raised to $120 has no price drop, and
 * showing a struck-through $100 beside $120 would be a lie.
 */
export function selectPriceDrops(
  drops: readonly PriceDropRecord[],
  listings: readonly ListingWithPhotos[],
  now: Date = new Date(),
): PriceDropListing[] {
  const cutoff = now.getTime() - DROP_WINDOW_DAYS * 86_400_000;

  const latest = new Map<string, PriceDropRecord>();
  for (const drop of drops) {
    const at = new Date(drop.created_at).getTime();
    if (Number.isNaN(at) || at < cutoff) continue;
    const seen = latest.get(drop.listing_id);
    if (!seen || at > new Date(seen.created_at).getTime()) latest.set(drop.listing_id, drop);
  }

  const result: PriceDropListing[] = [];
  for (const listing of listings) {
    const drop = latest.get(listing.id);
    if (!drop) continue;
    if (drop.new_price_cents !== listing.price_cents) continue;
    if (drop.old_price_cents <= drop.new_price_cents) continue;
    result.push({ listing, previousPriceCents: drop.old_price_cents });
  }

  const percent = (r: PriceDropListing) =>
    (r.previousPriceCents - r.listing.price_cents) / r.previousPriceCents;
  return result.sort((a, b) => percent(b) - percent(a));
}
