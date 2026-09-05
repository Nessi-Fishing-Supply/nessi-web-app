'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { HiHeart, HiOutlineHeart, HiEye } from 'react-icons/hi';
import { formatPrice } from '@/features/shared/utils/format';
import styles from './featured-listing-card.module.scss';

/**
 * Featured Listing Card — the DS's 16:9 hero card
 * (docs/design/v1/components/extraction.md:376-380).
 *
 * Photo under a bottom-weighted gradient, Featured chip and condition pill top-left, frosted
 * watch button top-right, and a bottom stack of seller line, title, price and watcher count.
 *
 * The title carries the link and a stretched `::after` makes the whole card tappable. The
 * card used to be one big `<a>` with the watch `<button>` inside it — a control nested in a
 * link, which is invalid and leaves assistive tech to guess what it is activating. The watch
 * button now sits above the stretched hit area on its own.
 */
interface FeaturedListingCardProps {
  title: string;
  /** Cents. */
  price: number;
  sellerName: string;
  image: string;
  conditionLabel: string;
  /** Reserved for a per-tier pill treatment; ignored when no matching class exists. */
  conditionVariant: string;
  watcherCount?: number;
  isFeatured?: boolean;
  isWatched?: boolean;
  onWatch?: () => void;
  href: string;
  className?: string;
}

export default function FeaturedListingCard({
  title,
  price,
  sellerName,
  image,
  conditionLabel,
  conditionVariant,
  watcherCount,
  isFeatured = false,
  isWatched = false,
  onWatch,
  href,
  className,
}: FeaturedListingCardProps) {
  const [watched, setWatched] = useState(isWatched);

  function handleWatch() {
    setWatched((prev) => !prev);
    onWatch?.();
  }

  const conditionVariantClass = styles[`condition${conditionVariant}`];

  return (
    <div className={`${styles.card}${className ? ` ${className}` : ''}`}>
      <div className={styles.imageWrap}>
        <Image
          src={image}
          alt=""
          fill
          sizes="(max-width: 480px) 100vw, (max-width: 768px) 80vw, 600px"
          style={{ objectFit: 'cover' }}
          priority
        />
        <div className={styles.overlay} aria-hidden="true" />
        <div className={styles.topLeft}>
          {isFeatured && <span className={styles.featuredBadge}>Featured</span>}
          <span
            className={
              conditionVariantClass
                ? `${styles.conditionPill} ${conditionVariantClass}`
                : styles.conditionPill
            }
          >
            {conditionLabel}
          </span>
        </div>
        {onWatch && (
          <button
            type="button"
            className={styles.watchBtn}
            onClick={handleWatch}
            aria-label={watched ? 'Remove from watchlist' : 'Add to watchlist'}
            aria-pressed={watched}
          >
            {watched ? (
              <HiHeart className={styles.heartFilled} aria-hidden="true" />
            ) : (
              <HiOutlineHeart aria-hidden="true" />
            )}
          </button>
        )}
        <div className={styles.bottomOverlay}>
          <p className={styles.sellerLine}>{sellerName}</p>
          <p className={styles.title}>
            <Link href={href} className={styles.titleLink}>
              {title}
            </Link>
          </p>
          <div className={styles.priceRow}>
            <span className={styles.price}>{formatPrice(price)}</span>
            <span className={styles.orOffer}>or offer</span>
            {watcherCount !== undefined && watcherCount > 0 && (
              <span className={styles.watchers}>
                <HiEye aria-hidden="true" />
                {watcherCount} watching
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
