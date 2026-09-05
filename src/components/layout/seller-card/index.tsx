'use client';

import React from 'react';
import Link from 'next/link';
import Avatar from '@/components/controls/avatar';
import Button from '@/components/controls/button';
import styles from './seller-card.module.scss';

/**
 * Entries may be nullish or `false` so callers can build the list inline
 * (`[isShop && 'Shop', rating && `${rating} stars`]`) without pre-filtering.
 */
type TextList = ReadonlyArray<string | false | null | undefined>;

export interface SellerCardProps {
  /** Seller's display name — a member's name or a shop's name. */
  name: string;
  /** Profile or shop URL. When set, the whole identity block becomes one link. */
  href?: string;
  /** Uploaded avatar. Falls back to the seller's initials when absent. */
  avatarUrl?: string;
  /** Draws the DS shop ring on the avatar. */
  isShop?: boolean;
  /** Stable seed for the initials color, so the fallback avatar does not change between pages. */
  colorSeed?: string;
  /**
   * Secondary line under the name, e.g. `['Shop', '4.9 stars', 'Ships in 24h']`.
   * Rendered comma-separated, as the DS writes it.
   */
  meta?: TextList;
  /**
   * Trust facts, e.g. `['Verified', '327 sales', '2 returns']`. Each entry must read on its own:
   * the dot beside it is a bullet, not a status light, and carries no meaning of its own.
   */
  trust?: TextList;
  /** Action button label. The button renders only when `onAction` is supplied. */
  actionLabel?: string;
  onAction?: (event: React.MouseEvent<HTMLButtonElement>) => void;
  actionLoading?: boolean;
  actionDisabled?: boolean;
  /**
   * Overrides the default `"<actionLabel> <name>"` accessible name on the action button.
   * WCAG 2.5.3 (Label in Name) requires the override to still contain `actionLabel` verbatim,
   * or voice control loses "click Message" — so extend the label, never replace it.
   */
  actionAriaLabel?: string;
  className?: string;
}

function clean(items: TextList | undefined): string[] {
  if (!items) return [];
  return items
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter((item) => item !== '');
}

/**
 * Seller Card — the trust summary for the seller behind a listing.
 *
 * Two rows, matching the DS: identity plus an action on the first, plain-language trust facts on
 * the second. Purely presentational — it takes display strings, never a member or shop record, so
 * it serves a member seller and a shop seller with the same props.
 */
export default function SellerCard({
  name,
  href,
  avatarUrl,
  isShop = false,
  colorSeed,
  meta,
  trust,
  actionLabel = 'Message',
  onAction,
  actionLoading = false,
  actionDisabled = false,
  actionAriaLabel,
  className,
}: SellerCardProps) {
  const metaLine = clean(meta).join(', ');
  const trustItems = clean(trust);

  // The avatar is decorative: the name sits immediately beside it, and when `href` is set both
  // live inside one link whose accessible name already reads the seller out.
  const identity = (
    <>
      <Avatar
        size="md"
        name={name}
        imageUrl={avatarUrl}
        isShop={isShop}
        colorSeed={colorSeed}
        decorative
      />
      <span className={styles.text}>
        <span className={styles.name}>{name}</span>
        {metaLine !== '' && <span className={styles.meta}>{metaLine}</span>}
      </span>
    </>
  );

  return (
    <div
      className={[styles.card, className].filter(Boolean).join(' ')}
      role="group"
      aria-label={`Seller ${name}`}
    >
      <div className={styles.row}>
        {href ? (
          <Link href={href} className={`${styles.identity} ${styles.identityLink}`}>
            {identity}
          </Link>
        ) : (
          <div className={styles.identity}>{identity}</div>
        )}

        {onAction && (
          <div className={styles.action}>
            <Button
              variant="ghost"
              size="sm"
              onClick={onAction}
              loading={actionLoading}
              disabled={actionDisabled}
              ariaLabel={actionAriaLabel ?? `${actionLabel} ${name}`}
            >
              {actionLabel}
            </Button>
          </div>
        )}
      </div>

      {trustItems.length > 0 && (
        <ul className={styles.trustRow} role="list" aria-label="Seller trust signals">
          {trustItems.map((item, index) => (
            <li key={`${index}-${item}`} className={styles.trustItem}>
              <span className={styles.dot} aria-hidden="true" />
              {item}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
