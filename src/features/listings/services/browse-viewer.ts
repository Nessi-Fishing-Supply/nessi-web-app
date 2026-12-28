import 'server-only';
import type { SearchNearBasis } from '@/features/listings/types/search';
import {
  getViewerLocation,
  getViewerPreferences,
} from '@/features/personalization/services/viewer-preferences';
import { isRankable } from '@/features/personalization/utils/rank-listings';
import {
  profileToFacets,
  type ProfileFacets,
} from '@/features/personalization/utils/profile-facets';

/** What a results page knows about its visitor: only what they told the "Just for you" picker. */
export interface BrowseViewer {
  /**
   * Their picks, in the browse filters' terms; null when there is nothing to rank by. Non-null is
   * what makes "For you" the default order and offers it in the sort menu (`isRankable`: the same
   * test the server prefetch uses, so both sides ask for the same first page).
   */
  profile: ProfileFacets | null;
  /** The state "Near me" measures from (never the coordinates); null when they have not said. */
  location: SearchNearBasis | null;
}

/**
 * The visitor's stored picks, for the results grid's "For you" order and "Near me".
 *
 * It reads the preference cookie, so call it only from a page that already renders per request
 * (`/search` and `/category/[slug]` do: both read `searchParams` and the session), and pass what
 * it returns down as props. It is one visitor's: never into a shared cache or a cache key.
 */
export async function getBrowseViewer(): Promise<BrowseViewer> {
  const [preferences, location] = await Promise.all([getViewerPreferences(), getViewerLocation()]);
  return {
    profile: isRankable(preferences) ? profileToFacets(preferences) : null,
    location: location ? { state: location.state, shared: location.shared } : null,
  };
}
