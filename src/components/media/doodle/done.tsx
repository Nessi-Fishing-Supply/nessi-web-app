import styles from './doodle.module.scss';
import { Plate, Ticks } from './plate';

/** A solid disc with a check cut through it: all caught up, order placed. */
export function DoneDoodle() {
  return (
    <Plate>
      <Ticks x={94} y={30} turn={40} />
      <circle className={styles.ink} cx="56" cy="66" r="32" />
      <path className={styles.cut} d="M41 67l11 12l21-25" />
      <circle className={styles.accent} cx="20" cy="34" r="5" />
    </Plate>
  );
}
