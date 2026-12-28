import styles from './doodle.module.scss';
import { Plate, Ticks } from './plate';

/** Two speech bubbles: no messages, or no conversation picked. */
export function MessagesDoodle() {
  return (
    <Plate>
      <Ticks x={98} y={34} turn={40} />
      <path
        className={styles.ink}
        d="M80 48h12a12 12 0 0 1 12 12v18a12 12 0 0 1-12 12h-2v12l-14-12H62a12 12 0 0 1-12-12v-6h18a12 12 0 0 0 12-12Z"
      />
      <path d="M28 24h40a12 12 0 0 1 12 12v24a12 12 0 0 1-12 12H44L30 84V72h-2a12 12 0 0 1-12-12V36a12 12 0 0 1 12-12Z" />
      <circle className={styles.ink} cx="34" cy="48" r="2.5" />
      <circle className={styles.accent} cx="48" cy="48" r="4" />
      <circle className={styles.ink} cx="62" cy="48" r="2.5" />
    </Plate>
  );
}
