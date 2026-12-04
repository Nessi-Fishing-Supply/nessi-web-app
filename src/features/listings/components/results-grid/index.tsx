'use client';

import type { ReactNode } from 'react';
import Pagination from '@/components/controls/pagination';
import ListingCard from '@/features/listings/components/listing-card';
import ListingGrid from '@/features/listings/components/listing-grid';
import ListingSkeleton from '@/features/listings/components/listing-skeleton';
import type { ListingWithPhotos } from '@/features/listings/types/listing';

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
}

/**
 * Every surface that shows a grid of listings: the grid itself, its skeleton, its empty state and
 * its load-more.
 *
 * Extracted because search and category had each grown their own copy of the same four states, so
 * a copy change or a density fix had to be made twice and drifted the moment it wasn't. Watchlist
 * is the third consumer waiting (SP6).
 *
 * `compact` density is not configurable here. This grid is the design system's 3-up phone
 * schedule, and the compact card exists precisely because a full-size card does not fit it — a
 * caller that wants comfortable cards wants a different grid.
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
}: ResultsGridProps) {
  if (isLoading) {
    return (
      <ListingGrid>
        <ListingSkeleton count={8} />
      </ListingGrid>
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
        <ListingGrid>
          <ListingSkeleton count={4} />
        </ListingGrid>
      )}
    >
      <ListingGrid>
        {listings.map((listing, index) => (
          <ListingCard
            key={listing.id}
            listing={listing}
            preload={preloadFirst && index === 0}
            layout="results"
            density="compact"
          />
        ))}
      </ListingGrid>
    </Pagination>
  );
}
