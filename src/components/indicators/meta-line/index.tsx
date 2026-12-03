import type { ReactNode } from 'react';
import styles from './meta-line.module.scss';

interface MetaLineProps {
  /** The line's segments, in order. Empty ones (`''`, `null`, `false`) are left out. */
  parts: ReactNode[];
  className?: string;
  /** Rendered element; a `<p>` by default, `span` inside a button or another inline run. */
  as?: 'p' | 'span';
}

/**
 * A row of facts joined by middots: "0 views · 0 watching · Listed today".
 *
 * Built from the non-empty parts only, and each middot travels with the part it introduces, so a
 * line never ends on a stranded "·" when a part is missing or the line wraps on a phone. Long
 * parts still wrap inside themselves.
 */
export default function MetaLine({ parts, className, as: Tag = 'p' }: MetaLineProps) {
  const shown = parts.filter(
    (part) => part !== null && part !== undefined && part !== false && part !== '',
  );
  if (shown.length === 0) return null;
  return (
    <Tag className={`${styles.line}${className ? ` ${className}` : ''}`}>
      {shown.map((part, index) => (
        <span key={index} data-meta-part="">
          {/* A breakable space before the dot, a non-breaking one after: a wrap moves the dot
              down with its part instead of leaving it at the end of the line. */}
          {index > 0 && (
            <>
              {' '}
              <span className={styles.separator} aria-hidden="true">
                ·
              </span>
              {'\u00a0'}
            </>
          )}
          {part}
        </span>
      ))}
    </Tag>
  );
}
