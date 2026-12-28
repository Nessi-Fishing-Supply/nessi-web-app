import Skeleton, { SkeletonGroup, SkeletonText } from '@/components/indicators/skeleton';
import Container from '@/components/layout/container';

import directory from '@/features/shops/components/shop-directory/shop-directory.module.scss';

import { ControlRow, TitleBone } from './parts';
import styles from './route-loading.module.scss';

/**
 * A page that opens on a full-bleed hero with white type (the sell page, how buying works): the
 * hero's green plate at its height, then the first section's heading and its steps: three across
 * by default, or the page's own count on the page's own grid (buying has five in a row from xl).
 */
export default function HeroLoading({
  steps = 3,
  gridClassName = styles.columns,
}: {
  steps?: number;
  gridClassName?: string;
}) {
  return (
    <SkeletonGroup label="Loading">
      <div className={styles.plate} />
      <Container className={styles.section}>
        <SkeletonText width="dimension-2xs" size="lg" />
        <div className={gridClassName}>
          {Array.from({ length: steps }, (_, i) => (
            <span key={i} className={styles.stack}>
              <SkeletonText width="50%" />
              <SkeletonText size="sm" />
              <SkeletonText width="80%" size="sm" />
            </span>
          ))}
        </div>
      </Container>
    </SkeletonGroup>
  );
}

/**
 * The shop directory: its tinted header band (an eyebrow, the title, two lines), the count and
 * sort row, then shop cards on the directory's own grid, each a cover's frame, a name and two
 * lines.
 */
export function DirectoryLoading() {
  return (
    <SkeletonGroup label="Loading shops">
      <div className={styles.band}>
        <Container className={styles.bandInner}>
          <span className={`${styles.stack} ${styles.grow}`}>
            <SkeletonText width="spacing-1000" size="sm" />
            <TitleBone width="dimension-lg" />
            <span className={styles.lines}>
              <SkeletonText width="90%" />
              <SkeletonText width="60%" />
            </span>
          </span>
          <ControlRow>
            {[0, 1, 2].map((i) => (
              <span key={i} className={styles.stack}>
                <SkeletonText width="spacing-1000" size="lg" />
                <SkeletonText width="spacing-1000" size="sm" />
              </span>
            ))}
          </ControlRow>
        </Container>
      </div>
      <Container className={styles.directory}>
        <ControlRow ends>
          <SkeletonText width="spacing-1000" size="sm" />
          <Skeleton height="touch" width="dimension-2xs" />
        </ControlRow>
        <div className={directory.grid}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <span key={i} className={styles.card}>
              <span className={`${styles.frame} ${styles.cover}`} />
              <SkeletonText width="60%" size="lg" />
              <SkeletonText size="sm" />
              <SkeletonText width="70%" size="sm" />
              <SkeletonText width="50%" size="sm" />
            </span>
          ))}
        </div>
      </Container>
    </SkeletonGroup>
  );
}
