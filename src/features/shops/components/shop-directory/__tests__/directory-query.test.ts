import { describe, expect, it } from 'vitest';
import {
  applyShopDirectoryQuery,
  getDirectoryCategories,
  isFiltered,
  parseShopDirectoryQuery,
  serializeShopDirectoryQuery,
  type ShopDirectoryQuery,
} from '../directory-query';

const DEFAULTS: ShopDirectoryQuery = { sort: 'sales', verified: false, sells: [], page: 1 };

type Row = Parameters<typeof applyShopDirectoryQuery>[0][number];

function shop(shopName: string, overrides: Partial<Row> = {}): Row {
  return {
    shopName,
    isVerified: true,
    categories: ['reels'],
    listingCount: 5,
    sales: 100,
    followers: 10,
    rating: 4.5,
    reviews: 4,
    createdAt: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

const names = (rows: Row[]) => rows.map((row) => row.shopName);

describe('parseShopDirectoryQuery', () => {
  it('reads nothing as the default view', () => {
    expect(parseShopDirectoryQuery({})).toEqual(DEFAULTS);
  });

  it('reads every parameter it owns', () => {
    expect(
      parseShopDirectoryQuery({ sort: 'rating', only: 'verified', sells: 'rods,reels', page: '3' }),
    ).toEqual({ sort: 'rating', verified: true, sells: ['rods', 'reels'], page: 3 });
  });

  it.each(['price', 'RATING', '', 'sales; drop table shops', 'rating,newest'])(
    'falls back to the default sort for sort=%j',
    (sort) => {
      expect(parseShopDirectoryQuery({ sort }).sort).toBe('sales');
    },
  );

  it.each(['1', 'true', 'yes', 'Verified', ''])('does not filter for only=%j', (only) => {
    expect(parseShopDirectoryQuery({ only }).verified).toBe(false);
  });

  it('keeps real categories only, each once, in the catalog order', () => {
    expect(parseShopDirectoryQuery({ sells: 'reels,boats, rods ,reels,<script>,' }).sells).toEqual([
      'rods',
      'reels',
    ]);
  });

  it.each(['0', '-2', '1.5', 'two', '1e3', ' 2', '99999999999'])(
    'reads page=%j as the first page',
    (page) => {
      expect(parseShopDirectoryQuery({ page }).page).toBe(1);
    },
  );

  it('takes the first value when a parameter is repeated', () => {
    expect(parseShopDirectoryQuery({ sort: ['newest', 'rating'], page: ['2', '9'] })).toEqual({
      ...DEFAULTS,
      sort: 'newest',
      page: 2,
    });
  });
});

describe('applyShopDirectoryQuery', () => {
  const directory = [
    shop('Cedar', { sales: 50, rating: 4.9, reviews: 2, followers: 5, listingCount: 30 }),
    shop('Alder', { sales: 200, rating: 4.2, reviews: 9, followers: 80, listingCount: 2 }),
    shop('Birch', {
      sales: 120,
      rating: null,
      reviews: 0,
      followers: 300,
      listingCount: 9,
      isVerified: false,
      categories: ['rods', 'flies'],
      createdAt: '2026-06-01T00:00:00Z',
    }),
  ];

  it('orders by sales by default', () => {
    expect(names(applyShopDirectoryQuery(directory, DEFAULTS).shops)).toEqual([
      'Alder',
      'Birch',
      'Cedar',
    ]);
  });

  it('puts the best rating first and an unrated shop last', () => {
    const view = applyShopDirectoryQuery(directory, { ...DEFAULTS, sort: 'rating' });
    expect(names(view.shops)).toEqual(['Cedar', 'Alder', 'Birch']);
  });

  it('breaks a rating tie on the larger body of reviews', () => {
    const tied = [
      shop('Few', { rating: 4.8, reviews: 2, sales: 900 }),
      shop('Many', { rating: 4.8, reviews: 40, sales: 1 }),
    ];
    expect(names(applyShopDirectoryQuery(tied, { ...DEFAULTS, sort: 'rating' }).shops)).toEqual([
      'Many',
      'Few',
    ]);
  });

  it.each([
    ['followers', ['Birch', 'Alder', 'Cedar']],
    ['newest', ['Birch', 'Alder', 'Cedar']],
    ['items', ['Cedar', 'Birch', 'Alder']],
  ] as const)('orders by %s', (sort, expected) => {
    expect(names(applyShopDirectoryQuery(directory, { ...DEFAULTS, sort }).shops)).toEqual(
      expected,
    );
  });

  it('falls back to the name when shops tie on everything', () => {
    const tied = [shop('Zephyr'), shop('Aspen'), shop('Maple')];
    expect(names(applyShopDirectoryQuery(tied, DEFAULTS).shops)).toEqual([
      'Aspen',
      'Maple',
      'Zephyr',
    ]);
  });

  it('keeps only verified shops when asked', () => {
    const view = applyShopDirectoryQuery(directory, { ...DEFAULTS, verified: true });
    expect(names(view.shops)).toEqual(['Alder', 'Cedar']);
    expect(view.matching).toBe(2);
  });

  it('keeps a shop that sells any of the categories asked for', () => {
    const view = applyShopDirectoryQuery(directory, { ...DEFAULTS, sells: ['flies', 'apparel'] });
    expect(names(view.shops)).toEqual(['Birch']);
  });

  it('answers a filter nobody matches with no shops and one page', () => {
    const view = applyShopDirectoryQuery(directory, {
      ...DEFAULTS,
      verified: true,
      sells: ['flies'],
    });
    expect(view).toEqual({ shops: [], matching: 0, page: 1, pageCount: 1 });
  });

  it('does not reorder the list it was given', () => {
    const before = names(directory);
    applyShopDirectoryQuery(directory, { ...DEFAULTS, sort: 'followers' });
    expect(names(directory)).toEqual(before);
  });

  describe('paging', () => {
    const seven = Array.from({ length: 7 }, (_, index) =>
      shop(`Shop ${index + 1}`, { sales: 100 - index }),
    );

    it('cuts the list into pages', () => {
      const view = applyShopDirectoryQuery(seven, { ...DEFAULTS, page: 2 }, 3);
      expect(names(view.shops)).toEqual(['Shop 4', 'Shop 5', 'Shop 6']);
      expect(view).toMatchObject({ matching: 7, page: 2, pageCount: 3 });
    });

    it('holds a page past the end on the last page', () => {
      const view = applyShopDirectoryQuery(seven, { ...DEFAULTS, page: 99 }, 3);
      expect(names(view.shops)).toEqual(['Shop 7']);
      expect(view.page).toBe(3);
    });

    it('shows 24 shops a page unless told otherwise', () => {
      const thirty = Array.from({ length: 30 }, (_, index) => shop(`Shop ${index}`));
      const view = applyShopDirectoryQuery(thirty, DEFAULTS);
      expect(view.shops).toHaveLength(24);
      expect(view.pageCount).toBe(2);
    });
  });
});

describe('serializeShopDirectoryQuery', () => {
  it('writes the default view as no query string at all', () => {
    expect(serializeShopDirectoryQuery(DEFAULTS)).toBe('');
  });

  it('writes only what differs from the default', () => {
    expect(serializeShopDirectoryQuery({ ...DEFAULTS, sort: 'newest' })).toBe('?sort=newest');
    expect(serializeShopDirectoryQuery({ ...DEFAULTS, verified: true, page: 2 })).toBe(
      '?only=verified&page=2',
    );
  });

  it('round-trips through the parser', () => {
    const query: ShopDirectoryQuery = {
      sort: 'followers',
      verified: true,
      sells: ['rods', 'flies'],
      page: 4,
    };
    const params = Object.fromEntries(new URLSearchParams(serializeShopDirectoryQuery(query)));
    expect(parseShopDirectoryQuery(params)).toEqual(query);
  });

  it('never writes the parameter the sign-in listener strips', () => {
    const written = serializeShopDirectoryQuery({ ...DEFAULTS, verified: true });
    expect(new URLSearchParams(written).has('verified')).toBe(false);
  });
});

describe('isFiltered', () => {
  it('is false for a sort or a page alone', () => {
    expect(isFiltered({ ...DEFAULTS, sort: 'rating', page: 3 })).toBe(false);
  });

  it('is true for either filter', () => {
    expect(isFiltered({ ...DEFAULTS, verified: true })).toBe(true);
    expect(isFiltered({ ...DEFAULTS, sells: ['rods'] })).toBe(true);
  });
});

describe('getDirectoryCategories', () => {
  it('lists what the shops stock, each once, in the catalog order', () => {
    expect(
      getDirectoryCategories([
        { categories: ['flies', 'reels'] },
        { categories: ['rods', 'reels'] },
        { categories: [] },
      ]),
    ).toEqual(['rods', 'reels', 'flies']);
  });
});
