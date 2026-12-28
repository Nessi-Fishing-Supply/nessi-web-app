import { describe, it, expect } from 'vitest';
import {
  applyShopListingQuery,
  getStockedCategories,
  parseShopListingQuery,
  serializeShopListingQuery,
} from '../shop-listing-query';

type L = {
  id: string;
  category: string;
  price_cents: number;
  created_at: string;
  published_at: string | null;
  watcher_count: number;
};

const listing = (id: string, category: string, price: number, day: number, watchers = 0): L => ({
  id,
  category,
  price_cents: price,
  created_at: `2026-11-${String(day).padStart(2, '0')}T00:00:00Z`,
  published_at: null,
  watcher_count: watchers,
});

const stock: L[] = [
  listing('a', 'reels', 14000, 3, 2),
  listing('b', 'rods', 38000, 9, 9),
  listing('c', 'lures', 3000, 5, 0),
  listing('d', 'reels', 6000, 1, 4),
];

describe('getStockedCategories', () => {
  it('lists each stocked category once, in catalog order', () => {
    expect(getStockedCategories(stock)).toEqual(['rods', 'reels', 'lures']);
  });
});

describe('parseShopListingQuery', () => {
  const stocked = ['rods', 'reels', 'lures'];

  it('defaults to newest and no category', () => {
    expect(parseShopListingQuery({}, stocked)).toEqual({ sort: 'newest', categories: [] });
  });

  it('reads a known sort and comma-separated categories', () => {
    expect(parseShopListingQuery({ sort: 'price_asc', category: 'reels,lures' }, stocked)).toEqual({
      sort: 'price_asc',
      categories: ['reels', 'lures'],
    });
  });

  it('drops an unknown sort and categories the shop does not stock', () => {
    expect(
      parseShopListingQuery({ sort: 'cheapest', category: 'reels,watercraft,bogus' }, stocked),
    ).toEqual({ sort: 'newest', categories: ['reels'] });
  });

  it('takes the first value when a param repeats', () => {
    expect(parseShopListingQuery({ sort: ['price_desc', 'price_asc'] }, stocked).sort).toBe(
      'price_desc',
    );
  });
});

describe('applyShopListingQuery', () => {
  const ids = (list: L[]) => list.map((l) => l.id);

  it('sorts newest first by default', () => {
    expect(ids(applyShopListingQuery(stock, { sort: 'newest', categories: [] }))).toEqual([
      'b',
      'c',
      'a',
      'd',
    ]);
  });

  it('uses the publish date over the creation date when there is one', () => {
    const republished = { ...stock[3], published_at: '2026-11-20T00:00:00Z' };
    const list = [stock[0], stock[1], stock[2], republished];
    expect(ids(applyShopListingQuery(list, { sort: 'newest', categories: [] }))[0]).toBe('d');
  });

  it('sorts by price both ways', () => {
    expect(ids(applyShopListingQuery(stock, { sort: 'price_asc', categories: [] }))).toEqual([
      'c',
      'd',
      'a',
      'b',
    ]);
    expect(ids(applyShopListingQuery(stock, { sort: 'price_desc', categories: [] }))).toEqual([
      'b',
      'a',
      'd',
      'c',
    ]);
  });

  it('sorts by watchers', () => {
    expect(ids(applyShopListingQuery(stock, { sort: 'watched', categories: [] }))[0]).toBe('b');
  });

  it('keeps only the chosen categories', () => {
    expect(ids(applyShopListingQuery(stock, { sort: 'price_asc', categories: ['reels'] }))).toEqual(
      ['d', 'a'],
    );
  });

  it('does not mutate its input', () => {
    const copy = [...stock];
    applyShopListingQuery(stock, { sort: 'price_asc', categories: [] });
    expect(stock).toEqual(copy);
  });
});

describe('serializeShopListingQuery', () => {
  it('omits defaults so the bare shop URL stays canonical', () => {
    expect(serializeShopListingQuery({ sort: 'newest', categories: [] })).toBe('');
  });

  it('writes sort and categories', () => {
    expect(serializeShopListingQuery({ sort: 'price_desc', categories: ['reels', 'rods'] })).toBe(
      '?sort=price_desc&category=reels%2Crods',
    );
  });
});
