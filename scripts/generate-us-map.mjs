#!/usr/bin/env node
/**
 * Writes the two data modules behind the "Just for you" state map and the "near me" helpers:
 *
 *   src/features/personalization/config/us-map-data.ts   state outlines for the SVG map
 *   src/features/personalization/config/state-geo.ts     state centers and bounds, in degrees
 *
 * Both come from `us-atlas` (U.S. Census cartographic boundaries), so the map a visitor sees and
 * the distances the feed ranks by have one source. Run it by hand when the data should change:
 *
 *   node scripts/generate-us-map.mjs
 *
 * `us-atlas`, `topojson-client` and `d3-geo` are devDependencies: they run here and in tests, and
 * nothing from them ships to the browser.
 *
 * Outlines: `states-albers-10m` is already projected (Albers USA, Alaska and Hawaii as insets) to
 * a 975 x 610 frame. Shared borders are simplified once, as arcs, so neighboring states still meet
 * exactly; each state is then written as one SVG path in relative coordinates to one decimal.
 * Degrees: centers and bounds are measured on the unprojected `states-10m`.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { geoBounds, geoCentroid, geoPath } from 'd3-geo';
import { feature, neighbors } from 'topojson-client';

const require = createRequire(import.meta.url);
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'src/features/personalization/config');
const read = (name) => JSON.parse(readFileSync(require.resolve(`us-atlas/${name}`), 'utf8'));

const FRAME_WIDTH = 975;
const FRAME_HEIGHT = 610;

/** Simplification tolerance, in map units (the frame is 975 wide: 0.35 is about a mile). */
const TOLERANCE = 0.35;
/** Islands smaller than this (map units squared) are dropped, unless they are the whole state. */
const MIN_ISLAND_AREA = 1.2;
/** Bounds are widened by this many degrees: a stored position is rounded to 0.1 of a degree. */
const BOUNDS_PAD = 0.15;

const POSTAL = {
  '01': 'AL', '02': 'AK', '04': 'AZ', '05': 'AR', '06': 'CA', '08': 'CO', '09': 'CT', 10: 'DE',
  11: 'DC', 12: 'FL', 13: 'GA', 15: 'HI', 16: 'ID', 17: 'IL', 18: 'IN', 19: 'IA', 20: 'KS',
  21: 'KY', 22: 'LA', 23: 'ME', 24: 'MD', 25: 'MA', 26: 'MI', 27: 'MN', 28: 'MS', 29: 'MO',
  30: 'MT', 31: 'NE', 32: 'NV', 33: 'NH', 34: 'NJ', 35: 'NM', 36: 'NY', 37: 'NC', 38: 'ND',
  39: 'OH', 40: 'OK', 41: 'OR', 42: 'PA', 44: 'RI', 45: 'SC', 46: 'SD', 47: 'TN', 48: 'TX',
  49: 'UT', 50: 'VT', 51: 'VA', 53: 'WA', 54: 'WV', 55: 'WI', 56: 'WY',
}; // prettier-ignore

// ── Outlines ──────────────────────────────────────────────────────────────────────────────────

const isClosed = (points) =>
  points[0][0] === points[points.length - 1][0] && points[0][1] === points[points.length - 1][1];

/** Distance from a point to the line through a and b (to a itself when a and b coincide). */
function offLine([px, py], [ax, ay], [bx, by]) {
  const length = Math.hypot(bx - ax, by - ay);
  if (length === 0) return Math.hypot(px - ax, py - ay);
  return Math.abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / length;
}

/** Douglas-Peucker on one arc. Endpoints always survive, so arcs still join at their junctions. */
function simplify(points, tolerance) {
  if (points.length <= 4) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [first, last] = stack.pop();
    let worst = 0;
    let index = -1;
    for (let i = first + 1; i < last; i += 1) {
      const distance = offLine(points[i], points[first], points[last]);
      if (distance > worst) {
        worst = distance;
        index = i;
      }
    }
    if (worst > tolerance && index > 0) {
      keep[index] = 1;
      stack.push([first, index], [index, last]);
    }
  }
  const kept = points.filter((_, i) => keep[i]);
  // A closed arc (an island) must stay a ring: never fewer than four points.
  return isClosed(points) && kept.length < 4 ? points : kept;
}

/** The topology with its arcs decoded to absolute coordinates and simplified. */
function simplifyTopology(topology) {
  const [kx, ky] = topology.transform.scale;
  const [dx, dy] = topology.transform.translate;
  const arcs = topology.arcs.map((arc) => {
    let x = 0;
    let y = 0;
    const points = arc.map(([deltaX, deltaY]) => {
      x += deltaX;
      y += deltaY;
      return [x * kx + dx, y * ky + dy];
    });
    return simplify(points, TOLERANCE);
  });
  return { type: 'Topology', objects: topology.objects, arcs };
}

const ringArea = (ring) =>
  Math.abs(
    ring.reduce((sum, [x, y], i) => {
      const [nx, ny] = ring[(i + 1) % ring.length];
      return sum + x * ny - nx * y;
    }, 0) / 2,
  );

const fixed = (value) => String(Math.round(value * 10) / 10);

/** One ring as `M x,y l dx,dy ... z`, to one decimal, with rounding error never accumulating. */
function ringPath(ring) {
  const points = ring.slice(0, -1).map(([x, y]) => [Math.round(x * 10), Math.round(y * 10)]);
  let [px, py] = points[0];
  let d = `M${px / 10},${py / 10}l`;
  const steps = [];
  for (const [x, y] of points.slice(1)) {
    if (x === px && y === py) continue;
    steps.push(`${(x - px) / 10},${(y - py) / 10}`);
    [px, py] = [x, y];
  }
  d += `${steps.join(' ')}z`;
  return d;
}

const albers = read('states-albers-10m.json');
const simplified = simplifyTopology(albers);
const geometries = albers.objects.states.geometries;
const adjacency = neighbors(geometries);
const planar = geoPath();

const outlines = geometries.map((geometry, index) => {
  const postal = POSTAL[geometry.id];
  const shape = feature(simplified, geometry);
  const polygons =
    shape.geometry.type === 'Polygon' ? [shape.geometry.coordinates] : shape.geometry.coordinates;
  const largest = Math.max(...polygons.map((polygon) => ringArea(polygon[0])));
  const kept = polygons.filter((polygon) => {
    const area = ringArea(polygon[0]);
    return area === largest || area >= MIN_ISLAND_AREA;
  });
  const rings = kept.flat();
  const xs = rings.flat().map(([x]) => x);
  const ys = rings.flat().map(([, y]) => y);
  // The label point is the middle of the largest piece: Michigan's is the Lower Peninsula.
  const main = kept.find((polygon) => ringArea(polygon[0]) === largest);
  const [cx, cy] = planar.centroid({ type: 'Polygon', coordinates: main });
  return {
    fips: geometry.id,
    postal,
    name: geometry.properties.name,
    d: rings.map(ringPath).join(''),
    centroid: [Number(fixed(cx)), Number(fixed(cy))],
    // Clipped to the frame: the far Aleutians run off its left edge, where nothing is drawn.
    box: [
      Math.max(0, Math.min(...xs)),
      Math.max(0, Math.min(...ys)),
      Math.min(FRAME_WIDTH, Math.max(...xs)),
      Math.min(FRAME_HEIGHT, Math.max(...ys)),
    ].map((value) => Number(fixed(value))),
    neighbors: adjacency[index].map((i) => POSTAL[geometries[i].id]).sort(),
  };
});
outlines.sort((a, b) => a.name.localeCompare(b.name));

// ── Degrees ───────────────────────────────────────────────────────────────────────────────────

const geographic = read('states-10m.json');
const places = geographic.objects.states.geometries
  .filter((geometry) => POSTAL[geometry.id])
  .map((geometry) => {
    const shape = feature(geographic, geometry);
    const [lng, lat] = geoCentroid(shape);
    const [[west, south], [east, north]] = geoBounds(shape);
    return {
      postal: POSTAL[geometry.id],
      center: [lat, lng].map((value) => Math.round(value * 100) / 100),
      bounds: [south - BOUNDS_PAD, north + BOUNDS_PAD, west - BOUNDS_PAD, east + BOUNDS_PAD].map(
        (value) => Math.round(value * 100) / 100,
      ),
    };
  })
  .sort((a, b) => a.postal.localeCompare(b.postal));

if (outlines.length !== 51 || places.length !== 51 || outlines.some((state) => !state.postal)) {
  throw new Error(`Expected 50 states and DC, got ${outlines.length} and ${places.length}`);
}

// ── Write ─────────────────────────────────────────────────────────────────────────────────────

const HEADER = `// GENERATED by scripts/generate-us-map.mjs from us-atlas. Do not edit by hand: change the
// script and run \`node scripts/generate-us-map.mjs\`.
`;

const mapModule = `${HEADER}
/**
 * The United States as the "Just for you" picker draws it: every state's true outline in an
 * Albers USA projection, Alaska and Hawaii as insets, in a 975 x 610 frame.
 *
 * - \`d\`: the outline as one SVG path (relative coordinates, one decimal).
 * - \`centroid\`: where a label sits, the middle of the state's largest piece.
 * - \`box\`: the outline's bounding box, [left, top, right, bottom].
 * - \`neighbors\`: the states it shares a border with, for framing a zoom.
 *
 * Sorted by name, which is the order the map's keyboard navigation uses.
 */
export type MapState = {
  fips: string;
  postal: string;
  name: string;
  d: string;
  centroid: readonly [x: number, y: number];
  box: readonly [left: number, top: number, right: number, bottom: number];
  neighbors: readonly string[];
};

export const US_MAP_WIDTH = 975;
export const US_MAP_HEIGHT = 610;

export const US_MAP_STATES: readonly MapState[] = [
${outlines
  .map(
    (state) =>
      `  {\n    fips: '${state.fips}',\n    postal: '${state.postal}',\n    name: '${state.name}',\n    d: '${state.d}',\n    centroid: [${state.centroid.join(', ')}],\n    box: [${state.box.join(', ')}],\n    neighbors: [${state.neighbors.map((code) => `'${code}'`).join(', ')}],\n  },`,
  )
  .join('\n')}
];
`;

const geoModule = `${HEADER}
/**
 * Where each state is, in degrees, for working out "near" without asking anyone else. A visitor's
 * coordinates never leave the site: there is no geocoding call.
 *
 * - \`STATE_CENTROIDS\`: the geographic center of each state. Listings carry a state and a city
 *   name but no coordinates, so a listing's position IS its state's center, and "distance to a
 *   listing" means distance to that point.
 * - \`STATE_BOUNDS\`: a latitude/longitude box around each state, widened by ${BOUNDS_PAD} of a degree.
 *   Boxes overlap along every border, so a box says where a point CAN be, never where it is (the
 *   outlines in \`us-map-data.ts\` answer that). Alaska's box crosses the date line: its west edge
 *   is a larger number than its east edge.
 *
 * Decimal degrees, west negative.
 */
export type LatLng = { lat: number; lng: number };

export type StateBounds = { south: number; north: number; west: number; east: number };

export const STATE_CENTROIDS: Readonly<Record<string, LatLng>> = {
${places.map((p) => `  ${p.postal}: { lat: ${p.center[0]}, lng: ${p.center[1]} },`).join('\n')}
};

export const STATE_BOUNDS: Readonly<Record<string, StateBounds>> = {
${places
  .map(
    (p) =>
      `  ${p.postal}: { south: ${p.bounds[0]}, north: ${p.bounds[1]}, west: ${p.bounds[2]}, east: ${p.bounds[3]} },`,
  )
  .join('\n')}
};
`;

writeFileSync(resolve(outDir, 'us-map-data.ts'), mapModule);
writeFileSync(resolve(outDir, 'state-geo.ts'), geoModule);

// The repository's formatter has the last word, so a regenerated file diffs cleanly.
const written = ['us-map-data.ts', 'state-geo.ts'].map((name) => resolve(outDir, name));
execFileSync('pnpm', ['exec', 'prettier', '--write', ...written], { cwd: root, stdio: 'ignore' });

const pathBytes = outlines.reduce((sum, state) => sum + state.d.length, 0);
console.log(`us-map-data.ts: ${outlines.length} states, ${pathBytes} bytes of path data`);
console.log(`state-geo.ts: ${places.length} centers and bounds`);
