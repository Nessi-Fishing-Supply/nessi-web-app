import type { CSSProperties } from 'react';

import styles from './spinner.module.scss';

/**
 * Spinner — the one loading ring. Six stylesheets each re-declared their own `@keyframes spin`
 * (a CSS Module scopes keyframe names, so the global one is unreachable); this is the component
 * they move to. The ring is drawn in `currentcolor`, so it reads on any ground its parent inks.
 *
 * Decorative by default: inside a busy `Button` the button already carries `aria-busy`. Pass
 * `label` when the spinner stands alone and is the only sign that something is happening.
 */

const SIZE_TOKEN = {
  sm: '--size-icon-200',
  md: '--size-icon-400',
  lg: '--size-icon-600',
} as const;

interface SpinnerProps {
  /** 16 / 20 / 24px, from the icon ramp. */
  size?: keyof typeof SIZE_TOKEN;
  /** Announced from a status region. Omit when the surrounding control already says it is busy. */
  label?: string;
  className?: string;
}

export default function Spinner({ size = 'sm', label, className }: SpinnerProps) {
  const ring = (
    <span
      data-spinner-ring=""
      className={styles.ring}
      style={{ '--spinner-size': `var(${SIZE_TOKEN[size]})` } as CSSProperties}
    />
  );

  if (!label) {
    return (
      <span aria-hidden="true" className={[styles.root, className].filter(Boolean).join(' ')}>
        {ring}
      </span>
    );
  }

  return (
    <span role="status" className={[styles.root, className].filter(Boolean).join(' ')}>
      {ring}
      <span className="sr-only">{label}</span>
    </span>
  );
}
