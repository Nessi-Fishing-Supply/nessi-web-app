import { describe, it, expect, vi, beforeEach } from 'vitest';
import type * as AttributeDisplay from '@/features/listings/config/attribute-display';
import { buildProductSpecs, type ProductSpecsListing } from '../build-specs';

// The real priority lists cover every attribute the schema has today, so "more specs than tiles"
// cannot be built from a listing. `tileLimit` caps the tiles for the one test that needs it.
const tileLimit = vi.hoisted(() => ({ value: Number.POSITIVE_INFINITY }));
vi.mock('@/features/listings/config/attribute-display', async (importOriginal) => {
  const actual = await importOriginal<typeof AttributeDisplay>();
  return {
    ...actual,
    pickSpecHighlights: (category: string, rows: Array<{ key: string }>) =>
      actual.pickSpecHighlights(category, rows).slice(0, tileLimit.value),
  };
});

beforeEach(() => {
  tileLimit.value = Number.POSITIVE_INFINITY;
});

const rod: ProductSpecsListing = {
  brand: 'St. Croix',
  model: 'Premier',
  category: 'rods',
  condition: 'good',
  attributes: {
    rod_type: 'Casting',
    length_ft: 7,
    power: 'Medium Heavy',
    action: 'Fast',
    pieces: 1,
  },
  location_city: 'Duluth',
  location_state: 'MN',
  shipping_paid_by: 'buyer',
  local_pickup: true,
};

const groupIds = (listing: ProductSpecsListing) =>
  buildProductSpecs(listing).groups.map((group) => group.id);

describe('buildProductSpecs', () => {
  it('orders the groups: basics, specifications, then where it is', () => {
    expect(groupIds({ ...rod, attributes: { rod_type: 'Casting' } })).toEqual([
      'basics',
      'specifications',
      'delivery',
    ]);
  });

  it('leaves Specifications out when the tiles already show every spec', () => {
    const { highlights, groups } = buildProductSpecs(rod);
    expect(highlights.map((item) => item.value)).toEqual([
      'Casting',
      '7 ft',
      'Medium Heavy',
      'Fast',
      '1',
    ]);
    expect(groups.map((group) => group.id)).toEqual(['basics', 'delivery']);
  });

  it('lists every spec, tiles included, when there are more specs than tiles', () => {
    tileLimit.value = 3;
    const { highlights, groups } = buildProductSpecs(rod);
    expect(highlights).toHaveLength(3);
    const specifications = groups.find((group) => group.id === 'specifications');
    expect(specifications?.items.map((item) => item.label)).toEqual([
      'Type',
      'Length',
      'Power',
      'Action',
      'Pieces',
    ]);
  });

  it('lists the specs when there are too few for tiles', () => {
    const { highlights, groups } = buildProductSpecs({
      ...rod,
      attributes: { rod_type: 'Casting', pieces: 2 },
    });
    expect(highlights).toEqual([]);
    expect(groups.find((group) => group.id === 'specifications')?.items).toEqual([
      { key: 'rod_type', label: 'Type', value: 'Casting' },
      { key: 'pieces', label: 'Pieces', value: '2' },
    ]);
  });

  it('names a place by city and state, or by whichever the listing has', () => {
    const location = (listing: ProductSpecsListing) =>
      buildProductSpecs(listing)
        .groups.find((group) => group.id === 'delivery')
        ?.items.find((item) => item.key === 'location')?.value;
    expect(location(rod)).toBe('Duluth, MN');
    expect(location({ ...rod, location_city: null })).toBe('MN');
    expect(location({ ...rod, location_city: null, location_state: null })).toBeUndefined();
  });

  it('says local pickup only when the listing offers it', () => {
    const labels = (listing: ProductSpecsListing) =>
      buildProductSpecs(listing)
        .groups.find((group) => group.id === 'delivery')
        ?.items.map((item) => item.label);
    expect(labels(rod)).toEqual(['Location', 'Local Pickup']);
    expect(labels({ ...rod, local_pickup: false })).toEqual(['Location']);
  });

  it('trims brand and model, and leaves condition to the page', () => {
    const { groups } = buildProductSpecs({
      ...rod,
      brand: '  Orvis ',
      model: '   ',
    });
    // No Condition row: the listing page states it in its own section under the specs.
    expect(groups[0].items.map((item) => [item.label, item.value, item.href])).toEqual([
      ['Brand', 'Orvis', '/search?q=Orvis'],
      ['Category', 'Rods', '/category/rods'],
    ]);
  });

  it('returns no groups and no highlights for a listing with nothing to say', () => {
    expect(
      buildProductSpecs({
        brand: null,
        model: null,
        category: null as never,
        condition: null as never,
        attributes: null,
        location_city: null,
        location_state: null,
        shipping_paid_by: null,
        local_pickup: false,
      }),
    ).toEqual({ highlights: [], groups: [] });
  });
});
