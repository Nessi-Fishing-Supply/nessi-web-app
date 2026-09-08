import { Suspense } from 'react';
import styles from './home.module.scss';

import FeaturedHero from '@/features/editorial/components/home/featured-hero';
import CategoryRow from '@/features/editorial/components/home/category-row';
import ListingsSection from '@/features/editorial/components/home/listings-section';
import ShopHighlightSection from '@/features/editorial/components/home/shop-highlight-section';
import MakerStorySection from '@/features/editorial/components/home/maker-story-section';
import StatsSection from '@/features/editorial/components/home/stats-section';
import Reveal from '@/components/layout/reveal';
import Skeleton from '@/components/indicators/skeleton';
import { RecentlyViewedStrip } from '@/features/recently-viewed';
import FollowedSellersStrip from '@/features/listings/components/followed-sellers-strip';

/**
 * The front door.
 *
 * A **server component**, which is the single biggest thing about this file. It used to be
 * `'use client'` fetching through `useListings()`, so the page's content waited on a client round
 * trip before anything but chrome existed. The editorial blocks are static per request, so they are
 * fetched on the server, in parallel, and shipped as HTML — only the genuinely interactive parts
 * stay client islands.
 *
 * Each below-fold block sits in its own `<Suspense>` boundary. That is what makes the streaming
 * real: the fold paints as soon as the featured listing resolves, and a slow query further down
 * arrives behind it instead of holding the whole page.
 *
 * Every block renders itself or nothing. There is no branch here that says "if the shop highlight
 * failed, do something else" — the sections answer that question themselves, so this file stays a
 * composition rather than a pile of conditionals.
 */
export default function Home() {
  return (
    <div className={styles.page}>
      <h1 className="sr-only">Nessi — buy and sell fishing gear</h1>

      {/* ── Above the fold: no reveal, no lazy loading ─────────────── */}
      <section className={styles.hero} aria-labelledby="home-featured">
        <h2 id="home-featured" className={styles.sectionTitle}>
          Featured gear
        </h2>
        <Suspense fallback={<Skeleton height="18rem" />}>
          <FeaturedHero />
        </Suspense>
      </section>

      <section aria-labelledby="home-categories">
        <h2 id="home-categories" className={styles.sectionTitle}>
          Browse by category
        </h2>
        <CategoryRow />
      </section>

      {/* ── Personalization: each renders nothing when empty ───────── */}
      <FollowedSellersStrip />
      <RecentlyViewedStrip />

      {/* ── The inventory ─────────────────────────────────────────── */}
      <section aria-labelledby="home-listings">
        <h2 id="home-listings" className={styles.sectionTitle}>
          Fresh listings
        </h2>
        <Suspense fallback={<Skeleton height="24rem" />}>
          <ListingsSection />
        </Suspense>
      </section>

      {/* ── Below the fold: streamed, then revealed ────────────────── */}
      <Suspense fallback={null}>
        <Reveal>
          <StatsSection />
        </Reveal>
      </Suspense>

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
    </div>
  );
}
