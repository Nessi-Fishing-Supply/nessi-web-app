import { describe, it, expect } from 'vitest';
import { US_STATES } from '@/features/listings/config/us-states';
import { LISTING_ATTRIBUTES } from '@/features/listings/config/attributes';
import { FISHING_STYLES, ONBOARDING_TO_STYLE, getFishingStyle } from '../fishing-styles';
import { LISTING_CATEGORIES } from '@/features/listings/constants/category';
import { stateForCoordinates } from '@/features/personalization/utils/state-at';
import { isWithinStateBounds } from '@/features/personalization/utils/geo';
import { POPULAR_STYLES_BY_STATE } from '../regional-styles';
import { STATE_BOUNDS, STATE_CENTROIDS } from '../state-geo';
import { US_MAP_HEIGHT, US_MAP_STATES, US_MAP_WIDTH } from '../us-map-data';

const STATE_CODES = US_STATES.map((state) => state.value).sort();

describe('the generated map data', () => {
  it('has an outline for all 50 states and DC, and nothing else', () => {
    expect(US_MAP_STATES).toHaveLength(51);
    expect(US_MAP_STATES.map((state) => state.postal).sort()).toEqual(STATE_CODES);
  });

  it('gives every state a closed, non-empty path', () => {
    for (const state of US_MAP_STATES) {
      expect(state.d.length, state.postal).toBeGreaterThan(20);
      expect(state.d, state.postal).toMatch(/^M-?\d[\d.,\- lMz]*z$/);
    }
  });

  it('keeps every outline, and its label point, inside the 975 x 610 frame', () => {
    for (const { postal, box, centroid } of US_MAP_STATES) {
      const [left, top, right, bottom] = box;
      expect(left, postal).toBeGreaterThanOrEqual(0);
      expect(top, postal).toBeGreaterThanOrEqual(0);
      expect(right, postal).toBeLessThanOrEqual(US_MAP_WIDTH);
      expect(bottom, postal).toBeLessThanOrEqual(US_MAP_HEIGHT);
      expect(centroid[0], postal).toBeGreaterThan(left);
      expect(centroid[0], postal).toBeLessThan(right);
      expect(centroid[1], postal).toBeGreaterThan(top);
      expect(centroid[1], postal).toBeLessThan(bottom);
    }
  });

  it('lists neighbors both ways, and is in name order for the keyboard', () => {
    const byPostal = new Map(US_MAP_STATES.map((state) => [state.postal, state]));
    for (const state of US_MAP_STATES) {
      for (const neighbor of state.neighbors) {
        expect(byPostal.get(neighbor)?.neighbors, `${state.postal}-${neighbor}`).toContain(
          state.postal,
        );
      }
    }
    expect(byPostal.get('TN')?.neighbors).toHaveLength(8);
    expect(byPostal.get('AK')?.neighbors).toEqual([]);
    const names = US_MAP_STATES.map((state) => state.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  });
});

describe('the state centers and bounds', () => {
  it('cover all 50 states and DC', () => {
    expect(Object.keys(STATE_CENTROIDS).sort()).toEqual(STATE_CODES);
    expect(Object.keys(STATE_BOUNDS).sort()).toEqual(STATE_CODES);
  });

  it('put every center inside its own bounds', () => {
    for (const code of STATE_CODES) {
      expect(isWithinStateBounds(code, STATE_CENTROIDS[code]), code).toBe(true);
    }
  });

  it('agree with the outlines: a state’s center is in that state', () => {
    for (const code of STATE_CODES) {
      // Hawaii's center is open water, in the channel between Maui and the Big Island.
      if (code === 'HI') continue;
      expect(stateForCoordinates(STATE_CENTROIDS[code]), code).toBe(code);
    }
  });
});

describe('the styles popular in each state', () => {
  it('has a short list of real styles for every state', () => {
    expect(Object.keys(POPULAR_STYLES_BY_STATE).sort()).toEqual(STATE_CODES);
    for (const [code, ids] of Object.entries(POPULAR_STYLES_BY_STATE)) {
      expect(ids.length, code).toBeGreaterThan(0);
      expect(ids.length, code).toBeLessThanOrEqual(3);
      expect(new Set(ids).size, code).toBe(ids.length);
      for (const id of ids) expect(getFishingStyle(id), `${code}: ${id}`).toBeDefined();
    }
  });
});

describe('the fishing styles', () => {
  it('have unique ids that are safe to store in the cookie', () => {
    const ids = FISHING_STYLES.map((style) => style.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z]+$/);
  });

  it('only name attribute values a listing can actually carry', () => {
    const options = new Map<string, Set<string>>();
    for (const fields of Object.values(LISTING_ATTRIBUTES)) {
      for (const field of fields) {
        if (field.kind !== 'select') continue;
        const known = options.get(field.key) ?? new Set<string>();
        field.options.forEach((option) => known.add(option));
        options.set(field.key, known);
      }
    }
    for (const style of FISHING_STYLES) {
      for (const [key, values] of Object.entries(style.attributes ?? {})) {
        for (const value of values) {
          expect(options.get(key)?.has(value), `${style.id}: ${key} = ${value}`).toBe(true);
        }
      }
    }
  });

  it('only name categories that exist, and say something structured about every style', () => {
    for (const style of FISHING_STYLES) {
      for (const category of style.categories ?? []) {
        expect(
          LISTING_CATEGORIES.map((entry) => entry.value),
          `${style.id}: ${category}`,
        ).toContain(category);
      }
      const structured =
        (style.categories?.length ?? 0) + Object.keys(style.attributes ?? {}).length;
      expect(structured, style.id).toBeGreaterThan(0);
    }
  });

  it('map onboarding answers only onto styles that exist', () => {
    for (const id of Object.values(ONBOARDING_TO_STYLE)) {
      expect(getFishingStyle(id), id).toBeDefined();
    }
  });
});
