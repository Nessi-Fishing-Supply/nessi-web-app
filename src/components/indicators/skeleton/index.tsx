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

/**
 * Named sizes a bone can take, each a token in src/styles/tokens.scss. A skeleton that stands in
 * for an avatar or a thumbnail should name it, so the placeholder cannot drift from the thing it
 * measures out: `<SkeletonCircle size="sm" />` is exactly `<Avatar size="sm" />`.
 */
const TOKEN_LENGTHS = {
  'avatar-xs': '--size-avatar-xs',
  'avatar-sm': '--size-avatar-sm',
  'avatar-md': '--size-avatar-md',
  'avatar-lg': '--size-avatar-lg',
  'avatar-xl': '--size-avatar-xl',
  'avatar-2xl': '--size-avatar-2xl',
  'avatar-3xl': '--size-avatar-3xl',
  'thumb-sm': '--size-thumb-sm',
  'thumb-md': '--size-thumb-md',
  'thumb-lg': '--size-thumb-lg',
  'thumb-xl': '--size-thumb-xl',
  'thumb-2xl': '--size-thumb-2xl',
  input: '--height-input',
  button: '--height-btn-md',
  'button-sm': '--height-btn-sm',
  'button-lg': '--height-btn-lg',
  touch: '--min-touch-target',
} as const;

export type SkeletonToken = keyof typeof TOKEN_LENGTHS;

/** A named token (preferred), a CSS length (`'60%'`), or a pixel count for a one-off shape. */
type Dimension = SkeletonToken | (string & {}) | number;

function toLength(value: Dimension): string {
  if (typeof value === 'number') return `${value}px`;
  return value in TOKEN_LENGTHS ? `var(${TOKEN_LENGTHS[value as SkeletonToken]})` : value;
}

/** Avatar's size keys, so a placeholder circle is sized exactly like the avatar it stands in for. */
export type SkeletonAvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl';
const AVATAR_SIZES = new Set<string>(['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl']);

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
  const length =
    typeof size === 'string' && AVATAR_SIZES.has(size)
      ? `var(--size-avatar-${size})`
      : toLength(size);
  return (
    <span
      aria-hidden="true"
      className={classes(styles.bone, styles.circle, className)}
      style={{ width: length, height: length }}
    />
  );
}
