'use client';

import { useWatchlist } from '@/features/watchlist/hooks/use-watchlist';
import ListingCard from '@/features/listings/components/listing-card';
import ListingGrid from '@/features/listings/components/listing-grid';
import ListingSkeleton from '@/features/listings/components/listing-skeleton';
import EmptyState from '@/components/layout/empty-state';
import { SavedDoodle } from '@/components/media/doodle/saved';
import ErrorState from '@/components/indicators/error-state';
import styles from './watchlist-page.module.scss';

export default function WatchlistPage() {
  const { data: listings, isLoading, isError, refetch } = useWatchlist();

  if (isLoading) {
    return (
      <div className={styles.page}>
        <h1 className={styles.heading}>Saved</h1>
        <ListingGrid>
          <ListingSkeleton count={8} />
        </ListingGrid>
        <span className="sr-only" role="status" aria-live="polite">
          Loading your saved gear
        </span>
      </div>
    );
  }

  if (isError) {
    return (
      <div className={styles.page}>
        <h1 className={styles.heading}>Saved</h1>
        <ErrorState
          variant="banner"
          message="Couldn’t load your saved gear"
          action={{ label: 'Try Again', onClick: () => refetch() }}
        />
      </div>
    );
  }

  if (!listings || listings.length === 0) {
    return (
      <div className={styles.page}>
        <h1 className={styles.heading}>Saved</h1>
        <EmptyState
          icon={<SavedDoodle />}
          message="Nothing Saved Yet"
          description="Tap the heart on any listing. You’ll know the moment the price drops."
          ctaLabel="Browse Gear"
          ctaHref="/search"
        />
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <h1 className={styles.heading}>Saved</h1>
      <ListingGrid>
        {listings.map((listing, index) => {
          const isSold = listing.status === 'sold';
          return (
            <div key={listing.id} className={styles.cardWrapper}>
              <ListingCard listing={listing} preload={index === 0} density="compact" />
              {isSold && (
                <div className={styles.soldOverlay} aria-label="Sold">
                  <span className={styles.soldLabel}>Sold</span>
                </div>
              )}
            </div>
          );
        })}
      </ListingGrid>
    </div>
  );
}
