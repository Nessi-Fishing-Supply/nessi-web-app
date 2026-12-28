import Skeleton, { SkeletonGroup, SkeletonText } from '@/components/indicators/skeleton';
import Container from '@/components/layout/container';
import gallery from '@/features/listings/components/photo-gallery/photo-gallery.module.scss';
import { ControlRow, TitleBone } from '@/features/shell/components/route-loading/parts';
import styles from '@/features/shell/components/route-loading/route-loading.module.scss';

import page from './listing-detail.module.scss';

/**
 * A listing while it loads, in the listing page's own boxes (its stylesheet and the gallery's):
 * the breadcrumb row, the photo well (the same sunken frame the photo fades into, with its
 * thumbnail rail at lg) and the details column: condition, title, price, the two actions and the
 * buyer protection panel.
 */
export default function Loading() {
  return (
    <Container className={page.page}>
      <SkeletonGroup label="Loading the listing">
        <div className={page.breadcrumbs}>
          <ControlRow>
            <SkeletonText width="dimension-2xs" size="sm" />
          </ControlRow>
        </div>
        <div className={page.layout}>
          <div className={page.galleryColumn}>
            <div className={gallery.root}>
              <span className={gallery.gallery} />
              <span className={gallery.rail}>
                <span className={gallery.thumb} />
                <span className={gallery.thumb} />
              </span>
            </div>
          </div>
          <div className={page.detailsColumn}>
            <div className={styles.stack}>
              <ControlRow>
                <Skeleton height="spacing-600" width="thumb-xl" radius="pill" />
              </ControlRow>
              <TitleBone width="70%" />
              <SkeletonText width="thumb-xl" size="lg" />
              <SkeletonText width="60%" size="sm" />
              <span className={styles.rule}>
                <SkeletonText width="45%" size="sm" />
              </span>
              <Skeleton height="button" radius="pill" />
              <Skeleton height="button" radius="pill" />
              <span className={styles.card}>
                <SkeletonText width="40%" />
                <SkeletonText size="sm" />
                <SkeletonText width="85%" size="sm" />
                <SkeletonText width="60%" size="sm" />
              </span>
            </div>
          </div>
        </div>
      </SkeletonGroup>
    </Container>
  );
}
