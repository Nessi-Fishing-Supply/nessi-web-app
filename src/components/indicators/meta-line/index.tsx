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
 * Built from the non-empty parts only. Each part is one wrapping unit that carries the middot
 * introducing it, drawn in a gutter to its left. The row is pulled left by one gutter and clipped,
 * so the first part on every line, the first line or a wrapped one, has its middot cut off: a line
 * never starts with "·" and never ends with one (a phone at 390 showed "· Listed 4d ago").
 */
export default function MetaLine({ parts, className, as: Tag = 'p' }: MetaLineProps) {
  const shown = parts.filter(
    (part) => part !== null && part !== undefined && part !== false && part !== '',
  );
  if (shown.length === 0) return null;
  return (
    <Tag className={`${styles.line}${className ? ` ${className}` : ''}`}>
      <span className={styles.parts}>
        {shown.map((part, index) => (
          <span key={index} className={styles.part} data-meta-part="">
            {/* The space keeps the parts apart for a screen reader and a copy; the dot is
                decoration and is hidden from both. */}
            {index > 0 && (
              <>
                {' '}
                <span className={styles.separator} aria-hidden="true" data-meta-separator="">
                  ·
                </span>
              </>
            )}
            {part}
          </span>
        ))}
      </span>
    </Tag>
  );
}
