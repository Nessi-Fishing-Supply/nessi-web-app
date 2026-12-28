'use client';

import Skeleton, { SkeletonText } from '@/components/indicators/skeleton';
import ListingCard from '@/features/listings/components/listing-card';
import type { ListingWithPhotos } from '@/features/listings/types/listing';
import styles from './listing-scroll-strip.module.scss';

interface ListingScrollStripProps {
  title: string;
  listings: ListingWithPhotos[];
  ariaLabel: string;
  isLoading?: boolean;
  /**
   * For a strip placed inside a page that already has a `Container`. Drops the strip's own gutters
   * and column cap (they stacked on the Container's, inset 16px further than everything else), and
   * at lg lays the cards out as one row of whole cards instead of a scroller that clips the last.
   */
  contained?: boolean;
  /**
   * Every listing here is one seller's and the title already names them ("More from Osprey
   * Tackle"): the cards leave their seller line out.
   */
  hideSeller?: boolean;
}

export default function ListingScrollStrip({
  title,
  listings,
  ariaLabel,
  isLoading = false,
  contained = false,
  hideSeller = false,
}: ListingScrollStripProps) {
  if (!isLoading && listings.length === 0) {
    return null;
  }

  return (
    <section
      className={`${styles.section}${contained ? ` ${styles.contained}` : ''}`}
      role="region"
      aria-label={ariaLabel}
      aria-busy={isLoading}
    >
      <h2 className={styles.heading}>{title}</h2>
      {isLoading ? (
        <span className="sr-only" role="status">
          {`Loading ${title}`}
        </span>
      ) : null}
      <div className={styles.track}>
        {isLoading
          ? Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className={styles.skeletonItem} aria-hidden="true">
                <span className={styles.skeletonImage}>
                  <Skeleton height="100%" radius="lg" />
                </span>
                <div className={styles.skeletonContent}>
                  <SkeletonText />
                  <SkeletonText width="55%" />
                  <SkeletonText width="40%" size="sm" />
                </div>
              </div>
            ))
          : listings.map((listing) => (
              <div key={listing.id} className={styles.item}>
                {/* Never preloaded: a strip is never a route's LCP element. */}
                <ListingCard listing={listing} layout="strip" hideSeller={hideSeller} />
              </div>
            ))}
      </div>
    </section>
  );
}
