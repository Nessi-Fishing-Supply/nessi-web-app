import { SkeletonGroup, SkeletonText } from '@/components/indicators/skeleton';
import Container from '@/components/layout/container';
import ListingGrid from '@/features/listings/components/listing-grid';
import ListingSkeleton from '@/features/listings/components/listing-skeleton';

import { TitleBone } from './parts';
import styles from './route-loading.module.scss';

interface ProfileLoadingProps {
  /** A shop opens on its banner; a member's profile opens on the person. */
  banner?: boolean;
  label: string;
}

/**
 * A shop or a member's profile while it loads: the banner's frame (a shop), who it is (a disc, the
 * name, a line), the facts bar and the first rows of what they sell.
 */
export default function ProfileLoading({ banner = false, label }: ProfileLoadingProps) {
  return (
    <Container>
      <SkeletonGroup
        label={label}
        className={banner ? `${styles.profile} ${styles.storefront}` : styles.profile}
      >
        {banner && <span className={`${styles.frame} ${styles.banner}`} />}
        <div className={styles.identity}>
          <span className={`${styles.frame} ${styles.avatar}`} />
          <span className={`${styles.stack} ${styles.grow}`}>
            <TitleBone width="50%" />
            <SkeletonText width="70%" />
            <SkeletonText width="40%" size="sm" />
          </span>
        </div>
        <div className={styles.facts}>
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={styles.stack}>
              <SkeletonText width="spacing-1000" size="lg" />
              <SkeletonText width="spacing-1000" size="sm" />
            </span>
          ))}
        </div>
        <SkeletonText width="dimension-2xs" size="lg" />
        <ListingGrid wide>
          <ListingSkeleton count={8} />
        </ListingGrid>
      </SkeletonGroup>
    </Container>
  );
}
