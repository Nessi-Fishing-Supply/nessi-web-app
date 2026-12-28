import { describe, it, expect } from 'vitest';
import { buildFacetGroups, facetChips } from '../facet-groups';
import { facetValueOf, matchesFacet } from '../facet-match';
import { CATEGORY_FACETS } from '@/features/listings/config/facets';

const group = (groups: ReturnType<typeof buildFacetGroups>, param: string) =>
  groups.find((candidate) => candidate.param === param);

describe('buildFacetGroups', () => {
  it('lists every fixed choice until the counts arrive, and no free-text group', () => {
    const groups = buildFacetGroups('reels', undefined);
    expect(groups.map((g) => g.param)).toEqual(['reel_type', 'hand', 'gear_ratio', 'max_drag_lb']);
    expect(group(groups, 'reel_type')!.options).toHaveLength(6);
    expect(group(groups, 'reel_type')!.counts).toBeUndefined();
  });

  it('words options the way the listing page does', () => {
    const power = group(buildFacetGroups('rods', undefined), 'power')!;
    expect(power.options.map((option) => option.label)).toContain('Medium Heavy');
    const hooks = group(
      buildFacetGroups('flies', undefined, { hook_size: { '16': 2 } }),
      'hook_size',
    )!;
    expect(hooks.options).toEqual([{ value: '16', label: '#16' }]);
  });

  it('marks the category’s first two groups as leading', () => {
    const groups = buildFacetGroups('reels', undefined, {
      reel_type: { spinning: 1 },
      brand: { Penn: 1 },
      size: { '3000': 1 },
    });
    expect(groups.map((g) => [g.param, g.lead])).toEqual([
      ['reel_type', true],
      ['brand', true],
      ['size', false],
    ]);
  });

  it('lists brands most-stocked first and sizes in reading order', () => {
    const groups = buildFacetGroups('reels', undefined, {
      brand: { Abu: 1, Penn: 3, Daiwa: 3, Shimano: 5 },
      size: { '4000': 1, '2500': 9, '10000': 2, '4/5 wt': 1 },
    });
    expect(group(groups, 'brand')!.options.map((o) => o.value)).toEqual([
      'Shimano',
      'Daiwa',
      'Penn',
      'Abu',
    ]);
    expect(group(groups, 'size')!.options.map((o) => o.value)).toEqual([
      '4/5 wt',
      '2500',
      '4000',
      '10000',
    ]);
  });

  it('ticks a brand under the spelling the list uses, and keeps one nothing matches', () => {
    const brand = group(
      buildFacetGroups('reels', { brand: ['shimano', 'Zebco'] }, { brand: { Shimano: 2 } }),
      'brand',
    )!;
    expect(brand.selected).toEqual(['Shimano', 'Zebco']);
    expect(brand.options.map((o) => o.value)).toEqual(['Shimano', 'Zebco']);
    expect(brand.counts).toEqual({ Shimano: 2, Zebco: 0 });
  });

  it('caps a free-text list at the most common forty', () => {
    const many = Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`Brand ${i}`, 60 - i]));
    expect(
      group(buildFacetGroups(null, undefined, { brand: many }), 'brand')!.options,
    ).toHaveLength(40);
  });

  it('drops a group with nothing to offer', () => {
    expect(buildFacetGroups('reels', undefined, {})).toEqual([]);
    expect(buildFacetGroups(null, undefined)).toEqual([]);
  });
});

describe('facetChips', () => {
  it('names the group on each chip, and a switch by its own name', () => {
    expect(
      facetChips('watercraft', {
        watercraft_type: ['kayak'],
        length_ft: ['10-12'],
        trailer_included: ['yes'],
      }).map((chip) => chip.label),
    ).toEqual(['Type: Kayak', 'Length: 10 to 12 ft', 'Trailer Included']);
  });
});

describe('row matching agrees with the definitions', () => {
  const facet = (param: string) => CATEGORY_FACETS.rods.find((f) => f.param === param)!;

  it('puts a length on a band edge in the upper band', () => {
    expect(facetValueOf('rods', facet('length_ft'), { attributes: { length_ft: 7 } })).toBe('7-8');
    expect(facetValueOf('rods', facet('length_ft'), { attributes: { length_ft: 6.99 } })).toBe(
      '6-7',
    );
  });

  it('has no value for a missing, mistyped or retired attribute', () => {
    expect(facetValueOf('rods', facet('length_ft'), { attributes: {} })).toBeNull();
    expect(facetValueOf('rods', facet('length_ft'), { attributes: { length_ft: '7' } })).toBeNull();
    expect(facetValueOf('rods', facet('power'), { attributes: { power: 'Stout' } })).toBeNull();
    expect(facetValueOf('rods', facet('brand'), { brand: null })).toBeNull();
  });

  it('matches a brand without case and anything else exactly', () => {
    expect(matchesFacet('rods', facet('brand'), { brand: 'ST. CROIX' }, ['St. Croix'])).toBe(true);
    expect(
      matchesFacet('rods', facet('power'), { attributes: { power: 'Medium Heavy' } }, [
        'medium-heavy',
      ]),
    ).toBe(true);
    expect(
      matchesFacet('rods', facet('power'), { attributes: { power: 'Medium' } }, ['medium-heavy']),
    ).toBe(false);
  });
});
