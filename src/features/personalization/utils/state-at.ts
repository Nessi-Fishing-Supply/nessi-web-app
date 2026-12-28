import type { LatLng } from '@/features/personalization/config/state-geo';
import { US_MAP_STATES, type MapState } from '@/features/personalization/config/us-map-data';
import { projectAlbersUsa } from '@/features/personalization/utils/albers-usa';
import { isValidPosition } from '@/features/personalization/utils/geo';

/**
 * Which state a position is in, worked out on our side from the same outlines the map draws: the
 * position is projected into the map's frame and tested against each state's shape. No lookup
 * service, so a visitor's coordinates go nowhere.
 *
 * This module carries the outlines (about 20 KB compressed). It is imported by the picker, which
 * draws them anyway, and by the server. Anything else that needs it in the browser should import
 * it on demand, as `locateVisitor` does.
 */

/**
 * How far outside every outline a point may be and still count as the nearest state, in map units
 * (one is about 3 miles). Outlines are simplified and a stored position is rounded to a tenth of a
 * degree, so a pier, a barrier island or a rounded coastal town can sit just off the shape.
 */
const SHORE_TOLERANCE = 6;

type Ring = readonly (readonly [number, number])[];

const ringCache = new Map<string, Ring[]>();

/** A state's outline as rings of points, parsed from its path (`M x,y l dx,dy ... z`) once. */
function ringsOf(state: MapState): Ring[] {
  const cached = ringCache.get(state.postal);
  if (cached) return cached;

  const rings = state.d
    .split('M')
    .filter(Boolean)
    .map((piece) => {
      const numbers = (piece.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
      const ring: [number, number][] = [];
      let x = 0;
      let y = 0;
      for (let i = 0; i + 1 < numbers.length; i += 2) {
        x += numbers[i];
        y += numbers[i + 1];
        ring.push([x, y]);
      }
      return ring;
    });
  ringCache.set(state.postal, rings);
  return rings;
}

/** Even-odd rule across all of a state's rings. */
function contains(rings: Ring[], x: number, y: number): boolean {
  let inside = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
      const [ax, ay] = ring[i];
      const [bx, by] = ring[j];
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    }
  }
  return inside;
}

/** The shortest distance from a point to any edge of a state's outline. */
function distanceToOutline(rings: Ring[], x: number, y: number): number {
  let best = Infinity;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
      const [ax, ay] = ring[i];
      const [bx, by] = ring[j];
      const lengthSquared = (bx - ax) ** 2 + (by - ay) ** 2;
      const t =
        lengthSquared === 0
          ? 0
          : Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / lengthSquared));
      best = Math.min(best, Math.hypot(x - (ax + t * (bx - ax)), y - (ay + t * (by - ay))));
    }
  }
  return best;
}

const withinBox = (state: MapState, x: number, y: number, pad: number): boolean =>
  x >= state.box[0] - pad &&
  x <= state.box[2] + pad &&
  y >= state.box[1] - pad &&
  y <= state.box[3] + pad;

/**
 * The state (or DC) a position is in, or null when it is not in the United States. A point just
 * off the coast or the border counts as the nearest state within `SHORE_TOLERANCE`.
 */
export function stateForCoordinates(position: LatLng): string | null {
  if (!isValidPosition(position)) return null;
  const point = projectAlbersUsa(position);
  if (!point) return null;
  const [x, y] = point;

  for (const state of US_MAP_STATES) {
    if (withinBox(state, x, y, 0) && contains(ringsOf(state), x, y)) return state.postal;
  }

  let nearest: string | null = null;
  let nearestDistance = SHORE_TOLERANCE;
  for (const state of US_MAP_STATES) {
    if (!withinBox(state, x, y, SHORE_TOLERANCE)) continue;
    const distance = distanceToOutline(ringsOf(state), x, y);
    if (distance < nearestDistance) {
      nearest = state.postal;
      nearestDistance = distance;
    }
  }
  return nearest;
}
