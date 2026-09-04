import React from 'react';

import styles from './skeleton.module.scss';

/**
 * Skeleton — the shared loading placeholder.
 *
 * Three shapes cover every loading surface in the app: `Skeleton` (a block or media rectangle),
 * `SkeletonText` (a text bar) and `SkeletonCircle` (an avatar). `SkeletonGroup` wraps a set of
 * them in the one live region that announces the load.
 *
 * The shapes are decorative and carry `aria-hidden` themselves, so a screen reader hears
 * "Loading your cart" once instead of hearing a dozen anonymous boxes.
 */

type Dimension = string | number;

/** A bare number is pixels; a string passes through so callers can hand in a token or a percent. */
function toLength(value: Dimension): string {
  return typeof value === 'number' ? `${value}px` : value;
}

function classes(...names: (string | undefined | false)[]): string {
  return names.filter(Boolean).join(' ');
}

export type SkeletonRadius = 'sm' | 'md' | 'lg' | 'pill';
export type SkeletonTextSize = 'sm' | 'md' | 'lg';

const RADIUS_CLASS: Record<SkeletonRadius, string> = {
  sm: styles.radiusSm,
  md: styles.radiusMd,
  lg: styles.radiusLg,
  pill: styles.radiusPill,
};

const TEXT_SIZE_CLASS: Record<SkeletonTextSize, string> = {
  sm: styles.textSm,
  md: styles.textMd,
  lg: styles.textLg,
};

////////////////////
/// Group
////////////////////

interface SkeletonGroupProps {
  /** What is loading, phrased for a screen reader — e.g. "Loading your cart". */
  label: string;
  children: React.ReactNode;
  className?: string;
}

/**
 * The single live region for a loading view. Put one of these around a set of shapes; the shapes
 * stay silent and this announces on their behalf.
 */
export function SkeletonGroup({ label, children, className }: SkeletonGroupProps) {
  return (
    <div className={className} role="status" aria-busy="true">
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

////////////////////
/// Shapes
////////////////////

interface SkeletonProps {
  /**
   * Required, and deliberately so. A block whose height failed to resolve renders at 0px and the
   * whole loading state silently disappears — which is exactly the bug the listing grid shipped.
   */
  height: Dimension;
  width?: Dimension;
  radius?: SkeletonRadius;
  className?: string;
}

/** A block or media rectangle — cards, thumbnails, tiles, panels. */
export default function Skeleton({
  height,
  width = '100%',
  radius = 'md',
  className,
}: SkeletonProps) {
  return (
    <span
      aria-hidden="true"
      className={classes(styles.bone, RADIUS_CLASS[radius], className)}
      style={{ width: toLength(width), height: toLength(height) }}
    />
  );
}

interface SkeletonTextProps {
  /** Vary this line to line so a paragraph placeholder reads as text, not as a stack of bars. */
  width?: Dimension;
  size?: SkeletonTextSize;
  className?: string;
}

/** A single line of text. Height comes from the stylesheet, so it can never collapse. */
export function SkeletonText({ width = '100%', size = 'md', className }: SkeletonTextProps) {
  return (
    <span
      aria-hidden="true"
      className={classes(styles.bone, styles.text, TEXT_SIZE_CLASS[size], className)}
      style={{ width: toLength(width) }}
    />
  );
}

interface SkeletonCircleProps {
  /** Diameter. */
  size: Dimension;
  className?: string;
}

/** An avatar. */
export function SkeletonCircle({ size, className }: SkeletonCircleProps) {
  const length = toLength(size);
  return (
    <span
      aria-hidden="true"
      className={classes(styles.bone, styles.circle, className)}
      style={{ width: length, height: length }}
    />
  );
}
