'use client';

import { useEffect, useId, useRef, useState } from 'react';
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
  moreLabel = 'Read More',
  lessLabel = 'Show Less',
}: ExpandableSectionProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const contentId = useId();
  const contentRef = useRef<HTMLDivElement>(null);
  // Whether the copy is actually taller than the clamp. Measured, not guessed from length: a
  // two-line description must not offer a "Read more" that reveals nothing.
  const [overflows, setOverflows] = useState(false);

  useEffect(() => {
    const el = contentRef.current;
    if (!el || isExpanded) return;
    const measure = () => setOverflows(el.scrollHeight > el.clientHeight + 1);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [isExpanded, maxCollapsedLines, children]);

  const showToggle = isExpanded || overflows;

  return (
    <div className={styles.wrapper}>
      <div
        id={contentId}
        ref={contentRef}
        className={`${styles.content}${isExpanded ? ` ${styles.contentExpanded}` : ''}`}
        style={
          !isExpanded
            ? ({ '--max-collapsed-lines': maxCollapsedLines } as CSSProperties)
            : undefined
        }
      >
        {children}
      </div>
      {showToggle && (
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
      )}
    </div>
  );
}
