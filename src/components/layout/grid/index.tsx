import React, { ReactNode } from 'react';
import styles from './grid.module.scss';

/**
 * Gutter between tracks. Maps onto the spacing ramp:
 * xs = --spacing-100 (4px), sm = --spacing-200 (8px, the DS browse-grid gap),
 * md = --spacing-400 (16px), lg = --spacing-600 (24px).
 */
export type GridGap = 'xs' | 'sm' | 'md' | 'lg';

/**
 * A named column schedule from the design system, used instead of `columns`.
 * `listings` is the marketplace grid: 2 up below md, 3 at md, 4 from lg.
 * `listings-wide` adds 5 up from xxl, for a grid that has the whole page column.
 */
export type GridPreset = 'listings' | 'listings-wide';

interface GridProps {
  /**
   * Column count from the `md` breakpoint up; one column below it.
   * Supports 2, 3, 4 and (from `lg`) 5. Ignored when `preset` is set.
   */
  columns?: number;
  /** A DS column schedule. Takes precedence over `columns`. */
  preset?: GridPreset;
  /** Gutter between tracks. Defaults to `sm`. */
  gap?: GridGap;
  children: ReactNode;
}

const Grid: React.FC<GridProps> = ({ columns = 2, preset, gap = 'sm', children }) => {
  return (
    <div
      className={styles.container}
      data-columns={preset ? undefined : columns}
      data-preset={preset}
      data-gap={gap}
    >
      {children}
    </div>
  );
};

export default Grid;
