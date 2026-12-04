'use client';

import Photo from '@/components/media/photo';
import { HiStar } from 'react-icons/hi';
import Avatar from '@/components/controls/avatar';
import Button from '@/components/controls/button';
import { countLabel, formatPrice } from '@/features/shared/utils/format';
import styles from './shop-highlight.module.scss';

/**
 * Shop Highlight — a shop hero card: photo, identity, pull quote, tags, a three-up preview
 * grid and a stats-plus-CTA footer.
 *
 * The rating star is --color-accent-700, not the DS's accent-500. A star that carries the
 * rating is a meaning-bearing graphical object under WCAG 1.4.11, so it needs 3:1 and
 * accent-500 measures 2.61:1 on this surface. accent-700 clears it at 4.05:1. That follows
 * the precedent already documented in `rating-display.module.scss`.
 *
 * The SHOP badge follows the tinted-chip idiom the owner approved for ConditionBadge: white
 * on an accent-500 fill measured 3.03:1, and 10px uppercase is normal text.
 */

/** Preview tile widths by how many tiles share the row (the card spans the page column). */
const PREVIEW_SIZES: Record<number, string> = {
  1: '(max-width: 1199px) 100vw, 1120px',
  2: '(max-width: 767px) 45vw, 550px',
  3: '(max-width: 767px) 30vw, 370px',
};

interface ShopHighlightProps {
  shopName: string;
  location: string;
  avatarUrl?: string;
  heroImage: string;
  quote: string;
  identityTags: string[];
  previewItems: { image: string; price: number }[];
  rating: number;
  salesCount: number;
  shopUrl: string;
  className?: string;
}

export default function ShopHighlight({
  shopName,
  location,
  avatarUrl,
  heroImage,
  quote,
  identityTags,
  previewItems,
  rating,
  salesCount,
  shopUrl,
  className,
}: ShopHighlightProps) {
  return (
    <article className={`${styles.card}${className ? ` ${className}` : ''}`}>
      <div className={styles.hero}>
        {/* Lazy, never preloaded: this block sits thousands of pixels down Home. */}
        <Photo
          src={heroImage}
          alt={`${shopName} shop`}
          fill
          sizes="(max-width: 1199px) 100vw, 1120px"
          style={{ objectFit: 'cover' }}
        />
        <div className={styles.heroOverlay} aria-hidden="true" />
        <span className={styles.shopBadge}>Shop</span>
        <div className={styles.heroIdentity}>
          <div className={styles.avatar}>
            {/* The photo is named for the shop, as it always was; the initials stand in for a
                name printed beside them, so they stay out of the accessibility tree. */}
            <Avatar size="md" name={shopName} imageUrl={avatarUrl} decorative={!avatarUrl} />
          </div>
          <div className={styles.heroMeta}>
            <p className={styles.heroName}>{shopName}</p>
            <p className={styles.heroLocation}>{location}</p>
          </div>
        </div>
      </div>
      <div className={styles.body}>
        <blockquote className={styles.quote}>{quote}</blockquote>
        {identityTags.length > 0 && (
          <div className={styles.tags} aria-label="Fishing identity">
            {identityTags.map((tag) => (
              <span key={tag} className={styles.tag}>
                {tag}
              </span>
            ))}
          </div>
        )}
        {previewItems.length > 0 && (
          <div className={styles.previewGrid} data-count={Math.min(previewItems.length, 3)}>
            {previewItems.slice(0, 3).map((item, index) => (
              <div key={index} className={styles.previewItem}>
                {/* Full image, not the 512px thumbnail: from md a tile is ~350px wide at 16:9,
                    past what a 512px square crop holds at DPR 2. */}
                <Photo
                  src={item.image}
                  alt=""
                  fill
                  sizes={PREVIEW_SIZES[Math.min(previewItems.length, 3)] ?? PREVIEW_SIZES[3]}
                  style={{ objectFit: 'cover' }}
                />
                <span className={styles.previewPrice}>{formatPrice(item.price)}</span>
              </div>
            ))}
          </div>
        )}
        <div className={styles.footer}>
          <div className={styles.stats}>
            <span className={styles.rating}>
              <HiStar className={styles.starIcon} aria-hidden="true" />
              {rating.toFixed(1)}
            </span>
            <span className={styles.sales}>{countLabel(salesCount, 'sale')}</span>
          </div>
          <Button href={shopUrl} variant="primary" size="sm">
            Visit shop
          </Button>
        </div>
      </div>
    </article>
  );
}
