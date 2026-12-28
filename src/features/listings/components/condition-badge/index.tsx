'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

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

/** Air kept between the panel and the viewport's edges, in pixels. */
const VIEWPORT_MARGIN = 8;
/** The gap between the badge and its panel (and the room the panel's arrow sits in). */
const BADGE_GAP = 8;
/** How long the panel outlives the pointer, so it can cross that gap onto the panel. */
const CLOSE_DELAY_MS = 200;

/**
 * Always the tier's short form, so one condition reads one way on every surface. The accessible
 * name is the long label: "For parts" is what a sighted user reads in context, "Poor / for parts"
 * is what a screen reader needs. The name goes on to say what pressing it does ("…, what this
 * means"), and `aria-expanded` says whether the explanation is showing: named for the condition
 * alone, it was a button that announced no purpose and no state.
 *
 * The description panel is rendered in a portal on `document.body` and placed with fixed
 * coordinates measured from the badge. It used to be an absolutely positioned child of the badge,
 * so whatever clipped the badge clipped it: on a listing card the badge sits inside the photo
 * well (`overflow: hidden`), and a card in a phone's scroll row sits inside a second clipping box,
 * which cut the panel off. No z-index can lift a box out of an `overflow` ancestor; leaving that
 * ancestor can. On the body it is also in the root stacking context, at the tooltip tier: above
 * the photo, the neighboring cards, a card's stretched link, the top bar and an open dialog.
 */
export default function ConditionBadge({ condition, size = 'sm' }: ConditionBadgeProps) {
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const badgeRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLSpanElement>(null);
  const popoverId = useId();

  const tier = CONDITION_TIERS.find((t) => t.value === condition);

  // WCAG 1.4.13: content shown on hover must be hoverable and dismissible. The pointer handlers sit
  // on the wrapper. The panel is its child in React's tree though not in the document's, and React
  // works out enter and leave along its own tree, so a pointer on the panel still counts as inside
  // the wrapper. Closing waits a beat so the pointer can cross the gap between the badge and the
  // panel (audit A-M6).
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function cancelClose() {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = null;
  }

  useEffect(() => cancelClose, []);

  function handleMouseEnter() {
    cancelClose();
    setIsOpen(true);
  }

  function handleMouseLeave() {
    cancelClose();
    closeTimer.current = setTimeout(() => setIsOpen(false), CLOSE_DELAY_MS);
  }

  function handleClick() {
    cancelClose();
    setIsOpen((prev) => !prev);
  }

  // Where the panel goes, measured before paint and again whenever the badge can have moved (any
  // scroll, a resize). Written straight to the panel's style, since it is layout, not state.
  useLayoutEffect(() => {
    const badge = badgeRef.current;
    const panel = popoverRef.current;
    if (!isOpen || !badge || !panel) return;

    const place = (scroller?: Element | null) => {
      const rect = badge.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      // A panel describing a badge nobody can see is noise: close once the badge has left the
      // viewport, or been scrolled out of the box that just scrolled (a card pushed off the end
      // of a phone's scroll row).
      const box = scroller?.contains(badge) ? scroller.getBoundingClientRect() : null;
      if (
        centerX < Math.max(box?.left ?? 0, 0) ||
        centerX > Math.min(box?.right ?? window.innerWidth, window.innerWidth) ||
        centerY < Math.max(box?.top ?? 0, 0) ||
        centerY > Math.min(box?.bottom ?? window.innerHeight, window.innerHeight)
      ) {
        setIsOpen(false);
        return;
      }

      // Above the badge when the whole panel fits there, below it near the top of the viewport.
      const height = panel.offsetHeight;
      const above = rect.top - BADGE_GAP - height >= VIEWPORT_MARGIN;

      // Keep the panel inside the viewport: on a phone a badge near the left edge used to push
      // half the description off-screen (1.4.10). Centered on the badge, then nudged by however
      // far that overflows; the arrow moves back by the same amount (the stylesheet reads
      // `--popover-shift` for both), so it still points at the badge.
      const width = panel.offsetWidth;
      const left = centerX - width / 2;
      const rightLimit = window.innerWidth - VIEWPORT_MARGIN;
      let shift = 0;
      if (left < VIEWPORT_MARGIN) shift = VIEWPORT_MARGIN - left;
      else if (left + width > rightLimit) shift = rightLimit - (left + width);

      // Every measurement above, every write below, so a scroll costs one layout, not two.
      panel.dataset.side = above ? 'top' : 'bottom';
      panel.style.top = `${above ? rect.top - BADGE_GAP - height : rect.bottom + BADGE_GAP}px`;
      panel.style.left = `${centerX}px`;
      panel.style.setProperty('--popover-shift', `${shift}px`);
    };

    place();

    // Scroll does not bubble, so listen in the capture phase to hear every scroller the badge
    // may sit in (the page, a scroll row, a dialog's body), and follow the badge.
    const onScroll = (event: Event) => place(event.target instanceof Element ? event.target : null);
    const onResize = () => place();
    window.addEventListener('scroll', onScroll, { capture: true, passive: true });
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('scroll', onScroll, { capture: true });
      window.removeEventListener('resize', onResize);
    };
  }, [isOpen]);

  // Dismissal while open: a press anywhere else, or Escape.
  useEffect(() => {
    const panel = popoverRef.current;
    if (!isOpen) return;

    // The panel is no longer inside the wrapper in the document, so it is named here: a press on
    // the description (to select it, say) is not a press outside.
    function handlePressOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (wrapperRef.current?.contains(target) || popoverRef.current?.contains(target)) return;
      setIsOpen(false);
    }

    // Escape closes the panel and only the panel. Heard in the capture phase on the document and
    // stopped there, because an enclosing dialog listens for Escape on the document too
    // (`useOverlay`) and would otherwise close with it. Focus stays on the badge: the panel holds
    // nothing focusable, so focus never left.
    function handleEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      cancelClose();
      setIsOpen(false);
      if (wrapperRef.current?.contains(document.activeElement)) badgeRef.current?.focus();
    }

    // A press on the panel must not reach the document either: every outside-press dismiss in the
    // app listens there (`useOverlay`, the menus), and the panel sits outside all of them in the
    // document, so pressing the description of a badge inside a dialog would close the dialog.
    // Same exemption, same mechanism, as the toast stack's.
    const stopPress = (event: Event) => event.stopPropagation();

    document.addEventListener('mousedown', handlePressOutside);
    document.addEventListener('keydown', handleEscape, true);
    panel?.addEventListener('mousedown', stopPress);
    return () => {
      document.removeEventListener('mousedown', handlePressOutside);
      document.removeEventListener('keydown', handleEscape, true);
      panel?.removeEventListener('mousedown', stopPress);
    };
  }, [isOpen]);

  if (!tier) return null;

  return (
    <span
      ref={wrapperRef}
      className={styles.wrapper}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <button
        ref={badgeRef}
        type="button"
        className={`${styles.badge} ${styles[size]} ${TIER_VARIANT[tier.value]}`}
        aria-label={`${tier.label}, what this means`}
        aria-expanded={isOpen}
        aria-describedby={isOpen ? popoverId : undefined}
        onClick={handleClick}
      >
        {tier.shortLabel}
      </button>

      {isOpen &&
        createPortal(
          <span ref={popoverRef} id={popoverId} role="tooltip" className={styles.popover}>
            <span className={styles.arrow} aria-hidden="true" />
            {tier.description}
          </span>,
          document.body,
        )}
    </span>
  );
}
