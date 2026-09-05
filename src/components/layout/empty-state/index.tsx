import Link from 'next/link';
import type { ReactNode } from 'react';

import Button from '@/components/controls/button';

import styles from './empty-state.module.scss';

/**
 * EmptyState — the design system's Empty States molecule, and global feedback rather than a
 * listings component. It lived in `features/listings/` and that is why eighteen other stylesheets
 * hand-roll a centered "nothing here" block of their own.
 *
 * DS anatomy, top to bottom: a 48px icon at half opacity, a serif headline of at most six words, a
 * description no wider than 280px, and a primary CTA. The DS's rule for the copy is worth
 * repeating: an empty state is a marketing moment, never a raw "No results found."
 */

interface EmptyStateProps {
  /** A `react-icons` glyph. Sized and dimmed by this component — pass it bare. */
  icon?: ReactNode;
  /** The headline. Six words at most; it is set in the display serif. */
  message: string;
  description?: string;
  ctaLabel?: string;
  /** A CTA that navigates. Rendered as a link that looks like the primary button. */
  ctaHref?: string;
  /** A CTA that acts — clearing filters, retrying. Rendered as the shared Button. */
  onCtaClick?: () => void;
  className?: string;
}

export default function EmptyState({
  icon,
  message,
  description,
  ctaLabel,
  ctaHref,
  onCtaClick,
  className,
}: EmptyStateProps) {
  return (
    <div className={[styles.container, className].filter(Boolean).join(' ')}>
      {icon && (
        <span className={styles.icon} aria-hidden="true">
          {icon}
        </span>
      )}

      <h2 className={styles.message}>{message}</h2>

      {description && <p className={styles.description}>{description}</p>}

      {ctaLabel && ctaHref && (
        <Link href={ctaHref} className={styles.cta}>
          {ctaLabel}
        </Link>
      )}

      {ctaLabel && !ctaHref && onCtaClick && (
        <Button variant="primary" onClick={onCtaClick}>
          {ctaLabel}
        </Button>
      )}
    </div>
  );
}
