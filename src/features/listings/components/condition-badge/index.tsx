'use client';

import { useEffect, useId, useRef, useState } from 'react';

import { CONDITION_TIERS } from '@/features/listings/constants/condition';
import type { ListingCondition } from '@/features/listings/types/listing';

import styles from './condition-badge.module.scss';

/**
 * Tier to chip variant. The colors themselves live in the stylesheet, where every token name is
 * checked by stylelint at build time; this map only says which chip a tier wears.
 *
 * Typed as a total Record over the `listing_condition` enum, so adding a tier to the database
 * without designing its chip fails `pnpm typecheck` rather than rendering an unstyled badge.
 */
const TIER_VARIANT: Record<ListingCondition, string> = {
  new_with_tags: styles.newWithTags,
  new_without_tags: styles.newWithoutTags,
  like_new: styles.likeNew,
  good: styles.good,
  fair: styles.fair,
  poor: styles.poor,
};

interface ConditionBadgeProps {
  condition: ListingCondition;
  size?: 'sm' | 'md';
  /**
   * Renders the tier's short form — "Parts" rather than "Poor / For Parts". For the 3-up phone
   * grid, where the full label is wider than the photo well it sits in.
   *
   * The accessible name stays the FULL label either way: an abbreviation a sighted user reads in
   * context is not one a screen reader can unpack from "Parts".
   */
  abbreviated?: boolean;
}

export default function ConditionBadge({
  condition,
  size = 'sm',
  abbreviated = false,
}: ConditionBadgeProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [placement, setPlacement] = useState<'top' | 'bottom'>('top');
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const badgeRef = useRef<HTMLButtonElement>(null);
  const popoverId = useId();

  const tier = CONDITION_TIERS.find((t) => t.value === condition);

  useEffect(() => {
    if (!isOpen) return;

    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  function determinePlacement() {
    if (!badgeRef.current) return;
    const rect = badgeRef.current.getBoundingClientRect();
    setPlacement(rect.top < 120 ? 'bottom' : 'top');
  }

  function handleMouseEnter() {
    determinePlacement();
    setIsOpen(true);
  }

  function handleMouseLeave() {
    setIsOpen(false);
  }

  function handleClick() {
    determinePlacement();
    setIsOpen((prev) => !prev);
  }

  if (!tier) return null;

  return (
    <span ref={wrapperRef} className={styles.wrapper}>
      <button
        ref={badgeRef}
        type="button"
        className={`${styles.badge} ${styles[size]} ${TIER_VARIANT[tier.value]}`}
        aria-label={abbreviated ? tier.label : undefined}
        aria-describedby={isOpen ? popoverId : undefined}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onClick={handleClick}
      >
        {abbreviated ? tier.shortLabel : tier.label}
      </button>

      {isOpen && (
        <span id={popoverId} role="tooltip" className={`${styles.popover} ${styles[placement]}`}>
          <span className={styles.arrow} aria-hidden="true" />
          {tier.description}
        </span>
      )}
    </span>
  );
}
