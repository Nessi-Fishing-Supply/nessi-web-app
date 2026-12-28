import styles from './doodle.module.scss';
import { Plate, Ticks } from './plate';

/** A quiet bell: no activity yet. */
export function BellDoodle() {
  return (
    <Plate>
      <Ticks x={96} y={36} turn={40} />
      <path d="M58 20V30" />
      <path d="M22 88C31 79 34 68 34 54a24 24 0 0 1 48 0C82 68 85 79 94 88Z" />
      <path className={styles.accent} d="M48 88a10 10 0 0 0 20 0Z" />
    </Plate>
  );
}
