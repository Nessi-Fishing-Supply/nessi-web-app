import type { ReactNode } from 'react';

import Button from '@/components/controls/button';

import styles from './empty-state.module.scss';

/**
 * EmptyState — the design system's Empty States molecule, and global feedback rather than a
 * listings component. It lived in `features/listings/` and that is why eighteen other stylesheets
 * hand-roll a centered "nothing here" block of their own.
 *
 * Anatomy, top to bottom: an illustration (a doodle from `components/media/doodle`, 96px at full
 * strength; 80px in the compact density), a serif headline of at most six words, a description
 * no wider than 280px, and a primary CTA. The DS drew a 48px stock glyph at half opacity here;
 * the owner replaced it with Nessi's own drawings on 2026-12-28. The DS's rule for the copy is
 * worth repeating: an empty state is a marketing moment, never a raw "No results found."
 */

interface EmptyStateProps {
  /**
   * The illustration: a doodle, passed bare (`icon={<CartDoodle />}`). This component sizes it
   * and sets its line weight. One drawing per meaning; never a stock icon glyph.
   */
  icon?: ReactNode;
  /** The headline. Six words at most; it is set in the display serif. */
  message: string;
  description?: string;
  ctaLabel?: string;
  /** A CTA that navigates. Rendered as a link that looks like the primary button. */
  ctaHref?: string;
  /** A CTA that acts — clearing filters, retrying. Rendered as the shared Button. */
  onCtaClick?: () => void;
  /**
   * Any action markup, for an empty state with more than one way forward. Replaces the CTA: a
   * page never shows two primary actions.
   */
  action?: ReactNode;
  /** The dashboard density: less padding and a smaller headline, for an empty panel in a page. */
  compact?: boolean;
  /**
   * The headline's level in the page outline. 2 (the default) when the empty state stands in for
   * a page's content under its `<h1>`; 3 when it sits inside a section that has its own `<h2>`
   * (the hub's Activity, a checkout step, Home's "Just listed", the search results), so it reads
   * as part of that section rather than as a new one. The look does not change.
   */
  headingLevel?: 2 | 3;
  className?: string;
}

export default function EmptyState({
  icon,
  message,
  description,
  ctaLabel,
  ctaHref,
  onCtaClick,
  action,
  compact = false,
  headingLevel = 2,
  className,
}: EmptyStateProps) {
  const Heading = headingLevel === 3 ? 'h3' : 'h2';
  const cta =
    action ??
    (ctaLabel && ctaHref ? (
      <Button href={ctaHref} variant="primary">
        {ctaLabel}
      </Button>
    ) : ctaLabel && onCtaClick ? (
      <Button variant="primary" onClick={onCtaClick}>
        {ctaLabel}
      </Button>
    ) : null);

  return (
    <div
      className={[styles.container, className].filter(Boolean).join(' ')}
      data-density={compact ? 'compact' : undefined}
    >
      {icon && (
        <span className={styles.icon} aria-hidden="true">
          {icon}
        </span>
      )}

      <Heading className={styles.message}>{message}</Heading>

      {description && <p className={styles.description}>{description}</p>}

      {cta && <div className={styles.action}>{cta}</div>}
    </div>
  );
}
