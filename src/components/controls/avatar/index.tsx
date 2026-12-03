'use client';

import Image from 'next/image';
import styles from './avatar.module.scss';

type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl';

interface AvatarProps {
  size?: AvatarSize;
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
 * `__tests__/index.test.tsx` recomputes exactly that from the hex values in tokens.scss.
 */
export const GRADIENTS = [
  'linear-gradient(135deg, var(--color-primary-500) 0%, var(--color-primary-700) 100%)',
  'linear-gradient(135deg, var(--color-accent-700) 0%, var(--color-accent-900) 100%)',
  'linear-gradient(135deg, var(--color-destructive-400) 0%, var(--color-destructive-600) 100%)',
  'linear-gradient(135deg, var(--color-primary-500) 0%, var(--color-accent-800) 100%)',
  'linear-gradient(135deg, var(--color-accent-700) 0%, var(--color-destructive-500) 100%)',
  'linear-gradient(135deg, var(--color-primary-500) 0%, var(--color-destructive-400) 100%)',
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
}: AvatarProps) {
  const px = SIZE_PX[size];
  const dimension = `var(--size-avatar-${size})`;
  const initials = getInitials(name);
  const gradient = getGradient(colorSeed ?? name);
  const accessibleName = hasDot && dotLabel ? `${name}, ${dotLabel}` : name;

  return (
    <span
      className={`${styles.avatar} ${SIZE_CLASS[size]} ${isShop ? styles.shop : ''}`}
      style={{ width: dimension, height: dimension, minWidth: dimension }}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : accessibleName}
      aria-hidden={decorative ? 'true' : undefined}
    >
      {imageUrl ? (
        <Image
          src={imageUrl}
          alt={decorative ? '' : name}
          fill
          sizes={`${px}px`}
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
