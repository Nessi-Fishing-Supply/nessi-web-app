'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { formatPrice } from '@/features/shared/utils/format';
import styles from './recently-sold-ticker.module.scss';

/**
 * Recently Sold Ticker — the DS's auto-scrolling proof feed
 * (docs/design/v1/components/extraction.md:401-404): a sand band with a pulsing green dot in
 * its header, showing one sale at a time and advancing every four seconds.
 *
 * The rotation is a real live region, so the whole ticker is `aria-live="polite"` and only
 * the active row is exposed. Every other row stays in the DOM but `aria-hidden`, which is
 * what keeps the announcement to one sale rather than the whole list.
 *
 * **The price is what the seller ASKED, not what the buyer paid**, and the row says so. Nessi
 * takes offers — the card itself reads "or best offer" — so an accepted offer can land under the
 * asking price, and the real figure lives on `orders`, which is private and stays that way. A
 * bare number under a heading reading "Recently Sold" is read as a sale price; this one is
 * labeled rather than left to be inferred.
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
  const [activeIndex, setActiveIndex] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (sales.length <= 1) return;
    intervalRef.current = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % sales.length);
    }, 4000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [sales.length]);

  return (
    <div
      className={`${styles.ticker}${className ? ` ${className}` : ''}`}
      aria-live="polite"
      aria-label="Recently sold items"
    >
      <div className={styles.header}>
        <span className={styles.headerLabel}>Recently Sold</span>
        <span className={styles.pulse} aria-hidden="true" />
      </div>
      <div className={styles.feed} aria-atomic="true">
        {sales.map((sale, index) => (
          <div
            key={index}
            className={`${styles.row} ${index === activeIndex ? styles.rowVisible : styles.rowHidden}`}
            aria-hidden={index !== activeIndex}
          >
            <div className={styles.thumbnail}>
              <Image
                src={sale.thumbnail}
                alt={sale.title}
                width={36}
                height={36}
                sizes="36px"
                style={{ objectFit: 'cover' }}
              />
            </div>
            <div className={styles.info}>
              <p className={styles.title}>{sale.title}</p>
              <p className={styles.time}>{sale.timeAgo}</p>
            </div>
            <span className={styles.price}>
              {formatPrice(sale.price)}
              <span className={styles.priceQualifier}>asked</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
