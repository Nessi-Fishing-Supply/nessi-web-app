import { describe, expect, it } from 'vitest';
import type { StorefrontListing } from '@/features/shops/components/storefront/derive';
import { buildShopCard, type ShopCardShop } from '../shop-card-data';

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
    listing_photos: [
      { image_url: `https://example.test/${next}-a.webp`, thumbnail_url: null },
      { image_url: `https://example.test/${next}-b.webp`, thumbnail_url: null },
    ],
    ...overrides,
  };
}

const photos = (...names: string[]) =>
  names.map((name) => ({ image_url: `https://example.test/${name}.webp`, thumbnail_url: null }));

const shop: ShopCardShop = {
  id: 'shop-1',
  slug: 'osprey-tackle',
  shop_name: 'Osprey Tackle',
  tagline: 'We build what we fish.',
  is_verified: true,
  avatar_url: 'https://example.test/logo.webp',
  hero_banner_url: 'https://example.test/banner.webp',
  average_rating: 4.67,
  review_count: 9,
  follower_count: 640,
  total_transactions: 220,
  created_at: '2025-05-07T12:00:00Z',
};

const images = (list: { image: string }[]) =>
  list.map((photo) => photo.image.replace('https://example.test/', '').replace('.webp', ''));

describe('buildShopCard', () => {
  it('carries the shop and the figures the directory sorts on', () => {
    const card = buildShopCard(shop, [listing(), listing({ category: 'flies' })]);
    expect(card).toMatchObject({
      id: 'shop-1',
      slug: 'osprey-tackle',
      shopName: 'Osprey Tackle',
      tagline: 'We build what we fish.',
      isVerified: true,
      shipsFrom: 'Livingston, MT',
      categories: ['reels', 'flies'],
      listingCount: 2,
      sales: 220,
      followers: 640,
      rating: 4.67,
      reviews: 9,
    });
  });

  it('states the rating, the items and the sales, and nothing else', () => {
    const card = buildShopCard(shop, [listing(), listing()]);
    expect(card.facts.map((fact) => fact.id)).toEqual(['rating', 'items', 'sales']);
    expect(card.facts.map((fact) => fact.value)).toEqual(['4.7', '2', '220']);
  });

  it('leaves out every fact a new shop does not have', () => {
    const card = buildShopCard(
      { ...shop, average_rating: null, review_count: 0, total_transactions: 0 },
      [],
    );
    expect(card.facts).toEqual([]);
    expect(card.rating).toBeNull();
    expect(card.shipsFrom).toBeNull();
  });

  it('does not rate a shop that has an average but no reviews', () => {
    const card = buildShopCard({ ...shop, average_rating: 5, review_count: 0 }, [listing()]);
    expect(card.rating).toBeNull();
    expect(card.facts.map((fact) => fact.id)).toEqual(['items', 'sales']);
  });

  it('treats a blank tagline as no tagline', () => {
    expect(buildShopCard({ ...shop, tagline: '   ' }, []).tagline).toBeNull();
  });

  describe('photographs', () => {
    it('shows the most watched listings first under a banner', () => {
      const card = buildShopCard(shop, [
        listing({ watcher_count: 1, listing_photos: photos('quiet') }),
        listing({ watcher_count: 9, listing_photos: photos('popular') }),
        listing({ watcher_count: 4, listing_photos: photos('middling') }),
        listing({ watcher_count: 0, listing_photos: photos('unwatched') }),
      ]);
      expect(card.mosaic).toEqual([]);
      expect(images(card.thumbnails)).toEqual(['popular', 'middling', 'quiet']);
    });

    it('never repeats the banner, even at another size', () => {
      const card = buildShopCard(
        { ...shop, hero_banner_url: 'https://example.test/hero.webp?v=2' },
        [
          listing({
            watcher_count: 9,
            listing_photos: [
              { image_url: 'https://example.test/hero.webp?w=600', thumbnail_url: null },
            ],
          }),
          listing({ watcher_count: 1, listing_photos: photos('other') }),
        ],
      );
      expect(images(card.thumbnails)).toEqual(['other']);
    });

    it('stands three listing photographs in for a missing banner', () => {
      const card = buildShopCard({ ...shop, hero_banner_url: null }, [
        listing({ watcher_count: 3, listing_photos: photos('a1', 'a2') }),
        listing({ watcher_count: 2, listing_photos: photos('b1', 'b2') }),
        listing({ watcher_count: 1, listing_photos: photos('c1', 'c2') }),
      ]);
      expect(images(card.mosaic)).toEqual(['a1', 'b1', 'c1']);
      // The three lead photographs are the cover, so the row below is each listing's second.
      expect(images(card.thumbnails)).toEqual(['a2', 'b2', 'c2']);
    });

    it('has no stand-in for a banner with fewer than three photographed listings', () => {
      const card = buildShopCard({ ...shop, hero_banner_url: null }, [
        listing({ listing_photos: photos('a1') }),
        listing({ listing_photos: photos('b1') }),
      ]);
      expect(card.mosaic).toEqual([]);
      expect(images(card.thumbnails).sort()).toEqual(['a1', 'b1']);
    });

    it('shows no photograph twice', () => {
      const card = buildShopCard(shop, [
        listing({ watcher_count: 5, listing_photos: photos('same', 'same') }),
        listing({ watcher_count: 1, listing_photos: photos('same', 'other') }),
      ]);
      expect(images(card.thumbnails)).toEqual(['same', 'other']);
    });

    it('shows none for a shop with nothing listed', () => {
      const card = buildShopCard(shop, []);
      expect(card.thumbnails).toEqual([]);
      expect(card.listingCount).toBe(0);
    });
  });
});
