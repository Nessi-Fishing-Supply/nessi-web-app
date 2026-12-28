import { Suspense } from 'react';
import styles from './home.module.scss';

import FeaturedHero from '@/features/editorial/components/home/featured-hero';
import CategoryTilesSection from '@/features/editorial/components/home/category-tiles-section';
import ListingsSection from '@/features/editorial/components/home/listings-section';
import {
  CategoryTilesFallback,
  HeroFallback,
  ListingsSectionFallback,
} from '@/features/editorial/components/home/home-fallbacks';
import TrustStrip from '@/features/editorial/components/trust-strip';
import MerchandisedRows from '@/features/editorial/components/home/merchandised-rows';
import JustForYouSection from '@/features/personalization/components/just-for-you-section';
import ShopHighlightSection from '@/features/editorial/components/home/shop-highlight-section';
import MakerStorySection from '@/features/editorial/components/home/maker-story-section';
import { RecentlyViewedStrip } from '@/features/recently-viewed';
import FollowedSellersStrip from '@/features/listings/components/followed-sellers-strip';

/**
 * The front door.
 *
 * A **server component**. It used to be `'use client'` fetching through `useListings()`, so the
 * page's content waited on a client round trip before anything but chrome existed. The editorial
 * blocks are static per request, so they are fetched on the server, in parallel, and shipped as
 * HTML; only genuinely interactive parts stay client islands.
 *
 * The page language (test/home-wide-1800, second pass): **one opening, one column, two kinds of
 * section, one rhythm.**
 *
 * - **One opening.** The hero is a single full-width photograph with the listing set over it, the
 *   trust band sits flush under it, and the category row follows close behind: what is for sale,
 *   what this place is, and the ways in, on the first screen of a laptop. Nothing else on the
 *   page runs to the window edge.
 * - **One heading scale.** The hero's title is the only display type. Every section is named at
 *   the one section size; only the panels carry a small label saying what kind of block they are.
 * - **Nothing twice.** A listing appears once on the page where stock allows (the rows skip what
 *   "Just Listed" and earlier rows showed), and the featured shop is never the maker story's.
 * - **One column.** Everything below sits in a `Container` on the 1440px page (a 1360px column),
 *   the measure every route and the shell share (`--width-page-max`).
 * - **Two kinds of section.** A product section is the shared `SectionHeader` over product cards
 *   on the page ground: one grid ("Just Listed", four across) and rows of five. A panel is a
 *   rounded block with its own ground, and there are only three: "Just for You", the featured
 *   shop and the maker story. They are the punctuation between runs of products, so no panel
 *   sits next to another.
 * - **One rhythm.** `.page` sets the single gap between sections and the space before the footer.
 *   A section adds no outer vertical margin or padding of its own, and one that renders nothing
 *   leaves no gap, because it leaves no element.
 *
 * Each section renders its own `<section>`, column and heading, or nothing, so this file is the
 * order and little else. A block that waits on a query has its own `<Suspense>` boundary, so the
 * top paints as soon as it is ready and a slow query further down arrives behind it.
 */
export default function Home() {
  return (
    <div className={styles.page}>
      <h1 className="sr-only">Nessi — Buy and Sell Fishing Gear</h1>

      {/* The opening: hero and trust band as one stop, with no gap between them. Every fallback
          on this page is its section's own shape at its own size (`home-fallbacks.tsx`): a
          guessed height moved everything below it when the section arrived (audit P-8). */}
      <div>
        <Suspense fallback={<HeroFallback />}>
          <FeaturedHero />
        </Suspense>

        {/* What Nessi is and why to trust it, before anything asks for a decision. */}
        <TrustStrip />

        {/* A way in to browse: one compact row, close under the band so it is on the first
            screen of a laptop. */}
        <div className={styles.categories}>
          <Suspense fallback={<CategoryTilesFallback />}>
            <CategoryTilesSection />
          </Suspense>
        </div>
      </div>

      {/* Just listed: the newest inventory, and the page's one grid of cards. */}
      <Suspense fallback={<ListingsSectionFallback />}>
        <ListingsSection />
      </Suspense>

      {/* "Just for You". For a visitor who has told us how they fish it is a row of listings
          ranked for them; for everyone else it is the three questions that make that possible.
          The answer is a cookie read on the server, so the section arrives as HTML already in the
          right state. It carries its own Suspense boundary (the cookie picks the placeholder). */}
      <JustForYouSection />

      {/* Depth: price drops, most watched, under $50. Each row renders only when stock supports
          it, so a thin marketplace shows none of them. The component is rendered in three slots,
          between the panels; the slots share one fetch per request. */}
      <Suspense fallback={null}>
        <MerchandisedRows show={['price-drops']} />
      </Suspense>

      <Suspense fallback={null}>
        <ShopHighlightSection />
      </Suspense>

      <Suspense fallback={null}>
        <MerchandisedRows show={['most-watched', 'under-50']} />
      </Suspense>

      {/* The visitor's own strips; each renders nothing when empty, and the wrapper with them. */}
      <div className={styles.strips}>
        <FollowedSellersStrip />
        <RecentlyViewedStrip />
      </div>

      <Suspense fallback={null}>
        <MakerStorySection />
      </Suspense>

      {/* No sell band at the foot of the page: the site footer under it opens on "Got gear that
          deserves another season?", and two sell pitches a few hundred pixels apart read as a
          stutter. */}
    </div>
  );
}
