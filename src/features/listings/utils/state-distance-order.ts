import { STATE_CENTROIDS } from '@/features/personalization/config/state-geo';
import { distanceMiles } from '@/features/personalization/utils/geo';

/**
 * Where "Near me" measures from: what `getViewerLocation()` returns. The viewer's own rough
 * position when they shared it (`shared`), otherwise the middle of the state they picked.
 */
export interface NearOrigin {
  state: string;
  lat: number;
  lng: number;
  shared: boolean;
}

/**
 * Every state, nearest first, for the "Near me" sort.
 *
 * A listing carries a state and a city name but no coordinates, so "distance to a listing" is
 * the distance from the viewer to the middle of the listing's state: the same measure the Home
 * shelf ranks with (`personalization/utils/rank-listings.ts`). The viewer's own state always
 * comes first, even from a corner of it where a neighbor's middle is closer (El Paso is nearer
 * the middle of New Mexico than the middle of Texas). Equal distances fall back to the code, so
 * the order is the same on every request and paging through it never repeats a listing.
 */
export function statesByDistance(
  origin: Pick<NearOrigin, 'lat' | 'lng'> & { state?: string | null },
) {
  const home = origin.state?.toUpperCase();
  const ranked = Object.entries(STATE_CENTROIDS)
    .map(([code, center]) => ({ code, miles: distanceMiles(origin, center) }))
    .sort((a, b) => a.miles - b.miles || a.code.localeCompare(b.code))
    .map((state) => state.code);

  return home && STATE_CENTROIDS[home] ? [home, ...ranked.filter((code) => code !== home)] : ranked;
}
