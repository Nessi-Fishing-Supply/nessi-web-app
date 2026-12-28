'use client';

import { Fragment, type ReactNode } from 'react';
import Pagination from '@/components/controls/pagination';
import ListingCard from '@/features/listings/components/listing-card';
import ListingSkeleton from '@/features/listings/components/listing-skeleton';
import type { ListingWithPhotos } from '@/features/listings/types/listing';
import styles from './filtered-results.module.scss';

interface ResultsGridProps {
  listings: ListingWithPhotos[];
  isLoading: boolean;
  hasMore: boolean;
  isLoadingMore: boolean;
  onLoadMore: () => void;
  total?: number;
  /** Rendered when there is nothing to show and nothing loading. */
  empty: ReactNode;
  /**
   * Preload the first card's photo: only where that card is the route's LCP element (search). A
   * category page's LCP is its hero, which already holds the route's one preload.
   */
  preloadFirst?: boolean;
  /**
   * "For you" order: how many listings at the head of the list fit the visitor's picks. The grid
   * draws one line where they end and everything else begins. Absent: no line.
   */
  picked?: number;
}

/**
 * Every surface that shows a grid of listings: the grid itself, its skeleton, its empty state and
 * its load-more.
 *
 * Extracted because search and category had each grown their own copy of the same four states, so
 * a copy change or a density fix had to be made twice and drifted the moment it wasn't. Watchlist
 * is the third consumer waiting (SP6).
 *
 * `compact` density is not configurable here: the card is sized for this grid's columns.
 *
 * The grid is this component's own (`.grid` in the results stylesheet), not the shared
 * `ListingGrid`: its column count follows whether the filter rail is open beside it, and it is
 * pulled out by the card's padding so the photographs line up with the toolbar and the rail.
 */
export default function ResultsGrid({
  listings,
  isLoading,
  hasMore,
  isLoadingMore,
  onLoadMore,
  total,
  empty,
  preloadFirst = false,
  picked,
}: ResultsGridProps) {
  if (isLoading) {
    return (
      <div className={styles.grid}>
        <ListingSkeleton count={8} />
      </div>
    );
  }

  if (listings.length === 0) {
    return <>{empty}</>;
  }

  return (
    <Pagination
      onLoadMore={onLoadMore}
      hasMore={hasMore}
      isLoading={isLoadingMore}
      total={total}
      loaded={listings.length}
      // Was "You've seen everything", inherited from the deleted InfiniteScroll. The voice guide
      // asks for a knowledgeable friend rather than a platform, and gives the reader somewhere to
      // go rather than a full stop.
      endMessage="That's everything for now. New gear lands most days."
      renderLoading={() => (
        <div className={styles.grid}>
          <ListingSkeleton count={4} />
        </div>
      )}
    >
      <div className={styles.grid}>
        {listings.map((listing, index) => (
          <Fragment key={listing.id}>
            {picked !== undefined && index === picked ? (
              <div className={styles.restDivider} role="separator" aria-label="Everything Else">
                <span>Everything Else</span>
              </div>
            ) : null}
            <ListingCard
              listing={listing}
              preload={preloadFirst && index === 0}
              layout="results"
              density="compact"
            />
          </Fragment>
        ))}
      </div>
    </Pagination>
  );
}
