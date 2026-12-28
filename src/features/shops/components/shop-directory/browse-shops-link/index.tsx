import Link from 'next/link';
import { HiArrowRight, HiOutlineOfficeBuilding } from 'react-icons/hi';
import styles from './browse-shops-link.module.scss';

/**
 * Browse's way into the shops directory (`/shops`): one row under the "Shop by Category" tiles.
 *
 * A category tile is a photograph of a kind of gear, and a shop is not a kind of gear, so this
 * is a row of its own on the band ground and not an eleventh tile. It also stays on screen on a
 * phone, where a tile at the end of the rail would be six swipes away.
 *
 * The whole row is one link. No data: the directory says how many shops there are.
 */
export default function BrowseShopsLink() {
  return (
    <Link href="/shops" className={styles.link} data-browse-shops>
      <span className={styles.disc} aria-hidden="true">
        <HiOutlineOfficeBuilding />
      </span>
      <span className={styles.copy}>
        <span className={styles.title}>Shops on Nessi</span>
        <span className={styles.lead}>
          Independent tackle shops and makers, each with its own storefront.
        </span>
      </span>
      <span className={styles.action}>
        <span className={styles.actionLabel}>Browse Shops</span>
        <HiArrowRight aria-hidden="true" />
      </span>
    </Link>
  );
}
