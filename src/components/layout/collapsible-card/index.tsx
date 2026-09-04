'use client';

import React, { useId, useState } from 'react';
import { HiChevronDown } from 'react-icons/hi';
import styles from './collapsible-card.module.scss';

export type CollapsibleCardVariant = 'card' | 'flat';

interface CollapsibleCardProps {
  title: string;
  /**
   * `card` boxes the row for a panel that stands alone on a page ground (the account sections,
   * the wizard's box guide). `flat` is the design system's own accordion — a hairline-separated
   * row with no box — and is the right choice inside a page section that already owns its edges.
   */
  variant?: CollapsibleCardVariant;
  defaultExpanded?: boolean;
  children: React.ReactNode;
  className?: string;
}

export default function CollapsibleCard({
  title,
  variant = 'card',
  defaultExpanded = false,
  children,
  className,
}: CollapsibleCardProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const id = useId();
  const headerId = `collapsible-header-${id}`;
  const panelId = `collapsible-panel-${id}`;

  return (
    <div className={`${styles.root} ${styles[variant]} ${className ?? ''}`}>
      <button
        id={headerId}
        type="button"
        className={styles.header}
        aria-expanded={expanded}
        aria-controls={panelId}
        onClick={() => setExpanded((prev) => !prev)}
      >
        <span className={styles.title}>{title}</span>
        <span
          className={`${styles.chevron} ${expanded ? styles.chevronExpanded : ''}`}
          aria-hidden="true"
        >
          <HiChevronDown />
        </span>
      </button>
      <div
        id={panelId}
        role="region"
        aria-labelledby={headerId}
        className={`${styles.content} ${expanded ? styles.contentExpanded : ''}`}
      >
        <div className={styles.contentInner}>{children}</div>
      </div>
    </div>
  );
}
