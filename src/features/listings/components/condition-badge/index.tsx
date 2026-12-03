'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';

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
}

/**
 * Always the tier's short form, so one condition reads one way on every surface. The accessible
 * name is the long label: "For Parts" is what a sighted user reads in context, "Poor / For Parts"
 * is what a screen reader needs.
 */
export default function ConditionBadge({ condition, size = 'sm' }: ConditionBadgeProps) {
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

  // WCAG 1.4.13: content shown on hover must be hoverable and dismissible. The pointer handlers sit
  // on the wrapper, which contains the popover, and closing waits a beat so the pointer can cross
  // the gap between the badge and the panel (audit A-M6).
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const popoverRef = useRef<HTMLSpanElement>(null);

  function cancelClose() {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = null;
  }

  useEffect(() => cancelClose, []);

  function handleMouseEnter() {
    cancelClose();
    if (!isOpen) determinePlacement();
    setIsOpen(true);
  }

  function handleMouseLeave() {
    cancelClose();
    closeTimer.current = setTimeout(() => setIsOpen(false), 200);
  }

  function handleClick() {
    cancelClose();
    determinePlacement();
    setIsOpen((prev) => !prev);
  }

  function handleKeyDown(event: React.KeyboardEvent) {
    if (event.key !== 'Escape' || !isOpen) return;
    // Handled here so an enclosing dialog does not close too.
    event.stopPropagation();
    cancelClose();
    setIsOpen(false);
    badgeRef.current?.focus();
  }

  // Keep the panel inside the viewport: on a phone a badge near the left edge used to push half
  // the description off-screen (1.4.10). Measured centered, then nudged by the overflow; written
  // straight to the panel's style, since it is layout, not state.
  useLayoutEffect(() => {
    const panel = popoverRef.current;
    if (!isOpen || !panel) return;
    panel.style.setProperty('--popover-shift', '0px');
    const rect = panel.getBoundingClientRect();
    const margin = 8;
    let shift = 0;
    if (rect.left < margin) shift = margin - rect.left;
    else if (rect.right > window.innerWidth - margin)
      shift = window.innerWidth - margin - rect.right;
    panel.style.setProperty('--popover-shift', `${shift}px`);
  }, [isOpen, placement]);

  if (!tier) return null;

  return (
    <span
      ref={wrapperRef}
      className={styles.wrapper}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onKeyDown={handleKeyDown}
    >
      <button
        ref={badgeRef}
        type="button"
        className={`${styles.badge} ${styles[size]} ${TIER_VARIANT[tier.value]}`}
        aria-label={tier.label}
        aria-describedby={isOpen ? popoverId : undefined}
        onClick={handleClick}
      >
        {tier.shortLabel}
      </button>

      {isOpen && (
        <span
          ref={popoverRef}
          id={popoverId}
          role="tooltip"
          className={`${styles.popover} ${styles[placement]}`}
        >
          <span className={styles.arrow} aria-hidden="true" />
          {tier.description}
        </span>
      )}
    </span>
  );
}
