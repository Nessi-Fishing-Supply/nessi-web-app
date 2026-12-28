import { Suspense } from 'react';
import { SkeletonGroup, SkeletonText } from '@/components/indicators/skeleton';
import Container from '@/components/layout/container';
import Panel from '@/components/layout/panel';
import ListingCard from '@/features/listings/components/listing-card';
import JustForYou from '@/features/personalization/components/just-for-you';
import styles from '@/features/personalization/components/just-for-you/just-for-you.module.scss';
import { getJustForYou } from '@/features/personalization/services/just-for-you';
import { getViewerPreferences } from '@/features/personalization/services/viewer-preferences';
import { describeFeed } from '@/features/personalization/utils/summary';
import type { Preferences } from '@/features/personalization/types';

async function JustForYouContent({ preferences }: { preferences: Preferences | null }) {
  const { brands, stateCounts, prefill, feed } = await getJustForYou(preferences);
  const picks = feed?.picks ?? [];

  let summary = '';
  if (preferences) {
    summary = feed
      ? describeFeed(preferences, feed.matched, picks.length)
      : 'We could not load your picks just now. Refresh the page to try again.';
  }

  return (
    <JustForYou
      preferences={preferences}
      prefill={prefill}
      brands={brands}
      stateCounts={stateCounts}
      summary={summary}
    >
      {picks.map((listing) => (
        // Cells of the shelf's own grid. The card's root is `display: flex`, so the cell is what
        // the row hides and shows per breakpoint.
        <div key={listing.id} className={styles.cell}>
          <ListingCard listing={listing} layout="homeRow" density="compact" />
        </div>
      ))}
    </JustForYou>
  );
}

/**
 * Home's "Just for You" section: one row of listings ranked for this visitor, or, until they have
 * told us anything, the three-question picker that makes that possible.
 *
 * A Server Component, rendered per request like the rest of Home (the page already reads the
 * session cookie, so it was never statically cached). The preference cookie is read here, on the
 * server, which is why the section arrives as HTML in the right state: no fetch on mount, no
 * flash of the picker for someone who answered it last week. Personalized output therefore only
 * ever exists in a per-request response, never in a shared cache.
 *
 * It carries its own `<Suspense>`: reading the cookie costs nothing, so it happens first; only
 * the database reads wait behind the boundary, with the panel already in place. Nothing here is
 * preloaded. Home's one priority image is the hero.
 */
export default async function JustForYouSection() {
  const preferences = await getViewerPreferences();

  return (
    <Suspense
      fallback={
        <Container>
          {/* The band itself at about the section's height, with a few lines where its heading
              and lead will be. It was one gray slab the size of the panel. */}
          <Panel tone="band">
            <SkeletonGroup label="Loading your picks" className={styles.fallback}>
              <SkeletonText width="25%" size="sm" />
              <SkeletonText width="45%" size="lg" />
              <SkeletonText width="60%" />
            </SkeletonGroup>
          </Panel>
        </Container>
      }
    >
      <JustForYouContent preferences={preferences} />
    </Suspense>
  );
}
