'use client';

import type React from 'react';
import Image from 'next/image';
import styles from './avatar.module.scss';

type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl';

/** A size that steps up at the md breakpoint: the profile headers are 2xl on a phone, 3xl at md. */
type ResponsiveAvatarSize = { base: AvatarSize; md: AvatarSize };

interface AvatarProps {
  size?: AvatarSize | ResponsiveAvatarSize;
  name: string;
  imageUrl?: string;
  isShop?: boolean;
  colorSeed?: string;
  isOnline?: boolean;
  /** Top-right presence dot. Its meaning comes from `dotLabel` (or from the parent control when decorative). */
  hasDot?: boolean;
  /** Appended to the accessible name while `hasDot` (e.g. "new notifications"); ignored when `decorative`. */
  dotLabel?: string;
  /** Hide from the accessibility tree — for use inside a control that already carries the name. */
  decorative?: boolean;
  /**
   * What the PHOTO shows, when that differs from the name ("Profile photo of Ann Lee"). It names
   * the avatar only while a photo renders; initials are always named by `name`.
   */
  alt?: string;
  /** Preload the photo: the avatar is the page's LCP candidate (a profile header). */
  priority?: boolean;
}

/**
 * The circle is drawn from `--size-avatar-{size}` (src/styles/tokens.scss); these are the same
 * values in pixels, for `next/image`'s `sizes` hint only. The test suite holds them to the tokens.
 * xl is a profile card, 2xl / 3xl the member and shop profile headers (112 / 144px).
 */
export const SIZE_PX: Record<AvatarSize, number> = {
  xs: 24,
  sm: 32,
  md: 40,
  lg: 48,
  xl: 64,
  '2xl': 112,
  '3xl': 144,
};

/**
 * The six deterministic initials gradients — the DS's green / orange / maroon trio as three
 * single-hue ramps plus the three hue pairings.
 *
 * **Every stop is dark enough to carry white text on its own.** The initials are 9-17px and
 * never bold enough to count as large text, so WCAG 1.4.3 asks 4.5:1 across the whole circle,
 * not 3:1. The original ramps started too light and failed: primary-300 measured 2.60:1,
 * accent-500 3.03:1, accent-400 2.47:1, primary-400 4.03:1. Each light stop moved down its own
 * hue ramp — never off it — to the lightest step that clears 4.5:1 against #fff: primary-500
 * (9.96:1), accent-700 (4.71:1), destructive-400 (5.46:1). The two ramps that already passed
 * at both ends (destructive-400 -> -600, primary-500 -> destructive-400) are unchanged.
 *
 * Only the endpoints need checking. A CSS gradient interpolates componentwise in sRGB, and
 * sRGB -> linear-light is convex, so no interpolated pixel is ever lighter than the lighter
 * endpoint. Proving both stops clear 4.5:1 proves the entire circle does — and
 * `__tests__/index.test.tsx` recomputes exactly that from the hex values in tokens.scss. The
 * gradients themselves are tokens (`--gradient-avatar-1…6`, tier 3).
 */
export const GRADIENTS = [
  'var(--gradient-avatar-1)',
  'var(--gradient-avatar-2)',
  'var(--gradient-avatar-3)',
  'var(--gradient-avatar-4)',
  'var(--gradient-avatar-5)',
  'var(--gradient-avatar-6)',
];

/** Class per size. `2xl` / `3xl` are not valid bare class names, so they map to xxl / xxxl. */
const SIZE_CLASS: Record<AvatarSize, string | undefined> = {
  xs: styles.xs,
  sm: styles.sm,
  md: styles.md,
  lg: styles.lg,
  xl: styles.xl,
  '2xl': styles.xxl,
  '3xl': styles.xxxl,
};

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function getGradient(seed: string): string {
  return GRADIENTS[hashString(seed) % GRADIENTS.length];
}

export default function Avatar({
  size = 'md',
  name,
  imageUrl,
  isShop = false,
  colorSeed,
  isOnline,
  hasDot = false,
  dotLabel,
  decorative = false,
  alt,
  priority = false,
}: AvatarProps) {
  const base = typeof size === 'string' ? size : size.base;
  const md = typeof size === 'string' ? null : size.md;
  const dimension = `var(--size-avatar-${base})`;
  const initials = getInitials(name);
  const gradient = getGradient(colorSeed ?? name);
  const label = imageUrl && alt ? alt : name;
  const accessibleName = hasDot && dotLabel ? `${label}, ${dotLabel}` : label;

  // A fixed size is drawn inline. A responsive one hands both steps to the stylesheet as custom
  // properties, because an inline style cannot change at a breakpoint.
  const sizeStyle = md
    ? ({
        '--avatar-size': dimension,
        '--avatar-size-md': `var(--size-avatar-${md})`,
      } as React.CSSProperties)
    : { width: dimension, height: dimension, minWidth: dimension };
  const sizes = md
    ? `(max-width: 767px) ${SIZE_PX[base]}px, ${SIZE_PX[md]}px`
    : `${SIZE_PX[base]}px`;

  return (
    <span
      className={[styles.avatar, SIZE_CLASS[base], md && styles.responsive, isShop && styles.shop]
        .filter(Boolean)
        .join(' ')}
      style={sizeStyle}
      data-size-md={md ?? undefined}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : accessibleName}
      aria-hidden={decorative ? 'true' : undefined}
    >
      {imageUrl ? (
        <Image
          src={imageUrl}
          alt={decorative ? '' : label}
          fill
          priority={priority}
          sizes={sizes}
          style={{ objectFit: 'cover' }}
          className={styles.image}
        />
      ) : (
        <span className={styles.initials} style={{ background: gradient }} aria-hidden="true">
          {initials}
        </span>
      )}
      {isOnline && <span className={styles.onlineDot} aria-label="Online" role="status" />}
      {hasDot && <span className={styles.dot} aria-hidden="true" />}
    </span>
  );
}
