import Skeleton, { SkeletonGroup, SkeletonText } from '@/components/indicators/skeleton';
import Container from '@/components/layout/container';
import page from '@/features/checkout/components/checkout-flow/checkout-flow.module.scss';
import { ControlRow, TitleBone } from '@/features/shell/components/route-loading/parts';
import styles from '@/features/shell/components/route-loading/route-loading.module.scss';

/**
 * Checkout while it loads, in the checkout flow's own boxes: the title row, the three steps, the
 * step's panels and the order summary's card in its column.
 */
export default function Loading() {
  return (
    <Container className={page.page}>
      <SkeletonGroup label="Loading checkout">
        <div className={page.header}>
          <TitleBone />
          <SkeletonText width="thumb-xl" size="sm" />
        </div>
        <div className={page.stepper}>
          <ControlRow ends>
            <Skeleton height="spacing-700" width="thumb-xl" radius="pill" />
            <Skeleton height="spacing-700" width="thumb-xl" radius="pill" />
            <Skeleton height="spacing-700" width="thumb-xl" radius="pill" />
          </ControlRow>
        </div>
        <div className={page.layout}>
          <div className={page.main}>
            {[0, 1].map((i) => (
              <span key={i} className={styles.card}>
                <SkeletonText width="40%" />
                <SkeletonText width="70%" size="sm" />
                <SkeletonText width="55%" size="sm" />
              </span>
            ))}
          </div>
          <div className={page.aside}>
            <span className={styles.card}>
              <SkeletonText width="50%" size="lg" />
              <SkeletonText />
              <SkeletonText width="80%" />
              <Skeleton height="button-lg" radius="pill" />
            </span>
          </div>
        </div>
      </SkeletonGroup>
    </Container>
  );
}
