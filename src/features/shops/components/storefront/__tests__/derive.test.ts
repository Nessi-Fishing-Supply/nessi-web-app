import { describe, expect, it } from 'vitest';
import {
  describeInventory,
  getBuyingFacts,
  getCollections,
  getMosaicPhotos,
  getOwnerFacts,
  getPopularListings,
  getShipsFrom,
  getStorefrontChecklist,
  getStorefrontFacts,
  type StorefrontListing,
  type StorefrontShop,
} from '../derive';

let next = 0;
function listing(overrides: Partial<StorefrontListing> = {}): StorefrontListing {
  next += 1;
  return {
    id: `listing-${next}`,
    category: 'reels',
    watcher_count: 0,
    created_at: `2026-01-${String((next % 27) + 1).padStart(2, '0')}T00:00:00Z`,
    published_at: null,
    cover_photo_url: null,
    local_pickup: false,
    location_city: 'Livingston',
    location_state: 'MT',
    shipping_paid_by: 'buyer',
    listing_photos: [{ image_url: `https://example.test/${next}.webp`, thumbnail_url: null }],
    ...overrides,
  };
}

const many = (count: number, overrides: Partial<StorefrontListing> = {}) =>
  Array.from({ length: count }, () => listing(overrides));

const shop: StorefrontShop = {
  shop_name: 'Osprey Tackle',
  description: 'Small-batch tackle.',
  avatar_url: 'https://example.test/logo.webp',
  hero_banner_url: 'https://example.test/banner.webp',
  average_rating: 4.67,
  review_count: 9,
  follower_count: 640,
  total_transactions: 220,
  created_at: '2025-05-07T12:00:00Z',
};

describe('getCollections', () => {
  it('is empty for a shop that stocks one category, however many listings', () => {
    expect(getCollections(many(12, { category: 'reels' }))).toEqual([]);
  });

  it('is empty below four listings, even across categories', () => {
    expect(
      getCollections([listing({ category: 'rods' }), listing({ category: 'tackle' }), listing()]),
    ).toEqual([]);
  });

  it('lists each category with its count, the largest first, catalog order breaking a tie', () => {
    const result = getCollections([
      ...many(3, { category: 'flies' }),
      ...many(1, { category: 'reels' }),
      ...many(1, { category: 'rods' }),
    ]);
    expect(result.map((c) => [c.label, c.count])).toEqual([
      ['Flies', 3],
      ['Rods', 1],
      ['Reels', 1],
    ]);
  });

  it('shows the photograph of the most-watched listing in the category', () => {
    const result = getCollections([
      listing({ category: 'flies', watcher_count: 2 }),
      listing({
        category: 'flies',
        watcher_count: 9,
        listing_photos: [{ image_url: 'https://example.test/top.webp', thumbnail_url: null }],
      }),
      ...many(2, { category: 'reels' }),
    ]);
    const flies = result.find((c) => c.category === 'flies');
    expect(flies?.photo?.image).toBe('https://example.test/top.webp');
  });

  it('never returns more than six', () => {
    const categories = ['rods', 'reels', 'lures', 'flies', 'tackle', 'line', 'apparel', 'other'];
    expect(getCollections(categories.map((category) => listing({ category })))).toHaveLength(6);
  });
});

describe('getPopularListings', () => {
  it('is the three most-watched listings of a shop with six or more', () => {
    const listings = [
      listing({ id: 'a', watcher_count: 4 }),
      listing({ id: 'b', watcher_count: 41 }),
      listing({ id: 'c', watcher_count: 0 }),
      listing({ id: 'd', watcher_count: 12 }),
      listing({ id: 'e', watcher_count: 7 }),
      listing({ id: 'f', watcher_count: 1 }),
    ];
    expect(getPopularListings(listings).map((l) => l.id)).toEqual(['b', 'd', 'e']);
  });

  it('is empty when fewer than three listings are being watched', () => {
    const listings = [...many(5), listing({ watcher_count: 3 }), listing({ watcher_count: 2 })];
    expect(getPopularListings(listings)).toEqual([]);
  });

  it('is empty for a small shop, where three would be most of the inventory', () => {
    expect(getPopularListings(many(5, { watcher_count: 9 }))).toEqual([]);
  });
});

describe('getMosaicPhotos', () => {
  it('needs three photographed listings', () => {
    expect(getMosaicPhotos(many(2))).toEqual([]);
    expect(getMosaicPhotos([...many(2), listing({ listing_photos: [] })])).toEqual([]);
    expect(getMosaicPhotos(many(5))).toHaveLength(3);
  });
});

describe('getShipsFrom', () => {
  it('is the place most of the listings name', () => {
    expect(
      getShipsFrom([
        listing({ location_city: 'Cedar Key', location_state: 'FL' }),
        ...many(2, { location_city: 'Livingston', location_state: 'MT' }),
      ]),
    ).toBe('Livingston, MT');
  });

  it('falls back to the state, and to nothing when no listing names a place', () => {
    expect(getShipsFrom(many(2, { location_city: null, location_state: 'MI' }))).toBe('Michigan');
    expect(getShipsFrom(many(2, { location_city: null, location_state: null }))).toBeNull();
    expect(getShipsFrom([])).toBeNull();
  });
});

describe('getBuyingFacts', () => {
  const text = (listings: StorefrontListing[]) => getBuyingFacts(listings).map((f) => f.text);

  it('says nothing for a shop with no listings', () => {
    expect(getBuyingFacts([])).toEqual([]);
  });

  it('counts free shipping and local pickup against everything for sale', () => {
    const listings = [
      ...many(4, { shipping_paid_by: 'seller', location_city: 'Cedar Key', location_state: 'FL' }),
      ...many(3, { local_pickup: true, location_city: 'Cedar Key', location_state: 'FL' }),
      listing({ location_city: 'Cedar Key', location_state: 'FL' }),
    ];
    expect(text(listings)).toEqual([
      'Everything ships from Cedar Key, FL.',
      'Free shipping on 4 of 8 items.',
      'Offers local pickup in Cedar Key, FL on 3 of 8 items.',
    ]);
  });

  it('says "every item" when all of them qualify, and "its one item" for a shop of one', () => {
    expect(text(many(3, { shipping_paid_by: 'seller', local_pickup: true }))).toEqual([
      'Everything ships from Livingston, MT.',
      'Free shipping on every item.',
      'Offers local pickup in Livingston, MT on every item.',
    ]);
    expect(text([listing({ shipping_paid_by: 'seller' })])).toContain(
      'Free shipping on its one item.',
    );
  });

  it('leaves out a line with nothing to count', () => {
    // Buyer-paid and split shipping are not "free"; no pickup; no place named.
    expect(
      text([
        listing({ shipping_paid_by: 'split', location_city: null, location_state: null }),
        listing({ shipping_paid_by: 'buyer', location_city: null, location_state: null }),
      ]),
    ).toEqual([]);
  });

  it('names no pickup place when the pickup listings are in more than one', () => {
    const listings = [
      listing({ local_pickup: true, location_city: 'Cedar Key', location_state: 'FL' }),
      listing({ local_pickup: true, location_city: 'Tampa', location_state: 'FL' }),
      listing({ location_city: 'Tampa', location_state: 'FL' }),
    ];
    expect(text(listings)).toEqual([
      'Most items ship from Tampa, FL.',
      'Offers local pickup on 2 of 3 items.',
    ]);
  });
});

describe('getStorefrontFacts', () => {
  it('gives rating, items, sales, followers and the year joined', () => {
    expect(getStorefrontFacts(shop, 5)).toEqual([
      { id: 'rating', value: '4.7', label: '9 Reviews' },
      { id: 'items', value: '5', label: 'Items' },
      { id: 'sales', value: '220', label: 'Sales' },
      { id: 'followers', value: '640', label: 'Followers' },
      { id: 'joined', value: '2025', label: 'Joined' },
    ]);
  });

  it('omits every empty fact: no rating without a review, no zero counts', () => {
    const fresh = {
      ...shop,
      // A stale average with no reviews behind it is still not a rating.
      average_rating: 5,
      review_count: 0,
      follower_count: 0,
      total_transactions: 0,
    };
    expect(getStorefrontFacts(fresh, 0)).toEqual([
      { id: 'joined', value: '2025', label: 'Joined' },
    ]);
  });

  it('uses the singular for one of anything', () => {
    const one = { ...shop, review_count: 1, follower_count: 1, total_transactions: 1 };
    expect(getStorefrontFacts(one, 1).map((f) => f.label)).toEqual([
      '1 Review',
      'Item',
      'Sale',
      'Follower',
      'Joined',
    ]);
  });
});

describe('describeInventory', () => {
  it('says "mostly" only when the two largest categories are half the shop or more', () => {
    expect(
      describeInventory('Osprey Tackle', [
        ...many(7, { category: 'reels' }),
        ...many(4, { category: 'flies' }),
        listing({ category: 'line' }),
      ]),
    ).toBe('Osprey Tackle has 12 items for sale, mostly reels and flies.');

    const spread = ['rods', 'reels', 'lures', 'flies', 'tackle'].map((category) =>
      listing({ category }),
    );
    expect(describeInventory('Ozark', spread)).toBe(
      'Ozark has 5 items for sale across 5 categories, including rods and reels.',
    );
  });

  it('handles one category, two categories and an empty shop', () => {
    expect(describeInventory('North Shore', many(3, { category: 'rods' }))).toBe(
      'North Shore has 3 items for sale, all in rods.',
    );
    expect(
      describeInventory('North Shore', [
        ...many(2, { category: 'rods' }),
        listing({ category: 'other' }),
      ]),
    ).toBe('North Shore has 3 items for sale: rods and other gear.');
    expect(describeInventory('North Shore', [])).toBe('North Shore has nothing listed right now.');
  });
});

describe('getOwnerFacts', () => {
  it('gives only what the profile has', () => {
    expect(
      getOwnerFacts({ home_state: 'MT', years_fishing: 24, primary_species: ['trout'] }),
    ).toEqual(['Based in Montana', '24 years fishing', 'Fishes for trout']);
    expect(
      getOwnerFacts({
        home_state: null,
        years_fishing: null,
        primary_species: ['largemouth-bass', 'crappie'],
      }),
    ).toEqual(['Fishes for largemouth bass and crappie']);
    expect(getOwnerFacts({ home_state: null, years_fishing: 0, primary_species: [] })).toEqual([]);
  });
});

describe('getStorefrontChecklist', () => {
  const done = (s: StorefrontShop, count: number) =>
    Object.fromEntries(getStorefrontChecklist(s, count).map((item) => [item.id, item.done]));

  it('is all done for a shop with a photo, a banner, a description and four listings', () => {
    expect(done(shop, 4)).toEqual({ logo: true, banner: true, description: true, listings: true });
  });

  it('marks what is missing, treating a blank description as none', () => {
    const bare = { ...shop, avatar_url: null, hero_banner_url: null, description: '   ' };
    expect(done(bare, 1)).toEqual({
      logo: false,
      banner: false,
      description: false,
      listings: false,
    });
  });

  it('says how many more listings fill the first row', () => {
    const listings = getStorefrontChecklist(shop, 1).find((item) => item.id === 'listings');
    expect(listings?.hint).toBe('3 more items fill the first row, so the shop looks open.');
  });
});
