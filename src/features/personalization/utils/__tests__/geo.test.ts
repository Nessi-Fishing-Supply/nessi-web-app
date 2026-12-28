import { describe, it, expect } from 'vitest';
import { geoAlbersUsa } from 'd3-geo';
import { US_MAP_STATES } from '@/features/personalization/config/us-map-data';
import { projectAlbersUsa } from '../albers-usa';
import {
  coarsePosition,
  distanceMiles,
  isValidPosition,
  isWithinStateBounds,
  milesToState,
} from '../geo';
import { stateForCoordinates } from '../state-at';

const NASHVILLE = { lat: 36.16, lng: -86.78 };
const MEMPHIS = { lat: 35.15, lng: -90.05 };
const NEW_YORK = { lat: 40.71, lng: -74.01 };
const LOS_ANGELES = { lat: 34.05, lng: -118.24 };

const CITIES: [name: string, state: string | null, lat: number, lng: number][] = [
  ['Nashville', 'TN', 36.16, -86.78],
  ['Memphis', 'TN', 35.15, -90.05],
  ['New York', 'NY', 40.71, -74.006],
  ['Jersey City', 'NJ', 40.72, -74.04],
  ['Kansas City, Kansas', 'KS', 39.11, -94.63],
  ['Kansas City, Missouri', 'MO', 39.1, -94.58],
  ['Washington', 'DC', 38.9, -77.04],
  ['Arlington', 'VA', 38.88, -77.1],
  ['Providence', 'RI', 41.82, -71.41],
  ['Nantucket', 'MA', 41.28, -70.1],
  ['Key West', 'FL', 24.56, -81.78],
  ['Marquette', 'MI', 46.54, -87.4],
  ['El Paso', 'TX', 31.76, -106.49],
  ['Seattle', 'WA', 47.61, -122.33],
  ['Anchorage', 'AK', 61.22, -149.9],
  ['Juneau', 'AK', 58.3, -134.42],
  ['Honolulu', 'HI', 21.31, -157.86],
  ['Hilo', 'HI', 19.71, -155.08],
  ['Toronto', null, 43.65, -79.38],
  ['Montreal', null, 45.5, -73.57],
  ['Vancouver, B.C.', null, 49.28, -123.12],
  ['Mexico City', null, 19.43, -99.13],
  ['London', null, 51.5, -0.12],
];

describe('distanceMiles', () => {
  it('measures great-circle miles', () => {
    expect(distanceMiles(NASHVILLE, MEMPHIS)).toBeCloseTo(196, -1);
    expect(distanceMiles(NEW_YORK, LOS_ANGELES)).toBeGreaterThan(2440);
    expect(distanceMiles(NEW_YORK, LOS_ANGELES)).toBeLessThan(2460);
  });

  it('is zero to itself and the same in both directions', () => {
    expect(distanceMiles(NASHVILLE, NASHVILLE)).toBe(0);
    expect(distanceMiles(NASHVILLE, MEMPHIS)).toBeCloseTo(distanceMiles(MEMPHIS, NASHVILLE), 9);
  });
});

describe('milesToState', () => {
  it('measures to the middle of the listing’s state', () => {
    expect(milesToState(NASHVILLE, 'TN')).toBeLessThan(40);
    expect(milesToState(NASHVILLE, 'ky')).toBeLessThan(140);
    expect(milesToState(NASHVILLE, 'MT')).toBeGreaterThan(1200);
  });

  it('is null for a listing with no state, or one that is not a state', () => {
    expect(milesToState(NASHVILLE, null)).toBeNull();
    expect(milesToState(NASHVILLE, 'ZZ')).toBeNull();
  });
});

describe('coarsePosition', () => {
  it('keeps one decimal place and never a negative zero', () => {
    expect(coarsePosition({ lat: 36.1627, lng: -86.7816 })).toEqual({ lat: 36.2, lng: -86.8 });
    expect(Object.is(coarsePosition({ lat: -0.01, lng: 0.01 }).lat, 0)).toBe(true);
  });
});

describe('isValidPosition', () => {
  it('accepts a real position and refuses everything else', () => {
    expect(isValidPosition(NASHVILLE)).toBe(true);
    for (const bad of [
      null,
      'x',
      {},
      { lat: 91, lng: 0 },
      { lat: 0, lng: 181 },
      { lat: NaN, lng: 0 },
      { lat: '1', lng: 2 },
    ]) {
      expect(isValidPosition(bad)).toBe(false);
    }
  });
});

describe('isWithinStateBounds', () => {
  it('says whether a position is plausible for a state', () => {
    expect(isWithinStateBounds('TN', NASHVILLE)).toBe(true);
    expect(isWithinStateBounds('CO', NASHVILLE)).toBe(false);
    expect(isWithinStateBounds('ZZ', NASHVILLE)).toBe(false);
  });

  it('handles Alaska, whose box crosses the date line', () => {
    expect(isWithinStateBounds('AK', { lat: 61.2, lng: -149.9 })).toBe(true);
    expect(isWithinStateBounds('AK', { lat: 52.9, lng: 172.9 })).toBe(true);
    expect(isWithinStateBounds('AK', { lat: 61.2, lng: -100 })).toBe(false);
  });
});

describe('projectAlbersUsa', () => {
  it('matches d3-geo, the projection the outlines were made with', () => {
    const d3 = geoAlbersUsa().scale(1300).translate([487.5, 305]);
    for (const [name, state, lat, lng] of CITIES) {
      if (!state) continue;
      const expected = d3([lng, lat]);
      const actual = projectAlbersUsa({ lat, lng });
      expect(actual?.[0], name).toBeCloseTo(expected![0], 6);
      expect(actual?.[1], name).toBeCloseTo(expected![1], 6);
    }
  });

  it('places a known city inside its state’s box on the map', () => {
    for (const [name, state, lat, lng] of CITIES) {
      if (!state) continue;
      const [x, y] = projectAlbersUsa({ lat, lng })!;
      const [left, top, right, bottom] = US_MAP_STATES.find((item) => item.postal === state)!.box;
      expect(x, name).toBeGreaterThanOrEqual(left);
      expect(x, name).toBeLessThanOrEqual(right);
      expect(y, name).toBeGreaterThanOrEqual(top);
      expect(y, name).toBeLessThanOrEqual(bottom);
    }
  });

  it('is null for somewhere the map does not show', () => {
    expect(projectAlbersUsa({ lat: 51.5, lng: -0.12 })).toBeNull();
    expect(projectAlbersUsa({ lat: -33.9, lng: 151.2 })).toBeNull();
  });
});

describe('stateForCoordinates', () => {
  it.each(CITIES)('puts %s in %s', (_name, state, lat, lng) => {
    expect(stateForCoordinates({ lat, lng })).toBe(state);
  });

  it('still finds a coastal town after its position is rounded', () => {
    expect(stateForCoordinates(coarsePosition({ lat: 25.79, lng: -80.13 }))).toBe('FL');
    expect(stateForCoordinates(coarsePosition({ lat: 41.28, lng: -70.1 }))).toBe('MA');
  });

  it('is null for a position that is not one', () => {
    expect(stateForCoordinates({ lat: 200, lng: 0 })).toBeNull();
  });
});
