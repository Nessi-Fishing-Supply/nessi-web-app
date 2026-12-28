import Skeleton, {
  SkeletonCircle,
  SkeletonGroup,
  SkeletonText,
} from '@/components/indicators/skeleton';
import Container from '@/components/layout/container';
import { TitleBone } from '@/features/shell/components/route-loading/parts';
import styles from '@/features/shell/components/route-loading/route-loading.module.scss';

// Not named `page`: the key checker would read the sheet's own file name (`cart-page.module`)
// as a `page.module` reference.
import line from '@/features/cart/components/cart-item-card/cart-item-card.module.scss';

import cart from './cart-page.module.scss';

/** One seller's part of the cart: who it is from, then a line (a photo's frame and its text). */
function SellerGroupBones({ lines }: { lines: number }) {
  return (
    <div className={cart.sellerGroup}>
      <div className={cart.sellerHeader}>
        <span className={styles.row}>
          <SkeletonCircle size="sm" />
          <SkeletonText width="thumb-2xl" />
        </span>
      </div>
      {Array.from({ length: lines }, (_, i) => (
        <span key={i} className={styles.item}>
          <span className={`${styles.frame} ${line.thumbnail}`} />
          <span className={`${styles.stack} ${styles.grow}`}>
            <SkeletonText width="70%" />
            <SkeletonText width="40%" size="sm" />
            <SkeletonText width="25%" />
          </span>
        </span>
      ))}
    </div>
  );
}

/**
 * The cart while it loads, in the cart page's own boxes: the title, each seller's card with its
 * lines, and the order summary's card in its column.
 */
export default function Loading() {
  return (
    <Container className={cart.page}>
      <SkeletonGroup label="Loading your cart">
        <div className={cart.pageTitle}>
          <TitleBone />
        </div>
        <div className={cart.layout}>
          <div className={cart.itemsColumn}>
            <SellerGroupBones lines={2} />
            <SellerGroupBones lines={1} />
          </div>
          <div className={cart.summaryColumn}>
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
