import type { ReactNode } from 'react';
import styles from './doodle.module.scss';

/** The square every doodle is drawn on. */
export function Plate({ children }: { children: ReactNode }) {
  return (
    <svg className={styles.art} viewBox="0 0 120 120" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

/** Three short strokes fanning up from a point; `turn` leans the fan (degrees, clockwise). */
export function Ticks({ x, y, turn = 0 }: { x: number; y: number; turn?: number }) {
  return (
    <path
      transform={`translate(${x} ${y}) rotate(${turn})`}
      d="M0-7v-7M6.5-4l5.5-5.5M-6.5-4l-5.5-5.5"
    />
  );
}
