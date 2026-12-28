import type { ListingCategory } from '@/features/listings/types/listing';
import type { LatLng } from '@/features/personalization/config/state-geo';

/**
 * What a visitor told the "Just for You" picker. Codes only: a state abbreviation, a rough
 * position, style ids from `config/fishing-styles.ts`, category enum values and brand names. This
 * is the whole shape of the `nessi_prefs` cookie; nothing else about the visitor is stored.
 */
export type Preferences = {
  /** Two-letter state or DC, or null when the visitor skipped the question. */
  state: string | null;
  /**
   * Where the visitor roughly is, only when they pressed "Use My Location": latitude and
   * longitude to one decimal place (about 7 miles). Null for a state picked by hand.
   */
  near: LatLng | null;
  styles: string[];
  categories: ListingCategory[];
  brands: string[];
};

/** The listing fields the ranking reads. A subset of a `listings` row, so any card row fits. */
export type ScorableListing = {
  id: string;
  title: string;
  description?: string | null;
  category: string;
  brand?: string | null;
  model?: string | null;
  location_state?: string | null;
  local_pickup?: boolean | null;
  attributes?: unknown;
  watcher_count?: number | null;
  created_at: string;
};

/** What the picker needs to know about live stock: brands worth offering and listings per state. */
export type StockFacets = {
  brands: string[];
  stateCounts: Record<string, number>;
};
