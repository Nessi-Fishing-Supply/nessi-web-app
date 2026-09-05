import React from 'react';

import Pill from '@/components/indicators/pill';
import styles from './seller-line.module.scss';

/**
 * The minimum a seller line needs. Deliberately structural rather than a listing type: this is a
 * shared indicator, and `kind` is what the design system hangs its SHOP pill on. Modeling it as a
 * discriminator instead of a loose `isShop` boolean beside a name means a caller cannot pair a
 * member's name with a SHOP badge by forgetting a flag.
 *
 * `@/features/listings/types/listing`'s `ListingSeller` is assignable to this.
 */
export interface SellerLineIdentity {
  /** The name as it should read — a shop's name, or a member's formatted name. */
  name: string;
  kind: 'member' | 'shop';
}

interface SellerLineProps {
  /**
   * Who is selling. `undefined` (the query did not ask) and `null` (nobody answered) both render
   * nothing — see the note on the component below.
   */
  seller?: SellerLineIdentity | null;
  /**
   * `sm` (default) is the product card's line: the design system's 11px, with the SHOP pill shrunk
   * to its `pill-sm` geometry so it sits inside the line rather than setting the line's height.
   * `md` is the 12px form for a seller card or a strip, where the pill keeps its full size.
   */
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * "Osprey Tackle SHOP" — the one 11px line the design system's product card gives to who is
 * selling, replacing the location line we shipped before (owner decision, 2026-09-05).
 *
 * Two rules are load-bearing:
 *
 * 1. **No seller means no line.** Not "Unknown seller", not an empty row holding space. A listing
 *    reaches this state when the query did not join a seller, or when the member behind it has
 *    deleted their account — and in both cases a blank line is more honest than a placeholder. This
 *    follows `RatingDisplay`, which returns null rather than inventing an empty star row.
 *
 * 2. **The SHOP badge is the shared `Pill`, not a look-alike.** A hand-rolled badge here would be a
 *    second SHOP badge in the codebase that drifts from the first. The size difference the design
 *    system asks for at card scale is applied from this stylesheet through `Pill`'s `className`,
 *    so the pill's fill, radius, casing and contrast stay the shared component's business.
 */
export default function SellerLine({ seller, size = 'sm', className }: SellerLineProps) {
  const name = seller?.name?.trim();

  if (!seller || !name) return null;

  const isShop = seller.kind === 'shop';

  return (
    <span className={`${styles.root} ${styles[size]}${className ? ` ${className}` : ''}`}>
      <span className={styles.name}>
        {/* On a card the name sits alone under a price, so a screen reader would otherwise read it
            as a stray proper noun between two numbers. */}
        <span className="sr-only">Sold by </span>
        {name}
      </span>
      {isShop && (
        <Pill color="shop" className={styles.badge}>
          Shop
        </Pill>
      )}
    </span>
  );
}
