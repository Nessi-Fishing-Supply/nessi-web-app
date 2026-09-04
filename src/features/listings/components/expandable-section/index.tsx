'use client';

import { useId, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { HiChevronDown } from 'react-icons/hi';

import styles from './expandable-section.module.scss';

interface ExpandableSectionProps {
  children: ReactNode;
  /** Lines of copy shown before the fold. */
  maxCollapsedLines?: number;
  defaultExpanded?: boolean;
  /** Label while collapsed. Give both labels when several clamps share a page. */
  moreLabel?: string;
  /** Label while expanded. */
  lessLabel?: string;
}

/**
 * A block of body copy clamped to `maxCollapsedLines` with a Read more / Show less toggle.
 *
 * This is NOT an accordion. It used to carry a second, `title`-driven mode that duplicated
 * CollapsibleCard, and the only consumer that wanted the clamp had to pass `title=""` to reach it.
 * That mode is gone — CollapsibleCard's `flat` variant is the app's one accordion.
 *
 * The full text stays in the accessibility tree while collapsed: the clamp is a visual fold, so a
 * screen reader still reads the whole description without touching the toggle.
 */
export default function ExpandableSection({
  children,
  maxCollapsedLines = 4,
  defaultExpanded = false,
  moreLabel = 'Read more',
  lessLabel = 'Show less',
}: ExpandableSectionProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const contentId = useId();

  return (
    <div className={styles.wrapper}>
      <div
        id={contentId}
        className={`${styles.content}${isExpanded ? ` ${styles.contentExpanded}` : ''}`}
        style={
          !isExpanded
            ? ({ '--max-collapsed-lines': maxCollapsedLines } as CSSProperties)
            : undefined
        }
      >
        {children}
      </div>
      <button
        type="button"
        className={styles.toggle}
        aria-expanded={isExpanded}
        aria-controls={contentId}
        onClick={() => setIsExpanded((prev) => !prev)}
      >
        {isExpanded ? lessLabel : moreLabel}
        <HiChevronDown
          className={`${styles.chevron}${isExpanded ? ` ${styles.chevronOpen}` : ''}`}
          aria-hidden="true"
        />
      </button>
    </div>
  );
}
