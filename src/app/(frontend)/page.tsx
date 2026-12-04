import { Suspense } from 'react';
import styles from './home.module.scss';

import Band from '@/components/layout/band';
import Container from '@/components/layout/container';
import Skeleton from '@/components/indicators/skeleton';
import FeaturedHero from '@/features/editorial/components/home/featured-hero';
import CategoryTilesSection from '@/features/editorial/components/home/category-tiles-section';
import ListingsSection from '@/features/editorial/components/home/listings-section';
import TrustStrip from '@/features/editorial/components/trust-strip';
import MerchandisedRows from '@/features/editorial/components/home/merchandised-rows';
import RecentSalesSection from '@/features/editorial/components/home/recent-sales-section';
import ShopHighlightSection from '@/features/editorial/components/home/shop-highlight-section';
import MakerStorySection from '@/features/editorial/components/home/maker-story-section';
import { RecentlyViewedStrip } from '@/features/recently-viewed';
import FollowedSellersStrip from '@/features/listings/components/followed-sellers-strip';
import AppLink from '@/components/controls/app-link';

/**
 * The front door.
 *
 * A **server component**. It used to be `'use client'` fetching through `useListings()`, so the
 * page's content waited on a client round trip before anything but chrome existed. The editorial
 * blocks are static per request, so they are fetched on the server, in parallel, and shipped as
 * HTML; only genuinely interactive parts stay client islands.
 *
 * The layout rule that runs through the whole file: **bands are full-bleed, their contents sit in
 * a `Container`.** That is what lets the hero photograph and the forest shop band run edge to edge
 * while every column of text and cards stays on one shared 1200px measure. `AppShell`'s `<main>`
 * is deliberately uncapped so this is possible.
 *
 * Each below-fold block sits in its own `<Suspense>` boundary, so the fold paints as soon as the
 * featured listing resolves and a slow query further down arrives behind it. Every block renders
 * itself or nothing — the sections answer that question, so this file stays a composition rather
 * than a pile of conditionals.
 */
export default function Home() {
  return (
    <div className={styles.page}>
      <h1 className="sr-only">Nessi — buy and sell fishing gear</h1>

      {/* The hero's own height token, which grows from 26rem to 32rem at md: a fixed 26rem
          fallback moved everything below it 96px on desktop when the hero arrived (audit P-8). */}
      <Suspense fallback={<Skeleton height="var(--height-hero)" />}>
        <FeaturedHero />
      </Suspense>

      {/* What Nessi is and why to trust it, before anything asks for a decision. */}
      <TrustStrip />

      {/* One strip, straight off the hero: gear moves here. It says that before the grid asks
          anyone to browse, and it renders nothing when there is nothing to say. */}
      <Suspense fallback={null}>
        <RecentSalesSection />
      </Suspense>

      {/* The inventory first: it is what most people came for, and putting a browse rail above it
          asks someone to choose a category before they have seen anything for sale. */}
      <Band as="section" aria-labelledby="home-listings">
        <Container>
          <div className={styles.sectionHead}>
            <div>
              <span className={styles.eyebrow}>Fresh off the water</span>
              <h2 id="home-listings" className={styles.sectionTitle}>
                Just listed
              </h2>
            </div>
            <AppLink href="/search" className={styles.sectionLink}>
              See all
            </AppLink>
          </div>
          <Suspense fallback={<Skeleton height="dimension-2xl" />}>
            <ListingsSection />
          </Suspense>
        </Container>
      </Band>

      {/* Depth: price drops, most watched, under $50. Each row renders only when stock supports it,
          so a thin marketplace shows none of them. */}
      <Suspense fallback={null}>
        <MerchandisedRows />
      </Suspense>

      {/* Personalization — each renders nothing when empty. */}
      <FollowedSellersStrip />
      <RecentlyViewedStrip />

      <Suspense fallback={null}>
        <ShopHighlightSection />
      </Suspense>

      <Suspense fallback={null}>
        <MakerStorySection />
      </Suspense>

      {/* Last of the browse surfaces on purpose. It and the recently-viewed strip are both
          horizontal rows of photo tiles, so side by side they read as the same component twice;
          the listings grid and the shop feature between them break that up. */}
      <div className={styles.stripBand}>
        <Container as="section" aria-labelledby="home-categories">
          <div className={styles.sectionHead}>
            <h2 id="home-categories" className={styles.railTitle}>
              Shop by category
            </h2>
          </div>
          <Suspense fallback={<Skeleton height="spacing-1200" />}>
            <CategoryTilesSection />
          </Suspense>
        </Container>
      </div>

      {/* Home's own sell CTA was here — "Got gear that's earned its rest?" — and the site footer
          that landed underneath it opens on "Got gear that deserves another season?". Two sell
          pitches in the same serif voice, a few hundred pixels apart, read as a stutter rather
          than as two chances. The footer's is on every page, so this one goes. */}
    </div>
  );
}
