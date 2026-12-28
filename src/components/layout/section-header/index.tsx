import type { ReactNode } from 'react';
import AppLink from '@/components/controls/app-link';
import styles from './section-header.module.scss';

interface SectionHeaderProps {
  /** The heading's id, for the section's `aria-labelledby`. */
  id: string;
  title: ReactNode;
  eyebrow?: ReactNode;
  /** `lg` (default) names a chapter of the page; `md` names a rail or a shelf within one. */
  size?: 'lg' | 'md';
  /** "See All": where the rest of this section lives. */
  href?: string;
  linkLabel?: string;
}

/**
 * The one section head for Home (test/home-wide-1800): eyebrow, heading, and the way out.
 * Every Home section used to restate these three in its own stylesheet.
 */
export default function SectionHeader({
  id,
  title,
  eyebrow,
  size = 'lg',
  href,
  linkLabel = 'See All',
}: SectionHeaderProps) {
  return (
    <div className={styles.head}>
      <div>
        {eyebrow && <span className={styles.eyebrow}>{eyebrow}</span>}
        <h2 id={id} className={styles.title} data-size={size}>
          {title}
        </h2>
      </div>
      {href && (
        <AppLink href={href} className={styles.link}>
          {linkLabel}
        </AppLink>
      )}
    </div>
  );
}
