import { Suspense } from 'react';
import styles from './home.module.scss';

import Band from '@/components/layout/band';
import Container from '@/components/layout/container';
import Reveal from '@/components/layout/reveal';
import Skeleton from '@/components/indicators/skeleton';
import FeaturedHero from '@/features/editorial/components/home/featured-hero';
import CategoryRow from '@/features/editorial/components/home/category-row';
import ListingsSection from '@/features/editorial/components/home/listings-section';
import ShopHighlightSection from '@/features/editorial/components/home/shop-highlight-section';
import MakerStorySection from '@/features/editorial/components/home/maker-story-section';
import StatsSection from '@/features/editorial/components/home/stats-section';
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

      <Suspense fallback={<Skeleton height="26rem" />}>
        <FeaturedHero />
      </Suspense>

      <div className={styles.stripBand}>
        <Container>
          <span className={styles.eyebrow}>Shop by category</span>
          <CategoryRow />
        </Container>
      </div>

      {/* Personalization — each renders nothing when empty. */}
      <FollowedSellersStrip />
      <RecentlyViewedStrip />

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
          <Suspense fallback={<Skeleton height="24rem" />}>
            <ListingsSection />
          </Suspense>
        </Container>
      </Band>

      <Suspense fallback={null}>
        <Reveal>
          <ShopHighlightSection />
        </Reveal>
      </Suspense>

      <Suspense fallback={null}>
        <Reveal>
          <MakerStorySection />
        </Reveal>
      </Suspense>

      <Suspense fallback={null}>
        <Reveal>
          <StatsSection />
        </Reveal>
      </Suspense>

      <Container>
        <div className={styles.sellCta}>
          <h2 className={styles.sellTitle}>
            Got gear that&rsquo;s <span className={styles.sellTitleAccent}>earned its rest?</span>
          </h2>
          <p className={styles.sellBody}>
            List it in a few minutes. Nothing to pay until it sells.
          </p>
          <AppLink href="/sell" variant="primary">
            Start a listing
          </AppLink>
        </div>
      </Container>
    </div>
  );
}
