import Photo from '@/components/media/photo';
import { listingThumbnail } from '@/features/listings/utils/listing-thumbnail';
import { formatPrice } from '@/features/shared/utils/format';
import styles from './recently-sold-ticker.module.scss';

/**
 * Recently sold — a sand band with a pulsing green dot in its header (DS,
 * docs/design/v1/components/extraction.md:401-404), and the recent sales laid side by side.
 *
 * It used to show one sale at a time and rotate every four seconds. That left a one-row strip
 * mostly empty at desktop width, hid all but one sale from anyone not watching it, and put a live
 * region on a timer. The sales are now all there at once: a swipeable row on a phone, a row that
 * fills the measure from md up, whatever the count.
 *
 * **The price is what the seller asked, not what the buyer paid.** Nessi takes offers, so an
 * accepted offer can land under the asking price, and the real figure lives on `orders`, which is
 * private. The row therefore shows the price plainly, with no label that claims either ("asked"
 * read as a defect; "sold for" would be untrue).
 */

interface SaleItem {
  title: string;
  /** Cents, and the ASKING price — see the note above. Never the amount the buyer paid. */
  price: number;
  thumbnail: string;
  timeAgo: string;
}

interface RecentlySoldTickerProps {
  sales: SaleItem[];
  className?: string;
}

export default function RecentlySoldTicker({ sales, className }: RecentlySoldTickerProps) {
  return (
    <section
      className={`${styles.ticker}${className ? ` ${className}` : ''}`}
      aria-label="Recently sold"
    >
      <div className={styles.header}>
        <span className={styles.headerLabel}>Recently sold</span>
        <span className={styles.pulse} aria-hidden="true" />
      </div>
      {/* Focusable: below md the rows scroll sideways and hold nothing a keyboard can reach, so
          the list itself takes focus and the arrow keys scroll it (audit A-M7). */}
      <ul
        className={styles.feed}
        aria-label="Recently sold gear"
        data-count={Math.min(sales.length, 3)}
        tabIndex={0}
      >
        {sales.map((sale, index) => (
          <li key={index} className={styles.row}>
            <div className={styles.thumbnail}>
              <Photo
                {...listingThumbnail(sale.thumbnail)!}
                alt=""
                fill
                sizes="48px"
                style={{ objectFit: 'cover' }}
              />
            </div>
            <div className={styles.info}>
              <p className={styles.title}>{sale.title}</p>
              <p className={styles.time}>{sale.timeAgo}</p>
            </div>
            <span className={styles.price}>{formatPrice(sale.price)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
