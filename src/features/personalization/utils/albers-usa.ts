import type { LatLng } from '@/features/personalization/config/state-geo';

/**
 * Albers USA, the projection the state map is drawn in: where a latitude and longitude lands in
 * the map's 975 x 610 frame. It places the "you are here" marker and decides which outline a
 * position falls inside.
 *
 * This is `d3-geo`'s `geoAlbersUsa().scale(1300).translate([487.5, 305])`, the projection
 * `us-atlas` used to make the outlines, written out so that nothing from d3 ships to the browser:
 * three Albers equal-area conics, one for the lower 48 and one each for the Alaska and Hawaii
 * insets. A test holds it to d3's answer for a spread of cities.
 */
const SCALE = 1300;
const CENTER_X = 487.5;
const CENTER_Y = 305;

const radians = (degrees: number): number => (degrees * Math.PI) / 180;

type Conic = {
  /** The two standard parallels, in degrees. */
  parallels: readonly [number, number];
  /** Degrees added to longitude so the conic's central meridian is at zero. */
  rotate: number;
  /** The point that lands on `translate`, in rotated degrees: [longitude, latitude]. */
  center: readonly [number, number];
  scale: number;
  translate: readonly [number, number];
};

const LOWER_48: Conic = {
  parallels: [29.5, 45.5],
  rotate: 96,
  center: [-0.6, 38.7],
  scale: SCALE,
  translate: [CENTER_X, CENTER_Y],
};

const ALASKA: Conic = {
  parallels: [55, 65],
  rotate: 154,
  center: [-2, 58.5],
  scale: SCALE * 0.35,
  translate: [CENTER_X - 0.307 * SCALE, CENTER_Y + 0.201 * SCALE],
};

const HAWAII: Conic = {
  parallels: [8, 18],
  rotate: 157,
  center: [-3, 19.9],
  scale: SCALE,
  translate: [CENTER_X - 0.205 * SCALE, CENTER_Y + 0.212 * SCALE],
};

function project(conic: Conic, { lat, lng }: LatLng): [x: number, y: number] {
  const sinFirst = Math.sin(radians(conic.parallels[0]));
  const n = (sinFirst + Math.sin(radians(conic.parallels[1]))) / 2;
  const c = 1 + sinFirst * (2 * n - sinFirst);
  const origin = Math.sqrt(c) / n;

  const raw = (lambda: number, phi: number): [number, number] => {
    const r = Math.sqrt(c - 2 * n * Math.sin(phi)) / n;
    return [r * Math.sin(lambda * n), origin - r * Math.cos(lambda * n)];
  };

  // Keep the rotated longitude within half a turn: Alaska's Aleutians cross the date line.
  const rotated = ((((lng + conic.rotate + 180) % 360) + 360) % 360) - 180;
  const [x, y] = raw(radians(rotated), radians(lat));
  const [centerX, centerY] = raw(radians(conic.center[0]), radians(conic.center[1]));
  return [
    conic.translate[0] + conic.scale * (x - centerX),
    conic.translate[1] - conic.scale * (y - centerY),
  ];
}

/**
 * Where a position is on the map, in the frame's units, or null when it is nowhere the map shows
 * (outside the lower 48, Alaska and Hawaii).
 */
export function projectAlbersUsa(position: LatLng): [x: number, y: number] | null {
  const { lat, lng } = position;
  if (lat >= 50 && lat <= 72 && (lng <= -129 || lng >= 170)) return project(ALASKA, position);
  if (lat >= 18 && lat <= 23 && lng >= -161 && lng <= -154) return project(HAWAII, position);
  if (lat >= 24 && lat <= 50 && lng >= -125.5 && lng <= -66) return project(LOWER_48, position);
  return null;
}
