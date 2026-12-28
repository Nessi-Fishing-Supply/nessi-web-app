'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import Container from '@/components/layout/container';
import ShopDirectory from '@/features/shops/components/shop-directory';
import {
  applyShopDirectoryQuery,
  getDirectoryCategories,
  type ShopDirectoryQuery,
} from '@/features/shops/components/shop-directory/directory-query';
import type {
  ShopCardData,
  ShopCardPhoto,
} from '@/features/shops/components/shop-card/shop-card-data';
import styles from './components.module.scss';
import sections from './sections-showcase.module.scss';

/**
 * The shops directory (`/shops`) with more shops than the seed has: nine fixtures, so the grid
 * runs to three rows, the "What they sell" chips appear, and the cards show every state a shop
 * can be in (no banner, no photographs at all, no tagline, no reviews, one listing, a long name).
 * Then the same list paged six at a time, and a filter that matches nothing.
 *
 * The components are the ones `/shops` renders; only the data is made up. The photographs are
 * the category photographs in `public/categories/`.
 */

const photo = (name: string): ShopCardPhoto => ({
  image: `/categories/${name}.jpg`,
  thumbnail: null,
});

const BASE: ShopCardData = {
  id: '00000000-0000-4000-8000-000000000000',
  slug: 'osprey-tackle',
  shopName: 'Osprey Tackle',
  tagline: 'We build what we fish.',
  avatarUrl: '/categories/flies.jpg',
  bannerUrl: '/categories/reels.jpg',
  isVerified: true,
  shipsFrom: 'Livingston, MT',
  facts: [
    { id: 'rating', value: '4.7', label: '9 Reviews' },
    { id: 'items', value: '12', label: 'Items' },
    { id: 'sales', value: '220', label: 'Sales' },
  ],
  mosaic: [],
  thumbnails: [photo('flies'), photo('line'), photo('tackle')],
  categories: ['reels', 'flies'],
  listingCount: 12,
  sales: 220,
  followers: 640,
  rating: 4.7,
  reviews: 9,
  createdAt: '2025-05-07T00:00:00Z',
};

function fixture(index: number, overrides: Partial<ShopCardData>): ShopCardData {
  return {
    ...BASE,
    ...overrides,
    id: `00000000-0000-4000-8000-00000000000${index}`,
    slug: BASE.slug,
  };
}

const SHOPS: ShopCardData[] = [
  fixture(1, {}),
  fixture(2, {
    shopName: 'Ozark Bait & Barrel',
    tagline: 'If we would not fish it Saturday, we will not sell it Monday.',
    avatarUrl: '/categories/lures.jpg',
    bannerUrl: '/categories/rods.jpg',
    shipsFrom: 'Eureka Springs, AR',
    facts: [
      { id: 'rating', value: '4.6', label: '8 Reviews' },
      { id: 'items', value: '10', label: 'Items' },
      { id: 'sales', value: '148', label: 'Sales' },
    ],
    thumbnails: [photo('lures'), photo('reels'), photo('apparel')],
    categories: ['rods', 'reels', 'lures', 'apparel'],
    listingCount: 10,
    sales: 148,
    followers: 213,
    rating: 4.63,
    reviews: 8,
  }),
  // No banner: three listing photographs in its place.
  fixture(3, {
    shopName: 'North Shore Rod Works',
    tagline: 'A rod is a lever with a memory.',
    avatarUrl: '/categories/rods.jpg',
    bannerUrl: null,
    isVerified: false,
    shipsFrom: 'Marquette, MI',
    mosaic: [photo('rods'), photo('tackle'), photo('line')],
    thumbnails: [photo('reels'), photo('other'), photo('apparel')],
    facts: [
      { id: 'rating', value: '4.8', label: '4 Reviews' },
      { id: 'items', value: '3', label: 'Items' },
      { id: 'sales', value: '122', label: 'Sales' },
    ],
    categories: ['rods', 'tackle'],
    listingCount: 3,
    sales: 122,
    followers: 189,
    rating: 4.75,
    reviews: 4,
  }),
  // A new shop: no banner, no photographs, no logo, nothing sold or reviewed yet.
  fixture(4, {
    shopName: 'Driftless Fly Co.',
    tagline: null,
    avatarUrl: null,
    bannerUrl: null,
    isVerified: false,
    shipsFrom: null,
    facts: [],
    thumbnails: [],
    categories: [],
    listingCount: 0,
    sales: 0,
    followers: 0,
    rating: null,
    reviews: 0,
    createdAt: '2026-12-20T00:00:00Z',
  }),
  // One listing, and a name longer than the card.
  fixture(5, {
    shopName: 'Chesapeake Bay Custom Rod Building & Reel Repair',
    tagline: 'Repairs turned around in a week.',
    avatarUrl: '/categories/tackle.jpg',
    bannerUrl: '/categories/watercraft.jpg',
    shipsFrom: 'Annapolis, MD',
    facts: [
      { id: 'items', value: '1', label: 'Item' },
      { id: 'sales', value: '1,204', label: 'Sales' },
    ],
    thumbnails: [photo('rods')],
    categories: ['rods'],
    listingCount: 1,
    sales: 1204,
    followers: 77,
    rating: null,
    reviews: 0,
  }),
  fixture(6, {
    shopName: 'Gulfside Salt Co.',
    tagline: 'Salt tells the truth about gear in one season.',
    avatarUrl: '/categories/watercraft.jpg',
    bannerUrl: '/categories/line.jpg',
    shipsFrom: 'Cedar Key, FL',
    facts: [
      { id: 'rating', value: '4.2', label: '5 Reviews' },
      { id: 'items', value: '9', label: 'Items' },
      { id: 'sales', value: '102', label: 'Sales' },
    ],
    thumbnails: [photo('reels'), photo('electronics'), photo('watercraft')],
    categories: ['reels', 'electronics', 'watercraft'],
    listingCount: 9,
    sales: 102,
    followers: 306,
    rating: 4.2,
    reviews: 5,
  }),
  fixture(7, {
    shopName: 'Tin Boat Electronics',
    tagline:
      'Finders, GPS and trolling motors, pulled from boats that just got upgraded and tested on ours first.',
    avatarUrl: '/categories/electronics.jpg',
    bannerUrl: '/categories/electronics.jpg',
    isVerified: false,
    shipsFrom: 'Minnesota',
    facts: [
      { id: 'rating', value: '5.0', label: '1 Review' },
      { id: 'items', value: '104', label: 'Items' },
      { id: 'sales', value: '12', label: 'Sales' },
    ],
    thumbnails: [photo('electronics'), photo('other')],
    categories: ['electronics', 'other'],
    listingCount: 104,
    sales: 12,
    followers: 31,
    rating: 5,
    reviews: 1,
  }),
  fixture(8, {
    shopName: 'Hatch & Hackle',
    tagline: 'Dries, nymphs and streamers, tied to order.',
    avatarUrl: '/categories/flies.jpg',
    bannerUrl: '/categories/flies.jpg',
    shipsFrom: 'Bend, OR',
    facts: [
      { id: 'rating', value: '4.9', label: '212 Reviews' },
      { id: 'items', value: '48', label: 'Items' },
      { id: 'sales', value: '2,310', label: 'Sales' },
    ],
    thumbnails: [photo('flies'), photo('tackle'), photo('line')],
    categories: ['flies', 'tackle', 'line'],
    listingCount: 48,
    sales: 2310,
    followers: 1820,
    rating: 4.9,
    reviews: 212,
  }),
  fixture(9, {
    shopName: 'Wader Room',
    tagline: 'Sun shirts, waders and boots, sized by people who fished in them.',
    avatarUrl: '/categories/apparel.jpg',
    bannerUrl: '/categories/apparel.jpg',
    shipsFrom: 'Asheville, NC',
    facts: [
      { id: 'rating', value: '4.4', label: '31 Reviews' },
      { id: 'items', value: '22', label: 'Items' },
      { id: 'sales', value: '95', label: 'Sales' },
    ],
    thumbnails: [photo('apparel'), photo('other'), photo('tackle')],
    categories: ['apparel', 'other'],
    listingCount: 22,
    sales: 95,
    followers: 140,
    rating: 4.4,
    reviews: 31,
  }),
];

const STOCKED = getDirectoryCategories(SHOPS);
const ALL: ShopDirectoryQuery = { sort: 'sales', verified: false, sells: [], page: 1 };
/** Verified shops that sell "other" gear: none, once Wader Room is left out below. */
const NO_MATCH: ShopDirectoryQuery = { ...ALL, verified: true, sells: ['other'] };

export default function ShopsShowcase() {
  // Each card's Follow button reads the shop's follower count; hand it the fixture's figure
  // before the cards mount, so this page asks the server nothing about shops that do not exist.
  const queryClient = useQueryClient();
  useState(() => {
    for (const shop of SHOPS) {
      queryClient.setQueryData(['follows', 'count', 'shop', shop.id], { count: shop.followers });
    }
  });

  const noMatch = SHOPS.filter((shop) => shop.shopName !== 'Wader Room');

  return (
    <section id="shops" aria-labelledby="shops-showcase-title">
      {/* The heading shares the left edge of the page-wide directory under it (as Page sections
          does), not the library's narrower reading column. */}
      <div className={sections.lead}>
        <Container>
          <div className={styles.sectionNumber}>12 · Shops</div>
          <h2 id="shops-showcase-title" className={styles.sectionTitle}>
            Shop Cards and the Directory
          </h2>
          <p className={styles.sectionDesc}>
            <code>ShopDirectory</code> and <code>ShopCard</code> as <code>/shops</code> renders
            them, with nine made-up shops instead of the seed&apos;s four. Below at full page width:
            every card state in one grid, the same list paged six at a time, and a filter that
            matches nothing.
          </p>
        </Container>
      </div>

      <div data-specimen="shops-grid">
        <ShopDirectory
          view={applyShopDirectoryQuery(SHOPS, ALL)}
          query={ALL}
          total={SHOPS.length}
          stocked={STOCKED}
          basePath="/dev/components"
          preloadFirst={false}
          headingLevel={3}
        />
      </div>

      <div data-specimen="shops-paged">
        <ShopDirectory
          view={applyShopDirectoryQuery(SHOPS, { ...ALL, page: 2 }, 6)}
          query={{ ...ALL, page: 2 }}
          total={SHOPS.length}
          stocked={STOCKED}
          basePath="/dev/components"
          preloadFirst={false}
          headingLevel={3}
        />
      </div>

      <div data-specimen="shops-empty">
        <ShopDirectory
          view={applyShopDirectoryQuery(noMatch, NO_MATCH)}
          query={NO_MATCH}
          total={noMatch.length}
          stocked={getDirectoryCategories(noMatch)}
          basePath="/dev/components"
          preloadFirst={false}
          headingLevel={3}
        />
      </div>
    </section>
  );
}
