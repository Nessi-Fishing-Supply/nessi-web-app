import Skeleton, {
  SkeletonCircle,
  SkeletonText,
  type SkeletonToken,
} from '@/components/indicators/skeleton';

import styles from './route-loading.module.scss';

/**
 * The pieces every route's loading state is built from, so they all read as one family: the
 * title's line box, a list row, a line of a list inside a card. Layout comes from the page's own
 * stylesheet wherever it has one; these only fill it.
 */

/** The page title's own line box with a bone in it, so what follows starts where it will. */
export function TitleBone({ width = 'dimension-2xs' }: { width?: SkeletonToken | `${number}%` }) {
  return (
    <span className={styles.title}>
      <Skeleton height="60%" width={width} radius="sm" />
    </span>
  );
}

/** A row as tall as a control, with bones the height of what sits in it (a chip, a button). */
export function ControlRow({
  children,
  ends = false,
}: {
  children: React.ReactNode;
  ends?: boolean;
}) {
  return <div className={ends ? `${styles.row} ${styles.rowEnds}` : styles.row}>{children}</div>;
}

/** One line of a list inside a card: a disc and two lines of text. */
export function ItemBones({ count }: { count: number }) {
  return Array.from({ length: count }, (_, i) => (
    <span key={i} className={styles.item}>
      <SkeletonCircle size="md" />
      <span className={`${styles.stack} ${styles.grow}`}>
        <SkeletonText width={i % 2 ? '45%' : '60%'} size="sm" />
        <SkeletonText width={i % 2 ? '70%' : '85%'} size="sm" />
      </span>
    </span>
  ));
}
