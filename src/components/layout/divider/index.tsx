import React from 'react';
import styles from './divider.module.scss';

/**
 * Divider — the DS's three separator variants
 * (docs/design/v1/components/extraction.md:99-105).
 *
 * - Plain: a 1px horizontal rule in `--color-surface-400` (the DS's sand-400).
 * - Labeled: two decorative rules flanking a centered, uppercase, tracked label.
 * - Vertical: a 1px x 32px rule for stat rows.
 *
 * Deliberate DS exception — label color. The DS sets the labeled variant's text in
 * `--color-neutral-500` (#a09d97), which measures 2.05:1 on `--surface-page` (#ede0cb).
 * At 11px that is normal text, so the bar is 4.5:1 and the DS value fails it outright.
 * We ship `--color-neutral-700` (#524f4a, 6.19:1) instead. This follows the
 * accessibility-outranks-the-DS ruling recorded in
 * `docs/design/v1/components/exceptions.md`, the same
 * override already applied to the button heights and the Input border.
 */
interface DividerProps {
  /** Optional section label. Omit it for a plain rule. Ignored when vertical. */
  label?: string;
  orientation?: 'horizontal' | 'vertical';
  className?: string;
}

const Divider: React.FC<DividerProps> = ({ label, orientation = 'horizontal', className }) => {
  if (orientation === 'vertical') {
    return <span aria-hidden="true" className={`${styles.vertical} ${className ?? ''}`} />;
  }

  if (label) {
    return (
      <div role="separator" aria-label={label} className={`${styles.labeled} ${className ?? ''}`}>
        <span aria-hidden="true" className={styles.rule} />
        <span className={styles.label}>{label}</span>
        <span aria-hidden="true" className={styles.rule} />
      </div>
    );
  }

  return <hr className={`${styles.rule} ${className ?? ''}`} />;
};

export default Divider;
