import Skeleton, { SkeletonGroup, SkeletonText } from '@/components/indicators/skeleton';
import ListingSkeleton from '@/features/listings/components/listing-skeleton';
import styles from './filtered-results.module.scss';

interface ResultsSkeletonProps {
  /** What is loading, for a screen reader. */
  label?: string;
}

/**
 * `FilteredResults` while its page streams: the toolbar (the Filters chip at its real height and
 * the count's place in it) and a grid of card bones, in the same stylesheet's boxes. The real grid
 * replaces it in place, so nothing below the fold moves when results arrive.
 */
export default function ResultsSkeleton({ label = 'Loading results' }: ResultsSkeletonProps) {
  return (
    <SkeletonGroup label={label} className={styles.root}>
      <div className={styles.toolbar}>
        <Skeleton height="touch" width="thumb-xl" radius="pill" />
        {/* The count and the sort, in the toolbar's own boxes: on a phone the sort shares the
            first line and the count takes the second, which is where the grid's top comes from. */}
        <div className={styles.toolbarMain}>
          <p className={styles.count}>
            <SkeletonText width="spacing-1000" size="sm" />
          </p>
          <div className={styles.sort}>
            <Skeleton height="touch" width="dimension-2xs" radius="pill" />
          </div>
        </div>
      </div>
      {/* The rail starts closed, so the bones are the full-width grid the page opens on. */}
      <div className={styles.layout}>
        <div className={styles.results}>
          <div className={styles.grid}>
            <ListingSkeleton count={10} />
          </div>
        </div>
      </div>
    </SkeletonGroup>
  );
}
