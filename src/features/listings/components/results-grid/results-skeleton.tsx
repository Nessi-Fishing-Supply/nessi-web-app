import Skeleton, { SkeletonGroup } from '@/components/indicators/skeleton';
import ListingGrid from '@/features/listings/components/listing-grid';
import ListingSkeleton from '@/features/listings/components/listing-skeleton';
import styles from './filtered-results.module.scss';

interface ResultsSkeletonProps {
  /** What is loading, for a screen reader. */
  label?: string;
}

/**
 * `FilteredResults` while its page streams: the toolbar row (the Filters chip at its real height),
 * the count line and a grid of card bones, in the same stylesheet's boxes. The real grid replaces
 * it in place, so nothing below the fold moves when results arrive.
 */
export default function ResultsSkeleton({ label = 'Loading results' }: ResultsSkeletonProps) {
  return (
    <SkeletonGroup label={label} className={styles.root}>
      <div className={styles.toolbar}>
        <Skeleton height="touch" width="thumb-xl" radius="pill" />
      </div>
      <p className={styles.count} />
      <ListingGrid>
        <ListingSkeleton count={8} />
      </ListingGrid>
    </SkeletonGroup>
  );
}
