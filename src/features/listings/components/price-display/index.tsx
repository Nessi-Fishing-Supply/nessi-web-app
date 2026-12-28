'use client';

import { HiHeart } from 'react-icons/hi';

import Pill from '@/components/indicators/pill';
import { formatPrice, formatCount } from '@/features/shared/utils/format';

import styles from './price-display.module.scss';

export type PriceDisplayVariant = 'standard' | 'below-avg' | 'price-drop';

/**
 * The design system states two price rules, not one
 * (docs/design/v1/components/extraction.md:188):
 * "Main listing price always `--c-text`. Card price always `--c-orange`."
 *
 * `detail` is the main listing price — near-black, large. `card` is the product-card price —
 * orange, 14px SemiBold, per the card anatomy at extraction.md:158.
 */
export type PriceDisplayContext = 'detail' | 'card';

interface PriceDisplayProps {
  /** Price in CENTS. */
  price: number;
  /** Previous price in CENTS. Only rendered by the `price-drop` variant. */
  originalPrice?: number;
  watcherCount?: number;
  belowAvgLabel?: string;
  variant?: PriceDisplayVariant;
  context?: PriceDisplayContext;
  className?: string;
}

export default function PriceDisplay({
  price,
  originalPrice,
  watcherCount,
  belowAvgLabel = 'below avg resale',
  variant = 'standard',
  context = 'detail',
  className,
}: PriceDisplayProps) {
  const dropPercent =
    variant === 'price-drop' && originalPrice && originalPrice > price
      ? Math.round(((originalPrice - price) / originalPrice) * 100)
      : null;

  // "or offer" is a property of the price itself, not of the standard variant: the DS treats
  // "below average" as a SIGNAL ADDED to the price, so a below-average listing still takes
  // offers. A price drop is the one case that replaces it, with the percentage badge.
  const showOrOffer = variant !== 'price-drop';

  const wrapperClass = [styles.wrapper, context === 'card' && styles.card, className]
    .filter(Boolean)
    .join(' ');

  const priceClass = [
    styles.price,
    context === 'card' && styles.priceCard,
    variant === 'price-drop' && styles.priceDrop,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={wrapperClass}>
      <div className={styles.priceRow}>
        {variant === 'price-drop' && originalPrice && (
          <span className={styles.originalPrice}>{formatPrice(originalPrice)}</span>
        )}
        <span className={priceClass}>{formatPrice(price)}</span>
        {variant === 'price-drop' && dropPercent !== null && (
          <span className={styles.dropBadge} role="img" aria-label={`${dropPercent}% price drop`}>
            -{dropPercent}%
          </span>
        )}
        {showOrOffer && <span className={styles.orOffer}>or offer</span>}
      </div>

      {variant === 'below-avg' && <span className={styles.belowAvg}>{belowAvgLabel}</span>}

      {watcherCount !== undefined && watcherCount > 0 && (
        <Pill color="secondary" className={styles.watchers}>
          <HiHeart className={styles.watcherIcon} aria-hidden="true" />
          {`${formatCount(watcherCount)} watching`}
        </Pill>
      )}
    </div>
  );
}
