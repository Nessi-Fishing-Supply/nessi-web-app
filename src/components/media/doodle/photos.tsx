import styles from './doodle.module.scss';
import { Plate, Ticks } from './plate';

/** A picture in a frame: a listing with no photos. */
export function PhotosDoodle() {
  return (
    <Plate>
      <Ticks x={100} y={30} turn={40} />
      <rect x="16" y="36" width="80" height="62" rx="9" />
      <circle className={styles.accent} cx="38" cy="56" r="7.5" />
      <path d="M16 86L38 70L52 81L72 59L96 84" />
    </Plate>
  );
}
