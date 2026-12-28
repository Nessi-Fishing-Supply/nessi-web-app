import Skeleton, {
  SkeletonCircle,
  SkeletonGroup,
  SkeletonText,
} from '@/components/indicators/skeleton';
import { HUB_ACTIVITY_LIMIT } from '@/features/dashboard/constants';

import styles from './hub-skeleton.module.scss';

export type HubSkeletonVariant = 'buyer' | 'seller' | 'shop';

interface HubSkeletonProps {
  /**
   * Which hub is loading, so the bones are the sections that will arrive (audit P-4): a member
   * who never sold (buying only, the Start selling card beside Activity), a seller (selling
   * tiles and actions above buying) or a shop (performance tiles, then quick actions).
   */
  variant?: HubSkeletonVariant;
  /** Shop only: how many quick actions the role will see (defaults to four). */
  shopActions?: number;
  /** Shop only: the role sees sales, so a second row of four tiles comes. */
  shopSales?: boolean;
}

/**
 * Quick actions: the same grid as `HubQuickActions`, each action its own white card (the tile's
 * shell) with its label and its line, the height of the card that arrives. They were solid blocks,
 * the heaviest thing on the screen for what become the lightest cards on it.
 */
function ActionBones({ count }: { count: number }) {
  return (
    <div className={styles.actions}>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className={styles.tile}>
          <SkeletonText width="45%" />
          <SkeletonText size="sm" width="30%" />
        </span>
      ))}
    </div>
  );
}

/** KPI tiles: the same 2-up / 4-up grid as `HubKpiGrid`, each bone a tile's label and figure. */
function TileBones() {
  return (
    <div className={styles.grid}>
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className={styles.tile}>
          <SkeletonText size="sm" width="60%" />
          <SkeletonText size="lg" width="40%" />
        </span>
      ))}
    </div>
  );
}

/**
 * The hub while its summary lands, in the hub's own geometry: the header, then at `lg` the same
 * two columns as `AccountHub`, with the sections and action counts of the hub that is coming.
 * The hub replaces it once, so nothing below the header moves when it arrives.
 */
export default function HubSkeleton({
  variant = 'buyer',
  shopActions = 4,
  shopSales = false,
}: HubSkeletonProps) {
  return (
    <SkeletonGroup label="Loading your dashboard" className={styles.root}>
      <div className={styles.headerRow}>
        <SkeletonCircle size="lg" />
        <span className={styles.lines}>
          <SkeletonText size="lg" width="60%" />
          <Skeleton height="touch" width="thumb-2xl" radius="sm" />
        </span>
      </div>
      <div className={styles.columns}>
        <div className={styles.column}>
          {variant === 'shop' ? (
            <>
              <div className={styles.section}>
                <SkeletonText size="sm" width="30%" />
                {shopSales && <TileBones />}
                <TileBones />
              </div>
              <div className={styles.section}>
                <SkeletonText size="sm" width="30%" />
                <ActionBones count={shopActions} />
              </div>
            </>
          ) : (
            <>
              {variant === 'seller' && (
                <div className={styles.section}>
                  <SkeletonText size="sm" width="30%" />
                  <TileBones />
                  <ActionBones count={3} />
                </div>
              )}
              <div className={styles.section}>
                <SkeletonText size="sm" width="30%" />
                <ActionBones count={6} />
              </div>
            </>
          )}
        </div>
        <div className={styles.column}>
          <div className={styles.section}>
            <SkeletonText size="sm" width="30%" />
            <div className={styles.activity}>
              {Array.from({ length: HUB_ACTIVITY_LIMIT }, (_, i) => (
                <span key={i} className={styles.activityRow}>
                  <SkeletonCircle size="md" />
                  <span className={styles.lines}>
                    <SkeletonText size="md" width="70%" />
                    <SkeletonText size="sm" width="45%" />
                  </span>
                </span>
              ))}
            </div>
          </div>
          {variant === 'buyer' && <Skeleton height="var(--spacing-1200)" radius="lg" />}
        </div>
      </div>
    </SkeletonGroup>
  );
}
