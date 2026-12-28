import styles from './doodle.module.scss';
import { Plate, Ticks } from './plate';

/** A taped parcel: nothing bought yet. */
export function OrdersDoodle() {
  return (
    <Plate>
      <Ticks x={94} y={26} turn={40} />
      <path className={styles.accent} d="M46.3 29.8L84.3 45.8V58L73.7 62.4V50.2L35.7 34.2Z" />
      <path d="M60 24L98 40V82L60 100L22 82V40Z" />
      <path d="M22 40L60 56L98 40M60 56V100" />
      <path className={styles.ink} d="M31 62l14 6v10l-14-6Z" />
    </Plate>
  );
}
