'use client';

import type { ReactNode } from 'react';
import Photo from '@/components/media/photo';
import { listingThumbnail } from '@/features/listings/utils/listing-thumbnail';
import Link from 'next/link';
import { HiCurrencyDollar } from 'react-icons/hi';
import { formatPrice } from '@/features/shared/utils/format';
import styles from './price-drop-alert.module.scss';

/**
 * Price Drop Alert — the DS's two price-drop surfaces
 * (docs/design/v1/components/extraction.md:394-399).
 *
 * - `banner`: an in-app announcement. "Price dropped. Was $160 → now $140".
 * - `saved-row`: a row in the Saved tab — thumbnail, title, new price, struck-through old
 *   price and the -N% pill the DS hangs on this variant rather than on the banner.
 *
 * Two rulings are baked in here and should not be undone.
 *
 * VOICE. The DS's own string is "Price dropped!", and `docs/design/v1/voice-and-tone.md:77`
 * forbids exclamation marks outright. Where the design system contradicts the voice rules,
 * the rule wins: we ship "Price dropped."
 *
 * ARIA. Only the banner is a live region. The saved row is persistent list content, and the
 * `role="status"` it used to carry would have turned every row of a rendered Saved tab into
 * a live region and flooded a screen reader on load.
 */
interface PriceDropAlertProps {
  variant: 'banner' | 'saved-row';
  itemName: string;
  /** Cents. */
  oldPrice: number;
  /** Cents. */
  newPrice: number;
  thumbnail?: string;
  /**
   * Where the saved row goes when tapped. The row's whole purpose is tapping through to the
   * listing, so pass it on every real Saved tab; without it the row renders inert.
   */
  href?: string;
  className?: string;
}

function getDropPercent(oldPrice: number, newPrice: number): number {
  if (!Number.isFinite(oldPrice) || oldPrice <= 0) return 0;
  return Math.round(((oldPrice - newPrice) / oldPrice) * 100);
}

export default function PriceDropAlert({
  variant,
  itemName,
  oldPrice,
  newPrice,
  thumbnail,
  href,
  className,
}: PriceDropAlertProps) {
  const dropPercent = getDropPercent(oldPrice, newPrice);

  if (variant === 'banner') {
    return (
      <div
        className={`${styles.banner}${className ? ` ${className}` : ''}`}
        role="status"
        aria-live="polite"
      >
        <HiCurrencyDollar className={styles.bannerIcon} aria-hidden="true" />
        <p className={styles.bannerText}>
          <span className={styles.bannerTitle}>Price dropped.</span>
          {' Was '}
          <span className={styles.oldPriceBanner}>{formatPrice(oldPrice)}</span>
          {' → now '}
          <span className={styles.newPriceBanner}>{formatPrice(newPrice)}</span>
        </p>
      </div>
    );
  }

  const rowContent: ReactNode = (
    <>
      {thumbnail && (
        <div className={styles.thumbnail}>
          <Photo
            {...listingThumbnail(thumbnail)!}
            alt=""
            fill
            sizes="48px"
            style={{ objectFit: 'cover' }}
          />
        </div>
      )}
      <div className={styles.savedInfo}>
        <p className={styles.savedName}>{itemName}</p>
        <div className={styles.savedPrices}>
          <span className="sr-only">Now </span>
          <span className={styles.newPrice}>{formatPrice(newPrice)}</span>
          <span className="sr-only">, was </span>
          <span className={styles.oldPrice}>{formatPrice(oldPrice)}</span>
        </div>
      </div>
      <span className={styles.dropPill}>-{dropPercent}%</span>
    </>
  );

  const rowClass = `${styles.savedRow}${className ? ` ${className}` : ''}`;

  if (href) {
    return (
      <Link href={href} className={`${rowClass} ${styles.savedRowLink}`}>
        {rowContent}
      </Link>
    );
  }

  return <div className={rowClass}>{rowContent}</div>;
}
