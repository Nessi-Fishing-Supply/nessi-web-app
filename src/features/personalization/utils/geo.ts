import {
  STATE_BOUNDS,
  STATE_CENTROIDS,
  type LatLng,
} from '@/features/personalization/config/state-geo';

/**
 * Distance between places, from the table in `config/state-geo.ts`. Pure, tiny, and the same code
 * on the server and in the browser. No coordinate is ever sent to an outside service. (Which state
 * a position is in lives in `state-at.ts`, because that needs the state outlines.)
 */

const EARTH_RADIUS_MILES = 3958.8;

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

/** Great-circle (haversine) distance between two points, in miles. */
export function distanceMiles(a: LatLng, b: LatLng): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_MILES * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** A real position on the globe: two finite numbers inside the latitude and longitude ranges. */
export function isValidPosition(value: unknown): value is LatLng {
  if (typeof value !== 'object' || value === null) return false;
  const { lat, lng } = value as Record<string, unknown>;
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180
  );
}

/**
 * A position kept to one decimal place: about 7 miles (11 km) of latitude. It is the only
 * precision the site ever stores: enough to rank a neighboring state above a far one, not enough
 * to find a street.
 */
export function coarsePosition(position: LatLng): LatLng {
  const round = (value: number) => Math.round(value * 10) / 10 || 0;
  return { lat: round(position.lat), lng: round(position.lng) };
}

/**
 * Whether a point is inside a state's bounding box. A box overlaps its neighbors' boxes, so this
 * says a position is plausible for a state, not that it is in it. Alaska's box crosses the date
 * line (its west edge is the larger number).
 */
export function isWithinStateBounds(code: string, position: LatLng): boolean {
  const bounds = STATE_BOUNDS[code];
  if (!bounds || position.lat < bounds.south || position.lat > bounds.north) return false;
  return bounds.west <= bounds.east
    ? position.lng >= bounds.west && position.lng <= bounds.east
    : position.lng >= bounds.west || position.lng <= bounds.east;
}

/**
 * Miles from a visitor to a listing. The listing's end is its state's centroid, because a listing
 * carries a state but no coordinates; null when the state is unknown.
 */
export function milesToState(
  position: LatLng,
  stateCode: string | null | undefined,
): number | null {
  const centroid = stateCode ? STATE_CENTROIDS[stateCode.toUpperCase()] : undefined;
  return centroid ? distanceMiles(position, centroid) : null;
}
