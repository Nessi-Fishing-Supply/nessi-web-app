import type { Database } from '@/types/database';
import type { ListingCategory, ListingCondition } from './listing';
import type { PaginatedListings } from '../services/listing';
import type { FacetSelections } from '../services/facet-params';

// URL param-driven filter state — single source of truth
export interface SearchFilters {
  q?: string;
  category?: ListingCategory[];
  condition?: ListingCondition[];
  price_min?: number; // cents
  price_max?: number; // cents
  location_state?: string;
  free_shipping?: boolean;
  species?: string[];
  listing_type?: string[];
  /**
   * Attribute filters, one entry per facet of the category in view (`config/facets.ts`):
   * `{ reel_type: ['spinning'], brand: ['Shimano'] }`. In the URL each is its own param.
   */
  facets?: FacetSelections;
  /**
   * `near`: nearest state first, measured from where the viewer has said they are.
   * `for_you`: what fits the viewer's "Just for you" picks first, then everything else. It
   * reorders and never removes a listing.
   */
  sort?: 'relevance' | 'newest' | 'price_asc' | 'price_desc' | 'watched' | 'near' | 'for_you';
  page?: number;
  limit?: number;
  /**
   * `?exact=true`: search for the query exactly as typed. Set by "Search instead for …" on a
   * corrected search, so the misspelling the shopper insists on is not corrected again.
   */
  exact?: boolean;
}

/**
 * Set on a page of results when the query as typed found nothing and a corrected one did: the
 * listings are the corrected query's.
 */
export interface SearchCorrection {
  /** The query the results are for ("reels"). */
  query: string;
  /** What the shopper typed ("reell"). */
  original: string;
  /** Set when the corrected query is a category's own name, so the page can link to it. */
  category?: ListingCategory;
}

/** One page of search results, as `GET /api/listings/search` returns it. */
export interface SearchResultsPage extends PaginatedListings {
  correction?: SearchCorrection;
  /**
   * Set when the page is in "Near me" order: the state distance was measured from, and whether
   * that is the viewer's shared position or the middle of a state they picked. Absent on a
   * `sort=near` request whose viewer has no stored location: that page is in the default order.
   */
  near?: SearchNearBasis;
  /**
   * Set when the page is in "For you" order. Absent on a `sort=for_you` request whose viewer has
   * no picks to rank by: that page is in the default order.
   */
  forYou?: SearchForYouBasis;
}

export interface SearchForYouBasis {
  /**
   * How many listings of the result set fit the viewer's picks. They are the first `matched`
   * listings, across pages; everything after them is in the default order.
   */
  matched: number;
  /** What the order is based on, in the viewer's words: "Fly fishing · Near Montana · Sage". */
  basis: string;
}

export interface SearchNearBasis {
  state: string;
  shared: boolean;
}

export interface AutocompleteSuggestion {
  term: string;
  type: 'suggestion' | 'listing' | 'category';
}

export type SearchSuggestion = Database['public']['Tables']['search_suggestions']['Row'];
