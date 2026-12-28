import { beforeAll, describe, it, expect } from 'vitest';
import { loadGear, type GearLibrary } from '@/features/listings/config/gear-library';
import { LISTING_CATEGORIES } from '@/features/listings/constants/category';
import { isOffensive } from '@/libs/moderation/offensive';
import { adviseTitle, TITLE_MAX_LENGTH } from '../title-advice';

const gear = new Map<string, GearLibrary>();
beforeAll(async () => {
  for (const { value } of LISTING_CATEGORIES) gear.set(value, await loadGear(value));
});

/** A trailing space says the last word is finished; without one it is still being typed. */
const advise = (category: string, title: string) =>
  adviseTitle({ title, category, library: gear.get(category)! });
const titles = (category: string, title: string) =>
  advise(category, title)?.options.map((option) => option.title) ?? [];

describe('a misspelled name', () => {
  it.each([
    ['reels', 'shimno stradik 2500', 'Shimano Stradic 2500 Spinning Reel'],
    ['reels', 'abu garcia ambasadeur 5000', 'Abu Garcia Ambassadeur 5000 Baitcasting Reel'],
    ['rods', 'St Croix triumf ', 'St. Croix Triumph Rod'],
    ['rods', 'orvis clearwatr 9ft 5wt', 'Orvis Clearwater 9ft 5wt Fly Rod'],
    ['lures', 'whopper ploper ', 'River2Sea Whopper Plopper Topwater Lure'],
    ['line', 'suffix 832', 'Sufix 832 Braided Line'],
    ['flies', 'wooly buger ', 'Woolly Bugger Streamer'],
    ['apparel', 'sims waders', 'Simms Waders'],
  ])('%s: "%s" → "%s"', (category, typed, meant) => {
    const advice = advise(category, typed);
    expect(advice?.heading).toBe('Did you mean?');
    expect(advice?.options[0].title).toBe(meant);
  });

  it('never changes a number', () => {
    expect(titles('reels', 'shimno stradic 3000')[0]).toContain('3000');
  });
});

describe('a name with something missing', () => {
  it('adds the maker of a model', () => {
    expect(titles('reels', 'stradic ')).toEqual(['Shimano Stradic Spinning Reel']);
    expect(titles('electronics', 'livescope ')).toEqual(['Garmin LiveScope Sonar']);
  });

  it('finishes the word being typed', () => {
    expect(titles('reels', 'shimano str')).toContain('Shimano Stradic Spinning Reel');
    expect(titles('electronics', 'hum')).toContain('Humminbird');
  });

  it('offers the brand’s models, one of each family', () => {
    const advice = advise('lures', 'rapala ');
    expect(advice?.heading).toBe('Which Rapala is it?');
    const labels = advice?.options.map((option) => option.label) ?? [];
    expect(labels).toContain('Shad Rap');
    expect(labels.filter((label) => label.includes('Shad Rap'))).toHaveLength(1);
  });

  it('offers brands that make the kind of thing named', () => {
    const advice = advise('watercraft', 'bass boat');
    expect(advice?.heading).toBe('Which brand is it?');
    expect(advice?.options.map((option) => option.title)).toContain('Ranger Bass Boat');
  });

  it('adds what it is, and no number the seller did not type', () => {
    expect(titles('rods', 'sage foundation ')).toEqual(['Sage Foundation Fly Rod']);
    expect(titles('reels', 'Penn battle 3 4000')).toEqual(['Penn Battle III 4000 Spinning Reel']);
    expect(advise('rods', 'fly rod')?.message).toMatch(/“Sage [^\d”]+ Fly Rod”/);
  });

  it('does not guess spinning or casting for a rod sold both ways', () => {
    expect(titles('rods', 'st croix triumph ')).toEqual(['St. Croix Triumph Rod']);
    expect(titles('rods', 'st croix triumf casting ')[0]).toMatch(/Triumph Casting/);
  });

  it('puts the noun before the lot, and leaves the seller’s sentence alone', () => {
    expect(titles('lures', 'Rapala Shad Rap assortment (8)')).toEqual([
      'Rapala Shad Rap Crankbait assortment (8)',
    ]);
  });
});

describe('a title in the wrong category', () => {
  it('says so instead of suggesting reels for a rod', () => {
    for (const title of ['rod ', 'shimano rod', 'Ugly Stik GX2 spinning rod']) {
      const advice = advise('reels', title);
      expect(advice?.heading).toBe('Is this the right category?');
      expect(advice?.message).toContain('under Reels');
      expect(advice?.options).toEqual([]);
    }
  });

  it('is not fooled by gear named after other gear', () => {
    for (const [category, title] of [
      ['tackle', 'Rod holder for a kayak'],
      ['tackle', 'Neoprene reel case'],
      ['reels', 'Shimano reel for a surf rod'],
      ['rods', 'Rod and reel combo'],
      ['other', 'Antique bamboo pole'],
    ]) {
      expect(advise(category, title)?.heading, title).not.toBe('Is this the right category?');
    }
  });
});

describe('a title that is fine', () => {
  it.each([
    ['reels', 'Shimano Stradic FL 2500 Spinning Reel'],
    ['reels', 'Lamson Liquid 5+ with spare spool'],
    ['rods', 'Custom 8ft steelhead float rod'],
    ['rods', 'My grandpas rod'],
    ['flies', 'Loaded fly box, 80 nymphs and dries'],
    ['other', 'Truck Bed Rod Rack, Holds Six'],
    ['other', 'Frabill landing net'],
  ])('%s: "%s"', (category, title) => {
    expect(advise(category, `${title} `)).toBeNull();
  });

  it('does not name another maker when the title opens with one it does not know', () => {
    expect(advise('tackle', 'Zorgo Revolution Vise ')).toBeNull();
    expect(advise('apparel', 'Zorgo Overcast Shirt ')).toBeNull();
  });

  it('says nothing until something is typed', () => {
    expect(advise('rods', '   ')).toBeNull();
  });
});

it('gives a hint, not a guess, when nothing says what the thing is', () => {
  for (const [category, title] of [
    ['reels', 'asdfgh '],
    ['other', 'stuff '],
  ]) {
    const advice = advise(category, title);
    expect(advice?.heading).toBe('What is it?');
    expect(advice?.message).toMatch(/brand, the model and what it is/);
    expect(advice?.options).toEqual([]);
  }
});

it('comes to an end: a few taps finish any title, and none is too long for the field', () => {
  const starts: [string, string][] = LISTING_CATEGORIES.flatMap(({ value }): [string, string][] => [
    [value, value],
    ...gear
      .get(value)!
      .brands.slice(0, 12)
      .map((brand): [string, string] => [value, brand.name]),
  ]);
  for (const [category, start] of starts) {
    for (let choice = 0; choice < 6; choice++) {
      let title = start;
      let taps = 0;
      for (; taps < 6; taps++) {
        const options = titles(category, title);
        if (options.length === 0) break;
        title = options[choice] ?? options[0];
        expect(title.length).toBeLessThanOrEqual(TITLE_MAX_LENGTH);
      }
      expect(taps, `${category}: ${start} → ${title}`).toBeLessThanOrEqual(4);
    }
  }
});

describe('the gear library', () => {
  it('never suggests a name the language filter would refuse', () => {
    for (const { brands, patterns } of gear.values()) {
      const names = [
        ...patterns.map((pattern) => pattern.name),
        ...brands.flatMap((b) => b.models.map((model) => `${b.name} ${model.name}`)),
      ];
      expect(names.filter((name) => isOffensive(name, 'listing'))).toEqual([]);
    }
  });

  it('lists a brand once per category and never repeats a model on a line', () => {
    for (const [category, library] of gear) {
      const names = library.brands.map((brand) => brand.name.toLowerCase());
      expect(new Set(names).size, category).toBe(names.length);
      for (const brand of library.brands) {
        expect(brand.models.length, `${category}: ${brand.name}`).toBeGreaterThan(0);
        const models = brand.models.map((model) => model.name.toLowerCase());
        expect(new Set(models).size, `${category}: ${brand.name}`).toBe(models.length);
      }
    }
  });
});
